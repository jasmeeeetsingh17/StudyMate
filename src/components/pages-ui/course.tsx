'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Plus } from 'lucide-react';
import { addDays, formatDuration, formatTime, toDay } from '@/shared/dates';
import { useNow } from '@/lib/now';
import { byDue } from '@/lib/plan';
import { useUi } from '@/lib/ui';
import { useActions, useWorkspace } from '@/lib/workspace';
import { AddTask } from '../add-task';
import { DAY_NAMES } from '../dialogs';
import { TaskGroup } from '../task-row';
import { Blank, Header, courseColor } from '../ui';
import { NoteCard } from './notes';

export function CoursePage({ id }: { id: number }) {
    const space = useWorkspace();
    const { createNote } = useActions();
    const { editCourse, editClass } = useUi();
    const { today } = useNow();
    const router = useRouter();
    const [showDone, setShowDone] = useState(false);
    const course = space.courseOf(id);
    if (!course) return <Blank title="This course doesn’t exist">It may have been deleted.</Blank>;

    const tasks = space.tasks.filter((task) => task.courseId === id);
    const open = tasks.filter((task) => !task.completedAt).sort(byDue);
    const done = tasks.filter((task) => task.completedAt);
    const notes = space.notes.filter((note) => note.courseId === id);
    const lessons = space.classes.filter((lesson) => lesson.courseId === id).sort((a, b) => a.weekday - b.weekday || a.start - b.start);
    const since = addDays(today, -6);
    const week = space.focus.filter((item) => item.courseId === id && toDay(new Date(item.completedAt)) >= since).reduce((sum, item) => sum + item.minutes, 0);

    return (
        <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="h-1.5" style={{ background: courseColor(course) }} />
            <Header title={course.name} detail={[course.code, week > 0 ? `${formatDuration(week)} studied in the last 7 days` : 'No study logged in the last 7 days'].filter(Boolean).join(', ')}>
                <button className="btn-soft" onClick={() => editCourse(course)}><Pencil size={14} /> Edit</button>
            </Header>
            <div className="grid gap-x-10 gap-y-8 px-3 pb-12 sm:px-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
                <div className="min-w-0 space-y-7">
                    <div className="px-1"><AddTask defaults={{ courseId: id }} placeholder={`Add a task to ${course.name}`} /></div>
                    <TaskGroup title="Exams" tasks={open.filter((task) => task.kind === 'exam')} showCourse={false} />
                    <TaskGroup title="To do" tasks={open.filter((task) => task.kind !== 'exam')} showCourse={false} />
                    {open.length === 0 && <p className="px-2 text-muted">Nothing open for this course.</p>}
                    {done.length > 0 && (showDone ? <TaskGroup title="Done" tasks={done} showCourse={false} aside={<button className="btn-plain h-7!" onClick={() => setShowDone(false)}>Hide</button>} /> : <button className="btn-plain px-2" onClick={() => setShowDone(true)}>Show {done.length} done</button>)}
                </div>
                <div className="space-y-7 px-2">
                    <section>
                        <div className="flex h-8 items-center justify-between"><h2 className="eyebrow">Classes</h2><button className="btn-icon" aria-label="Add a class" onClick={() => editClass({ courseId: id })}><Plus size={16} /></button></div>
                        {lessons.length === 0 ? <p className="text-muted">No class times yet.</p> : <ul>{lessons.map((lesson) => (
                            <li key={lesson.id}><button className="-mx-2 flex w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-hover" onClick={() => editClass(lesson)}><span>{DAY_NAMES[lesson.weekday]}<span className="text-muted">{lesson.place && `, ${lesson.place}`}</span></span><span className="text-muted tabular-nums">{formatTime(lesson.start)} to {formatTime(lesson.end)}</span></button></li>
                        ))}</ul>}
                    </section>
                    <section>
                        <div className="flex h-8 items-center justify-between"><h2 className="eyebrow">Notes</h2><button className="btn-icon" aria-label="New note" onClick={() => { void createNote(id).then((note) => { if (note) router.push(`/notes/${note}`); }); }}><Plus size={16} /></button></div>
                        {notes.length === 0 ? <p className="text-muted">Keep lecture notes next to the work they’re for.</p> : <ul className="space-y-2">{notes.map((note) => <li key={note.id}><NoteCard note={note} showCourse={false} /></li>)}</ul>}
                    </section>
                </div>
            </div>
        </div>
    );
}
