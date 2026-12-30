'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { DropdownMenu } from 'radix-ui';
import { Toaster } from 'sonner';
import { ChevronsUpDown, Ellipsis, LogOut, Play, Plus, Search, Settings } from 'lucide-react';
import type { Workspace } from '@/shared/types';
import { api } from '@/lib/api';
import { DragProvider } from '@/lib/drag';
import { FocusProvider, formatClock, useFocus } from '@/lib/focus';
import { useNow } from '@/lib/now';
import { UiProvider, useUi } from '@/lib/ui';
import { WorkspaceProvider, useWorkspace } from '@/lib/workspace';
import { CommandMenu } from './command';
import { Dialogs } from './dialogs';
import { FocusMode } from './focus-mode';
import { PAGES } from './pages';
import { TaskPanel } from './task-panel';
import { Dot, Modal } from './ui';

const logout = () => { void api('POST', 'auth/logout').finally(() => window.location.assign('/')); };

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
    const pathname = usePathname();
    const { courses } = useWorkspace();
    const { editCourse } = useUi();
    const link = (href: string) => `flex h-8 items-center gap-2.5 rounded-lg px-2 pointer-coarse:h-11 ${pathname === href || pathname.startsWith(`${href}/`) ? 'bg-active font-medium' : 'text-muted hover:bg-active/60 hover:text-ink'}`;
    return (
        <>
            <nav aria-label="Main" className="space-y-px">
                {PAGES.map(({ href, label, icon: Icon }) => <Link key={href} href={href} onClick={onNavigate} aria-current={pathname === href ? 'page' : undefined} className={link(href)}><Icon size={16} />{label}</Link>)}
            </nav>
            <nav aria-label="Courses" className="mt-6 space-y-px">
                <div className="flex h-8 items-center justify-between pr-0.5 pl-2"><h2 className="eyebrow">Courses</h2><button className="btn-icon size-7! hover:bg-active" aria-label="New course" title="New course" onClick={() => { onNavigate?.(); editCourse('new'); }}><Plus size={15} /></button></div>
                {courses.map((course) => <Link key={course.id} href={`/courses/${course.id}`} onClick={onNavigate} aria-current={pathname === `/courses/${course.id}` ? 'page' : undefined} className={link(`/courses/${course.id}`)}><Dot course={course} className="mx-1 size-2" /><span className="truncate">{course.name}</span></Link>)}
                {courses.length === 0 && <p className="px-2 text-[13px] text-muted">Add your courses to colour-code everything.</p>}
            </nav>
        </>
    );
}

function TimerBadge({ className = '' }: { className?: string }) {
    const focus = useFocus();
    if (!focus.started) return null;
    return <button className={`flex h-9 items-center gap-2 rounded-lg bg-ink px-3 font-medium text-panel tabular-nums ${className}`} onClick={() => focus.setOpen(true)}><Play size={13} fill="currentColor" />{formatClock(focus.remaining)}<span className="font-normal opacity-75">{focus.running ? (focus.onBreak ? 'break' : 'focusing') : 'paused'}</span></button>;
}

