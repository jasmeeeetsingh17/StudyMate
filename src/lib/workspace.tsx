'use client';
// The student's data and every change to it. A change shows at once; the request follows in the background.
import { createContext, useContext, useMemo, useRef, useState } from 'react';
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { Account, Block, ClassTime, Course, FocusSession, Note, NoteMeta, Task, TaskChanges, TaskDraft, Workspace } from '@/shared/types';
import { ApiError, api } from './api';

type NewBlock = Omit<Block, 'id' | 'taskId'>;
type ClassDraft = Omit<ClassTime, 'id'>;
type Actions = {
    /** Returns a temporary id, which every action here also accepts. */
    createTask: (draft: TaskDraft, block?: NewBlock) => number;
    updateTask: (id: number, changes: TaskChanges) => void;
    deleteTask: (id: number) => void;
    createBlock: (taskId: number, block: NewBlock) => void;
    moveBlock: (id: number, block: NewBlock) => void;
    deleteBlock: (id: number) => void;
    createCourse: (draft: { name: string; code: string; color?: number }) => Promise<Course | null>;
    updateCourse: (id: number, changes: Partial<Omit<Course, 'id'>>) => void;
    deleteCourse: (id: number) => void;
    saveClass: (id: number | null, draft: ClassDraft) => void;
    deleteClass: (id: number) => void;
    createNote: (courseId: number | null) => Promise<number | null>;
    updateNote: (id: number, changes: Partial<Omit<Note, 'id' | 'updatedAt'>>) => Promise<boolean>;
    deleteNote: (id: number) => void;
    addFocus: (session: { clientId: string; taskId: number | null; minutes: number; completedAt: string }) => Promise<boolean>;
    updateAccount: (changes: Partial<Account>) => Promise<boolean>;
    /** The saved id behind a temporary one. */
    realId: (id: number) => number;
};

const KEY = ['workspace'];
const ActionsContext = createContext<Actions | null>(null);

const replace = <T extends { id: number }>(list: T[], id: number, changes: Partial<T>) =>
    list.map((item) => (item.id === id ? { ...item, ...changes } : item));
const without = <T extends { id: number }>(list: T[], id: number) => list.filter((item) => item.id !== id);

