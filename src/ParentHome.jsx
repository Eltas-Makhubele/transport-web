import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

function todayLocal() {
    const d = new Date();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${month}-${day}`;
}

export default function ParentHome({ user, onLogout }) {
    const [children, setChildren] = useState(null);
    const [absences, setAbsences] = useState([]);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    const [studentId, setStudentId] = useState('');
    const [date, setDate] = useState(todayLocal());
    const [reason, setReason] = useState('');

    const load = useCallback(
        () =>
            Promise.all([api('/api/parent/children'), api('/api/parent/absences')])
                .then(([kids, abs]) => {
                    setChildren(kids);
                    setAbsences(abs);
                    setStudentId((current) => current || (kids[0] ? String(kids[0].id) : ''));
                })
                .catch((err) => setError(err.message)),
        []
    );

    useEffect(() => {
        load();
    }, [load]);

    function nameOf(id) {
        const child = (children || []).find((c) => c.id === id);
        return child ? `${child.firstName} ${child.lastName}` : `Child ${id}`;
    }

    async function report(e) {
        e.preventDefault();
        setError('');
        setMessage('');
        setBusy(true);
        try {
            await api('/api/parent/absences', {
                method: 'POST',
                body: { studentId: Number(studentId), absenceDate: date, reason: reason || undefined },
            });
            setReason('');
            setMessage('Absence reported. The driver will see it.');
            await load();
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    async function cancel(id) {
        setError('');
        setMessage('');
        setBusy(true);
        try {
            await api(`/api/parent/absences/${id}`, { method: 'DELETE' });
            setMessage('Absence cancelled.');
            await load();
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <div>
            <header className="bar">
                <span>{user.fullName}</span>
                <button className="link" onClick={onLogout}>Sign out</button>
            </header>

            {error && <p className="error-box">{error}</p>}
            {message && <p className="success-box">{message}</p>}

            <h1>My children</h1>
            {children === null && !error && <p>Loading...</p>}
            {children && children.length === 0 && (
                <p>No children are linked to your account yet. Please ask the office to link them.</p>
            )}
            {children && children.map((c) => (
                <div className="card" key={c.id}>
                    <strong>{c.firstName} {c.lastName}</strong>
                    <p className="muted">{c.schoolName} · {c.level.replace('_', ' ')}</p>
                    <p>Pick-up: {c.pickupAddress}</p>
                    <p>Drop-off: {c.dropoffAddress}</p>
                </div>
            ))}

            {children && children.length > 0 && (
                <>
                    <h1>Report an absence</h1>
                    <div className="card">
                        <form onSubmit={report}>
                            <label>
                                Child
                                <select value={studentId} onChange={(e) => setStudentId(e.target.value)}>
                                    {children.map((c) => (
                                        <option key={c.id} value={c.id}>{c.firstName} {c.lastName}</option>
                                    ))}
                                </select>
                            </label>
                            <label>
                                Date
                                <input
                                    type="date"
                                    value={date}
                                    min={todayLocal()}
                                    onChange={(e) => setDate(e.target.value)}
                                    required
                                />
                            </label>
                            <label>
                                Reason (optional)
                                <input
                                    value={reason}
                                    onChange={(e) => setReason(e.target.value)}
                                    placeholder="e.g. Doctor appointment"
                                />
                            </label>
                            <button disabled={busy}>Report absent</button>
                        </form>
                    </div>

                    <h1>Upcoming absences</h1>
                    {absences.length === 0 && <p className="muted">No absences reported.</p>}
                    {absences.map((a) => (
                        <div className="card" key={a.id}>
                            <div className="row">
                                <div>
                                    <strong>{nameOf(a.studentId)}</strong>
                                    <p className="muted">{a.absenceDate}{a.reason ? ` · ${a.reason}` : ''}</p>
                                </div>
                                <button className="small danger" disabled={busy} onClick={() => cancel(a.id)}>Cancel</button>
                            </div>
                        </div>
                    ))}
                </>
            )}
        </div>
    );
}