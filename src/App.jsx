import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { Toaster } from 'react-hot-toast';
import { api } from './api';
import { PlannerProvider } from './planner';
import { FocusTimerProvider } from './focusTimer';
import Layout from './components/Layout';
import AuthPage from './pages/AuthPage';
import TodayPage from './pages/TodayPage';
import TasksPage from './pages/TasksPage';
import CalendarPage from './pages/CalendarPage';
import FocusPage from './pages/FocusPage';
import ProgressPage from './pages/ProgressPage';
import SettingsPage from './pages/SettingsPage';

export default function App() {
    const [user, setUser] = useState(undefined); // undefined = not known yet
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        api('GET', '/auth/me')
            .then((data) => setUser(data.user))
            .catch((error) => (error.status === 401 ? setUser(null) : setFailed(true)));
    }, []);

    let screen;
    if (failed) {
        screen = (
            <main className="grid min-h-dvh place-items-center p-6 text-center">
                <div>
                    <h1 className="text-2xl">StudyMate can’t be reached</h1>
                    <p className="mt-2 text-muted">Check that the server is running, then try again.</p>
                    <button className="btn-primary mt-6" onClick={() => window.location.reload()}>Try again</button>
                </div>
            </main>
        );
    } else if (user === undefined) {
        screen = <p className="grid min-h-dvh place-items-center text-muted" role="status">Opening your planner…</p>;
    } else if (!user) {
        screen = (
            <Routes>
                <Route path="/login" element={<AuthPage key="login" mode="login" onSignedIn={setUser} />} />
                <Route path="/signup" element={<AuthPage key="signup" mode="signup" onSignedIn={setUser} />} />
                <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
        );
    } else {
        screen = (
            <PlannerProvider key={user.id} user={user} setUser={setUser}>
                <FocusTimerProvider>
                    <Routes>
                        <Route element={<Layout />}>
                            <Route index element={<TodayPage />} />
                            <Route path="/tasks" element={<TasksPage />} />
                            <Route path="/calendar" element={<CalendarPage />} />
                            <Route path="/focus" element={<FocusPage />} />
                            <Route path="/progress" element={<ProgressPage />} />
                            <Route path="/settings" element={<SettingsPage />} />
                            <Route path="*" element={<Navigate to="/" replace />} />
                        </Route>
                    </Routes>
                </FocusTimerProvider>
            </PlannerProvider>
        );
    }

    return (
        <>
            {screen}
            <Toaster
                position="bottom-center"
                containerStyle={{ bottom: 88 }}
                toastOptions={{ style: { background: 'var(--ink)', color: 'var(--paper)', borderRadius: 10 } }}
            />
        </>
    );
}
