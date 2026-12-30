import { addDays } from '@/shared/dates';
import type { Kind, Priority } from '@/shared/types';
import type { Database } from './db';
import { blocks, classes, courses, focus, notes, steps, tasks } from './db/schema';

// A believable week for the "Try the demo" account, arranged around today.
export const seedDemo = async (db: Database, userId: number, today: string) => {
    const now = new Date().toISOString();
    const [physics, maths, computing, english] = await db.insert(courses).values([
        { userId, name: 'Physics', code: 'PHY 201', color: 1 },
        { userId, name: 'Linear Algebra', code: 'MAT 210', color: 2 },
        { userId, name: 'Data Structures', code: 'CSC 220', color: 7 },
        { userId, name: 'English Literature', code: 'ENG 104', color: 3 },
    ]).returning();
    if (!physics || !maths || !computing || !english) throw new Error('The demo courses were not created.');

    const lesson = (courseId: number, weekday: number, start: number, end: number, place: string) => ({ userId, courseId, weekday, start, end, place });
    const task = (title: string, courseId: number | null, extra: { due?: number; plan?: number; minutes?: number; kind?: Kind; priority?: Priority; notes?: string; done?: number }) => ({
        userId, courseId, title, notes: extra.notes ?? '', kind: extra.kind ?? 'task', priority: extra.priority ?? 'Medium', minutes: extra.minutes ?? null,
        dueDate: extra.due === undefined ? null : addDays(today, extra.due), plannedFor: extra.plan === undefined ? null : addDays(today, extra.plan),
        completedAt: extra.done === undefined ? null : extra.done === 0 ? now : `${addDays(today, -extra.done)}T15:00:00.000Z`, createdAt: now, updatedAt: now,
    });

    const saved = await db.insert(tasks).values([
        task('Write up the refraction lab', physics.id, { due: 1, plan: 0, minutes: 90, kind: 'assignment', priority: 'High', notes: 'Use the readings from bench 4. Two pages at most.' }),
        task('Problem set 5: eigenvalues', maths.id, { due: 2, plan: 0, minutes: 60, kind: 'assignment' }),
        task('Read Macbeth, act 3', english.id, { due: 0, plan: 0, minutes: 40, kind: 'reading' }),
        task('Email Dr. Okafor about office hours', null, { plan: 0, minutes: 10, done: 0 }),
        task('Implement a red-black tree', computing.id, { due: 4, minutes: 180, kind: 'assignment' }),
        task('Physics midterm', physics.id, { due: 9, kind: 'exam', notes: 'Optics, waves and thermodynamics.' }),
        task('Linear Algebra quiz', maths.id, { due: 5, kind: 'exam' }),
        task('Chapter 7: heaps', computing.id, { due: 3, minutes: 45, kind: 'reading' }),
        task('Essay outline: ambition in Macbeth', english.id, { due: 6, minutes: 60, kind: 'assignment' }),
        task('Revise thin lenses', physics.id, { due: 7, minutes: 50 }),
        task('Book a study room for the group project', null, {}),
        task('Problem set 4: determinants', maths.id, { due: -4, minutes: 60, kind: 'assignment', done: 5 }),
        task('Linked list exercises', computing.id, { due: -3, minutes: 90, kind: 'assignment', done: 3 }),
        task('Read Macbeth, act 2', english.id, { due: -6, minutes: 40, kind: 'reading', done: 5 }),
        task('Wave interference worksheet', physics.id, { due: -2, minutes: 45, kind: 'assignment', done: 1 }),
    ]).returning({ id: tasks.id });
    const [lab, set, macbeth] = saved;
    if (!lab || !set || !macbeth) throw new Error('The demo tasks were not created.');


    // Two or three sessions on most days of the last ten weeks.
    const mix = [physics, computing, maths, english, computing, physics, maths];
    const sessions = Array.from({ length: 70 }, (_, ago) => ago).filter((ago) => ago < 6 || (ago * 5) % 7 !== 3).flatMap((ago) =>
        Array.from({ length: ago === 0 ? 1 : 2 + (ago % 2) }, (_, n) => ({ ago, n, minutes: [25, 50, 40, 35][(ago * 3 + n) % 4]!, course: mix[(ago * 2 + n * 3) % 7]! })));

    await db.batch([
        db.insert(classes).values([
            lesson(physics.id, 0, 540, 630, 'Lab 2'), lesson(maths.id, 0, 660, 720, 'B14'), lesson(computing.id, 1, 600, 690, 'C101'),
            lesson(english.id, 1, 780, 840, 'A3'), lesson(physics.id, 2, 540, 600, 'B12'), lesson(maths.id, 2, 660, 720, 'B14'),
            lesson(computing.id, 3, 600, 690, 'C101'), lesson(english.id, 3, 780, 840, 'A3'), lesson(maths.id, 4, 660, 720, 'B14'),
        ]),
        db.insert(blocks).values([
            { userId, taskId: lab.id, day: today, start: 840, end: 930 },
            { userId, taskId: macbeth.id, day: today, start: 960, end: 1000 },
            { userId, taskId: set.id, day: addDays(today, 1), start: 870, end: 930 },
        ]),
        db.insert(steps).values(['Plot angle against refraction', 'Work out the refractive index', 'Write the error analysis']
            .map((title, position) => ({ taskId: lab.id, title, position, done: position === 0 }))),
        db.insert(notes).values([
            { userId, courseId: physics.id, title: 'Refraction and Snell’s law', updatedAt: now, preview: 'Light bends towards the normal when it slows down.',
                content: '<h2>The rule</h2><p>Light bends <strong>towards the normal</strong> when it slows down.</p><p><code>n₁ sin θ₁ = n₂ sin θ₂</code></p><h2>To check</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>Critical angle for glass</p></li><li data-type="taskItem" data-checked="false"><p>Why fibre optics lose signal</p></li></ul>' },
            { userId, courseId: computing.id, title: 'Tree rotations', updatedAt: now, preview: 'A rotation keeps the order of the keys and changes the height.',
                content: '<p>A rotation keeps the order of the keys and changes the height.</p><ol><li><p>Pick the unbalanced node</p></li><li><p>Rotate it towards its lighter side</p></li><li><p>Recolour</p></li></ol>' },
        ]),
        db.insert(focus).values(sessions.map(({ ago, n, minutes, course }) => ({
            userId, clientId: `demo-${ago}-${n}`, courseId: course.id, taskId: null, minutes,
            completedAt: `${addDays(today, -ago)}T${ago === 0 ? '00' : '12'}:00:00.000Z`,
        }))),
    ]);

};
