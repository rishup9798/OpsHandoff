/** Signed-out and between-workspace screens. All reuse the owl frame of the sign-in page. */
import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { AuthInput, PasswordInput } from '../components/auth/AuthInput';
import AuthLayout from '../components/auth/AuthLayout';
import { useAuthForm } from '../components/auth/useAuthForm';
import { useAuth } from '../context/AuthContext';
import http from '../services/api';

const SIZES = ['1-10', '11-50', '51-200', '201-1000', '1000+'];
const COMPANY = { companyName: '', emailDomain: '', companySize: '11-50', industry: '', country: '', firstDepartment: 'DevOps' };

const Select = ({ label, children, ...props }) => (
  <label className="block">
    <span className="auth-label">{label}</span>
    <select className="auth-input" {...props}>{children}</select>
  </label>
);

function Frame({ form, title, subtitle, children }) {
  return (
    <AuthLayout owlState={form.owlState} reading={form.reading}>
      <div className="auth-card rise">
        <p className="auth-kicker">DevOps Shift Handover Platform</p>
        <h1>{title}</h1>
        {subtitle && <p className="auth-sub">{subtitle}</p>}
        {children}
      </div>
    </AuthLayout>
  );
}

function Submit({ form, label, done = 'Done.' }) {
  return (
    <>
      {form.error && <p className="auth-error" role="alert">{form.error}</p>}
      <button className="auth-button" disabled={form.busy}>
        {form.status === 'loading' && <span className="auth-spinner" aria-hidden="true" />}
        {form.status === 'loading' ? 'Please wait…' : label}
      </button>
      <p className="auth-success" role="status">{form.status === 'success' || form.status === 'done' ? done : ''}</p>
    </>
  );
}

export function CompanyRegister() {
  const { user, registerCompany } = useAuth();
  // Fixed on arrival: a signed-in person creates a company with their existing account.
  const [existing] = useState(() => Boolean(user));
  const form = useAuthForm({ ...COMPANY, name: '', email: '', password: '', confirmPassword: '' });
  if (form.status === 'done') return <Navigate to="/" replace />;

  const submit = (event) =>
    form.submit(event, async () => {
      const { companyName, emailDomain, companySize, industry, country, firstDepartment } = form.values;
      if (existing) {
        const { data } = await http.post('/companies', { companyName, emailDomain, companySize, industry, country, firstDepartment });
        window.localStorage.setItem('opshandoff_company', data.companyId);
        window.location.assign('/');
      } else {
        if (form.values.password !== form.values.confirmPassword) throw new Error('The passwords do not match');
        await registerCompany(form.values);
      }
    });

  return (
    <Frame form={form} title="Create Company Workspace" subtitle="You become the company admin.">
      <form className="auth-form" onSubmit={submit}>
        <AuthInput label="Company name" {...form.bind('companyName')} minLength={2} maxLength={100} />
        <AuthInput label="Company email domain (optional)" {...form.bind('emailDomain')} required={false} maxLength={100} placeholder="company.com" />
        <div className="auth-pair">
          <Select label="Company size" {...form.bind('companySize')}>{SIZES.map((s) => <option key={s}>{s}</option>)}</Select>
          <AuthInput label="Industry" {...form.bind('industry')} minLength={2} maxLength={80} />
        </div>
        <div className="auth-pair">
          <AuthInput label="Country" {...form.bind('country')} minLength={2} maxLength={80} autoComplete="country-name" />
          <AuthInput label="First department" {...form.bind('firstDepartment')} minLength={2} maxLength={60} />
        </div>
        {!existing && (
          <>
            <AuthInput label="Your full name" {...form.bind('name')} minLength={2} maxLength={80} autoComplete="name" />
            <AuthInput label="Work email" type="email" {...form.bind('email')} autoComplete="email" />
            <PasswordInput {...form.bind('password', 'password')} minLength={8} hint="At least 8 characters." autoComplete="new-password" />
            <PasswordInput label="Confirm password" {...form.bind('confirmPassword', 'password')} minLength={8} autoComplete="new-password" />
          </>
        )}
        <Submit form={form} label="Create workspace" done="Workspace created." />
      </form>
      <div className="auth-links"><Link to={existing ? '/join' : '/login'}>Back</Link></div>
    </Frame>
  );
}

