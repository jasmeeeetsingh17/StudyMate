import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { CalendarDays, ChartNoAxesColumn, ListTodo, Plus, Settings, Sun, Timer } from 'lucide-react';
import { usePlanner } from '../planner';
import { formatClock, useFocusTimer } from '../focusTimer';
import Dialog from './Dialog';
import TaskDialog from './TaskDialog';

const PAGES = [
    { to: '/', label: 'Today', icon: Sun },
    { to: '/tasks', label: 'Tasks', icon: ListTodo },
    { to: '/calendar', label: 'Calendar', icon: CalendarDays },
    { to: '/focus', label: 'Focus', icon: Timer },
    { to: '/progress', label: 'Progress', icon: ChartNoAxesColumn },
];

const SHORTCUTS = [['N', 'New task'], ['/', 'Search tasks'], ['?', 'Show shortcuts'], ['Esc', 'Close a window']];

const Logo = () => (
    <Link to="/" className="flex items-center gap-2.5 font-display text-xl font-semibold tracking-tight">
        <img src="/icon.svg" alt="" className="size-8" /> StudyMate
    </Link>
);

export default function Layout() {
    const { status, reload, user } = usePlanner();
    const timer = useFocusTimer();
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const [dialogTask, setDialogTask] = useState(null);
    const [helpOpen, setHelpOpen] = useState(false);

    const openTask = useCallback((task = {}) => setDialogTask(task), []);
    const outlet = useMemo(() => ({ openTask }), [openTask]);

    useEffect(() => { window.scrollTo?.(0, 0); }, [pathname]);

    useEffect(() => {
        const onKeyDown = (event) => {
            const typing = event.target.closest?.('input, textarea, select, dialog');
            if (typing || event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return;
            const action = {
                n: () => openTask(),
                '/': () => navigate('/tasks', { state: { focusSearch: Date.now() } }),
                '?': () => setHelpOpen(true),
            }[event.key.toLowerCase()];
            if (action) {
                event.preventDefault();
                action();
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [navigate, openTask]);

    const timerBadge = timer.started && pathname !== '/focus' && (
        <Link to="/focus" className="btn-quiet px-3 tabular-nums">
            <Timer size={17} /> {formatClock(timer.remaining)}{!timer.running && ' paused'}
        </Link>
    );
    const profile = (
        <NavLink to="/settings" className={({ isActive }) => `flex min-h-11 min-w-0 items-center gap-3 rounded-lg px-3 hover:bg-sunken ${isActive ? 'font-semibold' : ''}`}>
            <Settings size={20} className="shrink-0" /> <span className="truncate max-lg:sr-only">{user.name}</span><span className="sr-only">, settings</span>
        </NavLink>
    );

    return (
        <div className="lg:grid lg:min-h-dvh lg:grid-cols-[15rem_1fr]">
            <aside className="sticky top-0 hidden h-dvh flex-col gap-6 border-r border-line p-4 lg:flex">
                <div className="px-2 pt-2"><Logo /></div>
                <button className="btn-primary" onClick={() => openTask()}><Plus size={18} /> New task</button>
                <nav aria-label="Main" className="flex flex-col gap-1">
                    {PAGES.map(({ to, label, icon: Icon }) => (
                        <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-lg px-3 hover:bg-sunken ${isActive ? 'font-semibold' : 'text-muted'}`}>
                            {({ isActive }) => <><Icon size={20} /> <span className={isActive ? 'marked -mx-1.5' : ''}>{label}</span></>}
                        </NavLink>
                    ))}
                </nav>
                <div className="mt-auto flex flex-col gap-2">
                    {timerBadge}
                    {profile}
                    <button className="min-h-9 px-3 text-left text-sm text-muted hover:text-ink" onClick={() => setHelpOpen(true)}>Keyboard shortcuts</button>
                </div>
            </aside>

            <header className="flex items-center justify-between gap-2 px-4 pt-3 lg:hidden">
                <Logo />
                <div className="flex items-center">{timerBadge}{profile}</div>
            </header>

            <main className="mx-auto w-full max-w-5xl px-4 pt-6 pb-32 sm:px-8 lg:pt-10 lg:pb-16">
                {status === 'loading' && <p role="status" className="text-muted">Loading your planner…</p>}
                {status === 'error' && (
                    <div className="panel p-8 text-center">
                        <h1 className="text-xl">Your planner didn’t load</h1>
                        <button className="btn-primary mt-4" onClick={reload}>Try again</button>
                    </div>
                )}
                {status === 'ready' && <Outlet context={outlet} />}
            </main>

            <button className="btn-primary fixed right-4 bottom-22 z-20 size-14 rounded-2xl p-0 shadow-lg lg:hidden" onClick={() => openTask()} aria-label="New task"><Plus size={26} /></button>
            <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
                {PAGES.map(({ to, label, icon: Icon }) => (
                    <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex min-h-16 flex-col items-center justify-center gap-1 text-xs ${isActive ? 'font-semibold' : 'text-muted'}`}>
                        {({ isActive }) => <><Icon size={21} /><span className={isActive ? 'marked' : ''}>{label}</span></>}
                    </NavLink>
                ))}
            </nav>

            {dialogTask && <TaskDialog task={dialogTask} onClose={() => setDialogTask(null)} />}
            {helpOpen && (
                <Dialog title="Keyboard shortcuts" onClose={() => setHelpOpen(false)}>
                    <dl className="divide-y divide-line">
                        {SHORTCUTS.map(([key, action]) => (
                            <div key={key} className="flex items-center justify-between py-2.5">
                                <dt>{action}</dt>
                                <dd><kbd className="rounded-md border border-line bg-sunken px-2.5 py-1 font-sans text-sm font-medium">{key}</kbd></dd>
                            </div>
                        ))}
                    </dl>
                </Dialog>
            )}
        </div>
    );
}
