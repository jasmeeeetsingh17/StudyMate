'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarDays, Clock, Flag } from 'lucide-react';
import { formatDuration, formatTime, parseTime, relativeDay } from '@/shared/dates';
import { PRIORITIES, type ClassTime, type Course, type TaskDraft } from '@/shared/types';
import { useNow } from '@/lib/now';
import { parseTask } from '@/lib/parse';
import { useUi, type Composer } from '@/lib/ui';
import { useActions, useWorkspace } from '@/lib/workspace';
import { kindOptions, lengthOptions, useCourseOptions } from './task-panel';
import { DatePick, Dot, KIND_ICONS, KIND_LABELS, Modal, Pick } from './ui';

export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function TaskComposer({ draft, block, onClose }: Composer & { onClose: () => void }) {
    const { courses, courseOf } = useWorkspace();
    const { createTask } = useActions();
    const { today } = useNow();
    const [text, setText] = useState(draft.title ?? '');
    const [chosen, setChosen] = useState<Partial<TaskDraft>>({});
    const [notes, setNotes] = useState('');
    const options = useCourseOptions();
    // What was picked by hand wins over what was read from the text.
    const task: TaskDraft = { ...draft, ...(text.trim() ? parseTask(text, { today, courses }) : { title: '' }), ...chosen };
    const set = (changes: Partial<TaskDraft>) => setChosen((current) => ({ ...current, ...changes }));
    const Icon = KIND_ICONS[task.kind ?? 'task'];

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        if (!text.trim()) return;
        createTask({ ...task, notes }, block);
        onClose();
    };
    return (
        <Modal title={block ? `New task, ${relativeDay(block.day, today)} ${formatTime(block.start)}` : 'New task'} onClose={onClose}>
            <form onSubmit={submit}>
                <input autoFocus value={text} onChange={(event) => setText(event.target.value)} maxLength={300} aria-label="Task" placeholder="What needs doing?" className="w-full bg-transparent text-lg font-medium tracking-[-0.01em] placeholder:text-faint focus:outline-none" />
                <textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={5000} aria-label="Notes" placeholder="Notes" rows={2} className="mt-2 field-sizing-content w-full resize-none bg-transparent leading-6 placeholder:text-faint focus:outline-none" />
                <div className="mt-3 flex flex-wrap gap-1.5">
                    <Pick label="Course" value={task.courseId ?? null} options={options} onChange={(courseId) => set({ courseId })}><Dot course={courseOf(task.courseId)} /><span className="truncate">{courseOf(task.courseId)?.name ?? 'Course'}</span></Pick>
                    <Pick label="Type" value={task.kind ?? 'task'} options={kindOptions} onChange={(kind) => set({ kind })}><Icon size={14} />{KIND_LABELS[task.kind ?? 'task']}</Pick>
                    <DatePick label="Due date" value={task.dueDate ?? null} today={today} onChange={(dueDate) => set({ dueDate })}><CalendarDays size={14} />{task.dueDate ? `Due ${relativeDay(task.dueDate, today)}` : 'Due date'}</DatePick>
                    <Pick label="Estimate" value={task.minutes ?? null} options={lengthOptions(task.minutes ?? null)} onChange={(minutes) => set({ minutes })}><Clock size={14} />{task.minutes ? formatDuration(task.minutes) : 'Estimate'}</Pick>
                    <Pick label="Priority" value={task.priority ?? 'Medium'} options={PRIORITIES.map((value) => ({ value, label: value }))} onChange={(priority) => set({ priority })}><Flag size={14} />{task.priority ?? 'Priority'}</Pick>
                </div>
                <div className="mt-5 flex justify-end gap-2 border-t border-line pt-4">
                    <button type="button" className="btn-plain" onClick={onClose}>Cancel</button>
                    <button className="btn-main" disabled={!text.trim()}>Add task</button>
                </div>
            </form>
        </Modal>
    );
}

const COLOR_NAMES = ['Blue', 'Orange', 'Teal', 'Yellow', 'Pink', 'Green', 'Violet', 'Red'];