/** For a signed-in person with no workspace: ask to join one. */
export function JoinWorkspace() {
  const { memberships, logout, refresh } = useAuth();
  const form = useAuthForm({ code: '', departmentId: '', reason: '' });
  const [found, setFound] = useState(null);
  const [requests, setRequests] = useState([]);
  const [note, setNote] = useState('');

  const load = () => http.get('/join-requests/mine').then(({ data }) => setRequests(data)).catch(() => {});
  useEffect(() => { load(); }, []);

  async function send(event) {
    event.preventDefault();
    setNote('');
    const { code, departmentId, reason } = form.values;
    try {
      if (!found) {
        setFound((await http.post('/join-requests/lookup', { code })).data);
      } else {
        await http.post('/join-requests', { code, departmentId: departmentId || null, reason });
        setFound(null);
        setNote('Request sent. A company admin has to approve it before you can see anything.');
        load();
      }
    } catch (error) {
      setNote(error.message);
    }
  }

  return (
    <Frame form={form} title="Join Existing Company" subtitle="Ask your admin for an invitation link, or enter the workspace code they give you.">
      <form className="auth-form" onSubmit={send}>
        <AuthInput label="Workspace code" {...form.bind('code')} minLength={6} maxLength={20} readOnly={Boolean(found)} />
        {found && (
          <>
            <p className="auth-sub">Company: <strong>{found.companyName}</strong></p>
            <Select label="Department" {...form.bind('departmentId')} required={false}>
              <option value="">Let the admin decide</option>
              {found.departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </Select>
            <AuthInput label="Note for the admin (optional)" {...form.bind('reason')} required={false} maxLength={500} />
          </>
        )}
        {note && <p className="auth-sub" role="status">{note}</p>}
        <button className="auth-button">{found ? 'Request to join' : 'Find workspace'}</button>
      </form>
      {requests.length > 0 && (
        <ul className="auth-list" aria-label="Your join requests">
          {requests.map((r) => (
            <li key={r._id}>
              <span>{r.companyName}: {r.status}{r.rejectionReason ? ` (${r.rejectionReason})` : ''}</span>
              {r.status === 'Pending' && <button type="button" onClick={() => http.patch(`/join-requests/${r._id}/cancel`).then(load)}>Cancel</button>}
              {r.status === 'Approved' && <button type="button" onClick={() => refresh().then(() => window.location.assign('/'))}>Open</button>}
            </li>
          ))}
        </ul>
      )}
      <div className="auth-links">
        <Link to="/register/company">Create Company Workspace</Link>
        {memberships.length > 0 ? <Link to="/">Back to my workspace</Link> : <button type="button" onClick={logout}>Sign out</button>}
      </div>
    </Frame>
  );
}

export function AcceptInvitation() {
  const { user, login, register, logout } = useAuth();
  // The token travels after "#", so it is not sent to web server logs.
  const token = new URLSearchParams(useLocation().hash.slice(1)).get('token');
  const [invite, setInvite] = useState(null);
  const [problem, setProblem] = useState(token ? '' : 'This invitation link is not valid');
  const [newAccount, setNewAccount] = useState(true);
  const form = useAuthForm({ name: '', password: '' });

  useEffect(() => {
    if (!token) return;
    http.post('/invitations/preview', { token }).then(({ data }) => setInvite(data)).catch((e) => setProblem(e.message));
  }, [token]);

  if (form.status === 'done') return <Navigate to="/" replace />;

  const accept = (event) =>
    form.submit(event, async () => {
      if (!user) {
        const account = { email: invite.email, password: form.values.password };
        await (newAccount ? register({ ...account, name: form.values.name }) : login(account));
      }
      const { data } = await http.post('/invitations/accept', { token });
      window.localStorage.setItem('opshandoff_company', data.companyId);
      window.location.assign('/');
    });

  if (problem || !invite) {
    return (
      <Frame form={form} title="Invitation">
        <p className={problem ? 'auth-error mt-4' : 'auth-sub'} role={problem ? 'alert' : 'status'}>{problem || 'Checking your invitation…'}</p>
        <div className="auth-links"><Link to="/login">Go to sign in</Link></div>
      </Frame>
    );
  }
  const wrongAccount = user && user.email !== invite.email && form.status === 'editing';
  return (
    <Frame form={form} title={`Join ${invite.companyName}`} subtitle={`${invite.role}${invite.departmentName ? ` · ${invite.departmentName}` : ''} · ${invite.email}`}>
      {wrongAccount ? (
        <>
          <p className="auth-error mt-4" role="alert">This invitation was sent to a different email address.</p>
          <div className="auth-links"><button type="button" onClick={logout}>Sign out</button></div>
        </>
      ) : (
        <form className="auth-form" onSubmit={accept}>
          {!user && newAccount && <AuthInput label="Your full name" {...form.bind('name')} minLength={2} maxLength={80} autoComplete="name" />}
          {!user && <PasswordInput {...form.bind('password', 'password')} minLength={newAccount ? 8 : undefined} autoComplete={newAccount ? 'new-password' : 'current-password'} />}
          <Submit form={form} label="Accept invitation" done="Welcome." />
          {!user && (
            <div className="auth-links">
              <button type="button" onClick={() => setNewAccount(!newAccount)}>{newAccount ? 'I already have an account' : 'I need a new account'}</button>
            </div>
          )}
        </form>
      )}
    </Frame>
  );
}

export function WorkspaceSelect() {
  const { memberships, switchCompany, logout } = useAuth();
  const form = useAuthForm({});
  if (!memberships.length) return <Navigate to="/join" replace />;
  return (
    <Frame form={form} title="Choose a workspace" subtitle="Your role can differ in each company.">
      <ul className="auth-form">
        {memberships.map((m) => (
          <li key={m.companyId}>
            <button type="button" className="auth-choice" onClick={() => switchCompany(m.companyId)}>
              <strong>{m.companyName}</strong><span>{m.role}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="auth-links"><button type="button" onClick={logout}>Sign out</button></div>
    </Frame>
  );
}
