'use client';
import { useState } from 'react';
import Link from 'next/link';
import { CalendarPlus, ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, daysBetween, formatDay, formatDuration, relativeDay } from '@/shared/dates';
import { useNow } from '@/lib/now';
import { byDue, dayLoad, plannedOn, suggestionsFor, upcomingExams } from '@/lib/plan';
import { useUi } from '@/lib/ui';
import { useActions, useWorkspace } from '@/lib/workspace';
import { AddTask } from '../add-task';
import { TaskGroup, TaskRow } from '../task-row';
import { TimeGrid } from '../time-grid';
import { Dot, Header } from '../ui';

export function TodayPage() {
    const space = useWorkspace();
    const { updateTask } = useActions();
    const { openTask, editCourse, editClass } = useUi();
    const { today } = useNow();
    const [ahead, setAhead] = useState(0);
    const day = addDays(today, ahead);

    const planned = plannedOn(space, day, today);
    const firstBlock = (id: number) => Math.min(...space.blocks.filter((block) => block.taskId === id && block.day === day).map((block) => block.start));
    const todo = planned.filter((task) => !task.completedAt).sort((a, b) => {
        const [first, second] = [firstBlock(a.id), firstBlock(b.id)];
        return first === second ? byDue(a, b) : first - second;
    });
    const done = planned.filter((task) => task.completedAt);
    const suggestions = suggestionsFor(space, day, today).slice(0, 6);
    const exams = upcomingExams(space, today).slice(0, 3);
    const load = dayLoad(space, day, today);
    const isNew = space.courses.length === 0 && space.tasks.length === 0;

    return (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto xl:flex-row xl:overflow-hidden">
            <div className="min-w-0 flex-1 xl:overflow-y-auto">
                <div className="mx-auto w-full max-w-3xl">
                <Header title={relativeDay(day, today)} detail={formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}>
                    {ahead !== 0 && <button className="btn-plain" onClick={() => setAhead(0)}>Back to today</button>}
                    <button className="btn-icon" aria-label="Previous day" onClick={() => setAhead(ahead - 1)}><ChevronLeft size={18} /></button>
                    <button className="btn-icon" aria-label="Next day" onClick={() => setAhead(ahead + 1)}><ChevronRight size={18} /></button>
                </Header>

                <div className="space-y-7 px-3 pt-2 pb-12 sm:px-6">
                    <section aria-label="Workload" className="px-2">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-[13px]">
                            <p className={load.over ? 'font-medium text-danger' : ''}>{load.planned ? `${formatDuration(load.planned)} of study planned` : 'No study planned yet'}{load.over && `, more than the ${formatDuration(load.free)} you have free`}</p>
                            <p className="text-muted">{[load.done > 0 && `${formatDuration(load.done)} done`, load.lessons > 0 && `${formatDuration(load.lessons)} of classes`].filter(Boolean).join(', ')}</p>
                        </div>
                        <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-hover" aria-hidden="true">
                            <span className="bg-ink transition-[width] duration-300" style={{ width: `${Math.min(100, (load.done / Math.max(1, load.free)) * 100)}%` }} />
                            <span className={`transition-[width] duration-300 ${load.over ? 'bg-danger' : 'bg-ink/25'}`} style={{ width: `${Math.min(100, ((load.planned - load.done) / Math.max(1, load.free)) * 100)}%` }} />
                        </div>
                    </section>

                    <div className="px-1"><AddTask key={day} defaults={{ plannedFor: day }} /></div>

                    {isNew && (
                        <section className="mx-2 rounded-xl border border-line p-5">
                            <h2 className="text-base">Set up in two minutes</h2>
                            <ol className="mt-3 space-y-3">
                                <li className="flex flex-wrap items-center justify-between gap-2"><span>Add your courses. Each gets a colour you’ll see everywhere.</span><button className="btn-main" onClick={() => editCourse('new')}>Add a course</button></li>
                                <li className="flex flex-wrap items-center justify-between gap-2"><span>Add your class times, so you can see when you’re free.</span><button className="btn-soft" onClick={() => editClass({})}>Add a class</button></li>
                            </ol>
                        </section>
                    )}

                    {todo.length > 0 ? <TaskGroup title="To do" tasks={todo} /> : !isNew && <p className="px-2 text-muted">{done.length ? 'Everything planned is done.' : 'Nothing planned. Add a task, or pick from what’s coming up.'}</p>}

                    {suggestions.length > 0 && (
                        <section>
                            <h2 className="eyebrow px-2 pb-1">Due soon and not planned</h2>
                            <ul>{suggestions.map((task) => (
                                <TaskRow key={task.id} task={task} action={(
                                    <button className="btn-icon" title={`Plan for ${relativeDay(day, today).toLowerCase()}`} aria-label={`Plan ${task.title} for ${relativeDay(day, today).toLowerCase()}`} onPointerDown={(event) => event.stopPropagation()} onClick={() => updateTask(task.id, { plannedFor: day })}><CalendarPlus size={16} /></button>
                                )} />
                            ))}</ul>
                        </section>
                    )}

                    {exams.length > 0 && (
                        <section>
                            <h2 className="eyebrow px-2 pb-2">Exams</h2>
                            <ul className="grid gap-2 px-2 sm:grid-cols-3">
                                {exams.map((exam) => {
                                    const days = daysBetween(today, exam.dueDate!);
                                    return (
                                        <li key={exam.id}><button className="flex w-full items-center gap-3 rounded-xl border border-line px-3 py-2.5 text-left hover:border-line-strong" onClick={() => openTask(exam.id)}>
                                            <span className="text-2xl leading-none font-semibold tracking-tight tabular-nums">{days}</span>
                                            <span className="min-w-0"><span className="block truncate font-medium">{exam.title}</span><span className="flex items-center gap-1.5 text-[13px] text-muted"><Dot course={space.courseOf(exam.courseId)} />{days === 0 ? 'today' : days === 1 ? 'day left' : 'days left'}</span></span>
                                        </button></li>
                                    );
                                })}
                            </ul>
                        </section>
                    )}
                    <TaskGroup title="Done" tasks={done} />
                </div>
                </div>
            </div>
            <section aria-label="Schedule" className="flex min-h-120 shrink-0 flex-col border-t border-line xl:min-h-0 xl:w-88 xl:border-t-0 xl:border-l">
                <div className="flex h-14 shrink-0 items-center justify-between px-4"><h2>Schedule</h2><Link href="/week" className="btn-plain">Week</Link></div>
                <TimeGrid days={[day]} heading={false} />
            </section>
        </div>
    );
}
