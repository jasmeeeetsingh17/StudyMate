import { CalendarRange, ChartNoAxesColumn, CircleCheck, NotebookText, Sun } from 'lucide-react';

export const PAGES = [
    { href: '/today', label: 'Today', icon: Sun },
    { href: '/week', label: 'Week', icon: CalendarRange },
    { href: '/tasks', label: 'Tasks', icon: CircleCheck },
    { href: '/notes', label: 'Notes', icon: NotebookText },
    { href: '/insights', label: 'Insights', icon: ChartNoAxesColumn },
];
