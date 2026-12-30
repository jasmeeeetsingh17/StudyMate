import { useState } from 'react';
import toast from 'react-hot-toast';
import { Download, LogOut, Trash2 } from 'lucide-react';
import { api } from '../api';
import { usePlanner } from '../planner';
import { subjectColor } from '../components/SubjectTag';
import Dialog from '../components/Dialog';
import { findLegacyLists, markImported } from '../utils/legacyTasks';
import { getTheme, setTheme } from '../utils/theme';
import { toDayKey } from '../utils/dates';

const COLORS = ['Blue', 'Orange', 'Aqua', 'Yellow', 'Pink', 'Green', 'Violet', 'Red'];

const Section = ({ title, children }) => (
    <section className="panel p-5 sm:p-6"><h2 className="mb-4 text-lg">{title}</h2>{children}</section>
);

function Profile() {
    const { user, setUser } = usePlanner();
    const [name, setName] = useState(user.name);
    const [goal, setGoal] = useState(user.dailyGoal);
    const save = async (event) => {
        event.preventDefault();
        try {
            setUser((await api('PATCH', '/account', { name, dailyGoal: Number(goal) })).user);
            toast.success('Changes saved');
        } catch (error) { toast.error(error.message); }
    };
    return (
        <Section title="Profile">
            <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
                <div><label className="label" htmlFor="name">Name</label><input id="name" className="field" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></div>
                <div><label className="label" htmlFor="goal">Daily focus goal (minutes)</label><input id="goal" type="number" min={5} max={720} required className="field" value={goal} onChange={(e) => setGoal(e.target.value)} /></div>
                <p className="self-center text-muted [overflow-wrap:anywhere]">Logged in as {user.email}</p>
                <button className="btn-primary sm:justify-self-end">Save changes</button>
            </form>
        </Section>
    );
}

function Appearance() {
    const [theme, choose] = useState(getTheme);
    return (
        <Section title="Appearance">
            <div role="group" aria-label="Theme" className="flex w-fit rounded-lg border border-line p-1">
                {[['system', 'Match device'], ['light', 'Light'], ['dark', 'Dark']].map(([key, label]) => (
                    <button key={key} aria-pressed={theme === key} onClick={() => { setTheme(key); choose(key); }} className={`min-h-9 rounded-md px-4 ${theme === key ? 'bg-sunken font-semibold' : 'text-muted'}`}>{label}</button>
                ))}
            </div>
        </Section>
    );
}

function SubjectRow({ subject }) {
    const { updateSubject, deleteSubject, tasks } = usePlanner();
    const [name, setName] = useState(subject.name);
    const [confirming, setConfirming] = useState(false);
    const used = tasks.filter((task) => task.subjectId === subject.id).length;
    const rename = async () => {
        if (!name.trim() || name.trim() === subject.name) setName(subject.name);
        else if (!(await updateSubject(subject.id, { name }))) setName(subject.name);
    };
    return (
        <li className="flex items-center gap-2 py-1.5">
            <span className="size-4 shrink-0 rounded-full" style={{ background: subjectColor(subject) }} />
            <input aria-label={`Name of ${subject.name}`} className="field min-w-0 flex-1" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} onBlur={rename} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
            <select aria-label={`Colour of ${subject.name}`} className="field w-28!" value={subject.color} onChange={(e) => updateSubject(subject.id, { color: Number(e.target.value) })}>
                {COLORS.map((label, i) => <option key={label} value={i + 1}>{label}</option>)}
            </select>
            <button className="icon-btn" aria-label={`Delete ${subject.name}`} onClick={() => setConfirming(true)}><Trash2 size={18} /></button>
            {confirming && (
                <Dialog title={`Delete ${subject.name}?`} onClose={() => setConfirming(false)}>
                    <p className="text-muted">{used > 0 ? `${used === 1 ? 'Its task stays' : `Its ${used} tasks stay`} in your planner without a subject.` : 'No tasks use it.'} This can’t be undone.</p>
                    <div className="mt-6 flex justify-end gap-2">
                        <button className="btn-quiet" onClick={() => setConfirming(false)}>Cancel</button>
                        <button className="btn-danger" onClick={() => { setConfirming(false); deleteSubject(subject.id); }}>Delete subject</button>
                    </div>
                </Dialog>
            )}
        </li>
    );
}

