'use client';
import { useState } from 'react';
import { addDays, daysBetween, formatDay, formatDuration, startOfWeek, toDay } from '@/shared/dates';
import type { Course } from '@/shared/types';
import { useNow } from '@/lib/now';
import { currentStreak } from '@/lib/plan';
import { useWorkspace } from '@/lib/workspace';
import { Blank, Dot, Header, Segmented, courseColor } from '../ui';

type Bar = { key: string; label: string; name: string; parts: { course: Course | null; minutes: number }[]; total: number };

export function InsightsPage() {
    const space = useWorkspace();
    const { today } = useNow();
    const [range, setRange] = useState<'week' | 'term'>('week');
    const [active, setActive] = useState<number | null>(null);
    const sessions = space.focus.map((item) => ({ ...item, day: toDay(new Date(item.completedAt)) }));

    const monday = startOfWeek(today);
    const spans = range === 'week'
        ? Array.from({ length: 7 }, (_, i) => { const day = addDays(today, i - 6); return { from: day, to: day, label: formatDay(day, { weekday: 'short' }), name: formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' }) }; })
        : Array.from({ length: 10 }, (_, i) => { const from = addDays(monday, (i - 9) * 7); return { from, to: addDays(from, 6), label: formatDay(from, { day: 'numeric', month: 'short' }), name: `Week of ${formatDay(from, { day: 'numeric', month: 'long' })}` }; });
    const lists: (Course | null)[] = [...space.courses, null];
    const bars: Bar[] = spans.map(({ from, to, label, name }) => {
        const inside = sessions.filter((item) => item.day >= from && item.day <= to);
        const parts = lists.map((course) => ({ course, minutes: inside.filter((item) => item.courseId === (course?.id ?? null)).reduce((sum, item) => sum + item.minutes, 0) })).filter((part) => part.minutes > 0);
        return { key: from, label, name, parts, total: parts.reduce((sum, part) => sum + part.minutes, 0) };
    });

    const goal = range === 'week' ? space.user.dailyGoal : space.user.dailyGoal * 7;
    const step = [30, 60, 120, 240, 300, 600, 1200].find((size) => size * 4 >= Math.max(goal, ...bars.map((bar) => bar.total))) ?? 2400;
    const top = step * Math.max(2, Math.ceil(Math.max(goal, ...bars.map((bar) => bar.total)) / step));
    const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
    const from = spans[0]!.from;
    const total = bars.reduce((sum, bar) => sum + bar.total, 0);
    const length = daysBetween(from, today) + 1;
    const before = sessions.filter((item) => item.day < from && item.day >= addDays(from, -length)).reduce((sum, item) => sum + item.minutes, 0);
    const finished = space.tasks.filter((task) => task.completedAt && toDay(new Date(task.completedAt)) >= from);
    const onTime = finished.filter((task) => task.dueDate);
    const kept = onTime.filter((task) => toDay(new Date(task.completedAt!)) <= task.dueDate!).length;
    const byCourse = lists.map((course) => ({ course, minutes: bars.flatMap((bar) => bar.parts).filter((part) => part.course === course).reduce((sum, part) => sum + part.minutes, 0) })).filter((row) => row.minutes > 0).sort((a, b) => b.minutes - a.minutes);
    const streak = currentStreak(space, today, (time) => toDay(new Date(time)));
    const difference = total - before;
    // Only fair when there is history for the whole period before.
    const comparable = sessions.some((item) => item.day <= addDays(from, -length));

    const figures = [
        ['Studied', formatDuration(total), comparable && before > 0 ? `${formatDuration(Math.abs(difference))} ${difference >= 0 ? 'more' : 'less'} than before` : `goal ${formatDuration(space.user.dailyGoal)} a day`],
        ['Tasks finished', String(finished.length), onTime.length ? `${kept} of ${onTime.length} on time` : 'none had a due date'],
        ['Streak', `${streak} ${streak === 1 ? 'day' : 'days'}`, streak ? 'in a row with study or a finished task' : 'starts with your next session'],
    ];

    return (
        <div className="min-h-0 flex-1 overflow-y-auto">
            <Header title="Insights"><Segmented label="Period" value={range} options={[['week', 'Last 7 days'], ['term', 'Last 10 weeks']]} onChange={(next) => { setRange(next); setActive(null); }} /></Header>
            {space.focus.length === 0 && space.tasks.every((task) => !task.completedAt) ? <Blank title="Nothing to show yet">Finish a focus session or a task and your study time shows up here.</Blank> : (
                <div className="max-w-5xl space-y-10 px-5 pb-12 sm:px-8">
                    <dl className="grid gap-x-10 gap-y-5 sm:grid-cols-3">
                        {figures.map(([label, value, detail]) => <div key={label}><dt className="eyebrow">{label}</dt><dd className="mt-0.5 text-3xl font-semibold tracking-[-0.03em]">{value}</dd><dd className="text-[13px] text-muted">{detail}</dd></div>)}
                    </dl>

                    <section aria-label="Study time">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <h2>Study time by course</h2>
                            <p className="flex items-center gap-2 text-[13px] text-muted"><span className="w-4 border-t border-dashed border-ink" />Goal {formatDuration(goal)}</p>
                        </div>
                        <div className="relative mt-5 mb-8 ml-12 h-60" onPointerLeave={() => setActive(null)}>
                            {ticks.map((tick) => <div key={tick} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${(tick / top) * 100}%` }}><span className="absolute right-full mr-2 -translate-y-1/2 text-xs whitespace-nowrap text-muted tabular-nums">{tick === 0 ? '0' : formatDuration(tick)}</span></div>)}
                            <div className="absolute inset-0 flex">
                                {bars.map((bar, i) => (
                                    <div key={bar.key} role="img" tabIndex={0} aria-label={`${bar.name}: ${formatDuration(bar.total)}${bar.parts.length ? ` (${bar.parts.map((part) => `${part.course?.name ?? 'No course'} ${formatDuration(part.minutes)}`).join(', ')})` : ''}`}
                                        className="relative flex h-full flex-1 flex-col items-center justify-end" onPointerEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}>
                                        <div className={`flex w-full max-w-7 flex-col-reverse gap-0.5 overflow-hidden rounded-t transition-opacity ${active === null || active === i ? '' : 'opacity-45'}`} style={{ height: `${(bar.total / top) * 100}%` }}>
                                            {bar.parts.map((part) => <span key={part.course?.id ?? 0} style={{ flex: part.minutes, background: courseColor(part.course) }} />)}
                                        </div>
                                        <span className="absolute top-full mt-2 text-xs whitespace-nowrap text-muted">{bar.label}</span>
                                    </div>
                                ))}
                            </div>
                            <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-ink" style={{ bottom: `${(goal / top) * 100}%` }} />
                            {active !== null && bars[active] && (
                                <div className="menu pointer-events-none absolute bottom-full mb-1 px-3 py-2 text-[13px]" style={{ left: `${((active + 0.5) / bars.length) * 100}%`, transform: `translateX(-${((active + 0.5) / bars.length) * 100}%)` }}>
                                    <p className="font-medium whitespace-nowrap">{formatDuration(bars[active].total)} <span className="font-normal text-muted">{bars[active].name}</span></p>
                                    {bars[active].parts.map((part) => <p key={part.course?.id ?? 0} className="flex items-center gap-2"><Dot course={part.course} /><span className="flex-1 truncate">{part.course?.name ?? 'No course'}</span><span className="tabular-nums">{formatDuration(part.minutes)}</span></p>)}
                                </div>
                            )}
                        </div>
                        <table className="w-full max-w-lg">
                            <caption className="sr-only">Study time by course</caption>
                            <thead className="sr-only"><tr><th>Course</th><th>Time</th><th>Share</th></tr></thead>
                            <tbody>{byCourse.map(({ course, minutes }) => <tr key={course?.id ?? 0} className="border-t border-line first:border-t-0"><td className="py-2"><span className="flex items-center gap-2.5"><Dot course={course} className="size-2.5" />{course?.name ?? 'No course'}</span></td><td className="text-right tabular-nums">{formatDuration(minutes)}</td><td className="w-16 text-right text-muted tabular-nums">{Math.round((minutes / total) * 100)}%</td></tr>)}</tbody>
                        </table>
                    </section>
                </div>
            )}
        </div>
    );
}
