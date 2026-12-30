// Everything the signed-in screens share: the student's data and the actions on it.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from './api';

const PlannerContext = createContext(null);
export const usePlanner = () => useContext(PlannerContext);

const EMPTY = { tasks: [], subjects: [], focus: [] };

export function PlannerProvider({ user, setUser, children }) {
    const [data, setData] = useState(EMPTY);
    const [status, setStatus] = useState('loading');
    const queue = useRef(Promise.resolve());

    const load = useCallback(async () => {
        try {
            setData(await api('GET', '/planner'));
            setStatus('ready');
        } catch (error) {
            if (error.status === 401) setUser(null);
            else setStatus((current) => (current === 'ready' ? current : 'error'));
        }
    }, [setUser]);

    useEffect(() => { load(); }, [load]);

    // Requests run one after another, so an older answer never replaces a newer one.
    // Resolves to true when the change was saved.
    const send = useCallback((method, path, body) => {
        const job = queue.current.then(async () => {
            try {
                const { tasks, subjects, focus } = await api(method, path, body);
                setData((current) => ({
                    tasks: tasks ?? current.tasks,
                    subjects: subjects ?? current.subjects,
                    focus: focus ?? current.focus,
                }));
                return true;
            } catch (error) {
                toast.error(error.message, { id: 'save-error' });
                await load();
                return false;
            }
        });
        queue.current = job;
        return job;
    }, [load]);

    const bulk = useCallback((ids, action) => send('POST', '/tasks/bulk', { ids, action }), [send]);

    const actions = useMemo(() => ({
        reload: () => { setStatus('loading'); return load(); },
        addTask: (task) => send('POST', '/tasks', task),
        updateTask: (id, changes) => send('PATCH', `/tasks/${id}`, changes),
        importTasks: (tasks) => send('POST', '/tasks/import', { tasks }),
        updateSubject: (id, changes) => send('PATCH', `/subjects/${id}`, changes),
        deleteSubject: async (id) => {
            // Tasks point at the subject, so fetch them again as well.
            const saved = await send('DELETE', `/subjects/${id}`);
            if (saved) await load();
            return saved;
        },
        addFocus: (session) => send('POST', '/focus', session),
        setCompleted: (ids, completed) => {
            // Show the tick straight away; `send` reloads if saving fails.
            const completedAt = completed ? new Date().toISOString() : null;
            setData((current) => ({
                ...current,
                tasks: current.tasks.map((task) =>
                    (ids.includes(task.id) && task.completed !== completed ? { ...task, completed, completedAt } : task)),
            }));
            return bulk(ids, completed ? 'complete' : 'reopen');
        },
        deleteTasks: async (ids) => {
            if (!(await bulk(ids, 'delete'))) return;
            toast((t) => (
                <span className="flex items-center gap-3">
                    {ids.length === 1 ? 'Task deleted' : `${ids.length} tasks deleted`}
                    <button
                        className="font-semibold underline underline-offset-2"
                        onClick={() => { bulk(ids, 'restore'); toast.dismiss(t.id); }}
                    >
                        Undo
                    </button>
                </span>
            ), { duration: 7000 });
        },
    }), [send, bulk, load]);

    const value = useMemo(() => {
        const byId = new Map(data.subjects.map((subject) => [subject.id, subject]));
        return {
            ...data,
            ...actions,
            status,
            user,
            setUser,
            subjectOf: (item) => byId.get(item.subjectId) ?? null,
        };
    }, [data, actions, status, user, setUser]);

    return <PlannerContext value={value}>{children}</PlannerContext>;
}
