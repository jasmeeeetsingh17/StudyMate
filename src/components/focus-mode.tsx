'use client';
import { Dialog } from 'radix-ui';
import { Check, ChevronDown, Minimize2, Pause, Play, RotateCcw } from 'lucide-react';
import { formatClock, useFocus } from '@/lib/focus';
import { useNow } from '@/lib/now';
import { byDue, plannedOn } from '@/lib/plan';
import { useActions, useWorkspace } from '@/lib/workspace';
import { Dot, Pick, Segmented, courseColor } from './ui';

export function FocusMode() {
    const focus = useFocus();
    const space = useWorkspace();
    const { updateTask } = useActions();
    const { today } = useNow();
    const task = space.tasks.find((item) => item.id === focus.taskId);
    const planned = new Set(plannedOn(space, today, today).map((item) => item.id));
    const open = space.tasks.filter((item) => !item.completedAt && item.kind !== 'exam').sort((a, b) => Number(planned.has(b.id)) - Number(planned.has(a.id)) || byDue(a, b));
    const course = space.courseOf(task?.courseId);
    const done = 1 - focus.remaining / (focus.minutes * 60_000);

    return (
        <Dialog.Root open={focus.open} onOpenChange={focus.setOpen}>
            <Dialog.Portal>
                <Dialog.Content aria-describedby={undefined} className="animate-fade fixed inset-0 z-50 flex flex-col overflow-y-auto bg-panel">
                    <Dialog.Title className="sr-only">Focus</Dialog.Title>
                    <div className="flex justify-end p-3"><Dialog.Close className="btn-plain"><Minimize2 size={16} /> {focus.started ? 'Minimise' : 'Close'}</Dialog.Close></div>
                    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-8 px-5 pb-20 text-center">
                        {focus.onBreak ? <h2 className="text-2xl">Take a break</h2> : (
                            <Pick label="Working on" value={focus.taskId} onChange={focus.choose} className="flex max-w-full items-center gap-2.5 rounded-xl px-4 py-2 text-2xl font-semibold tracking-[-0.02em] hover:bg-hover"
                                options={[{ value: null as number | null, label: 'Nothing specific' }, ...open.map((item) => ({ value: item.id as number | null, label: item.title, icon: <Dot course={space.courseOf(item.courseId)} /> }))]}>
                                {course && <Dot course={course} className="size-3" />}<span className="min-w-0 text-balance [overflow-wrap:anywhere]">{task?.title ?? 'What are you working on?'}</span><ChevronDown size={18} className="shrink-0 text-muted" />
                            </Pick>
                        )}
                        <p role="timer" className="text-[clamp(5.5rem,24vw,11rem)] leading-none font-medium tracking-[-0.06em] tabular-nums">{formatClock(focus.remaining)}</p>
                        <div className="h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-hover"><div className="h-full rounded-full transition-[width] duration-300" style={{ width: `${done * 100}%`, background: course ? courseColor(course) : 'var(--ink)' }} /></div>
                        {!focus.started && !focus.onBreak && <Segmented label="Length" value={focus.minutes} options={[[25, '25 min'], [50, '50 min'], [90, '90 min']]} onChange={focus.setMinutes} />}
                        <div className="flex flex-wrap justify-center gap-2">
                            {focus.running
                                ? <button className="btn-main h-11! px-6 text-base" onClick={focus.pause}><Pause size={17} /> Pause</button>
                                : <button className="btn-main h-11! px-6 text-base" onClick={focus.start}><Play size={17} /> {focus.started ? 'Resume' : focus.onBreak ? 'Start break' : 'Start'}</button>}
                            {focus.started && !focus.onBreak && focus.elapsed >= 1 && <button className="btn-soft h-11! px-5" onClick={focus.finish}><Check size={17} /> Log {focus.elapsed} min</button>}
                            {(focus.started || focus.onBreak) && <button className="btn-plain h-11! px-4" onClick={focus.reset}><RotateCcw size={16} /> {focus.onBreak ? 'Skip break' : 'Reset'}</button>}
                        </div>
                        {task && !focus.onBreak && task.steps.length > 0 && (
                            <ul className="w-full max-w-sm text-left">
                                {task.steps.map((step, index) => (
                                    <li key={`${index}-${step.title}`}><label className="flex min-h-9 cursor-pointer items-center gap-3"><input type="checkbox" className="size-4 accent-ink" checked={step.done} onChange={(event) => updateTask(task.id, { steps: task.steps.map((other, i) => (i === index ? { ...other, done: event.target.checked } : other)) })} /><span className={step.done ? 'text-muted line-through' : ''}>{step.title}</span></label></li>
                                ))}
                            </ul>
                        )}
                        {task && !task.completedAt && !focus.onBreak && <button className="btn-plain" onClick={() => updateTask(task.id, { completed: true })}><Check size={16} /> Mark task done</button>}
                    </div>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
