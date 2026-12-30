// Reads what a student types: "physics lab report friday 90m !high".
import { addDays, fromDay, toDay, weekdayOf } from '@/shared/dates';
import type { Course, Kind, TaskDraft } from '@/shared/types';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const KIND_WORDS: [RegExp, Kind][] = [
    [/\b(exam|midterm|final|quiz|test)\b/i, 'exam'],
    [/\b(read|reading|chapter)\b/i, 'reading'],
    [/\b(assignment|essay|report|problem set|homework|coursework)\b/i, 'assignment'],
];
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const word = (pattern: string) => new RegExp(`(?:^|\\s)(?:${pattern})(?=\\s|$)`, 'i');

export const parseTask = (text: string, { today, courses }: { today: string; courses: Course[] }): TaskDraft => {
    let rest = ` ${text.trim()} `;
    const take = (pattern: string) => {
        const match = word(pattern).exec(rest);
        if (match) rest = rest.replace(match[0], ' ');
        return match;
    };

    const priority = take('!(high|low)|(urgent)');
    const length = take('(?:for\\s+)?(\\d{1,3})\\s*(m|min|mins|minutes|h|hr|hrs|hour|hours)');
    const minutes = length ? Number(length[1]) * (length[2]!.toLowerCase().startsWith('m') ? 1 : 60) : null;

    let dueDate: string | null = null;
    const date = take(`(?:due\\s+|by\\s+|on\\s+)?(?:(today)|(tomorrow|tmrw)|(?:next\\s+)?(${DAYS.join('|')})|in\\s+(\\d{1,3})\\s+days?|(\\d{4}-\\d{2}-\\d{2}))`);
    if (date?.[1]) dueDate = today;
    else if (date?.[2]) dueDate = addDays(today, 1);
    // Always the next one, so "friday" typed on a Friday means a week away.
    else if (date?.[3]) dueDate = addDays(today, ((DAYS.indexOf(date[3].toLowerCase()) - weekdayOf(today) + 7) % 7) || 7);
    else if (date?.[4]) dueDate = addDays(today, Number(date[4]));
    else if (date?.[5]) dueDate = toDay(fromDay(date[5])) === date[5] ? date[5] : null;

    // Longest names first, so "Physics Lab" wins over "Physics".
    const names = courses.flatMap((course) => [{ course, name: course.name }, ...(course.code ? [{ course, name: course.code }] : [])]).sort((a, b) => b.name.length - a.name.length);
    const found = names.find(({ name }) => word(`#?${escape(name)}:?`).test(rest));
    if (found) {
        // Only dropped from the front: "physics lab report", but not "essay on physics".
        const leading = new RegExp(`^\\s*#?${escape(found.name)}:?\\s+(?=\\S)|\\s#${escape(found.name)}(?=\\s)`, 'i');
        rest = rest.replace(leading, ' ');
    }

    const title = rest.replace(/\s+/g, ' ').trim() || text.trim();
    return {
        title: (title.charAt(0).toUpperCase() + title.slice(1)).slice(0, 200),
        kind: KIND_WORDS.find(([pattern]) => pattern.test(title))?.[1] ?? 'task',
        ...(found && { courseId: found.course.id }),
        ...(dueDate && { dueDate }),
        ...(minutes && minutes >= 5 && minutes <= 600 && { minutes }),
        ...(priority && { priority: priority[1]?.toLowerCase() === 'low' ? 'Low' as const : 'High' as const }),
    };
};
