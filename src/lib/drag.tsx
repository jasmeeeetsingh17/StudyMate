'use client';
// Dragging onto the calendar. Tasks, existing blocks and the lower edge of a block all use the same engine:
// it finds the day column under the pointer and turns the height into a time.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Block, Task } from '@/shared/types';
import { DEFAULT_MINUTES } from './plan';
import { useActions } from './workspace';

type Source = { type: 'task'; task: Task } | { type: 'move'; block: Block } | { type: 'resize'; block: Block };
type Slot = { day: string; start: number; end: number };
type Drag = { source: Source; label: string; x: number; y: number; slot: Slot | null };
type DragValue = { drag: Drag | null; begin: (event: React.PointerEvent, source: Source, label: string) => void };

const SNAP = 15;
const DISTANCE = 5; // px before a press counts as a drag, so clicks still work
const DragContext = createContext<DragValue>({ drag: null, begin: () => {} });

const slotAt = (x: number, y: number, source: Source, grab: number): Slot | null => {
    const column = document.elementsFromPoint(x, y).map((element) => element.closest<HTMLElement>('[data-day]')).find(Boolean);
    if (!column) return null;
    const { day = '', from = '0', to = '1440', scale = '1' } = column.dataset;
    const at = Number(from) + (y - column.getBoundingClientRect().top) / Number(scale);
    const snap = (minutes: number) => Math.round(minutes / SNAP) * SNAP;
    if (source.type === 'resize') {
        const { block } = source;
        return { day: block.day, start: block.start, end: Math.min(Number(to), Math.max(block.start + SNAP, snap(at))) };
    }
    const length = source.type === 'move' ? source.block.end - source.block.start : source.task.minutes ?? DEFAULT_MINUTES;
    const start = Math.max(Number(from), Math.min(Number(to) - length, snap(at - grab)));
    return { day, start, end: start + length };
};

export function DragProvider({ children }: { children: React.ReactNode }) {
    const { createBlock, moveBlock } = useActions();
    const [drag, setDrag] = useState<Drag | null>(null);
    const stop = useRef<(() => void) | null>(null);
    useEffect(() => () => stop.current?.(), []);

    const begin = useCallback<DragValue['begin']>((event, source, label) => {
        // Touch keeps scrolling; the same can be done from the task's panel.
        if (event.button !== 0 || event.pointerType === 'touch') return;
        if (source.type === 'resize') event.stopPropagation();
        const origin = { x: event.clientX, y: event.clientY };
        const scale = Number(event.currentTarget.closest<HTMLElement>('[data-scale]')?.dataset.scale ?? 1);
        const grab = source.type === 'move' ? (origin.y - event.currentTarget.getBoundingClientRect().top) / scale : 0;
        let slot: Slot | null = null;
        let active = false;

        const move = (moved: PointerEvent) => {
            if (!active && Math.hypot(moved.clientX - origin.x, moved.clientY - origin.y) < DISTANCE) return;
            active = true;
            moved.preventDefault();
            document.body.style.userSelect = 'none';
            document.body.style.cursor = source.type === 'resize' ? 'ns-resize' : 'grabbing';
            slot = slotAt(moved.clientX, moved.clientY, source, grab) ?? (source.type === 'resize' ? slot : null);
            setDrag({ source, label, x: moved.clientX, y: moved.clientY, slot });
        };
        const end = (save: boolean) => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', drop);
            window.removeEventListener('pointercancel', cancel);
            window.removeEventListener('keydown', escape);
            stop.current = null;
            if (!active) return;
            document.body.style.userSelect = '';
            document.body.style.cursor = '';
            setDrag(null);
            // The press that ends a drag must not also open what is under it.
            const swallow = (click: MouseEvent) => { click.stopPropagation(); click.preventDefault(); };
            window.addEventListener('click', swallow, { capture: true, once: true });
            setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0);
            if (!save || !slot) return;
            if (source.type === 'task') createBlock(source.task.id, slot);
            else moveBlock(source.block.id, slot);
        };
        const drop = () => end(true);
        const cancel = () => end(false);
        const escape = (key: KeyboardEvent) => { if (key.key === 'Escape') { key.stopPropagation(); end(false); } };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', drop);
        window.addEventListener('pointercancel', cancel);
        window.addEventListener('keydown', escape);
        stop.current = cancel;
    }, [createBlock, moveBlock]);

    const value = useMemo(() => ({ drag, begin }), [drag, begin]);
    return (
        <DragContext value={value}>
            {children}
            {drag && drag.source.type === 'task' && !drag.slot && (
                <div className="pointer-events-none fixed z-50 max-w-64 truncate rounded-lg border border-line-strong bg-raised px-3 py-1.5 font-medium shadow-lg" style={{ left: drag.x + 12, top: drag.y + 8 }}>{drag.label}</div>
            )}
        </DragContext>
    );
}

export const useDrag = () => useContext(DragContext);
