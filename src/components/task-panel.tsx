'use client';
import { useState } from 'react';
import { Dialog } from 'radix-ui';
import { CalendarClock, CalendarDays, Clock, Flag, Play, Plus, Tag, Trash2, X } from 'lucide-react';
import { addDays, formatDuration, formatTime, parseTime, relativeDay } from '@/shared/dates';
import { KINDS, PRIORITIES, type Block, type Task } from '@/shared/types';
import { useFocus } from '@/lib/focus';
import { useNow } from '@/lib/now';
import { DEFAULT_MINUTES, findSlot } from '@/lib/plan';
import { useUi } from '@/lib/ui';
import { useActions, useWorkspace } from '@/lib/workspace';
import { CheckButton } from './task-row';
import { DatePick, Dot, KIND_ICONS, KIND_LABELS, Modal, Pick } from './ui';

export const LENGTHS = [15, 30, 45, 60, 90, 120, 180, 240, 360];
export const lengthOptions = (current: number | null) => [
    { value: null, label: 'No estimate' },
    ...[...new Set([...LENGTHS, ...(current ? [current] : [])])].sort((a, b) => a - b).map((value) => ({ value: value as number | null, label: formatDuration(value) })),
];
export const kindOptions = KINDS.map((value) => { const Icon = KIND_ICONS[value]; return { value, label: KIND_LABELS[value], icon: <Icon size={15} className="text-muted" /> }; });
export const useCourseOptions = () => {
    const { courses } = useWorkspace();
    return [{ value: null as number | null, label: 'No course', icon: <Dot course={null} /> }, ...courses.map((course) => ({ value: course.id as number | null, label: course.name, icon: <Dot course={course} /> }))];
};

