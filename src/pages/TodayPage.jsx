import { Link } from 'react-router';
import { Timer } from 'lucide-react';
import { usePlanner } from '../planner';
import { addDays, compareDueDates, daysUntilDue, toDayKey } from '../utils/dates';
import { currentStreak, focusMinutesOn, formatMinutes } from '../utils/stats';
import QuickAdd from '../components/QuickAdd';
import { TaskSection } from '../components/TaskRow';

const greeting = (hour) => (hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening');

export default function TodayPage() {
    const { user, tasks, focus } = usePlanner();
    const now = new Date();
    const today = toDayKey(now);

    const open = tasks.filter((task) => !task.completed).sort(compareDueDates);
    const within = (from, to) => open.filter((task) => task.dueDate && daysUntilDue(task.dueDate) >= from && daysUntilDue(task.dueDate) <= to);
    const overdue = within(-Infinity, -1);
    const dueToday = within(0, 0);
    const thisWeek = within(1, 7);
    const doneToday = tasks.filter((task) => task.completedAt && toDayKey(new Date(task.completedAt)) === today);
    const someday = open.filter((task) => !task.dueDate).slice(0, 5);

    const minutes = focusMinutesOn(focus, today);
    const progress = Math.min(100, Math.round((minutes / user.dailyGoal) * 100));
    const streak = currentStreak({ tasks, focus }, now);
    const week = Array.from({ length: 7 }, (_, i) => {
        const date = addDays(now, i);
        return { date, count: open.filter((task) => task.dueDate === toDayKey(date)).length };
    });

    return (
        <div className="space-y-8">
            <header>
                <p className="text-muted">{now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
                <h1 className="mt-1 text-3xl [overflow-wrap:anywhere] sm:text-4xl">{greeting(now.getHours())}, {user.name}</h1>
            </header>

            <QuickAdd />

            <div className="grid items-start gap-8 lg:grid-cols-[1fr_17rem]">
                <div className="space-y-8">
                    <TaskSection title="Overdue" tasks={overdue} tone="danger" />
                    {dueToday.length > 0 ? <TaskSection title="Due today" tasks={dueToday} /> : (
                        <section>
                            <h2 className="mb-2 text-lg">Due today</h2>
                            <p className="panel p-5 text-muted">
                                {tasks.length === 0
                                    ? 'Your planner is empty. Add the first thing on your mind above.'
                                    : overdue.length > 0 ? 'Nothing due today, so it’s a good day to catch up.' : 'Nothing due today.'}
                            </p>
                        </section>
                    )}
                    <TaskSection title="Next 7 days" tasks={thisWeek} />
                    <TaskSection title="No due date" tasks={someday} />
                    <TaskSection title="Done today" tasks={doneToday} />
                </div>

                <aside className="space-y-4 max-lg:grid max-lg:gap-4 max-lg:space-y-0 sm:max-lg:grid-cols-2">
                    <section className="panel p-5">
                        <h2 className="text-lg">Focus today</h2>
                        <p className="mt-2"><span className="text-2xl font-semibold">{formatMinutes(minutes)}</span> <span className="text-muted">of {formatMinutes(user.dailyGoal)}</span></p>
                        <div className="mt-3 h-2 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-label="Daily focus goal" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
                            <div className="h-full rounded-full bg-accent" style={{ width: `${progress}%` }} />
                        </div>
                        <Link to="/focus" className="btn-quiet mt-4 w-full"><Timer size={18} /> Start focusing</Link>
                        {streak > 0 && <p className="mt-3 text-sm text-muted">{streak === 1 ? 'You’ve started a streak. Come back tomorrow to keep it.' : `${streak} days in a row`}</p>}
                    </section>
                    <section className="panel p-5">
                        <h2 className="text-lg">Week ahead</h2>
                        <ul className="mt-3 space-y-1.5">
                            {week.map(({ date, count }, i) => (
                                <li key={i} className="flex justify-between gap-3">
                                    <span className={i === 0 ? 'font-semibold' : ''}>{i === 0 ? 'Today' : date.toLocaleDateString('en-GB', { weekday: 'long' })}</span>
                                    <span className={`tabular-nums ${count ? '' : 'text-muted'}`}>{count ? `${count} due` : 'Free'}</span>
                                </li>
                            ))}
                        </ul>
                    </section>
                </aside>
            </div>
        </div>
    );
}
