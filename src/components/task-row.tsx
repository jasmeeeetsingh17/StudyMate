'use client';
import { Check, ListChecks, Play } from 'lucide-react';
import { daysBetween, formatDuration, relativeDay } from '@/shared/dates';
import type { Task } from '@/shared/types';
import { useDrag } from '@/lib/drag';
import { useFocus } from '@/lib/focus';
import { useNow } from '@/lib/now';
import { useUi } from '@/lib/ui';
import { useActions, useWorkspace } from '@/lib/workspace';
import { Dot, KIND_ICONS, courseColor } from './ui';

export function CheckButton({ task, className = '' }: { task: Task; className?: string }) {
    const { updateTask } = useActions();
    const { courseOf } = useWorkspace();
    const done = task.completedAt !== null;
    const color = courseColor(courseOf(task.courseId));
    return (
        <button
            role="checkbox" aria-checked={done} aria-label={`Done: ${task.title}`} onClick={() => updateTask(task.id, { completed: !done })}
            className={`group/check grid size-8 shrink-0 place-items-center rounded-lg pointer-coarse:size-11 ${className}`}
        >
            <span className="grid size-[18px] place-items-center rounded-full border-[1.5px] transition-colors" style={{ borderColor: color, background: done ? color : 'transparent' }}>
                <Check size={12} strokeWidth={3.5} className={done ? 'text-white dark:text-black' : 'opacity-0 transition-opacity group-hover/check:opacity-60'} />
            </span>
        </button>
    );
}

export function TaskRow({ task, showCourse = true, action, planned }: { task: Task; showCourse?: boolean; action?: React.ReactNode; planned?: string }) {
    const { courseOf } = useWorkspace();
    const { openTask } = useUi();
    const { begin } = useDrag();
    const { today } = useNow();
    const focus = useFocus();
    const course = courseOf(task.courseId);
    const Icon = KIND_ICONS[task.kind];
    const done = task.completedAt !== null;
    const late = !done && task.dueDate !== null && task.dueDate < today;
    const soon = !done && task.dueDate !== null && daysBetween(today, task.dueDate) <= 1;

    return (
        <li
            className="group flex items-center gap-1 rounded-lg pr-1.5 hover:bg-hover"
            onPointerDown={(event) => { if (!done) begin(event, { type: 'task', task }, task.title); }}
        >
            <CheckButton task={task} />
            <button className="flex min-h-10 min-w-0 flex-1 items-center gap-x-3 py-1.5 text-left max-sm:flex-wrap pointer-coarse:min-h-12" onClick={() => openTask(task.id)}>
                <span className={`max-w-full min-w-0 truncate ${done ? 'text-muted line-through decoration-line-strong' : ''}`}>
                    {task.priority === 'High' && !done && <span className="mr-1.5 font-semibold text-danger" title="High priority"><span aria-hidden="true">!</span><span className="sr-only">High priority: </span></span>}
                    {task.title}
                </span>
                <span className="flex shrink-0 items-center gap-3 text-[13px] text-muted max-sm:max-w-full max-sm:shrink">
                    {task.kind !== 'task' && <Icon size={14} aria-label={task.kind} className="shrink-0" />}
                    {showCourse && course && <span className="flex min-w-0 items-center gap-1.5"><Dot course={course} /><span className="truncate">{course.name}</span></span>}
                    {task.steps.length > 0 && <span className="flex items-center gap-1 tabular-nums"><ListChecks size={14} />{task.steps.filter((step) => step.done).length}/{task.steps.length}</span>}
                    {planned && <span className="whitespace-nowrap">{planned}</span>}
                </span>
            </button>
            {!done && (
                <button className="btn-icon hidden group-focus-within:inline-flex group-hover:inline-flex" title="Focus on this" aria-label={`Focus on ${task.title}`}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={() => { if (!focus.started) focus.choose(task.id); focus.setOpen(true); }}><Play size={15} /></button>
            )}
            {action}
            <span className="flex shrink-0 items-center gap-3 text-[13px] tabular-nums">
                {task.minutes && <span className="text-muted">{formatDuration(task.minutes)}</span>}
                {(task.dueDate || showCourse) && <span className={`min-w-16 text-right ${late ? 'font-medium text-danger' : soon ? 'font-medium' : 'text-muted'}`} title={task.dueDate ? `Due ${task.dueDate}` : undefined}>{task.dueDate && relativeDay(task.dueDate, today)}</span>}
            </span>
        </li>
    );
}

export const TaskGroup = ({ title, tasks, aside, ...row }: { title: string; tasks: Task[]; aside?: React.ReactNode } & Omit<React.ComponentProps<typeof TaskRow>, 'task'>) => (tasks.length === 0 ? null : (
    <section>
        <div className="flex items-center justify-between px-2 pb-1">
            <h2 className="eyebrow">{title} <span className="font-normal text-faint tabular-nums">{tasks.length}</span></h2>{aside}
        </div>
        <ul>{tasks.map((task) => <TaskRow key={task.id} task={task} {...row} />)}</ul>
    </section>
));