function Password() {
    const [form, setForm] = useState({ currentPassword: '', newPassword: '' });
    const field = (name) => ({ id: name, type: 'password', required: true, className: 'field', value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });
    const save = async (event) => {
        event.preventDefault();
        try {
            await api('POST', '/account/password', form);
            setForm({ currentPassword: '', newPassword: '' });
            toast.success('Password changed. Other devices were logged out.');
        } catch (error) { toast.error(error.message); }
    };
    return (
        <Section title="Password">
            <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
                <div><label className="label" htmlFor="currentPassword">Current password</label><input {...field('currentPassword')} autoComplete="current-password" /></div>
                <div><label className="label" htmlFor="newPassword">New password (at least 8 characters)</label><input {...field('newPassword')} minLength={8} autoComplete="new-password" /></div>
                <button className="btn-quiet sm:col-start-2 sm:justify-self-end">Change password</button>
            </form>
        </Section>
    );
}

function Data() {
    const { tasks, subjects, focus, importTasks, setUser } = usePlanner();
    const [legacy, setLegacy] = useState(findLegacyLists);
    const [deleting, setDeleting] = useState(false);
    const [password, setPassword] = useState('');

    const exportData = () => {
        const url = URL.createObjectURL(new Blob([JSON.stringify({ tasks, subjects, focus }, null, 2)], { type: 'application/json' }));
        const link = Object.assign(document.createElement('a'), { href: url, download: `studymate-${toDayKey(new Date())}.json` });
        link.click();
        URL.revokeObjectURL(url);
    };
    const importList = async (list) => {
        if (!(await importTasks(list.tasks))) return;
        markImported(list.key);
        setLegacy(findLegacyLists());
        toast.success(`${list.tasks.length} ${list.tasks.length === 1 ? 'task' : 'tasks'} imported`);
    };
    const logout = async () => {
        try {
            await api('POST', '/auth/logout');
            setUser(null);
        } catch (error) { toast.error(error.message); }
    };
    const deleteAccount = async (event) => {
        event.preventDefault();
        try {
            await api('DELETE', '/account', { password });
            setUser(null);
        } catch (error) { toast.error(error.message); }
    };

    return (
        <Section title="Your data">
            {legacy.map((list) => (
                <div key={list.key} className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-sunken p-4">
                    <p>This browser has {list.tasks.length} {list.tasks.length === 1 ? 'task' : 'tasks'} from the old StudyMate, starting with “{list.tasks[0].title}”.</p>
                    <button className="btn-quiet" onClick={() => importList(list)}>Import</button>
                </div>
            ))}
            <div className="flex flex-wrap gap-2">
                <button className="btn-quiet" onClick={exportData}><Download size={18} /> Export my data</button>
                <button className="btn-quiet" onClick={logout}><LogOut size={18} /> Log out</button>
                <button className="btn-danger" onClick={() => setDeleting(true)}><Trash2 size={18} /> Delete account</button>
            </div>
            {deleting && (
                <Dialog title="Delete your account?" onClose={() => setDeleting(false)}>
                    <form onSubmit={deleteAccount} className="space-y-4">
                        <p className="text-muted">All your tasks, subjects and focus history will be permanently deleted. This can’t be undone.</p>
                        <div><label className="label" htmlFor="deletePassword">Enter your password to confirm</label><input id="deletePassword" type="password" required autoComplete="current-password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
                        <div className="flex justify-end gap-2">
                            <button type="button" className="btn-quiet" onClick={() => setDeleting(false)}>Cancel</button>
                            <button className="btn-danger">Delete account</button>
                        </div>
                    </form>
                </Dialog>
            )}
        </Section>
    );
}

export default function SettingsPage() {
    const { subjects } = usePlanner();
    return (
        <div className="max-w-3xl space-y-6">
            <h1 className="text-3xl">Settings</h1>
            <Profile />
            <Appearance />
            <Section title="Subjects">
                {subjects.length === 0 ? <p className="text-muted">Subjects appear here when you add tasks to them.</p>
                    : <ul>{subjects.map((subject) => <SubjectRow key={subject.id} subject={subject} />)}</ul>}
            </Section>
            <Password />
            <Data />
        </div>
    );
}