function CourseDialog({ course, onClose }: { course: Course | null; onClose: () => void }) {
    const { createCourse, updateCourse, deleteCourse } = useActions();
    const router = useRouter();
    const [form, setForm] = useState({ name: course?.name ?? '', code: course?.code ?? '', color: course?.color });
    const [confirming, setConfirming] = useState(false);
    const [saving, setSaving] = useState(false);

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (course) { updateCourse(course.id, form); onClose(); return; }
        setSaving(true);
        const created = await createCourse(form);
        setSaving(false);
        if (!created) return;
        onClose();
        router.push(`/courses/${created.id}`);
    };

    if (confirming && course) {
        return (
            <Modal title={`Delete ${course.name}?`} onClose={onClose}>
                <p className="text-muted">Its tasks, notes and study time stay, without a course. Its class times are deleted. This can’t be undone.</p>
                <div className="mt-6 flex justify-end gap-2">
                    <button className="btn-plain" onClick={() => setConfirming(false)}>Cancel</button>
                    <button className="btn-danger" onClick={() => { onClose(); router.push('/today'); deleteCourse(course.id); }}>Delete course</button>
                </div>
            </Modal>
        );
    }
    return (
        <Modal title={course ? 'Edit course' : 'New course'} onClose={onClose}>
            <form onSubmit={submit} className="space-y-4">
                <div className="grid grid-cols-[1fr_8rem] gap-3">
                    <label className="space-y-1.5"><span className="eyebrow">Name</span><input autoFocus required maxLength={60} className="input" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
                    <label className="space-y-1.5"><span className="eyebrow">Code</span><input maxLength={20} className="input" placeholder="PHY 201" value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} /></label>
                </div>
                <div role="group" aria-label="Colour" className="flex flex-wrap gap-1">
                    {COLOR_NAMES.map((label, i) => (
                        <button key={label} type="button" aria-label={label} title={label} aria-pressed={form.color === i + 1} onClick={() => setForm({ ...form, color: i + 1 })} className={`grid size-9 place-items-center rounded-lg ${form.color === i + 1 ? 'bg-active' : 'hover:bg-hover'}`}><span className="size-5 rounded-full" style={{ background: `var(--c${i + 1})` }} /></button>
                    ))}
                </div>
                <div className="flex justify-end gap-2 border-t border-line pt-4">
                    {course && <button type="button" className="btn-danger mr-auto" onClick={() => setConfirming(true)}>Delete</button>}
                    <button type="button" className="btn-plain" onClick={onClose}>Cancel</button>
                    <button className="btn-main" disabled={saving}>{course ? 'Save' : 'Add course'}</button>
                </div>
            </form>
        </Modal>
    );
}

function ClassDialog({ lesson, onClose }: { lesson: Partial<ClassTime>; onClose: () => void }) {
    const { courses } = useWorkspace();
    const { saveClass, deleteClass } = useActions();
    const { editCourse } = useUi();
    const [form, setForm] = useState({
        courseId: lesson.courseId ?? courses[0]?.id ?? 0, weekday: lesson.weekday ?? 0,
        start: formatTime(lesson.start ?? 540), end: formatTime(lesson.end ?? 600), place: lesson.place ?? '',
    });
    const [error, setError] = useState('');

    if (courses.length === 0) {
        return <Modal title="Add a class" onClose={onClose}><p className="text-muted">A class belongs to a course, so add one first.</p><div className="mt-5 flex justify-end"><button className="btn-main" onClick={() => { onClose(); editCourse('new'); }}>New course</button></div></Modal>;
    }
    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        const draft = { ...form, start: parseTime(form.start), end: parseTime(form.end), place: form.place.trim() };
        if (draft.end <= draft.start) { setError('The class has to end after it starts.'); return; }
        saveClass(lesson.id ?? null, draft);
        onClose();
    };
    return (
        <Modal title={lesson.id ? 'Edit class' : 'Add a class'} onClose={onClose}>
            <form onSubmit={submit} className="grid grid-cols-2 gap-x-3 gap-y-4">
                <label className="space-y-1.5"><span className="eyebrow">Course</span><select className="input" value={form.courseId} onChange={(event) => setForm({ ...form, courseId: Number(event.target.value) })}>{courses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}</select></label>
                <label className="space-y-1.5"><span className="eyebrow">Every</span><select className="input" value={form.weekday} onChange={(event) => setForm({ ...form, weekday: Number(event.target.value) })}>{DAY_NAMES.map((day, i) => <option key={day} value={i}>{day}</option>)}</select></label>
                <label className="space-y-1.5"><span className="eyebrow">Starts</span><input type="time" required className="input" value={form.start} onChange={(event) => setForm({ ...form, start: event.target.value })} /></label>
                <label className="space-y-1.5"><span className="eyebrow">Ends</span><input type="time" required className="input" value={form.end} onChange={(event) => setForm({ ...form, end: event.target.value })} /></label>
                <label className="col-span-2 space-y-1.5"><span className="eyebrow">Room</span><input maxLength={80} className="input" value={form.place} onChange={(event) => setForm({ ...form, place: event.target.value })} /></label>
                {error && <p role="alert" className="col-span-2 text-danger">{error}</p>}
                <div className="col-span-2 flex justify-end gap-2 border-t border-line pt-4">
                    {lesson.id && <button type="button" className="btn-danger mr-auto" onClick={() => { deleteClass(lesson.id!); onClose(); }}>Delete</button>}
                    <button type="button" className="btn-plain" onClick={onClose}>Cancel</button>
                    <button className="btn-main">{lesson.id ? 'Save' : 'Add class'}</button>
                </div>
            </form>
        </Modal>
    );
}

export function Dialogs() {
    const { composer, compose, course, editCourse, lesson, editClass } = useUi();
    return (
        <>
            {composer && <TaskComposer {...composer} onClose={() => compose(null)} />}
            {course && <CourseDialog course={course === 'new' ? null : course} onClose={() => editCourse(null)} />}
            {lesson && <ClassDialog lesson={lesson} onClose={() => editClass(null)} />}
        </>
    );
}
