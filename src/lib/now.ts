'use client';
import { useSyncExternalStore } from 'react';
import { toDay } from '@/shared/dates';

let now = Date.now();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
const tick = () => { now = Date.now(); listeners.forEach((listener) => listener()); };

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    timer ??= setInterval(tick, 20_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
            clearInterval(timer);
            timer = undefined;
            document.removeEventListener('visibilitychange', tick);
        }
    };
};

// The student's clock. The server doesn't know it, so `ready` is false until the page runs in the browser.
export const useNow = () => {
    const time = useSyncExternalStore(subscribe, () => now, () => 0);
    const date = new Date(time);
    return { ready: time !== 0, today: toDay(date), minutes: date.getHours() * 60 + date.getMinutes(), date };
};
