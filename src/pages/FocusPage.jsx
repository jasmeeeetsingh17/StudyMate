import { Pause, Play, RotateCcw } from 'lucide-react';
import { usePlanner } from '../planner';
import { formatClock, useFocusTimer } from '../focusTimer';
import { compareDueDates, toDayKey } from '../utils/dates';
import { focusMinutesOn, formatMinutes } from '../utils/stats';

export default function FocusPage() {
    const { user, tasks, focus, subjects, setCompleted } = usePlanner();
    const timer = useFocusTimer();
    const isFocus = timer.phase === 'focus';
    const current = tasks.find((task) => task.id === timer.taskId);
    const open = tasks.filter((task) => !task.completed || task.id === timer.taskId).sort(compareDueDates);
    const today = toDayKey(new Date());
    const sessions = focus.filter((session) => toDayKey(new Date(session.completedAt)) === today).reverse();
    const left = timer.remaining / (timer.minutes * 60000);
    const radius = 140;
    const around = 2 * Math.PI * radius;

    const describe = (session) => tasks.find((task) => task.id === session.taskId)?.title
        ?? subjects.find((subject) => subject.id === session.subjectId)?.name ?? 'Focus session';

    return (
        <div className="space-y-8">
            <h1 className="text-3xl">Focus</h1>
            <div className="grid items-start gap-8 lg:grid-cols-[1fr_17rem]">
                <section className="panel flex flex-col items-center gap-6 px-4 py-8 sm:px-8">
                    <div role="group" aria-label="Timer type" className="flex rounded-lg border border-line p-1">
                        {[['focus', 'Focus'], ['break', 'Break']].map(([key, label]) => (
                            <button key={key} aria-pressed={timer.phase === key} disabled={timer.started} onClick={() => timer.setPhase(key)} className={`min-h-9 rounded-md px-5 ${timer.phase === key ? 'bg-sunken font-semibold' : 'text-muted'}`}>{label}</button>
                        ))}
                    </div>

                    <div className="relative grid w-full max-w-72 place-items-center">
                        <svg viewBox="0 0 300 300" className="w-full -rotate-90" aria-hidden="true">
                            <circle cx="150" cy="150" r={radius} fill="none" stroke="var(--sunken)" strokeWidth="14" />
                            <circle cx="150" cy="150" r={radius} fill="none" stroke="var(--accent)" strokeWidth="14" strokeDasharray={around} strokeDashoffset={around * (1 - left)} />
                        </svg>
                        <p role="timer" className="absolute font-display text-6xl font-semibold tabular-nums">{formatClock(timer.remaining)}</p>
                    </div>

                    <div className="flex flex-wrap justify-center gap-2">
                        {timer.running
                            ? <button className="btn-primary min-w-32" onClick={timer.pause}><Pause size={18} /> Pause</button>
                            : <button className="btn-primary min-w-32" onClick={timer.start}><Play size={18} /> {timer.started ? 'Resume' : 'Start'}</button>}
                        {timer.started && <button className="btn-quiet" onClick={timer.reset}><RotateCcw size={17} /> Reset</button>}
                        {timer.started && isFocus && timer.elapsedMinutes >= 1 && <button className="btn-quiet" onClick={timer.finishEarly}>Finish and log {timer.elapsedMinutes} min</button>}
                    </div>

                    {isFocus && (
                        <div className="grid w-full max-w-md gap-4 sm:grid-cols-[1fr_8rem]">
                            <div className="min-w-0">
                                <label className="label" htmlFor="focus-task">Working on</label>
                                <select id="focus-task" className="field" value={current ? timer.taskId : ''} onChange={(event) => timer.setTaskId(Number(event.target.value) || null)}>
                                    <option value="">Nothing specific</option>
                                    {open.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="label" htmlFor="focus-length">Length</label>
                                <select id="focus-length" className="field" disabled={timer.started} value={timer.focusMinutes} onChange={(event) => timer.setFocusMinutes(Number(event.target.value))}>
                                    {[15, 25, 40, 50, 90].map((minutes) => <option key={minutes} value={minutes}>{minutes} min</option>)}
                                </select>
                            </div>
                        </div>
                    )}
                    {current && !current.completed && <button className="btn-quiet max-w-full" onClick={() => setCompleted([current.id], true)}><span className="truncate">Mark “{current.title}” done</span></button>}
                </section>

                <section className="panel p-5">
                    <h2 className="text-lg">Today</h2>
                    <p className="mt-2"><span className="text-2xl font-semibold">{formatMinutes(focusMinutesOn(focus, today))}</span> <span className="text-muted">of {formatMinutes(user.dailyGoal)}</span></p>
                    {sessions.length === 0 ? <p className="mt-3 text-muted">Finished sessions are listed here.</p> : (
                        <ul className="mt-3 divide-y divide-line">
                            {sessions.map((session) => (
                                <li key={session.id} className="flex justify-between gap-3 py-2">
                                    <span className="min-w-0 truncate">{describe(session)}</span>
                                    <span className="shrink-0 text-muted tabular-nums">{session.minutes} min</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </div>
    );
}
