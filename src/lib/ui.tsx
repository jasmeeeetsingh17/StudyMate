'use client';
// Which windows are open. Kept in one place so a shortcut, a menu and a button can all open the same thing.
import { createContext, useContext, useMemo, useState } from 'react';
import type { Block, ClassTime, Course, TaskDraft } from '@/shared/types';

export type Composer = { draft: Partial<TaskDraft>; block?: Omit<Block, 'id' | 'taskId'> };
type Ui = {
    taskId: number | null; openTask: (id: number | null) => void;
    composer: Composer | null; compose: (composer: Composer | null) => void;
    course: Course | 'new' | null; editCourse: (course: Course | 'new' | null) => void;
    lesson: Partial<ClassTime> | null; editClass: (lesson: Partial<ClassTime> | null) => void;
    command: boolean; setCommand: (open: boolean) => void;
};
const UiContext = createContext<Ui | null>(null);

export function UiProvider({ children }: { children: React.ReactNode }) {
    const [taskId, openTask] = useState<number | null>(null);
    const [composer, compose] = useState<Composer | null>(null);
    const [course, editCourse] = useState<Course | 'new' | null>(null);
    const [lesson, editClass] = useState<Partial<ClassTime> | null>(null);
    const [command, setCommand] = useState(false);
    const value = useMemo(() => ({ taskId, openTask, composer, compose, course, editCourse, lesson, editClass, command, setCommand }), [taskId, composer, course, lesson, command]);
    return <UiContext value={value}>{children}</UiContext>;
}

export const useUi = () => {
    const value = useContext(UiContext);
    if (!value) throw new Error('useUi needs a UiProvider.');
    return value;
};
