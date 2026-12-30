// Pure rules for planning: what belongs to a day, what to suggest, and how blocks sit side by side.
import { addDays, daysBetween, weekdayOf } from '@/shared/dates';
import type { Task, Workspace } from '@/shared/types';

export const DEFAULT_MINUTES = 45;
const RANK = { High: 0, Medium: 1, Low: 2 };

export const byDue = (a: Task, b: Task) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || RANK[a.priority] - RANK[b.priority] || a.id - b.id;

// Work left over from earlier days moves to today, so nothing planned gets lost.
export const plannedOn = (space: Workspace, day: string, today: string) => {
    const scheduled = new Set(space.blocks.filter((block) => block.day === day).map((block) => block.taskId));
    return space.tasks.filter((task) => {
        if (scheduled.has(task.id)) return true;
        if (!task.plannedFor) return false;
        return task.plannedFor === day || (day === today && task.plannedFor < today && !task.completedAt);
    });
};

// Work that should probably happen that day: overdue, or due soon for its size.
export const suggestionsFor = (space: Workspace, day: string, today: string) => {
    const planned = new Set(plannedOn(space, day, today).map((task) => task.id));
    const later = new Set(space.blocks.filter((block) => block.day >= today).map((block) => block.taskId));
    return space.tasks.filter((task) => {
        if (task.completedAt || !task.dueDate || task.kind === 'exam' || planned.has(task.id) || later.has(task.id)) return false;
        if (task.plannedFor && task.plannedFor >= today) return false;
        const window = Math.max(3, Math.ceil((task.minutes ?? 0) / 60) + 2) + (task.priority === 'High' ? 2 : 0);
        return daysBetween(day, task.dueDate) <= window;
    }).sort(byDue);
};

export const upcomingExams = (space: Workspace, today: string) =>
    space.tasks.filter((task) => task.kind === 'exam' && !task.completedAt && task.dueDate && task.dueDate >= today).sort(byDue);

export const classesOn = (space: Workspace, day: string) => space.classes.filter((lesson) => lesson.weekday === weekdayOf(day));

// Minutes of study planned for a day: what is on the calendar, plus estimates of the rest.
export const dayLoad = (space: Workspace, day: string, today: string) => {
    const tasks = plannedOn(space, day, today);
    const onCalendar = new Map<number, number>();
    space.blocks.filter((block) => block.day === day).forEach((block) => onCalendar.set(block.taskId, (onCalendar.get(block.taskId) ?? 0) + block.end - block.start));
    const size = (task: Task) => onCalendar.get(task.id) ?? task.minutes ?? 0;
    const sum = (list: Task[]) => list.reduce((total, task) => total + size(task), 0);
    const lessons = classesOn(space, day).reduce((total, lesson) => total + lesson.end - lesson.start, 0);
    const planned = sum(tasks);
    const done = sum(tasks.filter((task) => task.completedAt));
    const free = Math.max(0, space.user.dayEnd - space.user.dayStart - lessons);
    return { planned, done, lessons, free, over: planned > free };
};

type Span = { start: number; end: number };
// Things at the same time share the width.
export const withLanes = <T extends Span>(items: T[]): (T & { lane: number; lanes: number })[] => {
    const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
    const result: (T & { lane: number; lanes: number })[] = [];
    let group: (T & { lane: number; lanes: number })[] = [];
    let groupEnd = -1;
    const close = () => {
        const lanes = Math.max(1, ...group.map((item) => item.lane + 1));
        result.push(...group.map((item) => ({ ...item, lanes })));
        group = [];
    };
    for (const item of sorted) {
        if (item.start >= groupEnd) close();
        const taken = new Set(group.filter((other) => other.end > item.start).map((other) => other.lane));
        let lane = 0;
        while (taken.has(lane)) lane += 1;
        group.push({ ...item, lane, lanes: 1 });
        groupEnd = Math.max(groupEnd, item.end);
    }
    close();
    return result;
};

// The first gap of the day that fits, or null.
export const findSlot = (space: Workspace, day: string, minutes: number, from: number): Span | null => {
    const busy = [...classesOn(space, day), ...space.blocks.filter((block) => block.day === day)].sort((a, b) => a.start - b.start);
    let start = Math.max(space.user.dayStart, Math.ceil(from / 15) * 15);
    for (const item of busy) {
        if (item.start - start >= minutes) break;
        start = Math.max(start, Math.ceil(item.end / 15) * 15);
    }
    return start + minutes <= space.user.dayEnd ? { start, end: start + minutes } : null;
};

export const currentStreak = (space: Workspace, today: string, toLocalDay: (timestamp: string) => string) => {
    const active = new Set([...space.focus.map((item) => item.completedAt), ...space.tasks.flatMap((task) => task.completedAt ?? [])].map(toLocalDay));
    let day = active.has(today) ? today : addDays(today, -1);
    let streak = 0;
    while (active.has(day)) {
        streak += 1;
        day = addDays(day, -1);
    }
    return streak;
};
