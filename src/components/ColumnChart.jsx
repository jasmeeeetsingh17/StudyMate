import { useState } from 'react';
import { axisMax } from '../utils/stats';

const PLOT = 176; // px
const fullDate = (date) => date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

// One value per day. `goal` draws a dashed reference line.
export default function ColumnChart({ title, days, valueOf, format, goal }) {
    const [active, setActive] = useState(null);
    const top = axisMax(Math.max(goal ?? 0, ...days.map(valueOf)));
    const ticks = [top, top / 2, 0];
    const labelEvery = days.length > 7 ? 7 : 1;
    const height = (value) => (value / top) * PLOT;

    return (
        <section className="panel p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <h2 className="text-lg">{title}</h2>
                {goal && (
                    <p className="flex items-center gap-2 text-sm text-muted">
                        <span className="w-5 border-t-[1.5px] border-dashed border-muted" /> Goal {goal} min
                    </p>
                )}
            </div>
            <div className="relative mt-5 mb-7 ml-9" style={{ height: PLOT }} onPointerLeave={() => setActive(null)}>
                {ticks.map((tick) => (
                    <div key={tick} className="absolute inset-x-0 border-t border-line" style={{ bottom: height(tick) }}>
                        <span className="absolute right-full mr-2 -translate-y-1/2 text-xs text-muted tabular-nums">{tick}</span>
                    </div>
                ))}
                <div className="absolute inset-0 flex items-end">
                    {days.map((day, i) => {
                        const value = valueOf(day);
                        const text = `${fullDate(day.date)}: ${format(value)}`;
                        return (
                            <div
                                key={i} role="img" tabIndex={0} aria-label={text}
                                className="relative flex h-full flex-1 items-end justify-center px-px"
                                onPointerEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}
                            >
                                <div className="w-full max-w-6 rounded-t bg-accent" style={{ height: height(value), opacity: active === null || active === i ? 1 : 0.55 }} />
                                {(days.length - 1 - i) % labelEvery === 0 && (
                                    <span className="absolute top-full mt-1.5 text-xs whitespace-nowrap text-muted">
                                        {day.date.toLocaleDateString('en-GB', days.length > 7 ? { day: 'numeric', month: 'short' } : { weekday: 'short' })}
                                    </span>
                                )}
                            </div>
                        );
                    })}
                </div>
                {goal && (
                    <div className="pointer-events-none absolute inset-x-0 border-t-[1.5px] border-dashed border-muted" style={{ bottom: height(goal) }} />
                )}
                {active !== null && (
                    <div
                        className="pointer-events-none absolute bottom-full z-10 mb-1 rounded-lg bg-ink px-3 py-1.5 text-sm whitespace-nowrap text-paper"
                        style={{ left: `${((active + 0.5) / days.length) * 100}%`, transform: `translateX(-${((active + 0.5) / days.length) * 100}%)` }}
                    >
                        <strong>{format(valueOf(days[active]))}</strong> {fullDate(days[active].date)}
                    </div>
                )}
            </div>
        </section>
    );
}
