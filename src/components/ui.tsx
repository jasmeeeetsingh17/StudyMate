'use client';
import { useState } from 'react';
import { Dialog as RadixDialog, DropdownMenu, Popover } from 'radix-ui';
import { BookOpen, Check, ChevronLeft, ChevronRight, CircleCheck, FileText, GraduationCap, X } from 'lucide-react';
import { addDays, daysBetween, formatDay, startOfWeek } from '@/shared/dates';
import type { Course, Kind } from '@/shared/types';

export const courseColor = (course: Course | null | undefined) => (course ? `var(--c${course.color})` : 'var(--faint)');
export const Dot = ({ course, className = 'size-2' }: { course: Course | null | undefined; className?: string }) =>
    <span className={`shrink-0 rounded-full ${className}`} style={{ background: courseColor(course) }} />;

export const KIND_LABELS: Record<Kind, string> = { task: 'Task', assignment: 'Assignment', reading: 'Reading', exam: 'Exam' };
export const KIND_ICONS = { task: CircleCheck, assignment: FileText, reading: BookOpen, exam: GraduationCap };

type Option<T> = { value: T; label: string; icon?: React.ReactNode };
// A button that opens a list to pick one thing from.
export function Pick<T extends string | number | null>({ value, options, onChange, label, children, className = 'chip' }: {
    value: T; options: Option<T>[]; onChange: (value: T) => void; label: string; children: React.ReactNode; className?: string;
}) {
    return (
        <DropdownMenu.Root>
            <DropdownMenu.Trigger className={className} aria-label={label}>{children}</DropdownMenu.Trigger>
            <DropdownMenu.Portal>
                <DropdownMenu.Content align="start" sideOffset={6} collisionPadding={12} className="menu">
                    <DropdownMenu.RadioGroup value={String(value)} onValueChange={(next) => {
                        const option = options.find((item) => String(item.value) === next);
                        if (option) onChange(option.value);
                    }}>
                        {options.map((option) => (
                            <DropdownMenu.RadioItem key={String(option.value)} value={String(option.value)} className="menu-item">
                                {option.icon}<span className="min-w-0 flex-1 truncate">{option.label}</span>
                                <DropdownMenu.ItemIndicator><Check size={15} /></DropdownMenu.ItemIndicator>
                            </DropdownMenu.RadioItem>
                        ))}
                    </DropdownMenu.RadioGroup>
                </DropdownMenu.Content>
            </DropdownMenu.Portal>
        </DropdownMenu.Root>
    );
}

export function MonthGrid({ value, today, onChange }: { value: string | null; today: string; onChange: (day: string) => void }) {
    const [month, setMonth] = useState((value ?? today).slice(0, 7));
    const first = `${month}-01`;
    const start = startOfWeek(first);
    const move = (by: number) => setMonth(addDays(first, by > 0 ? 32 : -1).slice(0, 7));
    return (
        <div className="w-64">
            <div className="mb-1 flex items-center justify-between">
                <span className="pl-2 font-medium" aria-live="polite">{formatDay(first, { month: 'long', year: 'numeric' })}</span>
                <span className="flex">
                    <button type="button" className="btn-icon" aria-label="Previous month" onClick={() => move(-1)}><ChevronLeft size={16} /></button>
                    <button type="button" className="btn-icon" aria-label="Next month" onClick={() => move(1)}><ChevronRight size={16} /></button>
                </span>
            </div>
            <div className="grid grid-cols-7 text-center">
                {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((letter, i) => <span key={i} className="py-1 text-xs text-muted" aria-hidden="true">{letter}</span>)}
                {Array.from({ length: 42 }, (_, i) => addDays(start, i)).map((day) => (
                    <button
                        key={day} type="button" onClick={() => onChange(day)} aria-pressed={day === value} aria-label={formatDay(day, { day: 'numeric', month: 'long', year: 'numeric' })}
                        className={`mx-auto grid size-8 place-items-center rounded-lg text-[13px] tabular-nums ${day === value ? 'bg-ink font-medium text-panel' : day === today ? 'font-semibold text-accent hover:bg-hover' : day.slice(0, 7) === month ? 'hover:bg-hover' : 'text-faint hover:bg-hover'}`}
                    >{Number(day.slice(8))}</button>
                ))}
            </div>
        </div>
    );
}

