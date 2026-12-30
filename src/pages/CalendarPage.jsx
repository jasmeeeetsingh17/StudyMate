import { useState } from 'react';
import { useOutletContext } from 'react-router';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { usePlanner } from '../planner';
import { addDays, parseDueDate, toDayKey } from '../utils/dates';
import { TaskSection } from '../components/TaskRow';
import { subjectColor } from '../components/SubjectTag';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const longDate = (date) => date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

export default function CalendarPage() {
    const { tasks, subjectOf } = usePlanner();
    const { openTask } = useOutletContext();
    const today = toDayKey(new Date());
    const [selected, setSelected] = useState(today);
    const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));

    const byDay = Map.groupBy(tasks.filter((task) => task.dueDate), (task) => task.dueDate);
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const lead = (month.getDay() + 6) % 7; // weeks start on Monday
    const cells = Array.from({ length: Math.ceil((lead + daysInMonth) / 7) * 7 }, (_, i) => addDays(month, i - lead));
    const moveMonth = (by) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));
    const selectedTasks = byDay.get(selected) ?? [];

    return (
        <div className="space-y-6">
            <header className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-3xl" aria-live="polite">{month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h1>
                <div className="flex gap-2">
                    <button className="btn-quiet px-3" aria-label="Previous month" onClick={() => moveMonth(-1)}><ChevronLeft size={20} /></button>
                    <button className="btn-quiet" onClick={() => { setSelected(today); const now = new Date(); setMonth(new Date(now.getFullYear(), now.getMonth(), 1)); }}>Today</button>
                    <button className="btn-quiet px-3" aria-label="Next month" onClick={() => moveMonth(1)}><ChevronRight size={20} /></button>
                </div>
            </header>

            <div className="panel overflow-hidden">
                <div className="grid grid-cols-7 border-b border-line text-center text-sm text-muted" aria-hidden="true">
                    {WEEKDAYS.map((day) => <div key={day} className="py-2">{day}</div>)}
                </div>
                <div className="grid grid-cols-7 gap-px bg-line">
                    {cells.map((date) => {
                        const key = toDayKey(date);
                        const due = byDay.get(key) ?? [];
                        const outside = date.getMonth() !== month.getMonth();
                        return (
                            <button
                                key={key}
                                onClick={() => setSelected(key)}
                                aria-pressed={selected === key}
                                aria-label={`${longDate(date)}, ${due.length} ${due.length === 1 ? 'task' : 'tasks'}`}
                                className={`flex min-h-14 min-w-0 flex-col gap-1 p-1.5 text-left -outline-offset-2 sm:min-h-24 ${outside ? 'bg-paper text-muted' : 'bg-surface'} ${selected === key ? 'inset-ring-2 inset-ring-accent' : 'hover:bg-sunken'}`}
                            >
                                <span className={`self-start text-sm tabular-nums ${key === today ? 'marked font-semibold' : 'px-1.5'}`}>{date.getDate()}</span>
                                <span className="flex flex-wrap gap-1 px-0.5 sm:hidden">
                                    {due.slice(0, 4).map((task) => <span key={task.id} className={`size-2 rounded-full ${task.completed ? 'opacity-40' : ''}`} style={{ background: subjectColor(subjectOf(task)) }} />)}
                                </span>
                                <span className="hidden min-w-0 flex-col gap-0.5 self-stretch sm:flex">
                                    {due.slice(0, 2).map((task) => (
                                        <span key={task.id} className={`truncate border-l-3 pl-1.5 text-xs leading-5 ${task.completed ? 'text-muted line-through' : ''}`} style={{ borderColor: subjectColor(subjectOf(task)) }}>{task.title}</span>
                                    ))}
                                    {due.length > 2 && <span className="pl-2 text-xs text-muted">{due.length - 2} more</span>}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>

            <div>
                <TaskSection title={longDate(parseDueDate(selected))} tasks={selectedTasks} />
                {selectedTasks.length === 0 && <h2 className="text-lg">{longDate(parseDueDate(selected))} <span className="font-sans text-base font-normal text-muted">Nothing due</span></h2>}
                <button className="btn-quiet mt-3" onClick={() => openTask({ dueDate: selected })}><Plus size={18} /> Add a task for this day</button>
            </div>
        </div>
    );
}
