import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useOutletContext } from 'react-router';
import { Search } from 'lucide-react';
import { usePlanner } from '../planner';
import { compareDueDates, daysUntilDue } from '../utils/dates';
import { TaskSection } from '../components/TaskRow';

const RANK = { High: 0, Medium: 1, Low: 2 };
const SORTS = {
    due: ['Due date', compareDueDates],
    priority: ['Priority', (a, b) => RANK[a.priority] - RANK[b.priority] || compareDueDates(a, b)],
    title: ['Title', (a, b) => a.title.localeCompare(b.title)],
    newest: ['Newest', (a, b) => b.id - a.id],
};
const STATUSES = { open: 'To do', done: 'Done', all: 'All' };

const groupByDue = (tasks) => {
    const groups = { Overdue: [], Today: [], 'Next 7 days': [], Later: [], 'No due date': [], Done: [] };
    tasks.forEach((task) => {
        const days = daysUntilDue(task.dueDate);
        let group = 'Later';
        if (task.completed) group = 'Done';
        else if (days === null) group = 'No due date';
        else if (days < 0) group = 'Overdue';
        else if (days === 0) group = 'Today';
        else if (days <= 7) group = 'Next 7 days';
        groups[group].push(task);
    });
    return Object.entries(groups);
};

export default function TasksPage() {
    const { tasks, subjects, subjectOf, setCompleted, deleteTasks } = usePlanner();
    const { openTask } = useOutletContext();
    const focusSearch = useLocation().state?.focusSearch;
    const searchRef = useRef(null);
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('open');
    const [subjectId, setSubjectId] = useState('');
    const [priority, setPriority] = useState('');
    const [sort, setSort] = useState('due');
    const [selecting, setSelecting] = useState(false);
    const [selected, setSelected] = useState(new Set());

    useEffect(() => { if (focusSearch) searchRef.current?.focus(); }, [focusSearch]);

    const matching = useMemo(() => {
        const query = search.trim().toLowerCase();
        return tasks.filter((task) => {
            if (subjectId && String(task.subjectId ?? 'none') !== subjectId) return false;
            if (priority && task.priority !== priority) return false;
            const texts = [task.title, task.notes, subjectOf(task)?.name ?? '', ...task.steps.map((s) => s.title)];
            return !query || texts.some((text) => text.toLowerCase().includes(query));
        });
    }, [tasks, search, subjectId, priority, subjectOf]);

    const inStatus = (task, key) => key === 'all' || task.completed === (key === 'done');
    const shown = matching.filter((task) => inStatus(task, status)).sort(SORTS[sort][1]);
    const filtering = Boolean(search.trim() || subjectId || priority);
    const clearFilters = () => { setSearch(''); setSubjectId(''); setPriority(''); };

    // Bulk actions only ever touch tasks that are on screen.
    const chosen = shown.filter((task) => selected.has(task.id));
    const allChosen = shown.length > 0 && chosen.length === shown.length;
    const selection = selecting ? {
        has: (id) => selected.has(id),
        toggle: (id) => setSelected((current) => {
            const next = new Set(current);
            if (!next.delete(id)) next.add(id);
            return next;
        }),
    } : undefined;
    const stopSelecting = () => { setSelecting(false); setSelected(new Set()); };
    const runBulk = (action) => { action(chosen.map((task) => task.id)); stopSelecting(); };

    return (
        <div className="space-y-6">
            <header className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-3xl">Tasks</h1>
                {tasks.length > 0 && <button className="btn-quiet" onClick={() => (selecting ? stopSelecting() : setSelecting(true))}>{selecting ? 'Cancel' : 'Select'}</button>}
            </header>

            <div className="space-y-3">
                <div className="relative">
                    <Search size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
                    <input ref={searchRef} type="search" aria-label="Search tasks" placeholder="Search titles, notes and steps" className="field pl-10!" value={search} onChange={(event) => setSearch(event.target.value)} />
                </div>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                    <div role="group" aria-label="Show" className="col-span-full flex rounded-lg border border-line bg-surface p-1 md:w-fit">
                        {Object.entries(STATUSES).map(([key, label]) => (
                            <button key={key} aria-pressed={status === key} onClick={() => setStatus(key)} className={`min-h-9 flex-1 rounded-md px-3 whitespace-nowrap ${status === key ? 'bg-sunken font-semibold' : 'text-muted hover:text-ink'}`}>
                                {label} <span className="text-sm font-normal tabular-nums">{matching.filter((task) => inStatus(task, key)).length}</span>
                            </button>
                        ))}
                    </div>
                    <select aria-label="Subject" className="field" value={subjectId} onChange={(event) => setSubjectId(event.target.value)}>
                        <option value="">All subjects</option>
                        {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
                        <option value="none">No subject</option>
                    </select>
                    <select aria-label="Priority" className="field" value={priority} onChange={(event) => setPriority(event.target.value)}>
                        <option value="">Any priority</option><option>High</option><option>Medium</option><option>Low</option>
                    </select>
                    <select aria-label="Sort by" className="field max-md:col-span-2" value={sort} onChange={(event) => setSort(event.target.value)}>
                        {Object.entries(SORTS).map(([key, [label]]) => <option key={key} value={key}>Sort: {label}</option>)}
                    </select>
                </div>
            </div>

            {selecting && (
                <div className="panel sticky top-2 z-10 flex flex-wrap items-center gap-2 p-3">
                    <span className="mr-auto px-1 font-medium tabular-nums">{chosen.length} selected</span>
                    <button className="btn-quiet" onClick={() => setSelected(new Set(allChosen ? [] : shown.map((task) => task.id)))}>{allChosen ? 'Select none' : 'Select all'}</button>
                    <button className="btn-quiet" disabled={!chosen.length} onClick={() => runBulk((ids) => setCompleted(ids, true))}>Mark done</button>
                    <button className="btn-danger" disabled={!chosen.length} onClick={() => runBulk(deleteTasks)}>Delete</button>
                </div>
            )}

            {shown.length === 0 ? (
                <div className="panel px-6 py-12 text-center">
                    <h2 className="text-xl">
                        {filtering ? 'No tasks match' : tasks.length === 0 ? 'No tasks yet' : status === 'done' ? 'Nothing finished yet' : 'All caught up'}
                    </h2>
                    <p className="mt-1 text-muted">
                        {filtering ? 'Try a different search or clear the filters.' : status === 'done' && tasks.length > 0 ? 'Tasks you finish will show up here.' : 'Add a task to plan your next step.'}
                    </p>
                    {filtering
                        ? <button className="btn-quiet mt-5" onClick={clearFilters}>Clear filters</button>
                        : (status !== 'done' || tasks.length === 0) && <button className="btn-primary mt-5" onClick={() => openTask()}>Add a task</button>}
                </div>
            ) : (
                <div className="space-y-8">
                    {sort === 'due'
                        ? groupByDue(shown).map(([title, group]) => <TaskSection key={title} title={title} tasks={group} selection={selection} tone={title === 'Overdue' ? 'danger' : undefined} />)
                        : <TaskSection title={`${STATUSES[status]}, by ${SORTS[sort][0].toLowerCase()}`} tasks={shown} selection={selection} />}
                </div>
            )}
        </div>
    );
}