export function DatePick({ value, today, onChange, label, children, className = 'chip' }: {
    value: string | null; today: string; onChange: (day: string | null) => void; label: string; children: React.ReactNode; className?: string;
}) {
    const [open, setOpen] = useState(false);
    const choose = (day: string | null) => { onChange(day); setOpen(false); };
    const monday = addDays(startOfWeek(today), 7);
    return (
        <Popover.Root open={open} onOpenChange={setOpen}>
            <Popover.Trigger className={className} aria-label={label}>{children}</Popover.Trigger>
            <Popover.Portal>
                <Popover.Content align="start" sideOffset={6} collisionPadding={12} className="menu max-h-none p-2" aria-label={label}>
                    <div className="mb-2 flex flex-wrap gap-1 border-b border-line pb-2">
                        {[['Today', today], ['Tomorrow', addDays(today, 1)], ...(daysBetween(today, monday) > 1 ? [['Next Monday', monday]] : [])].map(([text, day]) => <button key={text} type="button" className="chip" onClick={() => choose(day!)}>{text}</button>)}
                        {value && <button type="button" className="chip" onClick={() => choose(null)}>Clear</button>}
                    </div>
                    <MonthGrid value={value} today={today} onChange={choose} />
                </Popover.Content>
            </Popover.Portal>
        </Popover.Root>
    );
}

export function Modal({ title, onClose, children, side = false, hideTitle = false }: { title: string; onClose: () => void; children: React.ReactNode; side?: boolean; hideTitle?: boolean }) {
    return (
        <RadixDialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
            <RadixDialog.Portal>
                <RadixDialog.Overlay className={`overlay ${side ? 'bg-black/10!' : ''}`} />
                <RadixDialog.Content
                    aria-describedby={undefined}
                    className={side
                        ? 'animate-slide fixed inset-y-0 right-0 z-40 flex w-full flex-col bg-raised shadow-2xl sm:inset-y-2 sm:right-2 sm:w-110 sm:rounded-2xl sm:border sm:border-line'
                        : 'animate-rise fixed top-[12dvh] left-1/2 z-40 max-h-[84dvh] w-[calc(100%-1.5rem)] max-w-lg -translate-x-1/2 overflow-y-auto rounded-2xl border border-line bg-raised p-5 shadow-2xl'}
                >
                    <div className={hideTitle ? 'sr-only' : 'mb-4 flex items-center justify-between'}>
                        <RadixDialog.Title className="text-base">{title}</RadixDialog.Title>
                        {!hideTitle && <RadixDialog.Close className="btn-icon -mr-2" aria-label="Close"><X size={17} /></RadixDialog.Close>}
                    </div>
                    {children}
                </RadixDialog.Content>
            </RadixDialog.Portal>
        </RadixDialog.Root>
    );
}

export const Segmented = <T extends string | number>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (value: T) => void; label: string }) => (
    <div role="group" aria-label={label} className="flex w-fit rounded-lg bg-hover p-0.5">
        {options.map(([key, text]) => (
            <button key={key} type="button" aria-pressed={key === value} onClick={() => onChange(key)} className={`h-7 rounded-md px-3 text-[13px] whitespace-nowrap pointer-coarse:h-9 ${key === value ? 'bg-raised font-medium shadow-sm ring-1 ring-line' : 'text-muted hover:text-ink'}`}>{text}</button>
        ))}
    </div>
);

export const Header = ({ title, detail, children }: { title: React.ReactNode; detail?: React.ReactNode; children?: React.ReactNode }) => (
    <header className="flex min-h-16 flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3 sm:px-8">
        <div className="min-w-0"><h1 className="truncate text-xl">{title}</h1>{detail && <p className="text-muted">{detail}</p>}</div>
        {children && <div className="flex flex-wrap items-center gap-1.5">{children}</div>}
    </header>
);

export const Blank = ({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) => (
    <div className="mx-auto max-w-sm py-16 text-center">
        <h2 className="text-base">{title}</h2>
        <p className="mt-1 text-muted">{children}</p>
        {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
);
