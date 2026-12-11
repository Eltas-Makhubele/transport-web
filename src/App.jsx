import { useCallback, useEffect, useState } from 'react';
import { api, clearToken, getToken, setToken } from './api';
import ParentHome from './ParentHome';

const STATUS_LABELS = {
    WAITING: 'Waiting',
    ON_BOARD: 'On board',
    DROPPED_OFF: 'Dropped off',
    ABSENT: 'Absent',
    NO_SHOW: 'No show',
};

function Login({ onLoggedIn }) {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    async function submit(e) {
        e.preventDefault();
        setError('');
        setBusy(true);
        try {
            const data = await api('/api/auth/login', { method: 'POST', body: { email, password } });
            setToken(data.token);
            onLoggedIn(data.user);
        } catch (err) {
            setError(err.status === 401 ? 'Wrong email or password.' : err.message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="card">
            <h1>Sign in</h1>
            <form onSubmit={submit}>
                <label>
                    Email
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </label>
                <label>
                    Password
                    <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                </label>
                {error && <p className="error">{error}</p>}
                <button disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
            </form>
        </div>
    );
}

function StudentCard({ entry, direction, busy, onEvent }) {
    const [receivedBy, setReceivedBy] = useState('');
    const needsReceiver = entry.level === 'CRECHE' && direction === 'AFTERNOON';
    const time = entry.plannedTime ? ` · ${entry.plannedTime.slice(0, 5)}` : '';

    return (
        <div className="card">
            <div className="row">
                <strong>{entry.stopOrder}. {entry.studentName}</strong>
                <span className={`badge ${entry.status.toLowerCase()}`}>{STATUS_LABELS[entry.status]}</span>
            </div>
            <p className="muted">{entry.level.replace('_', ' ')}{time}</p>
            <p>Pick-up: {entry.pickupAddress}</p>
            <p>Drop-off: {entry.dropoffAddress}</p>
            {entry.notes && <p className="note">Note: {entry.notes}</p>}

            {entry.status === 'WAITING' && (
                <div className="actions">
                    <button disabled={busy} onClick={() => onEvent(entry.studentId, 'PICKED_UP')}>
                        Picked up
                    </button>
                    <button className="secondary" disabled={busy} onClick={() => onEvent(entry.studentId, 'NO_SHOW')}>
                        No show
                    </button>
                </div>
            )}

            {entry.status === 'ON_BOARD' && (
                <>
                    {needsReceiver && (
                        <label>
                            Received by
                            <input
                                value={receivedBy}
                                onChange={(e) => setReceivedBy(e.target.value)}
                                placeholder="Name of the person receiving the child"
                            />
                        </label>
                    )}
                    <button
                        className="ok"
                        disabled={busy || (needsReceiver && !receivedBy.trim())}
                        onClick={() => onEvent(entry.studentId, 'DROPPED_OFF', receivedBy.trim() || undefined)}
                    >
                        Dropped off
                    </button>
                </>
            )}

            {entry.status === 'ABSENT' && (
                <p className="muted">A parent reported this child absent. Skip this stop.</p>
            )}
        </div>
    );
}

function RunScreen({ runId, onBack }) {
    const [manifest, setManifest] = useState(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        let cancelled = false;
        api(`/api/runs/${runId}/manifest`)
            .then((m) => {
                if (!cancelled) setManifest(m);
            })
            .catch((err) => {
                if (!cancelled) setError(err.message);
            });
        return () => {
            cancelled = true;
        };
    }, [runId]);

    async function act(call) {
        setBusy(true);
        setError('');
        try {
            setManifest(await call());
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    const start = () =>
        act(async () => {
            await api(`/api/runs/${runId}/start`, { method: 'POST' });
            return api(`/api/runs/${runId}/manifest`);
        });

    const complete = () => act(() => api(`/api/runs/${runId}/complete`, { method: 'POST' }));

    const sendEvent = (studentId, eventType, receivedByName) =>
        act(() =>
            api(`/api/runs/${runId}/events`, {
                method: 'POST',
                body: { studentId, eventType, receivedByName },
            })
        );

    if (!manifest) {
        return (
            <div>
                <button className="link" onClick={onBack}>← Back</button>
                {error ? <p className="error">{error}</p> : <p>Loading...</p>}
            </div>
        );
    }

    const { run } = manifest;

    return (
        <div>
            <button className="link" onClick={onBack}>← Back</button>
            <h1>{run.routeName}</h1>
            <p className="muted">
                {run.direction === 'MORNING' ? 'Morning' : 'Afternoon'} run · {run.status.replace('_', ' ')}
                {manifest.vehiclePlate ? ` · ${manifest.vehiclePlate}` : ''} · {manifest.onBoard} on board
            </p>

            {error && <p className="error-box">{error}</p>}

            {run.status === 'SCHEDULED' && (
                <button disabled={busy} onClick={start}>Start run</button>
            )}

            {run.status === 'COMPLETED' && <p className="success-box">This run is completed.</p>}

            {manifest.students.map((s) => (
                <StudentCard
                    key={s.studentId}
                    entry={s}
                    direction={run.direction}
                    busy={busy || run.status !== 'IN_PROGRESS'}
                    onEvent={sendEvent}
                />
            ))}

            {run.status === 'IN_PROGRESS' && (
                <button className="finish" disabled={busy} onClick={complete}>Complete run</button>
            )}
        </div>
    );
}

function DriverHome({ user, onLogout }) {
    const [runs, setRuns] = useState(null);
    const [error, setError] = useState('');
    const [openRunId, setOpenRunId] = useState(null);

    const loadRuns = useCallback(() => {
        api('/api/driver/runs/today')
            .then(setRuns)
            .catch((err) => setError(err.message));
    }, []);

    useEffect(() => {
        loadRuns();
    }, [loadRuns]);

    if (openRunId) {
        return (
            <RunScreen
                runId={openRunId}
                onBack={() => {
                    setOpenRunId(null);
                    loadRuns();
                }}
            />
        );
    }

    return (
        <div>
            <header className="bar">
                <span>{user.fullName}</span>
                <button className="link" onClick={onLogout}>Sign out</button>
            </header>
            <h1>Today's runs</h1>
            {error && <p className="error">{error}</p>}
            {runs === null && !error && <p>Loading...</p>}
            {runs && runs.length === 0 && <p>No runs scheduled for you today.</p>}
            {runs && runs.map((r) => (
                <div className="card" key={r.id}>
                    <strong>{r.routeName}</strong>
                    <p>{r.direction === 'MORNING' ? 'Morning' : 'Afternoon'} run · {r.status.replace('_', ' ')}</p>
                    <button onClick={() => setOpenRunId(r.id)}>Open run</button>
                </div>
            ))}
        </div>
    );
}

export default function App() {
    const [user, setUser] = useState(null);
    const [checking, setChecking] = useState(Boolean(getToken()));

    useEffect(() => {
        if (!getToken()) return;
        api('/api/auth/me')
            .then(setUser)
            .catch(() => clearToken())
            .finally(() => setChecking(false));
    }, []);

    function logout() {
        clearToken();
        setUser(null);
    }

    return (
        <div className="app">
            {checking && <p>Loading...</p>}
            {!checking && !user && <Login onLoggedIn={setUser} />}
            {!checking && user && user.role === 'DRIVER' && <DriverHome user={user} onLogout={logout} />}
            {!checking && user && user.role === 'PARENT' && <ParentHome user={user} onLogout={logout} />}
            {!checking && user && user.role === 'ADMIN' && (
                <div className="card">
                    <p>The admin screen is coming. Use the API for now.</p>
                    <button onClick={logout}>Sign out</button>
                </div>
            )}
        </div>
    );
}