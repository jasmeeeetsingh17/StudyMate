'use client';
import { useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { daysBetween } from '@/shared/dates';
import { type Kind, type Task } from '@/shared/types';
import { useNow } from '@/lib/now';
import { byDue } from '@/lib/plan';
import { useWorkspace } from '@/lib/workspace';
import { AddTask } from '../add-task';
import { TaskGroup } from '../task-row';
import { Blank, Dot, Header, KIND_LABELS, Pick, Segmented } from '../ui';
import { kindOptions } from '../task-panel';

type Grouping = 'due' | 'course';

export const groupByDue = (tasks: Task[], today: string) => {
    const groups: Record<string, Task[]> = { Overdue: [], Today: [], 'Next 7 days': [], Later: [], 'No date': [] };
    tasks.forEach((task) => {
        const days = task.dueDate ? daysBetween(today, task.dueDate) : null;
        const name = days === null ? 'No date' : days < 0 ? 'Overdue' : days === 0 ? 'Today' : days <= 7 ? 'Next 7 days' : 'Later';
        groups[name]!.push(task);
    });
    return Object.entries(groups);
};

export function TasksPage() {
    const { tasks, courses, courseOf } = useWorkspace();
    const { today } = useNow();
    const [status, setStatus] = useState<'open' | 'done'>('open');
    const [grouping, setGrouping] = useState<Grouping>('due');
    const [course, setCourse] = useState<number | null>(null);
    const [kind, setKind] = useState<Kind | null>(null);
    const [search, setSearch] = useState('');

    const query = search.trim().toLowerCase();
    const shown = tasks.filter((task) => (task.completedAt !== null) === (status === 'done')
        && (course === null || (task.courseId ?? 0) === course) && (!kind || task.kind === kind)
        && (!query || [task.title, task.notes, ...task.steps.map((step) => step.title)].some((text) => text.toLowerCase().includes(query))));
    const filtered = Boolean(query || kind || course !== null);
    const groups: [string, Task[]][] = status === 'done'
        ? [['Finished', [...shown].sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))]]
        : grouping === 'due' ? groupByDue([...shown].sort(byDue), today)
            : [...courses, null].map((item) => [item?.name ?? 'No course', shown.filter((task) => task.courseId === (item?.id ?? null)).sort(byDue)]);

    return (
        <div className="min-h-0 flex-1 overflow-y-auto">
            <Header title="Tasks">
                <Segmented label="Show" value={status} options={[['open', 'To do'], ['done', 'Done']]} onChange={setStatus} />
            </Header>
            <div className="mx-auto max-w-4xl space-y-6 px-3 pb-12 sm:px-6">
                <div className="px-1"><AddTask defaults={course ? { courseId: course } : {}} /></div>
                <div className="flex flex-wrap items-center gap-1.5 px-1">
                    <label className="flex h-7 min-w-44 flex-1 items-center gap-2 rounded-md border border-line px-2 focus-within:border-accent pointer-coarse:h-10 sm:flex-none"><Search size={14} className="shrink-0 text-muted" /><input type="search" aria-label="Filter tasks" placeholder="Filter" className="min-w-0 flex-1 bg-transparent text-[13px] placeholder:text-faint focus:outline-none" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
                    <Pick label="Course" value={course} onChange={setCourse} options={[{ value: null as number | null, label: 'All courses' }, ...courses.map((item) => ({ value: item.id as number | null, label: item.name, icon: <Dot course={item} /> })), { value: 0, label: 'No course' }]}>{course ? <><Dot course={courseOf(course)} /><span className="truncate">{courseOf(course)?.name}</span></> : course === 0 ? 'No course' : 'All courses'}<ChevronDown size={13} /></Pick>
                    <Pick label="Type" value={kind} onChange={setKind} options={[{ value: null as Kind | null, label: 'All types' }, ...kindOptions]}>{kind ? KIND_LABELS[kind] : 'All types'}<ChevronDown size={13} /></Pick>
                    {status === 'open' && <Pick label="Group by" value={grouping} onChange={setGrouping} options={[{ value: 'due' as Grouping, label: 'Due date' }, { value: 'course' as Grouping, label: 'Course' }]}>By {grouping === 'due' ? 'due date' : 'course'}<ChevronDown size={13} /></Pick>}
                    {filtered && <button className="btn-plain h-7! px-2" onClick={() => { setSearch(''); setCourse(null); setKind(null); }}>Clear</button>}
                </div>
                {shown.length === 0
                    ? <Blank title={filtered ? 'No tasks match' : status === 'done' ? 'Nothing finished yet' : 'No open tasks'}>{filtered ? 'Try a different filter.' : status === 'done' ? 'Finished tasks collect here.' : 'Add one above to get started.'}</Blank>
                    : groups.map(([title, list]) => <TaskGroup key={title} title={title} tasks={list} showCourse={grouping === 'due' || status === 'done'} />)}
            </div>
        </div>
    );
}
