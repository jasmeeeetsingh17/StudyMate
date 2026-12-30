import { useState } from 'react';
import { useOutletContext } from 'react-router';
import { Check, Flag, ListChecks } from 'lucide-react';
import { usePlanner } from '../planner';
import { formatDueDate, isOverdue } from '../utils/dates';
import SubjectTag from './SubjectTag';

export default function TaskRow({ task, selection }) {
    const { subjectOf, setCompleted } = usePlanner();
    const { openTask } = useOutletContext();
    const [justDone, setJustDone] = useState(false);
    const stepsDone = task.steps.filter((step) => step.done).length;

    const toggle = () => {
        setJustDone(!task.completed);
        setCompleted([task.id], !task.completed);
    };

    return (
        <li className="flex items-start gap-1 px-2 py-1.5 sm:px-3">
            {selection && (
                <label className="grid size-11 shrink-0 cursor-pointer place-items-center">
                    <input
                        type="checkbox"
                        className="size-4.5 accent-(--accent)"
                        aria-label={`Select ${task.title}`}
                        checked={selection.has(task.id)}
                        onChange={() => selection.toggle(task.id)}
                    />
                </label>
            )}
            <button
                role="checkbox"
                aria-checked={task.completed}
                aria-label={`Done: ${task.title}`}
                onClick={toggle}
                className="group grid size-11 shrink-0 place-items-center"
            >
                <span className={`grid size-6 place-items-center rounded-full border-2 transition-colors ${task.completed
                    ? 'border-accent bg-accent text-on-accent'
                    : 'border-muted text-transparent group-hover:border-accent group-hover:text-accent'}`}
                >
                    <Check size={14} strokeWidth={3} />
                </span>
            </button>
            <button onClick={() => openTask(task)} className="min-w-0 flex-1 rounded-lg px-2 py-1.5 text-left hover:bg-sunken">
                <span className={`font-medium [overflow-wrap:anywhere] ${task.completed ? `marked-done ${justDone ? 'sweep' : ''}` : ''}`}>
                    {task.title}
                </span>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
                    <SubjectTag subject={subjectOf(task)} />
                    {task.dueDate && !task.completed && (
                        <span className={isOverdue(task) ? 'font-medium text-danger' : ''}>{formatDueDate(task.dueDate)}</span>
                    )}
                    {task.priority !== 'Medium' && !task.completed && (
                        <span className="inline-flex items-center gap-1">
                            <Flag size={13} fill={task.priority === 'High' ? 'currentColor' : 'none'} /> {task.priority}
                        </span>
                    )}
                    {task.steps.length > 0 && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                            <ListChecks size={14} /> {stepsDone} of {task.steps.length}
                        </span>
                    )}
                </span>
            </button>
        </li>
    );
}

export function TaskSection({ title, tasks, selection, tone }) {
    if (tasks.length === 0) return null;
    return (
        <section>
            <h2 className={`mb-2 text-lg ${tone === 'danger' ? 'text-danger' : ''}`}>
                {title} <span className="font-sans text-sm font-normal text-muted tabular-nums">{tasks.length}</span>
            </h2>
            <ul className="panel divide-y divide-line">
                {tasks.map((task) => <TaskRow key={task.id} task={task} selection={selection} />)}
            </ul>
        </section>
    );
}
