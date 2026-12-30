'use client';
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { formatDuration, relativeDay } from '@/shared/dates';
import type { TaskDraft } from '@/shared/types';
import { useNow } from '@/lib/now';
import { parseTask } from '@/lib/parse';
import { useActions, useWorkspace } from '@/lib/workspace';
import { Dot, KIND_LABELS } from './ui';

// One line to add a task. It reads the course, day and length out of what is typed.
export function AddTask({ defaults = {}, placeholder = 'Add a task, like “physics lab report friday 90m”' }: { defaults?: Partial<TaskDraft>; placeholder?: string }) {
    const { courses, courseOf } = useWorkspace();
    const { createTask } = useActions();
    const { today } = useNow();
    const [text, setText] = useState('');
    const parsed = text.trim() ? { ...defaults, ...parseTask(text, { today, courses }) } : null;
    const course = courseOf(parsed?.courseId);

    return (
        <form onSubmit={(event) => { event.preventDefault(); if (!parsed) return; createTask(parsed); setText(''); }}>
            <div className="flex h-10 items-center gap-1 rounded-lg border border-line bg-raised pr-1 focus-within:border-accent pointer-coarse:h-12">
                <Plus size={17} className="mx-2 shrink-0 text-muted" />
                <input value={text} onChange={(event) => setText(event.target.value)} aria-label="Add a task" maxLength={300} placeholder={placeholder}
                    className="h-full min-w-0 flex-1 bg-transparent placeholder:text-faint focus:outline-none pointer-coarse:text-base" />
                {parsed && <button className="btn-main h-7! pointer-coarse:h-9!">Add</button>}
            </div>
            {parsed && (
                <p className="flex flex-wrap items-center gap-x-3 px-2 pt-1.5 text-[13px] text-muted" aria-live="polite">
                    <span>{KIND_LABELS[parsed.kind ?? 'task']}</span>
                    {course && <span className="flex items-center gap-1.5"><Dot course={course} />{course.name}</span>}
                    {parsed.dueDate && <span>Due {relativeDay(parsed.dueDate, today).replace(/^To/, 'to')}</span>}
                    {parsed.minutes && <span>{formatDuration(parsed.minutes)}</span>}
                    {parsed.priority === 'High' && <span className="text-danger">High priority</span>}
                </p>
            )}
        </form>
    );
}
