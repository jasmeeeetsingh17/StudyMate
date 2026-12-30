'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Eye, EyeOff } from 'lucide-react';
import { toDay } from '@/shared/dates';
import { api } from '@/lib/api';

export function DemoButton({ className = 'btn-soft', children = 'Try the demo' }: { className?: string; children?: React.ReactNode }) {
    const [state, setState] = useState<{ busy: boolean; error: string }>({ busy: false, error: '' });
    const start = async () => {
        setState({ busy: true, error: '' });
        try {
            await api('POST', 'auth/demo', { today: toDay(new Date()) });
            window.location.assign('/today');
        } catch (error) { setState({ busy: false, error: error instanceof Error ? error.message : 'The demo didn’t start.' }); }
    };
    return <><button type="button" className={className} disabled={state.busy} onClick={start}>{state.busy ? 'Preparing the demo…' : children}</button>{state.error && <p role="alert" className="text-danger">{state.error}</p>}</>;
}

export function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
    const signup = mode === 'signup';
    const [form, setForm] = useState({ name: '', email: '', password: '' });
    const [visible, setVisible] = useState(false);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const field = (name: keyof typeof form) => ({ id: name, name, required: true, value: form[name], className: 'input h-10!', onChange: (event: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [name]: event.target.value }) });

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        setBusy(true);
        setError('');
        try {
            await api('POST', `auth/${mode}`, form);
            window.location.assign('/today');
        } catch (problem) {
            setError(problem instanceof Error ? problem.message : 'That didn’t work.');
            setBusy(false);
        }
    };
    return (
        <main className="grid min-h-dvh place-items-center px-4 py-10">
            <div className="w-full max-w-sm">
                {/* eslint-disable-next-line @next/next/no-img-element -- a tiny vector file */}
                <Link href="/" className="mb-8 flex w-fit items-center gap-2.5 text-base font-semibold"><img src="/icon.svg" alt="" className="size-7" />StudyMate</Link>
                <h1 className="text-2xl">{signup ? 'Create your account' : 'Welcome back'}</h1>
                <form onSubmit={submit} className="mt-6 space-y-4">
                    {signup && <div className="space-y-1.5"><label htmlFor="name" className="eyebrow">Name</label><input {...field('name')} autoComplete="name" maxLength={60} /></div>}
                    <div className="space-y-1.5"><label htmlFor="email" className="eyebrow">Email</label><input {...field('email')} type="email" autoComplete="email" /></div>
                    <div className="space-y-1.5">
                        <label htmlFor="password" className="eyebrow">Password</label>
                        <div className="relative">
                            <input {...field('password')} type={visible ? 'text' : 'password'} minLength={signup ? 8 : undefined} placeholder={signup ? 'At least 8 characters' : undefined} autoComplete={signup ? 'new-password' : 'current-password'} />
                            <button type="button" className="btn-icon absolute top-1 right-1 pointer-coarse:top-0.5" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                        </div>
                    </div>
                    {error && <p role="alert" className="text-danger">{error}</p>}
                    <button className="btn-main h-10! w-full" disabled={busy}>{signup ? 'Create account' : 'Log in'}</button>
                </form>
                <div className="mt-4 border-t border-line-strong/60 pt-4"><DemoButton className="btn-soft h-10! w-full">Look around with sample data</DemoButton></div>
                <p className="mt-6 text-muted">{signup ? 'Already have an account? ' : 'New to StudyMate? '}<Link className="font-medium text-ink underline underline-offset-2" href={signup ? '/login' : '/signup'}>{signup ? 'Log in' : 'Create an account'}</Link></p>
            </div>
        </main>
    );
}
