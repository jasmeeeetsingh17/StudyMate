'use client';
import { useState, useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import { Download } from 'lucide-react';
import { formatTime, parseTime } from '@/shared/dates';
import type { Note } from '@/shared/types';
import { api } from '@/lib/api';
import { useNow } from '@/lib/now';
import { THEMES, getTheme, setTheme, type Theme } from '@/lib/theme';
import { useActions, useWorkspace } from '@/lib/workspace';
import { Header, Modal, Segmented } from '../ui';

const Section = ({ title, detail, children }: { title: string; detail: string; children: React.ReactNode }) => (
    <section className="grid gap-x-10 gap-y-4 border-t border-line py-7 first:border-t-0 md:grid-cols-[14rem_minmax(0,1fr)]"><div><h2>{title}</h2><p className="mt-0.5 text-[13px] text-muted">{detail}</p></div><div className="min-w-0">{children}</div></section>
);
const report = (error: unknown) => { toast.error(error instanceof Error ? error.message : 'That didn’t work.'); };
const onTheme = (listener: () => void) => { window.addEventListener('studymate-theme', listener); return () => window.removeEventListener('studymate-theme', listener); };

export function SettingsPage() {
    const space = useWorkspace();
    const { user } = space;
    const { updateAccount } = useActions();
    const { today } = useNow();
    const theme = useSyncExternalStore(onTheme, getTheme, () => 'system' as Theme);
    const [form, setForm] = useState({ name: user.name, dailyGoal: user.dailyGoal / 60, dayStart: formatTime(user.dayStart), dayEnd: formatTime(user.dayEnd) });
    const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
    const [deleting, setDeleting] = useState(false);
    const [password, setPassword] = useState('');

    const save = async (event: React.FormEvent) => {
        event.preventDefault();
        if (await updateAccount({ name: form.name, dailyGoal: Math.round(form.dailyGoal * 60), dayStart: parseTime(form.dayStart), dayEnd: parseTime(form.dayEnd) })) toast.success('Saved');
    };
    const changePassword = async (event: React.FormEvent) => {
        event.preventDefault();
        try {
            await api('POST', 'account/password', passwords);
            setPasswords({ currentPassword: '', newPassword: '' });
            toast.success('Password changed. Other devices were logged out.');
        } catch (error) { report(error); }
    };
    const exportData = async () => {
        try {
            const notes = await Promise.all(space.notes.map((note) => api<Note>('GET', `notes/${note.id}`)));
            const { courseOf: _courseOf, ...data } = space;
            const url = URL.createObjectURL(new Blob([JSON.stringify({ ...data, notes }, null, 2)], { type: 'application/json' }));
            Object.assign(document.createElement('a'), { href: url, download: `studymate-${today}.json` }).click();
            URL.revokeObjectURL(url);
        } catch (error) { report(error); }
    };
    const deleteAccount = async (event: React.FormEvent) => {
        event.preventDefault();
        try { await api('DELETE', 'account', { password }); window.location.assign('/'); } catch (error) { report(error); }
    };
    const field = (name: 'name' | 'dayStart' | 'dayEnd', label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
        <label className="space-y-1.5"><span className="eyebrow">{label}</span><input required className="input" value={form[name]} onChange={(event) => setForm({ ...form, [name]: event.target.value })} {...props} /></label>
    );

    return (
        <div className="min-h-0 flex-1 overflow-y-auto">
            <Header title="Settings" />
            <div className="max-w-4xl px-5 pb-16 sm:px-8">
                <Section title="You and your day" detail="Your calendar and workload are based on these hours.">
                    <form onSubmit={save} className="grid grid-cols-2 gap-x-3 gap-y-4">
                        {field('name', 'Name', { maxLength: 60, autoComplete: 'name' })}
                        <label className="space-y-1.5"><span className="eyebrow">Daily study goal (hours)</span><input type="number" required min={0.25} max={12} step={0.25} className="input" value={form.dailyGoal} onChange={(event) => setForm({ ...form, dailyGoal: Number(event.target.value) })} /></label>
                        {field('dayStart', 'Day starts', { type: 'time' })}{field('dayEnd', 'Day ends', { type: 'time' })}
                        <p className="self-center truncate text-[13px] text-muted">{user.isDemo ? 'Demo account' : user.email}</p>
                        <button className="btn-main justify-self-end">Save</button>
                    </form>
                </Section>
                <Section title="Appearance" detail="Saved on this device."><Segmented label="Theme" value={theme} options={Object.entries(THEMES) as [Theme, string][]} onChange={setTheme} /></Section>
                {!user.isDemo && (
                    <Section title="Password" detail="Changing it logs out your other devices.">
                        <form onSubmit={changePassword} className="grid gap-x-3 gap-y-4 sm:grid-cols-2">
                            <label className="space-y-1.5"><span className="eyebrow">Current password</span><input type="password" required autoComplete="current-password" className="input" value={passwords.currentPassword} onChange={(event) => setPasswords({ ...passwords, currentPassword: event.target.value })} /></label>
                            <label className="space-y-1.5"><span className="eyebrow">New password</span><input type="password" required minLength={8} autoComplete="new-password" placeholder="At least 8 characters" className="input" value={passwords.newPassword} onChange={(event) => setPasswords({ ...passwords, newPassword: event.target.value })} /></label>
                            <button className="btn-soft justify-self-end sm:col-span-2">Change password</button>
                        </form>
                    </Section>
                )}
                <Section title="Your data" detail="It’s yours to take or remove.">
                    <div className="flex flex-wrap gap-2"><button className="btn-soft" onClick={exportData}><Download size={15} /> Export everything</button><button className="btn-danger" onClick={() => setDeleting(true)}>Delete account</button></div>
                </Section>
            </div>
            {deleting && (
                <Modal title="Delete your account?" onClose={() => setDeleting(false)}>
                    <form onSubmit={deleteAccount} className="space-y-4">
                        <p className="text-muted">All your courses, tasks, notes and study history are permanently deleted. This can’t be undone.</p>
                        {!user.isDemo && <label className="block space-y-1.5"><span className="eyebrow">Your password</span><input type="password" required autoComplete="current-password" className="input" value={password} onChange={(event) => setPassword(event.target.value)} /></label>}
                        <div className="flex justify-end gap-2"><button type="button" className="btn-plain" onClick={() => setDeleting(false)}>Cancel</button><button className="btn-danger">Delete account</button></div>
                    </form>
                </Modal>
            )}
        </div>
    );
}
