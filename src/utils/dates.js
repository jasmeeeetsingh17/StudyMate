// Due dates are stored as "YYYY-MM-DD". `new Date("YYYY-MM-DD")` reads that as
// UTC, which can land on the wrong day, so parse it as a local date instead.
const DAY_MS = 24 * 60 * 60 * 1000;

export const parseDueDate = (dueDate) => {
    if (!dueDate) return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dueDate);
    if (!match) return null;
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
};

export const toDayKey = (date) => {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
};

export const addDays = (date, days) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

// Whole days from today: 0 = today, negative = in the past, null = no date.
export const daysUntilDue = (dueDate, now = new Date()) => {
    const due = parseDueDate(dueDate);
    if (!due) return null;
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((due - today) / DAY_MS);
};

export const isOverdue = (task, now = new Date()) => {
    const days = daysUntilDue(task.dueDate, now);
    return !task.completed && days !== null && days < 0;
};

// Soonest first, tasks without a date last.
export const compareDueDates = (a, b) => {
    const dueA = parseDueDate(a.dueDate);
    const dueB = parseDueDate(b.dueDate);
    if (!dueA && !dueB) return 0;
    if (!dueA) return 1;
    if (!dueB) return -1;
    return dueA - dueB;
};

export const formatDueDate = (dueDate, now = new Date()) => {
    const days = daysUntilDue(dueDate, now);
    if (days === null) return null;
    if (days === 0) return 'Due today';
    if (days === 1) return 'Due tomorrow';
    if (days === -1) return 'Due yesterday';
    if (days < 0) return `${Math.abs(days)} days overdue`;
    if (days <= 7) return `Due in ${days} days`;

    const due = parseDueDate(dueDate);
    return due.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: due.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
    });
};
