import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

const LEVELS = [
    ['CRECHE', 'Crèche'],
    ['PRIMARY', 'Primary'],
    ['HIGH_SCHOOL', 'High school'],
];

function levelLabel(value) {
    const found = LEVELS.find(([v]) => v === value);
    return found ? found[1] : value;
}

function daysUntil(dateStr) {
    return Math.ceil((new Date(dateStr) - new Date()) / 86400000);
}

// Loads a list from the API. Call reload() after adding something.
function useList(path) {
    const [items, setItems] = useState(null);
    const [error, setError] = useState('');
    const [version, setVersion] = useState(0);

    useEffect(() => {
        let cancelled = false;
        api(path)
            .then((data) => {
                if (!cancelled) setItems(data);
            })
            .catch((err) => {
                if (!cancelled) setError(err.message);
            });
        return () => {
            cancelled = true;
        };
    }, [path, version]);

    const reload = useCallback(() => setVersion((v) => v + 1), []);
    return { items, error, reload };
}

// Runs a save action and tracks busy / error / success text.
function useAction() {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');

    async function run(call, successText) {
        setBusy(true);
        setError('');
        setMessage('');
        try {
            await call();
            setMessage(successText);
            return true;
        } catch (err) {
            setError(err.message);
            return false;
        } finally {
            setBusy(false);
        }
    }

    return { busy, error, message, run };
}

function Notice({ error, message }) {
    return (
        <>
            {error && <p className="error-box">{error}</p>}
            {message && <p className="success-box">{message}</p>}
        </>
    );
}

function ListStatus({ list, emptyText }) {
    if (list.error) return <p className="error-box">{list.error}</p>;
    if (list.items === null) return <p>Loading...</p>;
    if (list.items.length === 0) return <p className="muted">{emptyText}</p>;
    return null;
}

function DateCell({ value }) {
    if (!value) return <td className="muted">–</td>;
    const days = daysUntil(value);
    if (days < 0) return <td className="overdue">{value} (expired)</td>;
    if (days <= 30) return <td className="soon">{value} ({days} days)</td>;
    return <td>{value}</td>;
}

/* ---------------- Schools ---------------- */

const EMPTY_SCHOOL = { name: '', address: '', contactPerson: '', contactPhone: '' };

