'use client';
import { useEffect, useRef } from 'react';
import { formatDay, formatTime } from '@/shared/dates';
import type { Block } from '@/shared/types';
import { useDrag } from '@/lib/drag';
import { useNow } from '@/lib/now';
import { classesOn, withLanes } from '@/lib/plan';
import { useUi } from '@/lib/ui';
import { useWorkspace } from '@/lib/workspace';
import { courseColor } from './ui';

const SCALE = 1; // px per minute

type Item = { key: string; start: number; end: number; title: string; detail: string; color: string; block?: Block; done?: boolean; classId?: number };

// `above` adds a row under the day names that stays in line with the columns.
export function TimeGrid({ days, heading = true, above }: { days: string[]; heading?: boolean; above?: (day: string) => React.ReactNode }) {
    const space = useWorkspace();
    const { today, minutes: now } = useNow();
    const { drag, begin } = useDrag();
    const { openTask, compose, editClass } = useUi();
    const scroller = useRef<HTMLDivElement>(null);

    // The student's day, stretched when something falls outside it.
    const shown = [...days.flatMap((day) => classesOn(space, day)), ...space.blocks.filter((block) => days.includes(block.day))];
    const from = Math.floor(Math.min(space.user.dayStart, ...shown.map((item) => item.start)) / 60) * 60;
    const to = Math.ceil(Math.max(space.user.dayEnd, ...shown.map((item) => item.end)) / 60) * 60;
    const hours = Array.from({ length: (to - from) / 60 + 1 }, (_, i) => from + i * 60);
    const top = (minutes: number) => (minutes - from) * SCALE;

    const key = days.join();
    useEffect(() => {
        // Opens at the current hour, or at the start of the day when today isn't shown.
        const visible = key.split(',').includes(today);
        scroller.current?.scrollTo?.({ top: visible ? Math.max(0, now - from - 90) * SCALE : 0 });
        // eslint-disable-next-line react-hooks/exhaustive-deps -- only when other days are shown, not every minute
    }, [key]);

    const itemsOn = (day: string): Item[] => [
        ...classesOn(space, day).map((lesson) => {
            const course = space.courseOf(lesson.courseId);
            return { key: `c${lesson.id}`, start: lesson.start, end: lesson.end, title: course?.name ?? 'Class', detail: lesson.place, color: courseColor(course), classId: lesson.id };
        }),
        ...space.blocks.filter((block) => block.day === day).flatMap((block) => {
            const task = space.tasks.find((item) => item.id === block.taskId);
            return task ? [{ key: `b${block.id}`, start: block.start, end: block.end, title: task.title, detail: '', color: courseColor(space.courseOf(task.courseId)), block, done: task.completedAt !== null }] : [];
        }),
    ];

    const slot = drag?.slot;
    const dragged = drag && drag.source.type !== 'task' ? drag.source.block.id : null;
    const draggedTask = drag && (drag.source.type === 'task' ? drag.source.task : space.tasks.find((task) => drag.source.type !== 'task' && task.id === drag.source.block.taskId));

    return (
        <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {heading && (
                <div className="sticky top-0 z-30 flex border-b border-line bg-panel">
                    <div className="flex w-14 shrink-0 items-end justify-end pr-2.5 pb-1.5 text-xs text-muted">{above && 'Due'}</div>
                    <div className="grid min-w-0 flex-1" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
                        {days.map((day) => (
                            <div key={day} className="min-w-0 border-l border-line px-1 pt-2 pb-1 first:border-l-0">
                                <p className={`flex items-baseline gap-1.5 px-1 ${day === today ? 'text-accent' : ''}`}>
                                    <span className={`text-[13px] ${day === today ? '' : 'text-muted'}`}>{formatDay(day, { weekday: 'short' })}</span>
                                    <span className="text-base font-semibold tabular-nums">{Number(day.slice(8))}</span>
                                </p>
                                {above?.(day)}
                            </div>
                        ))}
                    </div>
                </div>
            )}
            <div className="flex pt-3 pb-6">
                <div className="relative w-14 shrink-0" style={{ height: top(to) }} aria-hidden="true">
                    {hours.map((hour) => <span key={hour} className="absolute right-2.5 -translate-y-1/2 text-xs text-muted tabular-nums" style={{ top: top(hour) }}>{formatTime(hour)}</span>)}
                </div>
                <div className="relative grid min-w-0 flex-1" style={{ height: top(to), gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
                    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                        {hours.map((hour) => <span key={hour} className="absolute inset-x-0 border-t border-line" style={{ top: top(hour) }} />)}
                    </div>
                    {days.map((day) => (
                        <div
                            key={day} role="group" aria-label={formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}
                            data-day={day} data-from={from} data-to={to} data-scale={SCALE}
                            className="relative border-l border-line first:border-l-0"
                            onClick={(event) => {
                                if (event.target !== event.currentTarget) return;
                                const start = Math.min(to - 30, Math.floor((from + (event.clientY - event.currentTarget.getBoundingClientRect().top) / SCALE) / 30) * 30);
                                compose({ draft: { plannedFor: day, minutes: 60 }, block: { day, start, end: Math.min(to, start + 60) } });
                            }}
                        >
                            {withLanes(itemsOn(day)).map((item) => {
                                const height = (item.end - item.start) * SCALE;
                                const lesson = item.classId !== undefined;
                                return (
                                    <div
                                        key={item.key} className={`absolute z-10 p-px pr-1 ${item.block && item.block.id === dragged ? 'opacity-35' : ''}`}
                                        style={{ top: top(item.start), height, left: `${(item.lane / item.lanes) * 100}%`, width: `${100 / item.lanes}%` }}
                                        onPointerDown={(event) => { if (item.block) begin(event, { type: 'move', block: item.block }, item.title); }}
                                    >
                                        <button
                                            onClick={() => { if (item.block) openTask(item.block.taskId); else editClass(space.classes.find((entry) => entry.id === item.classId) ?? null); }}
                                            aria-label={`${item.title}, ${formatTime(item.start)} to ${formatTime(item.end)}${lesson ? ', class' : ''}`}
                                            className={`flex size-full flex-col items-stretch justify-start overflow-hidden rounded-md px-2 text-left text-[13px] leading-[18px] ${height >= 30 ? (days.length > 1 ? 'py-0.5' : 'py-1') : ''} ${lesson ? '' : 'border-l-3 shadow-xs'} ${item.done ? 'opacity-55' : ''}`}
                                            style={lesson
                                                ? { background: `color-mix(in oklab, ${item.color} 7%, var(--panel))`, boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${item.color} 28%, var(--panel))` }
                                                : { borderColor: item.color, background: `color-mix(in oklab, ${item.color} 20%, var(--panel))` }}
                                        >
                                            <span className={`font-medium ${height >= 80 ? 'line-clamp-2' : 'truncate'} ${item.done ? 'line-through' : ''}`}>{item.title}</span>
                                            {height >= 44 && <span className="truncate text-xs text-ink/75 tabular-nums">{formatTime(item.start)}{days.length === 1 && ` to ${formatTime(item.end)}`}{days.length === 1 && item.detail && height < 64 && `, ${item.detail}`}</span>}
                                            {(height >= 64 || (days.length > 1 && height >= 58)) && item.detail && <span className="truncate text-xs text-ink/75">{item.detail}</span>}
                                        </button>
                                        {item.block && (
                                            <span className="absolute inset-x-2 bottom-0 h-2 cursor-ns-resize touch-none" onPointerDown={(event) => begin(event, { type: 'resize', block: item.block! }, item.title)} />
                                        )}
                                    </div>
                                );
                            })}
                            {slot?.day === day && (
                                <div className="pointer-events-none absolute inset-x-0 z-20 p-px pr-1" style={{ top: top(slot.start), height: (slot.end - slot.start) * SCALE }}>
                                    <div className="size-full overflow-hidden rounded-md border-2 border-accent bg-accent/15 px-2 text-[13px] leading-[18px]">
                                        <span className="font-medium tabular-nums">{formatTime(slot.start)} to {formatTime(slot.end)}</span>
                                        <span className="block truncate">{draggedTask?.title}</span>
                                    </div>
                                </div>
                            )}
                            {day === today && now >= from && now <= to && (
                                <div className="pointer-events-none absolute inset-x-0 z-20 -translate-y-1/2 border-t-2 border-accent" style={{ top: top(now) }}>
                                    <span className="absolute -top-[5px] -left-1 size-2 rounded-full bg-accent" />
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
