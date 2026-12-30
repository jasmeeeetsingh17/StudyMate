'use client';
import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { addDays, formatDay, startOfWeek } from '@/shared/dates';
import { useNow } from '@/lib/now';
import { byDue } from '@/lib/plan';
import { useUi } from '@/lib/ui';
import { useWorkspace } from '@/lib/workspace';
import { TaskRow } from '../task-row';
import { TimeGrid } from '../time-grid';
import { KIND_ICONS, courseColor } from '../ui';

export function WeekPage() {
    const space = useWorkspace();
    const { editClass, openTask } = useUi();
    const { today } = useNow();
    const [week, setWeek] = useState(0);
    const [picked, setPicked] = useState<string | null>(null); // phones show one day at a time
    const monday = addDays(startOfWeek(today), week * 7);
    const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
    const single = picked && days.includes(picked) ? picked : days.includes(today) ? today : monday;

    const scheduled = new Set(space.blocks.filter((block) => block.day >= today).map((block) => block.taskId));
    const waiting = space.tasks.filter((task) => !task.completedAt && task.kind !== 'exam' && !scheduled.has(task.id)).sort(byDue);
    const dueOn = (day: string) => space.tasks.filter((task) => task.dueDate === day);
    const dueRow = (day: string) => (
        <div className="mt-1 min-h-5">
            {dueOn(day).slice(0, 3).map((task) => {
                const Icon = KIND_ICONS[task.kind];
                return <button key={task.id} onClick={() => openTask(task.id)} title={`Due: ${task.title}`} className={`flex w-full items-center gap-1 rounded px-1 text-left text-xs leading-5 hover:bg-hover ${task.kind === 'exam' ? 'font-semibold' : ''} ${task.completedAt ? 'text-muted line-through' : ''}`}><Icon size={12} className="shrink-0" style={{ color: courseColor(space.courseOf(task.courseId)) }} /><span className="truncate">{task.title}</span></button>;
            })}
            {dueOn(day).length > 3 && <span className="px-1 text-xs text-muted">{dueOn(day).length - 3} more</span>}
        </div>
    );
    const sameMonth = monday.slice(0, 7) === days[6]!.slice(0, 7);

    return (
        <div className="flex min-h-0 flex-1">
            <div className="flex min-w-0 flex-1 flex-col">
                <header className="flex min-h-16 flex-wrap items-center justify-between gap-2 px-5 py-2">
                    <h1 className="text-xl">{formatDay(monday, { day: 'numeric', ...(!sameMonth && { month: 'long' }) })} to {formatDay(days[6]!, { day: 'numeric', month: 'long' })}</h1>
                    <div className="flex items-center gap-1.5">
                        <button className="btn-soft" onClick={() => editClass({})}><Plus size={15} /> Class</button>
                        <button className="btn-soft" onClick={() => { setWeek(0); setPicked(null); }}>Today</button>
                        <button className="btn-icon" aria-label="Previous week" onClick={() => setWeek(week - 1)}><ChevronLeft size={18} /></button>
                        <button className="btn-icon" aria-label="Next week" onClick={() => setWeek(week + 1)}><ChevronRight size={18} /></button>
                    </div>
                </header>

                <div role="group" aria-label="Day" className="grid grid-cols-7 border-b border-line px-2 pb-2 md:hidden">
                    {days.map((day) => (
                        <button key={day} aria-pressed={day === single} onClick={() => setPicked(day)} aria-label={formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })} className={`mx-auto flex w-11 flex-col items-center rounded-lg py-1.5 ${day === single ? 'bg-ink text-panel' : day === today ? 'text-accent' : ''}`}>
                            <span className="text-xs opacity-75">{formatDay(day, { weekday: 'short' })}</span><span className="text-base font-semibold tabular-nums">{Number(day.slice(8))}</span>
                        </button>
                    ))}
                </div>

                <div className="hidden min-h-0 flex-1 flex-col md:flex"><TimeGrid days={days} above={dueRow} /></div>
                <div className="flex min-h-0 flex-1 flex-col md:hidden"><TimeGrid days={[single]} heading={false} /></div>
            </div>

            <aside className="hidden w-80 shrink-0 flex-col overflow-y-auto border-l border-line p-3 xl:flex">
                <h2 className="px-2 pt-2">Not scheduled</h2>
                <p className="mb-3 px-2 text-[13px] text-muted">{waiting.length ? 'Drag a task onto the week.' : 'Everything has a time.'}</p>
                <ul>{waiting.map((task) => <TaskRow key={task.id} task={task} showCourse={false} />)}</ul>
            </aside>
        </div>
    );
}
