'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import Placeholder from '@tiptap/extension-placeholder';
import StarterKit from '@tiptap/starter-kit';
import { ArrowLeft, Bold, Code, Heading2, Italic, List, ListOrdered, ListTodo, Quote, Trash2 } from 'lucide-react';
import type { Note } from '@/shared/types';
import { api } from '@/lib/api';
import { useActions, useWorkspace } from '@/lib/workspace';
import { useCourseOptions } from '../task-panel';
import { Blank, Dot, Modal, Pick } from '../ui';

function Toolbar({ editor }: { editor: Editor }) {
    const active = useEditorState({
        editor,
        selector: ({ editor: current }) => ({
            bold: current.isActive('bold'), italic: current.isActive('italic'), code: current.isActive('code'), heading: current.isActive('heading', { level: 2 }),
            bullets: current.isActive('bulletList'), numbers: current.isActive('orderedList'), tasks: current.isActive('taskList'), quote: current.isActive('blockquote'),
        }),
    });
    const run = () => editor.chain().focus();
    const tools = [
        ['Heading', Heading2, active.heading, () => run().toggleHeading({ level: 2 }).run()],
        ['Bold', Bold, active.bold, () => run().toggleBold().run()],
        ['Italic', Italic, active.italic, () => run().toggleItalic().run()],
        ['Code', Code, active.code, () => run().toggleCode().run()],
        ['Bulleted list', List, active.bullets, () => run().toggleBulletList().run()],
        ['Numbered list', ListOrdered, active.numbers, () => run().toggleOrderedList().run()],
        ['Checklist', ListTodo, active.tasks, () => run().toggleTaskList().run()],
        ['Quote', Quote, active.quote, () => run().toggleBlockquote().run()],
    ] as const;
    return (
        <div role="toolbar" aria-label="Formatting" className="flex overflow-x-auto">
            {tools.map(([label, Icon, on, work]) => <button key={label} aria-label={label} title={label} aria-pressed={on} onClick={work} className={`btn-icon ${on ? 'bg-active text-ink' : ''}`}><Icon size={16} /></button>)}
        </div>
    );
}

function NoteEditor({ note }: { note: Note }) {
    const { notes, courseOf } = useWorkspace();
    const { updateNote, deleteNote } = useActions();
    const router = useRouter();
    const options = useCourseOptions();
    const [state, setState] = useState<'saved' | 'editing' | 'failed'>('saved');
    const [confirming, setConfirming] = useState(false);
    const courseId = notes.find((item) => item.id === note.id)?.courseId ?? null;

    // Typing is saved half a second after it stops, and straight away when leaving.
    const pending = useRef<{ title?: string; content?: string; preview?: string }>({});
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const flush = useCallback(() => {
        clearTimeout(timer.current);
        const changes = pending.current;
        if (Object.keys(changes).length === 0) return;
        pending.current = {};
        void updateNote(note.id, changes).then((saved) => {
            if (!saved) pending.current = { ...changes, ...pending.current };
            setState(saved ? (Object.keys(pending.current).length ? 'editing' : 'saved') : 'failed');
        });
    }, [note.id, updateNote]);
    const queue = useCallback((changes: typeof pending.current) => {
        pending.current = { ...pending.current, ...changes };
        setState('editing');
        clearTimeout(timer.current);
        timer.current = setTimeout(flush, 500);
    }, [flush]);
    useEffect(() => {
        const warn = (event: BeforeUnloadEvent) => { if (Object.keys(pending.current).length) { flush(); event.preventDefault(); } };
        window.addEventListener('beforeunload', warn);
        return () => { window.removeEventListener('beforeunload', warn); flush(); };
    }, [flush]);

    const editor = useEditor({
        immediatelyRender: false,
        extensions: [StarterKit.configure({ link: { openOnClick: false, protocols: ['https', 'http', 'mailto'] } }), TaskList, TaskItem.configure({ nested: true }), Placeholder.configure({ placeholder: 'Start writing. Type # for a heading, - for a list, [ ] for a checklist.' })],
        content: note.content,
        editorProps: { attributes: { class: 'prose-note min-h-[50dvh]', 'aria-label': 'Note' } },
        onUpdate: ({ editor: current }) => queue({ content: current.getHTML(), preview: current.getText({ blockSeparator: ' ' }).slice(0, 200) }),
    });

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <header className="flex flex-wrap items-center gap-1.5 border-b border-line px-3 py-2">
                <button className="btn-icon" aria-label="Back" onClick={() => router.back()}><ArrowLeft size={17} /></button>
                <Pick label="Course" value={courseId} options={options} onChange={(next) => { void updateNote(note.id, { courseId: next }); }}><Dot course={courseOf(courseId)} /><span className="truncate">{courseOf(courseId)?.name ?? 'No course'}</span></Pick>
                <span className={`text-[13px] ${state === 'failed' ? 'text-danger' : 'text-muted'}`} role="status">{{ saved: 'Saved', editing: 'Saving…', failed: 'Not saved' }[state]}</span>
                {state === 'failed' && <button className="btn-plain h-7!" onClick={flush}>Try again</button>}
                <div className="ml-auto flex min-w-0 items-center max-sm:order-last max-sm:w-full">{editor && <Toolbar editor={editor} />}</div>
                <button className="btn-icon max-sm:ml-auto" aria-label="Delete note" title="Delete" onClick={() => setConfirming(true)}><Trash2 size={16} /></button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto">
                <div className="mx-auto max-w-2xl px-5 py-10">
                    <input defaultValue={note.title} maxLength={200} aria-label="Title" placeholder="Untitled" className="mb-5 w-full bg-transparent text-3xl font-semibold tracking-[-0.025em] placeholder:text-faint focus:outline-none"
                        onChange={(event) => queue({ title: event.target.value })} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); editor?.commands.focus('start'); } }} />
                    <EditorContent editor={editor} />
                </div>
            </div>
            {confirming && (
                <Modal title="Delete this note?" onClose={() => setConfirming(false)}>
                    <p className="text-muted">This can’t be undone.</p>
                    <div className="mt-6 flex justify-end gap-2"><button className="btn-plain" onClick={() => setConfirming(false)}>Cancel</button><button className="btn-danger" onClick={() => { clearTimeout(timer.current); pending.current = {}; deleteNote(note.id); router.push('/notes'); }}>Delete note</button></div>
                </Modal>
            )}
        </div>
    );
}

export function NotePage({ id }: { id: number }) {
    // Always read again when opened, so a note edited on another device is never overwritten with an old copy.
    const { data, error, isFetching } = useQuery({ queryKey: ['note', id], queryFn: () => api<Note>('GET', `notes/${id}`), staleTime: 0, gcTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false });
    if (error) return <Blank title="This note couldn’t be opened">{error.message}</Blank>;
    if (!data || isFetching) return <p role="status" className="p-8 text-muted">Opening note…</p>;
    return <NoteEditor note={data} />;
}
