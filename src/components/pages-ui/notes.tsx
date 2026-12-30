'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import { relativeDay, toDay } from '@/shared/dates';
import type { NoteMeta } from '@/shared/types';
import { useNow } from '@/lib/now';
import { useActions, useWorkspace } from '@/lib/workspace';
import { Blank, Dot, Header } from '../ui';

export function NoteCard({ note, showCourse = true }: { note: NoteMeta; showCourse?: boolean }) {
    const { courseOf } = useWorkspace();
    const { today } = useNow();
    const course = courseOf(note.courseId);
    return (
        <Link href={`/notes/${note.id}`} className="block h-full rounded-xl border border-line p-4 hover:border-line-strong hover:bg-hover">
            <span className="block truncate font-medium">{note.title || 'Untitled'}</span>
            <span className="mt-1 line-clamp-2 text-muted">{note.preview || 'Empty note'}</span>
            <span className="mt-3 flex items-center gap-3 text-[13px] text-muted">{showCourse && course && <span className="flex min-w-0 items-center gap-1.5"><Dot course={course} /><span className="truncate">{course.name}</span></span>}<span className="shrink-0">{relativeDay(toDay(new Date(note.updatedAt)), today)}</span></span>
        </Link>
    );
}

export function NotesPage() {
    const { notes } = useWorkspace();
    const { createNote } = useActions();
    const router = useRouter();
    const [search, setSearch] = useState('');
    const create = <button className="btn-main" onClick={() => { void createNote(null).then((id) => { if (id) router.push(`/notes/${id}`); }); }}><Plus size={16} /> New note</button>;
    const query = search.trim().toLowerCase();
    const shown = notes.filter((note) => !query || `${note.title} ${note.preview}`.toLowerCase().includes(query)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return (
        <div className="min-h-0 flex-1 overflow-y-auto">
            <Header title="Notes">{notes.length > 0 && <><input type="search" aria-label="Search notes" placeholder="Search notes" className="input h-8! w-48 pointer-coarse:h-10!" value={search} onChange={(event) => setSearch(event.target.value)} />{create}</>}</Header>
            {notes.length === 0 ? <Blank title="No notes yet" action={create}>Write lecture notes and keep them with their course.</Blank>
                : shown.length === 0 ? <Blank title="No notes match">Try a different word.</Blank>
                    : <ul className="grid gap-3 px-5 pb-12 sm:grid-cols-2 sm:px-8 xl:grid-cols-3">{shown.map((note) => <li key={note.id}><NoteCard note={note} /></li>)}</ul>}
        </div>
    );
}
