import { z } from 'zod';

const text = (label: string, max: number) => z.string({ error: `${label} is required.` }).trim()
    .min(1, `${label} is required.`).max(max, `${label} must be ${max} characters or fewer.`);
const day = z.iso.date('Please enter a valid date.');
const minute = z.number().int().min(0).max(1440);
const id = z.number().int().positive();
const password = z.string({ error: 'Password is required.' }).min(8, 'Password must be at least 8 characters.').max(200, 'Password is too long.');
const email = z.string({ error: 'Email is required.' }).trim().toLowerCase().pipe(z.email('Please enter a valid email.').max(254));

export const KINDS = ['task', 'assignment', 'reading', 'exam'] as const;
export const PRIORITIES = ['High', 'Medium', 'Low'] as const;
export type Kind = (typeof KINDS)[number];
export type Priority = (typeof PRIORITIES)[number];

export const signupInput = z.object({ name: text('Name', 60), email, password });
export const loginInput = z.object({ email, password: z.string().min(1, 'Password is required.').max(200) });
export const demoInput = z.object({ today: day });
export const passwordInput = z.object({ currentPassword: z.string().max(200), newPassword: password });
export const deleteAccountInput = z.object({ password: z.string().max(200).default('') });
export const accountInput = z.object({
    name: text('Name', 60),
    dailyGoal: z.number().int().min(15, 'The daily goal must be at least 15 minutes.').max(720, 'The daily goal can be 12 hours at most.'),
    dayStart: minute,
    dayEnd: minute,
}).partial();

export const courseInput = z.object({ name: text('Name', 60), code: z.string().trim().max(20), color: z.number().int().min(1).max(8) });
export const courseCreate = courseInput.extend({ code: courseInput.shape.code.default(''), color: courseInput.shape.color.optional() });

const taskFields = z.object({
    title: text('Title', 200),
    courseId: id.nullable(),
    notes: z.string().max(5000, 'Notes must be 5000 characters or fewer.'),
    kind: z.enum(KINDS),
    dueDate: day.nullable(),
    plannedFor: day.nullable(),
    minutes: z.number().int().min(5).max(1440).nullable(),
    priority: z.enum(PRIORITIES),
    steps: z.array(z.object({ title: text('Step', 200), done: z.boolean() })).max(50, 'A task can have 50 steps at most.'),
});
export const taskCreate = taskFields.partial().required({ title: true });
export const taskUpdate = taskFields.extend({ completed: z.boolean(), deleted: z.literal(false) }).partial();

const inOrder = <T extends { start?: number; end?: number }>(value: T) =>
    value.start === undefined || value.end === undefined || value.start < value.end;
const ORDER = 'The end must be after the start.';
export const classInput = z.object({ courseId: id, weekday: z.number().int().min(0).max(6), start: minute, end: minute, place: z.string().trim().max(80).default('') }).refine(inOrder, ORDER);
export const blockCreate = z.object({ taskId: id, day, start: minute, end: minute }).refine(inOrder, ORDER);
export const blockUpdate = z.object({ day, start: minute, end: minute }).refine(inOrder, ORDER);

export const noteCreate = z.object({ courseId: id.nullable().default(null) });
export const noteUpdate = z.object({ title: z.string().max(200), content: z.string().max(400_000, 'This note is too long.'), preview: z.string().max(300), courseId: id.nullable() }).partial();

export const focusInput = z.object({
    clientId: z.string().min(1).max(64),
    taskId: id.nullable(),
    minutes: z.number().int().min(1).max(240),
    completedAt: z.iso.datetime(),
});

export type Account = { id: number; name: string; email: string; dailyGoal: number; dayStart: number; dayEnd: number; isDemo: boolean };
export type Course = { id: number; name: string; code: string; color: number };
export type Step = { title: string; done: boolean };
export type Task = {
    id: number; courseId: number | null; title: string; notes: string; kind: Kind; dueDate: string | null; plannedFor: string | null;
    minutes: number | null; priority: Priority; completedAt: string | null; createdAt: string; steps: Step[];
};
export type ClassTime = { id: number; courseId: number; weekday: number; start: number; end: number; place: string };
export type Block = { id: number; taskId: number; day: string; start: number; end: number };
export type NoteMeta = { id: number; courseId: number | null; title: string; preview: string; updatedAt: string };
export type Note = NoteMeta & { content: string };
export type FocusSession = { id: number; courseId: number | null; taskId: number | null; minutes: number; completedAt: string };
export type Workspace = {
    user: Account; courses: Course[]; tasks: Task[]; classes: ClassTime[]; blocks: Block[]; notes: NoteMeta[]; focus: FocusSession[];
};
export type TaskChanges = z.infer<typeof taskUpdate>;
export type TaskDraft = z.infer<typeof taskCreate>;
