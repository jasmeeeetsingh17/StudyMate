// Days are "YYYY-MM-DD" in the student's own time. Never parse them with `new Date(text)`, which reads them as UTC.
export const toDay = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const fromDay = (day: string) => {
    const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
    return new Date(year, month - 1, date);
};

export const addDays = (day: string, days: number) => {
    const date = fromDay(day);
    date.setDate(date.getDate() + days);
    return toDay(date);
};

export const daysBetween = (from: string, to: string) => Math.round((fromDay(to).getTime() - fromDay(from).getTime()) / 86_400_000);

export const weekdayOf = (day: string) => (fromDay(day).getDay() + 6) % 7; // Monday is 0
export const startOfWeek = (day: string) => addDays(day, -weekdayOf(day));

export const formatDay = (day: string, options: Intl.DateTimeFormatOptions) => fromDay(day).toLocaleDateString('en-GB', options);

export const formatTime = (minutes: number) => `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
export const parseTime = (text: string) => {
    const [hours = 0, minutes = 0] = text.split(':').map(Number);
    return hours * 60 + minutes;
};

export const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    if (!hours) return `${rest}m`;
    return rest ? `${hours}h ${rest}m` : `${hours}h`;
};

export const relativeDay = (day: string, today: string) => {
    const days = daysBetween(today, day);
    if (days === 0) return 'Today';
    if (days === 1) return 'Tomorrow';
    if (days === -1) return 'Yesterday';
    if (days > 1 && days < 7) return formatDay(day, { weekday: 'long' });
    return formatDay(day, { day: 'numeric', month: 'short', ...(day.slice(0, 4) !== today.slice(0, 4) && Math.abs(days) > 180 && { year: 'numeric' }) });
};
