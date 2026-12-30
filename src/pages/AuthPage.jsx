import { useState } from 'react';
import { Link } from 'react-router';
import { Eye, EyeOff } from 'lucide-react';
import { api } from '../api';

const PARTS = [['Subject', 'Physics'], ['Task', 'Revise optics'], ['Due', 'Tomorrow'], ['Priority', 'High']];

export default function AuthPage({ mode, onSignedIn }) {
    const isSignup = mode === 'signup';
    const [form, setForm] = useState({ name: '', email: '', password: '' });
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const field = (name) => ({
        id: name,
        name,
        required: true,
        className: 'field',
        value: form[name],
        onChange: (event) => setForm({ ...form, [name]: event.target.value }),
    });

    const submit = async (event) => {
        event.preventDefault();
        setBusy(true);
        setError('');
        try {
            const { user } = await api('POST', `/auth/${mode}`, form);
            onSignedIn(user);
        } catch (problem) {
            setError(problem.message);
            setBusy(false);
        }
    };

    return (
        <main className="grid min-h-dvh lg:grid-cols-2">
            <section className="flex flex-col justify-center gap-8 bg-[#14392c] px-6 py-10 text-[#eef6f1] sm:px-12 lg:px-16">
                <p className="flex items-center gap-2.5 font-display text-xl font-semibold"><img src="/icon.svg" alt="" className="size-9" /> StudyMate</p>
                <h1 className="max-w-md text-4xl leading-[1.08] sm:text-5xl">Know what to study next.</h1>
                <div className="hidden max-w-md sm:block">
                    <p className="rounded-xl bg-white/10 px-4 py-3 text-lg">physics revise optics tomorrow urgent</p>
                    <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 px-4">
                        {PARTS.map(([label, value]) => (
                            <div key={label}>
                                <dt className="text-sm text-[#b9d1c5]">{label}</dt>
                                <dd className="text-lg font-medium">
                                    <span className="-mx-1.5 rounded-sm bg-[#ffe25c] px-1.5 text-[#15231d]">{value}</span>
                                </dd>
                            </div>
                        ))}
                    </dl>
                    <p className="mt-6 px-4 text-[#b9d1c5]">Type a task the way you’d say it. StudyMate files it for you.</p>
                </div>
            </section>

            <section className="grid place-items-center px-6 py-10 max-lg:place-items-start sm:px-12">
                <form onSubmit={submit} className="w-full max-w-sm space-y-4">
                    <h2 className="text-2xl">{isSignup ? 'Create your account' : 'Log in'}</h2>
                    {isSignup && (
                        <div>
                            <label className="label" htmlFor="name">Name</label>
                            <input {...field('name')} autoComplete="name" maxLength={60} />
                        </div>
                    )}
                    <div>
                        <label className="label" htmlFor="email">Email</label>
                        <input {...field('email')} type="email" autoComplete="email" />
                    </div>
                    <div>
                        <label className="label" htmlFor="password">Password</label>
                        <div className="relative">
                            <input
                                {...field('password')}
                                type={showPassword ? 'text' : 'password'}
                                minLength={isSignup ? 8 : undefined}
                                autoComplete={isSignup ? 'new-password' : 'current-password'}
                                aria-describedby={isSignup ? 'password-help' : undefined}
                            />
                            <button type="button" className="icon-btn absolute top-0.5 right-0.5" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                        </div>
                        {isSignup && <p id="password-help" className="mt-1.5 text-sm text-muted">At least 8 characters</p>}
                    </div>
                    <p role="alert" className="text-sm font-medium text-danger empty:hidden">{error}</p>
                    <button className="btn-primary w-full" disabled={busy}>{isSignup ? 'Create account' : 'Log in'}</button>
                    <p className="text-muted">
                        {isSignup ? 'Already have an account? ' : 'New to StudyMate? '}
                        <Link className="font-medium text-accent underline underline-offset-2" to={isSignup ? '/login' : '/signup'}>{isSignup ? 'Log in' : 'Create an account'}</Link>
                    </p>
                </form>
            </section>
        </main>
    );
}
