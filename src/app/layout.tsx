import type { Metadata, Viewport } from 'next';
import { GeistMono } from 'geist/font/mono';
import { GeistSans } from 'geist/font/sans';
import { THEME_SCRIPT } from '@/lib/theme';
import './globals.css';

export const metadata: Metadata = {
    title: { default: 'StudyMate', template: '%s · StudyMate' },
    description: 'Plan your coursework on real time. Classes, tasks, exams and notes in one calm workspace.',
    icons: { icon: '/icon.svg' },
};
export const viewport: Viewport = { themeColor: [{ media: '(prefers-color-scheme: light)', color: '#f0f0f2' }, { media: '(prefers-color-scheme: dark)', color: '#0c0c0e' }] };

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`} suppressHydrationWarning>
            <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
            <body>{children}</body>
        </html>
    );
}