const VALUE = 'flex h-8 min-w-0 max-w-full items-center gap-2 rounded-lg px-2 text-left hover:bg-hover pointer-coarse:h-11';
const Property = ({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) => (
    <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-center"><span className="flex items-center gap-2 text-muted">{icon}{label}</span>{children}</div>
);

function BlockRow({ block }: { block: Block }) {
    const { moveBlock, deleteBlock } = useActions();
    const { today } = useNow();
    const time = (edge: 'start' | 'end') => (
        <input
            type="time" step={300} aria-label={edge === 'start' ? 'Starts' : 'Ends'} key={block[edge]} defaultValue={formatTime(block[edge])}
            className="h-8 w-22 rounded-lg bg-transparent px-1.5 tabular-nums hover:bg-hover pointer-coarse:h-11 [&::-webkit-calendar-picker-indicator]:hidden"
            onBlur={(event) => {
                const value = parseTime(event.target.value);
                const next = edge === 'start' ? { day: block.day, start: value, end: value + block.end - block.start } : { day: block.day, start: block.start, end: value };
                if (event.target.value && value !== block[edge] && next.start < next.end && next.end <= 1440) moveBlock(block.id, next);
                else event.target.value = formatTime(block[edge]);
            }}
        />
    );
    return (
        <li className="flex items-center gap-1">
            <DatePick value={block.day} today={today} label="Day" className={`${VALUE} flex-1`} onChange={(day) => { if (day) moveBlock(block.id, { day, start: block.start, end: block.end }); }}><span className="truncate">{relativeDay(block.day, today)}</span></DatePick>
            {time('start')}<span className="text-muted">to</span>{time('end')}
            <button className="btn-icon" aria-label="Remove this time" onClick={() => deleteBlock(block.id)}><X size={15} /></button>
        </li>
    );
}

function Panel({ task, onClose }: { task: Task; onClose: () => void }) {
    const space = useWorkspace();
    const { updateTask, deleteTask, createBlock } = useActions();
    const { today, minutes } = useNow();
    const focus = useFocus();
    const [step, setStep] = useState('');
    const save = (changes: Parameters<typeof updateTask>[1]) => updateTask(task.id, changes);
    const course = space.courseOf(task.courseId);
    const Icon = KIND_ICONS[task.kind];
    const blocks = space.blocks.filter((block) => block.taskId === task.id).sort((a, b) => a.day.localeCompare(b.day) || a.start - b.start);
    const spent = space.focus.filter((item) => item.taskId === task.id).reduce((sum, item) => sum + item.minutes, 0);
    const courseOptions = useCourseOptions();

    // Offers the next free gap, looking up to a week ahead.
    const schedule = () => {
        const length = task.minutes ?? DEFAULT_MINUTES;
        for (let ahead = 0; ahead < 7; ahead += 1) {
            const day = addDays(today, ahead);
            const slot = findSlot(space, day, length, ahead === 0 ? minutes : 0);
            if (slot) { createBlock(task.id, { day, ...slot }); return; }
        }
        createBlock(task.id, { day: today, start: space.user.dayStart, end: Math.min(1440, space.user.dayStart + length) });
    };

    return (
        <>
            <div className="flex items-center justify-between border-b border-line px-3 py-2">
                <button className="btn-soft" onClick={() => { if (!focus.started) focus.choose(task.id); onClose(); focus.setOpen(true); }}><Play size={14} /> Focus</button>
                <span className="flex">
                    <button className="btn-icon" aria-label="Delete task" title="Delete" onClick={() => { onClose(); deleteTask(task.id); }}><Trash2 size={16} /></button>
                    <Dialog.Close className="btn-icon" aria-label="Close"><X size={17} /></Dialog.Close>
                </span>
            </div>
            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5">
                <div className="-ml-1.5 flex items-start">
                    <CheckButton task={task} />
                    <textarea
                        aria-label="Title" rows={1} maxLength={200} defaultValue={task.title}
                        className="field-sizing-content mt-0.5 min-w-0 flex-1 resize-none rounded-md bg-transparent px-1 text-lg leading-7 font-semibold tracking-[-0.015em] focus:outline-none"
                        onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); } }}
                        onBlur={(event) => { const title = event.target.value.trim(); if (!title) event.target.value = task.title; else if (title !== task.title) save({ title }); }}
                    />
                </div>
                <div className="space-y-0.5">
                    <Property icon={<Dot course={course} className="mx-[3px] size-2.5" />} label="Course"><Pick label="Course" value={task.courseId} options={courseOptions} onChange={(courseId) => save({ courseId })} className={VALUE}><span className={`truncate ${course ? '' : 'text-muted'}`}>{course?.name ?? 'None'}</span></Pick></Property>
                    <Property icon={<Tag size={15} />} label="Type"><Pick label="Type" value={task.kind} options={kindOptions} onChange={(kind) => save({ kind })} className={VALUE}><Icon size={15} className="text-muted" />{KIND_LABELS[task.kind]}</Pick></Property>
                    <Property icon={<CalendarDays size={15} />} label="Due"><DatePick label="Due date" value={task.dueDate} today={today} onChange={(dueDate) => save({ dueDate })} className={VALUE}><span className={task.dueDate ? '' : 'text-muted'}>{task.dueDate ? relativeDay(task.dueDate, today) : 'No date'}</span></DatePick></Property>
                    <Property icon={<CalendarClock size={15} />} label="Do it on"><DatePick label="Planned day" value={task.plannedFor} today={today} onChange={(plannedFor) => save({ plannedFor })} className={VALUE}><span className={task.plannedFor ? '' : 'text-muted'}>{task.plannedFor ? relativeDay(task.plannedFor, today) : 'Not planned'}</span></DatePick></Property>
                    <Property icon={<Clock size={15} />} label="Estimate">
                        <Pick label="Estimate" value={task.minutes} options={lengthOptions(task.minutes)} onChange={(length) => save({ minutes: length })} className={VALUE}>
                            <span className={task.minutes ? '' : 'text-muted'}>{task.minutes ? formatDuration(task.minutes) : 'None'}</span>{spent > 0 && <span className="text-muted">{formatDuration(spent)} spent</span>}
                        </Pick>
                    </Property>
                    <Property icon={<Flag size={15} />} label="Priority"><Pick label="Priority" value={task.priority} options={PRIORITIES.map((value) => ({ value, label: value }))} onChange={(priority) => save({ priority })} className={VALUE}><span className={task.priority === 'High' ? 'font-medium text-danger' : ''}>{task.priority}</span></Pick></Property>
                </div>

                <section>
                    <div className="flex items-center justify-between"><h3 className="eyebrow">On your calendar</h3><button className="btn-plain -mr-2 h-7! px-2" onClick={schedule}><Plus size={15} /> Find a time</button></div>
                    {blocks.length > 0 ? <ul className="mt-1 -ml-2">{blocks.map((block) => <BlockRow key={block.id} block={block} />)}</ul> : <p className="mt-1 text-muted">Not scheduled yet.</p>}
                </section>

                <section>
                    <h3 className="eyebrow">Steps</h3>
                    <ul className="mt-1">
                        {task.steps.map((item, index) => {
                            const change = (next: Partial<typeof item>) => save({ steps: task.steps.map((other, i) => (i === index ? { ...other, ...next } : other)) });
                            return (
                                <li key={`${index}-${item.title}`} className="group flex items-center gap-2.5">
                                    <input type="checkbox" className="size-4 shrink-0 accent-ink" aria-label={`Done: ${item.title}`} checked={item.done} onChange={(event) => change({ done: event.target.checked })} />
                                    <input aria-label={`Step ${index + 1}`} defaultValue={item.title} maxLength={200} className={`h-8 min-w-0 flex-1 bg-transparent focus:outline-none pointer-coarse:h-11 ${item.done ? 'text-muted line-through' : ''}`}
                                        onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
                                        onBlur={(event) => { const title = event.target.value.trim(); if (!title) save({ steps: task.steps.filter((_, i) => i !== index) }); else if (title !== item.title) change({ title }); }} />
                                    <button className="btn-icon opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100" aria-label={`Remove ${item.title}`} onClick={() => save({ steps: task.steps.filter((_, i) => i !== index) })}><X size={14} /></button>
                                </li>
                            );
                        })}
                    </ul>
                    <form className="flex items-center gap-2.5" onSubmit={(event) => { event.preventDefault(); if (!step.trim()) return; save({ steps: [...task.steps, { title: step.trim(), done: false }] }); setStep(''); }}>
                        <Plus size={16} className="shrink-0 text-muted" />
                        <input value={step} onChange={(event) => setStep(event.target.value)} maxLength={200} aria-label="Add a step" placeholder="Add a step" className="h-8 min-w-0 flex-1 bg-transparent placeholder:text-faint focus:outline-none pointer-coarse:h-11" />
                    </form>
                </section>

                <section>
                    <h3 className="eyebrow">Notes</h3>
                    <textarea defaultValue={task.notes} maxLength={5000} aria-label="Notes" placeholder="Anything to remember" className="mt-1 field-sizing-content min-h-20 w-full resize-none bg-transparent leading-6 placeholder:text-faint focus:outline-none"
                        onBlur={(event) => { if (event.target.value !== task.notes) save({ notes: event.target.value }); }} />
                </section>
            </div>
        </>
    );
}

export function TaskPanel() {
    const { taskId, openTask } = useUi();
    const { tasks } = useWorkspace();
    const { realId } = useActions();
    const task = taskId === null ? null : tasks.find((item) => item.id === realId(taskId));
    if (!task) return null;
    // Text still being typed is saved when it loses focus, so leave the field before closing.
    const close = () => { (document.activeElement as HTMLElement | null)?.blur(); openTask(null); };
    return <Modal key={taskId} title={task.title} hideTitle side onClose={close}><Panel task={task} onClose={close} /></Modal>;
}
