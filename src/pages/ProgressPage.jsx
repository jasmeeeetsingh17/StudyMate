import { useState } from 'react';
import { usePlanner } from '../planner';
import { isOverdue } from '../utils/dates';
import { currentStreak, dailyTotals, formatMinutes, subjectTotals } from '../utils/stats';
import ColumnChart from '../components/ColumnChart';
import SubjectTag, { subjectColor } from '../components/SubjectTag';

const count = (n) => `${n} ${n === 1 ? 'task' : 'tasks'}`;

export default function ProgressPage() {
    const { user, tasks, focus, subjects } = usePlanner();
    const [range, setRange] = useState(7);
    const days = dailyTotals({ tasks, focus }, range);
    const bySubject = subjectTotals({ tasks, focus, subjects }, range);
    const byMinutes = bySubject.some((subject) => subject.minutes > 0);
    const amount = (subject) => (byMinutes ? subject.minutes : subject.done);
    const most = Math.max(1, ...bySubject.map(amount));
    const sum = (key) => days.reduce((total, day) => total + day[key], 0);
    const streak = currentStreak({ tasks, focus });
    const overdue = tasks.filter((task) => isOverdue(task)).length;

    const tiles = [
        ['Focus time', formatMinutes(sum('minutes'))],
        ['Tasks finished', sum('done')],
        ['Days on goal', `${days.filter((day) => day.minutes >= user.dailyGoal).length} of ${range}`],
    ];

    return (
        <div className="space-y-6">
            <header>
                <h1 className="text-3xl">Progress</h1>
                <p className="mt-1 text-muted">
                    {streak > 0 ? `${streak}-day streak` : 'No streak right now'}, {overdue > 0 ? `${count(overdue)} overdue` : 'nothing overdue'}
                </p>
            </header>

            <div role="group" aria-label="Period" className="flex w-fit rounded-lg border border-line bg-surface p-1">
                {[7, 30].map((n) => <button key={n} aria-pressed={range === n} onClick={() => setRange(n)} className={`min-h-9 rounded-md px-4 ${range === n ? 'bg-sunken font-semibold' : 'text-muted'}`}>Last {n} days</button>)}
            </div>

            <dl className="panel grid divide-line max-sm:divide-y sm:grid-cols-3 sm:divide-x">
                {tiles.map(([label, value]) => (
                    <div key={label} className="p-5"><dt className="text-sm text-muted">{label}</dt><dd className="mt-1 text-2xl font-semibold">{value}</dd></div>
                ))}
            </dl>

            <div className="grid gap-6 md:grid-cols-2">
                <ColumnChart title="Focus minutes per day" days={days} valueOf={(day) => day.minutes} format={formatMinutes} goal={user.dailyGoal} />
                <ColumnChart title="Tasks finished per day" days={days} valueOf={(day) => day.done} format={count} />
            </div>

            <section className="panel p-5">
                <h2 className="text-lg">{byMinutes ? 'Focus time by subject' : 'Finished tasks by subject'}</h2>
                {bySubject.length === 0 ? <p className="mt-2 text-muted">Finish a task or a focus session to see which subjects get your time.</p> : (
                    <ul className="mt-4 space-y-3">
                        {bySubject.map((subject) => (
                            <li key={subject.id ?? 'none'} className="grid grid-cols-[7rem_1fr] items-center gap-3 sm:grid-cols-[10rem_1fr]">
                                <SubjectTag subject={subject} />
                                <span className="flex items-center gap-2">
                                    <span className="h-4 min-w-0.5 rounded-r" style={{ width: `${(amount(subject) / most) * 75}%`, background: subjectColor(subject) }} />
                                    <span className="text-sm whitespace-nowrap tabular-nums">{byMinutes ? formatMinutes(subject.minutes) : count(subject.done)}</span>
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <details className="panel p-5">
                <summary className="cursor-pointer font-medium">See the numbers as a table</summary>
                <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left tabular-nums">
                        <thead className="text-sm text-muted"><tr><th className="py-1 font-medium">Day</th><th className="font-medium">Focus</th><th className="font-medium">Tasks finished</th></tr></thead>
                        <tbody>
                            {[...days].reverse().map((day) => (
                                <tr key={day.date.getTime()} className="border-t border-line">
                                    <td className="py-1.5">{day.date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</td>
                                    <td>{formatMinutes(day.minutes)}</td><td>{day.done}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </details>
        </div>
    );
}
