'use client';
// One timer for the whole app. It stores when it ends rather than counting, so it survives a reload.
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useActions, useWorkspace } from './workspace';

type Session = { clientId: string; taskId: number | null; minutes: number; completedAt: string };
type State = { taskId: number | null; minutes: number; onBreak: boolean; remaining: number; endsAt: number | null; sessionId: string; unsaved: Session[] };
const MINUTE = 60_000;
const IDLE: State = { taskId: null, minutes: 25, onBreak: false, remaining: 25 * MINUTE, endsAt: null, sessionId: '', unsaved: [] };
const newId = () => globalThis.crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;

type FocusValue = {
    open: boolean; setOpen: (open: boolean) => void;
    taskId: number | null; minutes: number; onBreak: boolean; remaining: number; running: boolean; started: boolean; elapsed: number;
    choose: (taskId: number | null) => void; setMinutes: (minutes: number) => void;
    start: () => void; pause: () => void; reset: () => void; finish: () => void;
};
const FocusContext = createContext<FocusValue | null>(null);

const chime = () => {
    try {
        const audio = new AudioContext();
        [523, 784].forEach((frequency, i) => {
            const tone = audio.createOscillator();
            const volume = audio.createGain();
            const start = audio.currentTime + i * 0.2;
            tone.frequency.value = frequency;
            volume.gain.setValueAtTime(0.12, start);
            volume.gain.exponentialRampToValueAtTime(0.001, start + 0.7);
            tone.connect(volume).connect(audio.destination);
            tone.start(start);
            tone.stop(start + 0.7);
        });
    } catch { /* no sound available */ }
};

export const formatClock = (ms: number) => {
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
};

// Ends the current phase: a study session is queued for saving and a break is lined up.
const complete = (state: State, minutes: number, at: number): State => {
    if (state.onBreak) return { ...state, onBreak: false, minutes: 25, remaining: 25 * MINUTE, endsAt: null };
    const session = { clientId: state.sessionId, taskId: state.taskId, minutes, completedAt: new Date(at).toISOString() };
    return { ...state, onBreak: true, minutes: 5, remaining: 5 * MINUTE, endsAt: null, unsaved: [...state.unsaved, session] };
};

export function FocusProvider({ children }: { children: React.ReactNode }) {
    const { user } = useWorkspace();
    const { addFocus, realId } = useActions();
    const key = `studymate_focus_${user.id}`;
    const [open, setOpen] = useState(false);
    const [state, setState] = useState<State>(() => {
        try {
            return { ...IDLE, ...JSON.parse(localStorage.getItem(key) ?? '{}') as Partial<State> };
        } catch {
            return IDLE;
        }
    });
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => { localStorage.setItem(key, JSON.stringify(state)); }, [key, state]);

    const running = state.endsAt !== null;
    const remaining = state.endsAt === null ? state.remaining : Math.max(0, state.endsAt - now);
    const { endsAt, minutes, onBreak } = state;

    useEffect(() => {
        if (endsAt === null) return undefined;
        const interval = setInterval(() => {
            const time = Date.now();
            setNow(time);
            if (time < endsAt) return;
            setState((current) => (current.endsAt === endsAt ? complete(current, current.minutes, endsAt) : current));
            chime();
            toast.success(onBreak ? 'Break over' : `${minutes} minutes done. Take a break.`, { id: 'focus' });
        }, 250);
        return () => clearInterval(interval);
    }, [endsAt, minutes, onBreak]);

    // One that fails is tried again a minute later or on the next visit; the server ignores repeats.
    const saving = useRef(false);
    const [attempt, setAttempt] = useState(0);
    const next = state.unsaved[0];
    useEffect(() => {
        if (!next || saving.current) return;
        saving.current = true;
        void addFocus(next).then((saved) => {
            const done = () => { saving.current = false; setAttempt((count) => count + 1); };
            if (!saved) { setTimeout(done, MINUTE); return; }
            setState((current) => ({ ...current, unsaved: current.unsaved.filter((item) => item.clientId !== next.clientId) }));
            done();
        });
    }, [next, addFocus, attempt]);

    useEffect(() => {
        if (!running) return undefined;
        const title = document.title;
        return () => { document.title = title; };
    }, [running]);
    useEffect(() => { if (running) document.title = `${formatClock(remaining)} · StudyMate`; }, [running, remaining]);

    const elapsed = Math.floor((minutes * MINUTE - remaining) / MINUTE);
    const value = useMemo<FocusValue>(() => ({
        open, setOpen, minutes, onBreak, remaining, running, elapsed,
        taskId: state.taskId === null ? null : realId(state.taskId),
        started: running || remaining < minutes * MINUTE,
        choose: (taskId) => setState((current) => ({ ...current, taskId })),
        setMinutes: (length) => setState((current) => ({ ...current, minutes: length, remaining: length * MINUTE, endsAt: null })),
        start: () => {
            const time = Date.now();
            setNow(time);
            setState((current) => ({ ...current, endsAt: time + current.remaining, sessionId: current.remaining === current.minutes * MINUTE ? newId() : current.sessionId }));
        },
        pause: () => setState((current) => ({ ...current, remaining: Math.max(0, (current.endsAt ?? 0) - Date.now()), endsAt: null })),
        reset: () => setState((current) => ({ ...current, onBreak: false, minutes: current.onBreak ? 25 : current.minutes, remaining: (current.onBreak ? 25 : current.minutes) * MINUTE, endsAt: null })),
        finish: () => setState((current) => complete(current, Math.max(1, elapsed), Date.now())),
    }), [open, minutes, onBreak, remaining, running, elapsed, state.taskId, realId]);

    return <FocusContext value={value}>{children}</FocusContext>;
}

export const useFocus = () => {
    const value = useContext(FocusContext);
    if (!value) throw new Error('useFocus needs a FocusProvider.');
    return value;
};
