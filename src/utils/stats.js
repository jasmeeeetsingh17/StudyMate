import { addDays, toDayKey } from './dates';

const dayOf = (timestamp) => toDayKey(new Date(timestamp));

export const formatMinutes = (minutes) => {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    if (!hours) return `${rest} min`;
    return rest ? `${hours} h ${rest} min` : `${hours} h`;
};

export const focusMinutesOn = (focus, day) =>
    focus.reduce((sum, session) => (dayOf(session.completedAt) === day ? sum + session.minutes : sum), 0);

// One entry per day, oldest first, ending today.
export const dailyTotals = ({ tasks, focus }, days, now = new Date()) => {
    const totals = new Map();
    for (let i = days - 1; i >= 0; i -= 1) {
        const date = addDays(now, -i);
        totals.set(toDayKey(date), { date, minutes: 0, done: 0 });
    }
    focus.forEach((session) => {
        const day = totals.get(dayOf(session.completedAt));
        if (day) day.minutes += session.minutes;
    });
    tasks.forEach((task) => {
        const day = task.completedAt && totals.get(dayOf(task.completedAt));
        if (day) day.done += 1;
    });
    return [...totals.values()];
};

// Days in a row with a finished task or focus session. Today only adds to the
// streak, so it is not shown as broken before the day is over.
export const currentStreak = ({ tasks, focus }, now = new Date()) => {
    const active = new Set([...tasks, ...focus].filter((x) => x.completedAt).map((x) => dayOf(x.completedAt)));
    let day = active.has(toDayKey(now)) ? now : addDays(now, -1);
    let streak = 0;
    while (active.has(toDayKey(day))) {
        streak += 1;
        day = addDays(day, -1);
    }
    return streak;
};

export const subjectTotals = ({ tasks, focus, subjects }, days, now = new Date()) => {
    const from = toDayKey(addDays(now, 1 - days));
    const inRange = (item) => item.completedAt && dayOf(item.completedAt) >= from;
    return [...subjects, { id: null, name: 'No subject', color: null }]
        .map((subject) => ({
            ...subject,
            minutes: focus.filter((s) => s.subjectId === subject.id && inRange(s)).reduce((sum, s) => sum + s.minutes, 0),
            done: tasks.filter((t) => t.subjectId === subject.id && inRange(t)).length,
        }))
        .filter((subject) => subject.minutes || subject.done)
        .sort((a, b) => b.minutes - a.minutes || b.done - a.done);
};

// Rounds the top of a chart axis up to a number that splits into clean ticks.
export const axisMax = (value) => {
    const steps = [4, 8, 20, 40, 60, 80, 120, 160, 240, 320, 480, 720, 1000, 1440];
    return steps.find((step) => step >= value) ?? Math.ceil(value / 400) * 400;
};
