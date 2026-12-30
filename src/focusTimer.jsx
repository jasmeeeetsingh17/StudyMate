// The timer lives above the pages, so it keeps running while the student moves around.
// It stores the moment it ends rather than counting ticks, so it also survives a reload.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { usePlanner } from './planner';

const FocusTimerContext = createContext(null);
export const useFocusTimer = () => useContext(FocusTimerContext);

const MINUTE = 60 * 1000;
const newPhase = (phase, minutes) => ({ phase, minutes, remaining: minutes * MINUTE, endsAt: null });
const INITIAL = { ...newPhase('focus', 25), focusMinutes: 25, taskId: null, unsaved: [] };

const chime = () => {
    try {
        const audio = new AudioContext();
        [660, 880].forEach((frequency, i) => {
            const tone = audio.createOscillator();
            const volume = audio.createGain();
            const start = audio.currentTime + i * 0.22;
            tone.frequency.value = frequency;
            volume.gain.setValueAtTime(0.15, start);
            volume.gain.exponentialRampToValueAtTime(0.001, start + 0.6);
            tone.connect(volume).connect(audio.destination);
            tone.start(start);
            tone.stop(start + 0.6);
        });
    } catch { /* no sound available */ }
};

export const formatClock = (ms) => {
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
};

export function FocusTimerProvider({ children }) {
    const { user, tasks, addFocus } = usePlanner();
    const storageKey = `studymate_timer_${user.id}`;
    const [timer, setTimer] = useState(() => {
        try {
            return { ...INITIAL, ...JSON.parse(localStorage.getItem(storageKey)) };
        } catch {
            return INITIAL;
        }
    });
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => { localStorage.setItem(storageKey, JSON.stringify(timer)); }, [storageKey, timer]);

    const running = timer.endsAt !== null;
    const remaining = running ? Math.max(0, timer.endsAt - now) : timer.remaining;

    // Ends the focus phase, queues it for saving and lines up a break.
    const finish = useCallback((minutes, completedAt) => {
        setTimer((current) => {
            if (current.phase !== 'focus') return { ...current, ...newPhase('focus', current.focusMinutes) };
            const session = { clientId: current.sessionId, minutes, taskId: current.taskId, completedAt: new Date(completedAt).toISOString() };
            return { ...current, ...newPhase('break', 5), unsaved: [...current.unsaved, session] };
        });
    }, []);

    useEffect(() => {
        if (!running) return undefined;
        const tick = () => {
            const time = Date.now();
            setNow(time);
            if (time < timer.endsAt) return;
            finish(timer.minutes, timer.endsAt);
            chime();
            toast.success(timer.phase === 'focus' ? 'Focus session done. Time for a break!' : 'Break over. Ready when you are.', { id: 'timer' });
        };
        const interval = setInterval(tick, 250);
        tick();
        return () => clearInterval(interval);
    }, [running, timer.endsAt, timer.minutes, timer.phase, finish]);

    // Save finished sessions one at a time. One that fails is tried again
    // a minute later or on the next visit; the server ignores repeats of the same session.
    const saving = useRef(false);
    const [retries, setRetries] = useState(0);
    const next = timer.unsaved[0];
    useEffect(() => {
        if (!next || saving.current) return;
        saving.current = true;
        const subjectId = tasks.find((task) => task.id === next.taskId)?.subjectId ?? null;
        addFocus({ ...next, subjectId }).then((saved) => {
            if (saved) {
                saving.current = false;
                setTimer((current) => ({ ...current, unsaved: current.unsaved.filter((s) => s.clientId !== next.clientId) }));
            } else {
                setTimeout(() => {
                    saving.current = false;
                    setRetries((count) => count + 1);
                }, MINUTE);
            }
        });
    }, [next, tasks, addFocus, retries]);

    useEffect(() => {
        document.title = running ? `${formatClock(remaining)} · StudyMate` : 'StudyMate';
    }, [running, remaining]);

    const elapsedMinutes = Math.floor((timer.minutes * MINUTE - remaining) / MINUTE);

    const value = useMemo(() => ({
        phase: timer.phase,
        focusMinutes: timer.focusMinutes,
        minutes: timer.minutes,
        taskId: timer.taskId,
        running,
        remaining,
        started: running || remaining < timer.minutes * MINUTE,
        elapsedMinutes,
        start: () => {
            const time = Date.now();
            setNow(time);
            setTimer((t) => {
                const fresh = t.remaining === t.minutes * MINUTE;
                return { ...t, endsAt: time + t.remaining, sessionId: fresh || !t.sessionId ? crypto.randomUUID?.() ?? `${time}-${Math.random()}` : t.sessionId };
            });
        },
        pause: () => setTimer((t) => ({ ...t, remaining: Math.max(0, t.endsAt - Date.now()), endsAt: null })),
        reset: () => setTimer((t) => ({ ...t, ...newPhase(t.phase, t.minutes) })),
        finishEarly: () => finish(elapsedMinutes, Date.now()),
        setPhase: (phase) => setTimer((t) => ({ ...t, ...newPhase(phase, phase === 'focus' ? t.focusMinutes : 5) })),
        setFocusMinutes: (minutes) => setTimer((t) => ({ ...t, focusMinutes: minutes, ...newPhase('focus', minutes) })),
        setTaskId: (taskId) => setTimer((t) => ({ ...t, taskId })),
    }), [timer, running, remaining, elapsedMinutes, finish]);

    return <FocusTimerContext value={value}>{children}</FocusTimerContext>;
}