function Schools() {
    const list = useList('/api/schools');
    const action = useAction();
    const [form, setForm] = useState(EMPTY_SCHOOL);
    const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

    async function submit(e) {
        e.preventDefault();
        const ok = await action.run(
            () => api('/api/schools', { method: 'POST', body: form }),
            'School added.'
        );
        if (ok) {
            setForm(EMPTY_SCHOOL);
            list.reload();
        }
    }

    return (
        <div>
            <div className="card">
                <h2>Add a school</h2>
                <form onSubmit={submit}>
                    <div className="grid2">
                        <label>Name<input value={form.name} onChange={set('name')} required /></label>
                        <label>Address<input value={form.address} onChange={set('address')} /></label>
                        <label>Contact person<input value={form.contactPerson} onChange={set('contactPerson')} /></label>
                        <label>Contact phone<input value={form.contactPhone} onChange={set('contactPhone')} /></label>
                    </div>
                    <Notice error={action.error} message={action.message} />
                    <button disabled={action.busy}>Add school</button>
                </form>
            </div>

            <div className="card">
                <h2>Schools</h2>
                <ListStatus list={list} emptyText="No schools yet." />
                {list.items && list.items.length > 0 && (
                    <div className="scroll">
                        <table>
                            <thead>
                            <tr><th>Name</th><th>Address</th><th>Contact</th><th>Phone</th></tr>
                            </thead>
                            <tbody>
                            {list.items.map((s) => (
                                <tr key={s.id}>
                                    <td>{s.name}</td>
                                    <td>{s.address}</td>
                                    <td>{s.contactPerson}</td>
                                    <td>{s.contactPhone}</td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}

/* ---------------- Taxis ---------------- */

const EMPTY_TAXI = { plate: '', model: '', capacity: '', licenseExpiry: '', serviceDueDate: '' };

function Taxis() {
    const list = useList('/api/vehicles');
    const action = useAction();
    const [form, setForm] = useState(EMPTY_TAXI);
    const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

    async function submit(e) {
        e.preventDefault();
        const body = {
            plate: form.plate,
            model: form.model,
            capacity: Number(form.capacity),
            licenseExpiry: form.licenseExpiry || null,
            serviceDueDate: form.serviceDueDate || null,
        };
        const ok = await action.run(
            () => api('/api/vehicles', { method: 'POST', body }),
            'Taxi added.'
        );
        if (ok) {
            setForm(EMPTY_TAXI);
            list.reload();
        }
    }

    return (
        <div>
            <div className="card">
                <h2>Add a taxi</h2>
                <form onSubmit={submit}>
                    <div className="grid2">
                        <label>Number plate<input value={form.plate} onChange={set('plate')} required /></label>
                        <label>Model<input value={form.model} onChange={set('model')} placeholder="e.g. Toyota Quantum" /></label>
                        <label>
                            Seats for children
                            <input type="number" min="1" value={form.capacity} onChange={set('capacity')} required />
                        </label>
                        <label>Licence expiry<input type="date" value={form.licenseExpiry} onChange={set('licenseExpiry')} /></label>
                        <label>Service due<input type="date" value={form.serviceDueDate} onChange={set('serviceDueDate')} /></label>
                    </div>
                    <Notice error={action.error} message={action.message} />
                    <button disabled={action.busy}>Add taxi</button>
                </form>
            </div>

            <div className="card">
                <h2>Taxis</h2>
                <ListStatus list={list} emptyText="No taxis yet." />
                {list.items && list.items.length > 0 && (
                    <div className="scroll">
                        <table>
                            <thead>
                            <tr><th>Plate</th><th>Model</th><th>Seats</th><th>Licence expiry</th><th>Service due</th></tr>
                            </thead>
                            <tbody>
                            {list.items.map((v) => (
                                <tr key={v.id}>
                                    <td>{v.plate}</td>
                                    <td>{v.model}</td>
                                    <td>{v.capacity}</td>
                                    <DateCell value={v.licenseExpiry} />
                                    <DateCell value={v.serviceDueDate} />
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}

/* ---------------- Drivers ---------------- */

const EMPTY_DRIVER = {
    fullName: '', email: '', phone: '', password: '', licenseNumber: '', licenseExpiry: '',
};

function Drivers() {
    const list = useList('/api/drivers');
    const action = useAction();
    const [form, setForm] = useState(EMPTY_DRIVER);
    const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

    async function submit(e) {
        e.preventDefault();
        const body = { ...form, licenseExpiry: form.licenseExpiry || null };
        const ok = await action.run(
            () => api('/api/drivers', { method: 'POST', body }),
            'Driver added. Give them their email and password so they can sign in.'
        );
        if (ok) {
            setForm(EMPTY_DRIVER);
            list.reload();
        }
    }

    return (
        <div>
            <div className="card">
                <h2>Add a driver</h2>
                <form onSubmit={submit}>
                    <div className="grid2">
                        <label>Full name<input value={form.fullName} onChange={set('fullName')} required /></label>
                        <label>Email<input type="email" value={form.email} onChange={set('email')} required /></label>
                        <label>Phone<input value={form.phone} onChange={set('phone')} /></label>
                        <label>
                            Starting password (at least 8 characters)
                            <input type="password" minLength={8} value={form.password} onChange={set('password')} required />
                        </label>
                        <label>Licence number<input value={form.licenseNumber} onChange={set('licenseNumber')} /></label>
                        <label>Licence expiry<input type="date" value={form.licenseExpiry} onChange={set('licenseExpiry')} /></label>
                    </div>
                    <Notice error={action.error} message={action.message} />
                    <button disabled={action.busy}>Add driver</button>
                </form>
            </div>

            <div className="card">
                <h2>Drivers</h2>
                <ListStatus list={list} emptyText="No drivers yet." />
                {list.items && list.items.length > 0 && (
                    <div className="scroll">
                        <table>
                            <thead>
                            <tr><th>Name</th><th>Email</th><th>Phone</th><th>Licence no.</th><th>Licence expiry</th></tr>
                            </thead>
                            <tbody>
                            {list.items.map((d) => (
                                <tr key={d.id}>
                                    <td>{d.fullName}</td>
                                    <td>{d.email}</td>
                                    <td>{d.phone}</td>
                                    <td>{d.licenseNumber}</td>
                                    <DateCell value={d.licenseExpiry} />
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}

/* ---------------- Children ---------------- */

const EMPTY_CHILD = {
    schoolId: '', firstName: '', lastName: '', level: 'PRIMARY',
    pickupAddress: '', dropoffAddress: '', notes: '',
};
const EMPTY_LINK = { studentId: '', email: '', relationship: '', authorized: true, primary: false };

function Children() {
    const schools = useList('/api/schools');
    const students = useList('/api/students');
    const addAction = useAction();
    const linkAction = useAction();
    const [form, setForm] = useState(EMPTY_CHILD);
    const [link, setLink] = useState(EMPTY_LINK);
    const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
    const setL = (key) => (e) => setLink({ ...link, [key]: e.target.value });

    const schoolId = form.schoolId || String(schools.items?.[0]?.id ?? '');
    const linkStudentId = link.studentId || String(students.items?.[0]?.id ?? '');

    async function submit(e) {
        e.preventDefault();
        const body = { ...form, schoolId: Number(schoolId) };
        const ok = await addAction.run(
            () => api('/api/students', { method: 'POST', body }),
            'Child added.'
        );
        if (ok) {
            setForm({ ...EMPTY_CHILD, schoolId: form.schoolId, level: form.level });
            students.reload();
        }
    }

    async function submitLink(e) {
        e.preventDefault();
        const body = {
            email: link.email.trim(),
            relationship: link.relationship || undefined,
            authorizedToCollect: link.authorized,
            primaryContact: link.primary,
        };
        const ok = await linkAction.run(
            () => api(`/api/students/${linkStudentId}/guardians`, { method: 'POST', body }),
            'Parent linked. They will see this child when they sign in.'
        );
        if (ok) setLink({ ...EMPTY_LINK, studentId: link.studentId });
    }

    return (
        <div>
            <div className="card">
                <h2>Add a child</h2>
                {schools.items && schools.items.length === 0 && (
                    <p className="muted">Add a school first (Schools tab).</p>
                )}
                <form onSubmit={submit}>
                    <div className="grid2">
                        <label>
                            School
                            <select value={schoolId} onChange={set('schoolId')} required>
                                {(schools.items || []).map((s) => (
                                    <option key={s.id} value={s.id}>{s.name}</option>
                                ))}
                            </select>
                        </label>
                        <label>
                            Level
                            <select value={form.level} onChange={set('level')}>
                                {LEVELS.map(([value, label]) => (
                                    <option key={value} value={value}>{label}</option>
                                ))}
                            </select>
                        </label>
                        <label>First name<input value={form.firstName} onChange={set('firstName')} required /></label>
                        <label>Last name<input value={form.lastName} onChange={set('lastName')} required /></label>
                        <label>Pick-up address<input value={form.pickupAddress} onChange={set('pickupAddress')} required /></label>
                        <label>Drop-off address<input value={form.dropoffAddress} onChange={set('dropoffAddress')} required /></label>
                    </div>
                    <label>
                        Notes for the driver (optional)
                        <input value={form.notes} onChange={set('notes')} placeholder="e.g. Needs a booster seat" />
                    </label>
                    <Notice error={addAction.error} message={addAction.message} />
                    <button disabled={addAction.busy}>Add child</button>
                </form>
            </div>

            <div className="card">
                <h2>Link a parent to a child</h2>
                <p className="muted">The parent must already have an account. Use the email they registered with.</p>
                {students.items && students.items.length === 0 ? (
                    <p className="muted">Add a child first.</p>
                ) : (
                    <form onSubmit={submitLink}>
                        <div className="grid2">
                            <label>
                                Child
                                <select value={linkStudentId} onChange={setL('studentId')}>
                                    {(students.items || []).map((s) => (
                                        <option key={s.id} value={s.id}>{s.firstName} {s.lastName} ({s.schoolName})</option>
                                    ))}
                                </select>
                            </label>
                            <label>
                                Parent's email
                                <input type="email" value={link.email} onChange={setL('email')} required />
                            </label>
                            <label>
                                Relationship
                                <input value={link.relationship} onChange={setL('relationship')} placeholder="e.g. Mother" />
                            </label>
                        </div>
                        <label className="check">
                            <input
                                type="checkbox"
                                checked={link.authorized}
                                onChange={(e) => setLink({ ...link, authorized: e.target.checked })}
                            />
                            Allowed to collect the child
                        </label>
                        <label className="check">
                            <input
                                type="checkbox"
                                checked={link.primary}
                                onChange={(e) => setLink({ ...link, primary: e.target.checked })}
                            />
                            Primary contact
                        </label>
                        <Notice error={linkAction.error} message={linkAction.message} />
                        <button disabled={linkAction.busy}>Link parent</button>
                    </form>
                )}
            </div>

            <div className="card">
                <h2>Children</h2>
                <ListStatus list={students} emptyText="No children yet." />
                {students.items && students.items.length > 0 && (
                    <div className="scroll">
                        <table>
                            <thead>
                            <tr><th>Name</th><th>School</th><th>Level</th><th>Pick-up</th><th>Drop-off</th><th>Notes</th></tr>
                            </thead>
                            <tbody>
                            {students.items.map((s) => (
                                <tr key={s.id}>
                                    <td>{s.firstName} {s.lastName}</td>
                                    <td>{s.schoolName}</td>
                                    <td>{levelLabel(s.level)}</td>
                                    <td>{s.pickupAddress}</td>
                                    <td>{s.dropoffAddress}</td>
                                    <td>{s.notes}</td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}

/* ---------------- Page shell ---------------- */

const TABS = ['Schools', 'Taxis', 'Drivers', 'Children'];

export default function AdminHome({ user, onLogout }) {
    const [tab, setTab] = useState('Schools');

    return (
        <div>
            <header className="bar">
                <span>{user.fullName} (admin)</span>
                <button className="link" onClick={onLogout}>Sign out</button>
            </header>

            <div className="tabs">
                {TABS.map((t) => (
                    <button
                        key={t}
                        className={`tab${t === tab ? ' active' : ''}`}
                        onClick={() => setTab(t)}
                    >
                        {t}
                    </button>
                ))}
            </div>

            {tab === 'Schools' && <Schools />}
            {tab === 'Taxis' && <Taxis />}
            {tab === 'Drivers' && <Drivers />}
            {tab === 'Children' && <Children />}
        </div>
    );
}