function Frame({ children }: { children: React.ReactNode }) {
    const { user } = useWorkspace();
    const { compose, setCommand } = useUi();
    const focus = useFocus();
    const router = useRouter();
    const pathname = usePathname();
    const [more, setMore] = useState(false);
    const { setOpen } = focus;

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (document.querySelector('[role="dialog"], [role="menu"]')) return;
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setCommand(true); return; }
            const typing = event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable="true"]');
            if (typing || event.metaKey || event.ctrlKey || event.altKey) return;
            const work = { n: () => compose({ draft: {} }), f: () => setOpen(true), t: () => router.push('/today'), w: () => router.push('/week'), '/': () => setCommand(true) }[event.key.toLowerCase()];
            if (work) { event.preventDefault(); work(); }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [compose, router, setCommand, setOpen]);

    const phone = PAGES.slice(0, 3);
    return (
        <div className="flex h-dvh flex-col lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
            <aside className="hidden min-h-0 flex-col p-2 lg:flex">
                <DropdownMenu.Root>
                    <DropdownMenu.Trigger className="flex h-10 items-center gap-2.5 rounded-lg px-2 text-left hover:bg-active/60">
                        {/* eslint-disable-next-line @next/next/no-img-element -- a tiny vector file */}
                        <img src="/icon.svg" alt="" className="size-6" /><span className="min-w-0 flex-1 truncate font-medium">{user.name}</span><ChevronsUpDown size={14} className="text-muted" />
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                        <DropdownMenu.Content align="start" sideOffset={4} className="menu w-56">
                            <p className="truncate px-2 py-1.5 text-[13px] text-muted">{user.isDemo ? 'Demo account' : user.email}</p>
                            <DropdownMenu.Item className="menu-item" onSelect={() => router.push('/settings')}><Settings size={15} className="text-muted" />Settings</DropdownMenu.Item>
                            <DropdownMenu.Item className="menu-item" onSelect={logout}><LogOut size={15} className="text-muted" />Log out</DropdownMenu.Item>
                        </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                </DropdownMenu.Root>
                <div className="mt-2 mb-4 flex gap-1.5">
                    <button className="flex h-8 flex-1 items-center gap-2 rounded-lg border border-line-strong/70 bg-panel/60 px-2 text-muted hover:text-ink" onClick={() => setCommand(true)}><Search size={15} />Search<kbd className="ml-auto text-xs">Ctrl K</kbd></button>
                    <button className="btn-main w-8 px-0" aria-label="New task" title="New task (N)" onClick={() => compose({ draft: {} })}><Plus size={17} /></button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto"><NavLinks /></div>
                <TimerBadge className="mt-2" />
                {user.isDemo && <p className="mt-2 rounded-lg border border-line-strong/70 p-3 text-[13px] text-muted">This is a demo with sample data. It’s deleted after a day. <button className="font-medium text-ink underline underline-offset-2" onClick={() => { void api('POST', 'auth/logout').finally(() => window.location.assign('/signup')); }}>Create an account</button></p>}
            </aside>

            <main className="flex min-h-0 flex-1 flex-col overflow-hidden bg-panel lg:my-2 lg:mr-2 lg:rounded-xl lg:border lg:border-line lg:shadow-xs">{children}</main>

            <TimerBadge className="fixed right-3 bottom-20 z-30 shadow-lg lg:hidden" />
            <nav aria-label="Main" className="grid shrink-0 grid-cols-5 border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] lg:hidden">
                {phone.map(({ href, label, icon: Icon }, i) => (
                    <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined} className={`flex h-14 flex-col items-center justify-center gap-0.5 text-xs ${pathname === href ? 'font-medium' : 'text-muted'}`} style={{ order: i < 2 ? i : 3 }}><Icon size={20} />{label}</Link>
                ))}
                <button aria-label="New task" className="grid h-14 place-items-center" style={{ order: 2 }} onClick={() => compose({ draft: {} })}><span className="grid size-10 place-items-center rounded-xl bg-ink text-panel"><Plus size={20} /></span></button>
                <button className={`flex h-14 flex-col items-center justify-center gap-0.5 text-xs ${phone.some((page) => page.href === pathname) ? 'text-muted' : 'font-medium'}`} style={{ order: 4 }} onClick={() => setMore(true)}><Ellipsis size={20} />More</button>
            </nav>
            {more && (
                <Modal title={user.isDemo ? 'Demo account' : user.name} onClose={() => setMore(false)}>
                    <button className="mb-3 flex h-11 w-full items-center gap-2 rounded-lg border border-line-strong px-3 text-muted" onClick={() => { setMore(false); setCommand(true); }}><Search size={16} />Search</button>
                    <NavLinks onNavigate={() => setMore(false)} />
                    <div className="mt-4 flex gap-2 border-t border-line pt-4"><Link href="/settings" className="btn-soft" onClick={() => setMore(false)}><Settings size={15} />Settings</Link><button className="btn-plain" onClick={logout}><LogOut size={15} />Log out</button></div>
                </Modal>
            )}
            <TaskPanel /><Dialogs /><CommandMenu /><FocusMode />
        </div>
    );
}

export function Shell({ initial, children }: { initial: Workspace; children: React.ReactNode }) {
    // Days and times depend on the student's clock, which only the browser knows.
    const { ready } = useNow();
    if (!ready) return <div className="grid h-dvh place-items-center text-muted" role="status">Opening your workspace…</div>;
    return (
        <WorkspaceProvider initial={initial}>
            <UiProvider><FocusProvider><DragProvider><Frame>{children}</Frame></DragProvider></FocusProvider></UiProvider>
            <Toaster position="bottom-center" offset={24} mobileOffset={{ bottom: 76 }} toastOptions={{ style: { background: 'var(--ink)', color: 'var(--panel)', border: 0 }, actionButtonStyle: { background: 'var(--panel)', color: 'var(--ink)' } }} />
        </WorkspaceProvider>
    );
}
