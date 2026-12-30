'use client';
import { Command } from 'cmdk';
import { Dialog } from 'radix-ui';
import { useRouter } from 'next/navigation';
import { BookMarked, FileText, Play, Plus, SunMoon } from 'lucide-react';
import { setTheme } from '@/lib/theme';
import { useFocus } from '@/lib/focus';
import { useUi } from '@/lib/ui';
import { useActions, useWorkspace } from '@/lib/workspace';
import { Dot, KIND_ICONS } from './ui';
import { PAGES } from './pages';

const GROUP = '[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-[13px] [&_[cmdk-group-heading]]:text-muted';

// Every word has to appear. Matches at the start of the text, then at the start of a word, come first.
export const matchScore = (value: string, search: string) => {
    const text = value.toLowerCase();
    const scores = search.toLowerCase().split(/\s+/).filter(Boolean).map((word) => (text.startsWith(word) ? 1 : text.includes(` ${word}`) ? 0.7 : text.includes(word) ? 0.4 : 0));
    return scores.length ? Math.min(...scores) : 1;
};

export function CommandMenu() {
    const { command, setCommand, openTask, compose, editCourse } = useUi();
    const { tasks, courses, notes, courseOf } = useWorkspace();
    const { createNote } = useActions();
    const focus = useFocus();
    const router = useRouter();
    const run = (work: () => void) => () => { setCommand(false); work(); };
    const item = 'menu-item min-h-10 cursor-pointer';

    return (
        <Dialog.Root open={command} onOpenChange={setCommand}>
            <Dialog.Portal>
                <Dialog.Overlay className="overlay" />
                <Dialog.Content aria-describedby={undefined} className="animate-rise fixed top-[14dvh] left-1/2 z-50 w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border border-line bg-raised shadow-2xl">
                    <Dialog.Title className="sr-only">Search and commands</Dialog.Title>
                    <Command loop filter={matchScore}>
                        <Command.Input placeholder="Search tasks, notes and courses" className="h-13 w-full border-b border-line bg-transparent px-4 text-base placeholder:text-faint focus:outline-none" />
                        <Command.List className="max-h-[55dvh] overflow-y-auto p-1.5">
                            <Command.Empty className="px-3 py-8 text-center text-muted">Nothing found.</Command.Empty>
                            <Command.Group heading="Do" className={GROUP}>
                                <Command.Item className={item} onSelect={run(() => compose({ draft: {} }))}><Plus size={16} className="text-muted" />New task<kbd className="ml-auto text-xs text-muted">N</kbd></Command.Item>
                                <Command.Item className={item} onSelect={run(() => { void createNote(null).then((id) => { if (id) router.push(`/notes/${id}`); }); })}><FileText size={16} className="text-muted" />New note</Command.Item>
                                <Command.Item className={item} onSelect={run(() => editCourse('new'))}><BookMarked size={16} className="text-muted" />New course</Command.Item>
                                <Command.Item className={item} onSelect={run(() => focus.setOpen(true))}><Play size={16} className="text-muted" />Start focusing<kbd className="ml-auto text-xs text-muted">F</kbd></Command.Item>
                                <Command.Item className={item} onSelect={run(() => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'))}><SunMoon size={16} className="text-muted" />Switch between light and dark</Command.Item>
                            </Command.Group>
                            <Command.Group heading="Go to" className={GROUP}>
                                {PAGES.map(({ href, label, icon: Icon }) => <Command.Item key={href} className={item} onSelect={run(() => router.push(href))}><Icon size={16} className="text-muted" />{label}</Command.Item>)}
                                {courses.map((course) => <Command.Item key={course.id} value={`${course.name} ${course.code} course-${course.id}`} className={item} onSelect={run(() => router.push(`/courses/${course.id}`))}><Dot course={course} className="mx-1 size-2" />{course.name}</Command.Item>)}
                            </Command.Group>
                            <Command.Group heading="Tasks" className={GROUP}>
                                {tasks.filter((task) => !task.completedAt).map((task) => {
                                    const Icon = KIND_ICONS[task.kind];
                                    return <Command.Item key={task.id} value={`${task.title} ${courseOf(task.courseId)?.name ?? ''} task-${task.id}`} className={item} onSelect={run(() => openTask(task.id))}><Icon size={16} className="shrink-0 text-muted" /><span className="truncate">{task.title}</span></Command.Item>;
                                })}
                            </Command.Group>
                            <Command.Group heading="Notes" className={GROUP}>
                                {notes.map((note) => <Command.Item key={note.id} value={`${note.title} ${note.preview} note-${note.id}`} className={item} onSelect={run(() => router.push(`/notes/${note.id}`))}><FileText size={16} className="shrink-0 text-muted" /><span className="truncate">{note.title || 'Untitled'}</span></Command.Item>)}
                            </Command.Group>
                        </Command.List>
                    </Command>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
