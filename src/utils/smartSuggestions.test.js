import { describe, expect, test } from 'vitest';
import { detectSubject, parseQuickAdd } from './smartSuggestions';
import { compareDueDates, daysUntilDue, formatDueDate, isOverdue } from './dates';

const WEDNESDAY = new Date(2026, 6, 15, 18, 30);

describe('smart categories', () => {
    test('finds the subject from related words', () => {
        expect(detectSubject('finish calculus homework')).toBe('Mathematics');
        expect(detectSubject('SQL joins')).toBe('Computer Science');
        expect(detectSubject('call the library')).toBeNull();
    });

    test('does not match a keyword inside another word', () => {
        expect(detectSubject('start the party')).toBeNull();
    });
});

describe('quick add', () => {
    test('reads subject, date and priority', () => {
        expect(parseQuickAdd('physics revise optics tomorrow urgent', { now: WEDNESDAY })).toMatchObject({
            subject: 'Physics', title: 'Revise optics', dueDate: '2026-07-16', priority: 'High',
        });
    });

    test.each([
        ['essay today', '2026-07-15'],
        ['essay by friday', '2026-07-17'],
        ['essay due wednesday', '2026-07-22'],
        ['essay in 20 days', '2026-08-04'],
        ['essay 2026-12-31', '2026-12-31'],
        ['essay 2026-02-31', null],
        ['essay', null],
    ])('date in "%s"', (text, dueDate) => {
        expect(parseQuickAdd(text, { now: WEDNESDAY }).dueDate).toBe(dueDate);
    });

    test('never produces an empty title', () => {
        expect(parseQuickAdd('physics').title).toBe('Physics');
        expect(parseQuickAdd('tomorrow').title).toBe('Tomorrow');
    });

    test('defaults to medium priority and no subject', () => {
        expect(parseQuickAdd('pack bag', { now: WEDNESDAY })).toMatchObject({ subject: '', priority: 'Medium' });
        expect(parseQuickAdd('pack bag low priority', { now: WEDNESDAY })).toMatchObject({ title: 'Pack bag', priority: 'Low' });
    });
});

describe('own subjects', () => {
    test('are recognised before the built-in ones', () => {
        expect(parseQuickAdd('music theory practise scales', { subjects: ['Music', 'Music Theory'] }))
            .toMatchObject({ subject: 'Music Theory', title: 'Practise scales' });
        expect(parseQuickAdd('c++ pointers', { subjects: ['C++'] })).toMatchObject({ subject: 'C++', title: 'Pointers' });
    });
});

describe('due dates', () => {
    test('uses the local day, even late in the evening', () => {
        expect(daysUntilDue('2026-07-15', WEDNESDAY)).toBe(0);
        expect(formatDueDate('2026-07-16', WEDNESDAY)).toBe('Due tomorrow');
        expect(formatDueDate('2026-07-12', WEDNESDAY)).toBe('3 days overdue');
    });

    test('a task due today is not overdue, and neither is a finished one', () => {
        expect(isOverdue({ dueDate: '2026-07-15' }, WEDNESDAY)).toBe(false);
        expect(isOverdue({ dueDate: '2026-07-14' }, WEDNESDAY)).toBe(true);
        expect(isOverdue({ dueDate: '2026-07-14', completed: true }, WEDNESDAY)).toBe(false);
    });

    test('tasks without a date sort last', () => {
        const sorted = [{ dueDate: '' }, { dueDate: '2026-07-20' }, { dueDate: '2026-07-16' }].sort(compareDueDates);
        expect(sorted.map((t) => t.dueDate)).toEqual(['2026-07-16', '2026-07-20', '']);
    });
});
