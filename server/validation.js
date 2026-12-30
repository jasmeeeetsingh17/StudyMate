import { z } from 'zod';

const text = (label, max) => z.string({ error: `${label} is required.` }).trim()
    .min(1, `${label} is required.`).max(max, `${label} must be ${max} characters or fewer.`);
const password = z.string({ error: 'Password is required.' })
    .min(8, 'Password must be at least 8 characters.').max(200, 'Password is too long.');
const email = z.string({ error: 'Email is required.' }).trim().toLowerCase()
    .pipe(z.email('Please enter a valid email.').max(254));
const id = z.number().int().positive();
const ids = z.array(id).min(1).max(1000);
const timestamp = z.iso.datetime({ offset: true });

export const signup = z.object({ name: text('Name', 60), email, password });
export const login = z.object({ email, password: z.string().min(1, 'Password is required.').max(200) });
export const account = z.object({
    name: text('Name', 60),
    dailyGoal: z.number().int().min(5, 'The daily goal must be at least 5 minutes.').max(720, 'The daily goal can be 720 minutes at most.'),
}).partial();
export const passwordChange = z.object({ currentPassword: z.string().max(200), newPassword: password });
export const passwordOnly = z.object({ password: z.string().max(200) });

export const subject = z.object({ name: text('Subject name', 60), color: z.number().int().min(1).max(8) }).partial();

const steps = z.array(z.object({ title: text('Step', 200), done: z.boolean() })).max(50, 'A task can have 50 steps at most.');
const taskFields = {
    title: text('Title', 200),
    subject: z.string().trim().max(60),
    notes: z.string().trim().max(5000, 'Notes must be 5000 characters or fewer.'),
    dueDate: z.iso.date('Please enter a valid date.').nullable(),
    priority: z.enum(['High', 'Medium', 'Low']),
    steps,
};
export const taskCreate = z.object({
    title: taskFields.title,
    subject: taskFields.subject.default(''),
    notes: taskFields.notes.default(''),
    dueDate: taskFields.dueDate.default(null),
    priority: taskFields.priority.default('Medium'),
    steps: taskFields.steps.default([]),
});
export const taskUpdate = z.object(taskFields).partial();
export const taskBulk = z.object({ ids, action: z.enum(['complete', 'reopen', 'delete', 'restore']) });
export const taskImport = z.object({
    tasks: z.array(taskCreate.omit({ steps: true }).extend({ completedAt: timestamp.nullable().default(null) })).min(1).max(2000),
});

export const focus = z.object({
    clientId: z.string().min(1).max(64),
    minutes: z.number().int().min(1).max(240),
    subjectId: id.nullable().default(null),
    taskId: id.nullable().default(null),
    completedAt: timestamp,
});

export const parse = (schema, body) => {
    const result = schema.safeParse(body ?? {});
    if (result.success) return result.data;
    throw Object.assign(new Error(result.error.issues[0].message), { status: 400 });
};
