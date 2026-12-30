import { describe, expect, test } from 'vitest';
import { addDays, daysBetween, formatDuration, relativeDay, startOfWeek } from '@/shared/dates';
import type { Task, Workspace } from '@/shared/types';
import { matchScore } from '@/components/command';
import { parseTask } from '@/lib/parse';
import { currentStreak, dayLoad, findSlot, plannedOn, suggestionsFor, withLanes } from '@/lib/plan';

const today = '2026-03-04'; // a Wednesday
const courses = [{ id: 1, name: 'Physics', code: 'PHY 201', color: 1 }, { id: 2, name: 'Physics Lab', code: '', color: 2 }];
const parse = (text: string) => parseTask(text, { today, courses });
const task = (id: number, extra: Partial<Task> = {}): Task => ({
    id, title: `T${id}`, courseId: null, notes: '', kind: 'task', dueDate: null, plannedFor: null, minutes: null, priority: 'Medium', completedAt: null, createdAt: '', steps: [], ...extra,
});
const space = (extra: Partial<Workspace>): Workspace => ({
    user: { id: 1, name: 'R', email: '', dailyGoal: 120, dayStart: 480, dayEnd: 720, isDemo: false },
    courses, tasks: [], classes: [], blocks: [], notes: [], focus: [], ...extra,
});

test('days cross months, years and clock changes', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(daysBetween('2026-03-01', '2026-11-30')).toBe(274);
    expect(startOfWeek('2026-03-08')).toBe('2026-03-02');
    expect([relativeDay('2026-03-05', today), relativeDay('2026-03-08', today), relativeDay('2026-03-20', today)]).toEqual(['Tomorrow', 'Sunday', '20 Mar']);
    expect([formatDuration(45), formatDuration(60), formatDuration(95)]).toEqual(['45m', '1h', '1h 35m']);
});

describe('typing a task', () => {
    test('finds the course, day, length and priority', () => {
        expect(parse('physics problem set friday 90m !high')).toEqual({ title: 'Problem set', kind: 'assignment', courseId: 1, dueDate: '2026-03-06', minutes: 90, priority: 'High' });
        expect(parse('PHY 201 midterm in 10 days')).toMatchObject({ title: 'Midterm', kind: 'exam', courseId: 1, dueDate: '2026-03-14' });
        expect(parse('physics lab safety sheet due tomorrow')).toMatchObject({ title: 'Safety sheet', courseId: 2, dueDate: '2026-03-05' });
        expect(parse('read chapter 4 2h')).toEqual({ title: 'Read chapter 4', kind: 'reading', minutes: 120 });
    });
    test('leaves ordinary words alone', () => {
        expect(parse('essay on physics')).toMatchObject({ title: 'Essay on physics', courseId: 1 });
        expect(parse('wednesday')).toMatchObject({ title: 'Wednesday', dueDate: '2026-03-11' });
        expect(parse('pay fee 2026-02-31').dueDate).toBeUndefined();
        expect(parse('astrophysics club')).toEqual({ title: 'Astrophysics club', kind: 'task' });
    });
});

describe('planning a day', () => {
    test('unfinished work rolls over to today, finished work does not', () => {
        const tasks = [task(1, { plannedFor: '2026-03-02' }), task(2, { plannedFor: '2026-03-02', completedAt: 'x' }), task(3, { plannedFor: '2026-03-05' }), task(4)];
        const blocks = [{ id: 1, taskId: 4, day: today, start: 500, end: 560 }];
        expect(plannedOn(space({ tasks, blocks }), today, today).map((item) => item.id)).toEqual([1, 4]);
        expect(plannedOn(space({ tasks }), '2026-03-05', today).map((item) => item.id)).toEqual([3]);
    });
    test('suggests what is due soon, earlier for big tasks, and never exams or work with a time', () => {
        const tasks = [
            task(1, { dueDate: '2026-03-06' }), task(2, { dueDate: '2026-03-10' }), task(3, { dueDate: '2026-03-10', minutes: 300 }),
            task(4, { dueDate: '2026-03-05', kind: 'exam' }), task(5, { dueDate: '2026-03-01' }), task(6, { dueDate: '2026-03-05' }), task(7, { dueDate: '2026-03-05', plannedFor: today }),
        ];
        const blocks = [{ id: 1, taskId: 6, day: '2026-03-05', start: 500, end: 560 }];
        expect(suggestionsFor(space({ tasks, blocks }), today, today).map((item) => item.id)).toEqual([5, 1, 3]);
    });
    test('workload uses calendar time first, then estimates', () => {
        const load = dayLoad(space({
            tasks: [task(1, { plannedFor: today, minutes: 60 }), task(2, { plannedFor: today, minutes: 90, completedAt: 'x' })],
            blocks: [{ id: 1, taskId: 1, day: today, start: 600, end: 630 }],
            classes: [{ id: 1, courseId: 1, weekday: 2, start: 480, end: 600, place: '' }],
        }), today, today);
        expect(load).toEqual({ planned: 120, done: 90, lessons: 120, free: 120, over: false });
    });
    test('finds the first gap that fits', () => {
        const busy = space({ classes: [{ id: 1, courseId: 1, weekday: 2, start: 540, end: 605, place: '' }] });
        expect(findSlot(busy, today, 45, 0)).toEqual({ start: 480, end: 525 });
        expect(findSlot(busy, today, 90, 0)).toEqual({ start: 615, end: 705 });
        expect(findSlot(busy, today, 180, 0)).toBeNull();
    });
    test('overlapping blocks share the width, later ones get it all back', () => {
        const lanes = withLanes([{ start: 0, end: 60 }, { start: 30, end: 90 }, { start: 60, end: 120 }, { start: 200, end: 260 }]);
        expect(lanes.map((item) => [item.lane, item.lanes])).toEqual([[0, 2], [1, 2], [0, 2], [0, 1]]);
    });
    test('a streak survives until the day is over', () => {
        const focus = ['2026-03-03', '2026-03-02'].map((day, id) => ({ id, courseId: null, taskId: null, minutes: 25, completedAt: day }));
        expect(currentStreak(space({ focus }), today, (day) => day)).toBe(2);
        expect(currentStreak(space({ focus }), '2026-03-05', (day) => day)).toBe(0);
    });
});

test('search needs every word and prefers the start', () => {
    expect(matchScore('Book a study room for the group project', 'tree rot')).toBe(0);
    expect(matchScore('Tree rotations', 'tree rot')).toBeGreaterThan(matchScore('Implement a red-black tree rotation', 'tree rot') - 0.01);
    expect(matchScore('Tree rotations', 'rotat')).toBeGreaterThan(0);
});
