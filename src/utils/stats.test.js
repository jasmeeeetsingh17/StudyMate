import { expect, test } from 'vitest';
import { axisMax, currentStreak, dailyTotals, formatMinutes, subjectTotals } from './stats';

const NOW = new Date(2026, 6, 15, 9);
const at = (day, hour = 12) => new Date(2026, 6, day, hour).toISOString();

test('totals are grouped by the local day', () => {
    const tasks = [{ completedAt: at(15, 1) }, { completedAt: at(14, 23) }, { completedAt: null }];
    const days = dailyTotals({ tasks, focus: [{ completedAt: at(14, 0), minutes: 25 }] }, 7, NOW);
    expect(days).toHaveLength(7);
    expect(days.slice(-2).map(({ done, minutes }) => [done, minutes])).toEqual([[1, 25], [1, 0]]);
});

test('a streak survives until the end of today and breaks on a gap', () => {
    const streak = (...days) => currentStreak({ tasks: days.map((d) => ({ completedAt: at(d) })), focus: [] }, NOW);
    expect(streak(13, 14)).toBe(2);
    expect(streak(13, 14, 15)).toBe(3);
    expect(streak(12, 13)).toBe(0);
    expect(streak(11, 13, 14)).toBe(2);
});

test('subjects are ranked by focus time within the period', () => {
    const subjects = [{ id: 1, name: 'Art' }, { id: 2, name: 'Physics' }, { id: 3, name: 'Unused' }];
    const focus = [{ subjectId: 2, minutes: 50, completedAt: at(14) }, { subjectId: 1, minutes: 25, completedAt: at(15) }, { subjectId: 1, minutes: 90, completedAt: at(1) }];
    expect(subjectTotals({ tasks: [], focus, subjects }, 7, NOW).map((s) => [s.name, s.minutes])).toEqual([['Physics', 50], ['Art', 25]]);
});

test('formatting', () => {
    expect([0, 45, 60, 95].map(formatMinutes)).toEqual(['0 min', '45 min', '1 h', '1 h 35 min']);
    expect([0, 5, 61, 2000].map(axisMax)).toEqual([4, 8, 80, 2000]);
});