function ActionsProvider({ initial, children }: { initial: Workspace; children: React.ReactNode }) {
    const client = useQueryClient();
    const queue = useRef<Promise<unknown>>(Promise.resolve());
    const ids = useRef(new Map<number, number>());
    const lastTemporary = useRef(0);

    // Waits for changes on their way, so an older answer never replaces a newer edit.
    useQuery({ queryKey: KEY, queryFn: async () => { await queue.current; return api<Workspace>('GET', 'workspace'); }, initialData: initial });

    const actions = useMemo<Actions>(() => {
        const real = (id: number) => ids.current.get(id) ?? id;
        const read = () => client.getQueryData<Workspace>(KEY)!;
        const patch = (change: (space: Workspace) => Partial<Workspace>) => {
            void client.cancelQueries({ queryKey: KEY });
            client.setQueryData<Workspace>(KEY, (space) => (space ? { ...space, ...change(space) } : space));
        };
        // Requests run one after another. Ids are looked up when a request starts, after the creations before it.
        const send = <T,>(request: () => [method: string, path: string, body?: unknown]) => {
            const job = queue.current.then(async (): Promise<T | null> => {
                try {
                    return await api<T>(...request());
                } catch (error) {
                    if (error instanceof ApiError && error.status === 401) window.location.assign('/login');
                    toast.error(error instanceof Error ? error.message : 'That could not be saved.', { id: 'save' });
                    void client.invalidateQueries({ queryKey: KEY });
                    return null;
                }
            });
            queue.current = job;
            return job;
        };
        const temporary = () => { lastTemporary.current -= 1; return lastTemporary.current; };
        const settle = (id: number, saved: number) => ids.current.set(id, saved);

        const createBlock = (taskId: number, block: NewBlock) => {
            const id = temporary();
            patch((space) => ({ blocks: [...space.blocks, { ...block, id, taskId: real(taskId) }] }));
            void send<Block>(() => ['POST', 'blocks', { ...block, taskId: real(taskId) }]).then((saved) => {
                if (!saved) return;
                settle(id, saved.id);
                patch((space) => ({ blocks: replace(space.blocks, id, { id: saved.id }) }));
            });
        };

        return {
            realId: real,
            createTask: (draft, block) => {
                const id = temporary();
                const task: Task = {
                    courseId: null, notes: '', kind: 'task', dueDate: null, plannedFor: null, minutes: null, priority: 'Medium', steps: [],
                    ...draft, id, completedAt: null, createdAt: new Date().toISOString(),
                };
                patch((space) => ({ tasks: [...space.tasks, task] }));
                void send<Task>(() => ['POST', 'tasks', draft]).then((saved) => {
                    if (!saved) return;
                    settle(id, saved.id);
                    patch((space) => ({
                        tasks: replace(space.tasks, id, { id: saved.id }),
                        blocks: space.blocks.map((item) => (item.taskId === id ? { ...item, taskId: saved.id } : item)),
                    }));
                });
                if (block) createBlock(id, block);
                return id;
            },
            updateTask: (id, { completed, deleted: _deleted, ...changes }) => {
                patch((space) => ({
                    tasks: replace(space.tasks, real(id), { ...changes, ...(completed !== undefined && { completedAt: completed ? new Date().toISOString() : null }) }),
                }));
                void send(() => ['PATCH', `tasks/${real(id)}`, { ...changes, ...(completed !== undefined && { completed }) }]);
            },
            deleteTask: (id) => {
                const { tasks, blocks } = read();
                const task = tasks.find((item) => item.id === real(id));
                const own = blocks.filter((item) => item.taskId === real(id));
                patch((space) => ({ tasks: without(space.tasks, real(id)), blocks: space.blocks.filter((item) => item.taskId !== real(id)) }));
                void send(() => ['DELETE', `tasks/${real(id)}`]);
                toast('Task deleted', {
                    action: {
                        label: 'Undo',
                        onClick: () => {
                            if (task) patch((space) => ({ tasks: [...space.tasks, { ...task, id: real(id) }], blocks: [...space.blocks, ...own] }));
                            void send(() => ['PATCH', `tasks/${real(id)}`, { deleted: false }]);
                        },
                    },
                });
            },
            createBlock,
            moveBlock: (id, block) => {
                patch((space) => ({ blocks: replace(space.blocks, real(id), block) }));
                void send(() => ['PATCH', `blocks/${real(id)}`, block]);
            },
            deleteBlock: (id) => {
                patch((space) => ({ blocks: without(space.blocks, real(id)) }));
                void send(() => ['DELETE', `blocks/${real(id)}`]);
            },
            createCourse: async (draft) => {
                const course = await send<Course>(() => ['POST', 'courses', draft]);
                if (course) patch((space) => ({ courses: [...space.courses, course].sort((a, b) => a.name.localeCompare(b.name)) }));
                return course;
            },
            updateCourse: (id, changes) => {
                patch((space) => ({ courses: replace<Course>(space.courses, id, changes) }));
                void send(() => ['PATCH', `courses/${id}`, changes]);
            },
            deleteCourse: (id) => {
                const detach = <T extends { courseId: number | null }>(list: T[]) => list.map((item) => (item.courseId === id ? { ...item, courseId: null } : item));
                patch((space) => ({
                    courses: without(space.courses, id), classes: space.classes.filter((item) => item.courseId !== id),
                    tasks: detach(space.tasks), notes: detach(space.notes), focus: detach(space.focus),
                }));
                void send(() => ['DELETE', `courses/${id}`]);
            },
            saveClass: (id, draft) => {
                if (id !== null) {
                    patch((space) => ({ classes: replace(space.classes, real(id), draft) }));
                    void send(() => ['PATCH', `classes/${real(id)}`, draft]);
                    return;
                }
                const fresh = temporary();
                patch((space) => ({ classes: [...space.classes, { ...draft, id: fresh }] }));
                void send<ClassTime>(() => ['POST', 'classes', draft]).then((saved) => {
                    if (!saved) return;
                    settle(fresh, saved.id);
                    patch((space) => ({ classes: replace(space.classes, fresh, { id: saved.id }) }));
                });
            },
            deleteClass: (id) => {
                patch((space) => ({ classes: without(space.classes, real(id)) }));
                void send(() => ['DELETE', `classes/${real(id)}`]);
            },
            createNote: async (courseId) => {
                const note = await send<NoteMeta>(() => ['POST', 'notes', { courseId }]);
                if (note) patch((space) => ({ notes: [note, ...space.notes] }));
                return note?.id ?? null;
            },
            updateNote: async (id, changes) => {
                const { content: _content, ...meta } = changes;
                patch((space) => ({ notes: replace(space.notes, id, { ...meta, updatedAt: new Date().toISOString() }) }));
                return (await send(() => ['PATCH', `notes/${id}`, changes])) !== null;
            },
            deleteNote: (id) => {
                patch((space) => ({ notes: without(space.notes, id) }));
                void send(() => ['DELETE', `notes/${id}`]);
            },
            addFocus: async (session) => {
                const saved = await send<FocusSession | { duplicate: true }>(() => ['POST', 'focus', { ...session, taskId: session.taskId && real(session.taskId) }]);
                if (saved && 'id' in saved) patch((space) => ({ focus: [...space.focus, saved] }));
                return saved !== null;
            },
            updateAccount: async (changes) => {
                const user = await send<Account>(() => ['PATCH', 'account', changes]);
                if (user) patch(() => ({ user }));
                return user !== null;
            },
        };
    }, [client]);

    return <ActionsContext value={actions}>{children}</ActionsContext>;
}

export function WorkspaceProvider({ initial, children }: { initial: Workspace; children: React.ReactNode }) {
    const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } }));
    return <QueryClientProvider client={client}><ActionsProvider initial={initial}>{children}</ActionsProvider></QueryClientProvider>;
}

export const useActions = () => {
    const actions = useContext(ActionsContext);
    if (!actions) throw new Error('useActions needs a WorkspaceProvider.');
    return actions;
};

export const useWorkspace = () => {
    // The provider's query does the fetching; this only reads.
    const { data } = useQuery<Workspace>({ queryKey: KEY, enabled: false });
    if (!data) throw new Error('useWorkspace needs a WorkspaceProvider.');
    return useMemo(() => {
        const byId = new Map(data.courses.map((course) => [course.id, course]));
        return { ...data, courseOf: (id: number | null | undefined) => (id ? byId.get(id) ?? null : null) };
    }, [data]);
};
