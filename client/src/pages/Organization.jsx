/** Departments and company administration. */
import { useState } from 'react';
import { Badge, Card, Empty, ErrorState, Field, Loading, PageHeader } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useApi } from '../hooks/useApi';
import http from '../services/api';
import { formatDate } from '../utils/format';

const ROLES = ['Company Admin', 'Department Manager', 'Engineer', 'Viewer'];

/** Run a change, say what happened and reload the list. */
function useAction(reload) {
  const notify = useToast();
  return async (request, message) => {
    try {
      const result = await request();
      notify(message);
      reload();
      return result ?? true;
    } catch (error) {
      notify(error.message, 'error');
      return null;
    }
  };
}

const State = ({ request, children }) =>
  request.loading ? <Loading /> : request.error ? <ErrorState message={request.error} onRetry={request.reload} /> : children(request.data);

export function Departments() {
  const { can } = useAuth();
  const departments = useApi('/departments');
  const act = useAction(departments.reload);
  const [editing, setEditing] = useState(null); // { _id?, name, description }

  async function save(event) {
    event.preventDefault();
    const { _id, name, description } = editing;
    const done = await act(
      () => (_id ? http.patch(`/departments/${_id}`, { name, description }) : http.post('/departments', { name, description })),
      _id ? 'Department updated' : 'Department created'
    );
    if (done) setEditing(null);
  }

  return (
    <>
      <PageHeader title="Departments" subtitle="Each department sees only its own work"
        actions={can.admin && <button className="btn btn-primary" onClick={() => setEditing({ name: '', description: '' })}>New department</button>} />
      {editing && (
        <Card title={editing._id ? 'Edit department' : 'New department'} className="mb-4 max-w-xl">
          <form onSubmit={save} className="space-y-3">
            <Field label="Name"><input className="input" autoFocus required minLength={2} maxLength={60} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></Field>
            <Field label="Description"><textarea className="input" rows={2} maxLength={500} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></Field>
            <div className="flex gap-2"><button className="btn btn-primary">Save</button><button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button></div>
          </form>
        </Card>
      )}
      <State request={departments}>
        {(data) => (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {!data.length && <Empty message="No departments" />}
            {data.map((d) => (
              <Card key={d._id} title={d.name} actions={can.admin && <button className="btn" onClick={() => setEditing({ _id: d._id, name: d.name, description: d.description })}>Edit</button>}>
                {d.description && <p className="mb-2 text-sm text-white/55">{d.description}</p>}
                <dl className="grid grid-cols-2 gap-y-1 text-sm">
                  {[['Manager', d.managers.join(', ') || 'Not set'], ['Members', d.memberCount], ['Open incidents', d.openIncidents], ['Pending tasks', d.pendingTasks], ['Active handovers', d.activeHandovers], ['Draft readiness', d.readiness === null ? '–' : `${d.readiness}%`]].map(([k, v]) => (
                    <div key={k} className="contents"><dt className="text-white/55">{k}</dt><dd className="text-right">{v}</dd></div>
                  ))}
                </dl>
              </Card>
            ))}
          </div>
        )}
      </State>
    </>
  );
}

function CompanyForm({ data, reload }) {
  const act = useAction(reload);
  const { company } = data;
  const [values, setValues] = useState({ emailDomain: company.emailDomain, industry: company.industry, country: company.country, companySize: company.companySize });
  const bind = (name) => ({ className: 'input', value: values[name], onChange: (e) => setValues({ ...values, [name]: e.target.value }) });
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title={company.name}>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); act(() => http.patch('/workspace', values), 'Company updated'); }}>
          <Field label="Email domain"><input {...bind('emailDomain')} maxLength={100} /></Field>
          <Field label="Industry"><input {...bind('industry')} required minLength={2} maxLength={80} /></Field>
          <Field label="Country"><input {...bind('country')} required minLength={2} maxLength={80} /></Field>
          <Field label="Company size"><select {...bind('companySize')}>{['1-10', '11-50', '51-200', '201-1000', '1000+'].map((s) => <option key={s}>{s}</option>)}</select></Field>
          <button className="btn btn-primary">Save</button>
        </form>
      </Card>
      <Card title="Workspace code">
        <p className="font-mono text-2xl tracking-widest" data-testid="join-code">{company.joinCode}</p>
        <p className="my-3 text-sm text-white/55">Someone with this code can ask to join. They see nothing until you approve.</p>
        <button className="btn" onClick={() => act(() => http.post('/workspace/join-code'), 'New code created')}>Replace code</button>
      </Card>
    </div>
  );
}

export function CompanySettings() {
  const workspace = useApi('/workspace');
  return (
    <>
      <PageHeader title="Company Settings" />
      <State request={workspace}>{(data) => (data.company.joinCode ? <CompanyForm data={data} reload={workspace.reload} /> : <ErrorState message="Only a company admin can open this page" />)}</State>
    </>
  );
}

export function Invitations() {
  const { can } = useAuth();
  const list = useApi('/invitations');
  const workspace = useApi('/workspace');
  const act = useAction(list.reload);
  const [values, setValues] = useState({ email: '', role: 'Engineer', departmentId: '' });
  const [link, setLink] = useState('');
  const departments = workspace.data?.departments ?? [];
  const departmentId = values.departmentId || departments[0]?._id || null;

  async function send(event) {
    event.preventDefault();
    const result = await act(() => http.post('/invitations', { ...values, departmentId }), 'Invitation created');
    if (!result) return;
    setLink(`${window.location.origin}/accept-invitation#token=${result.data.token}`);
    setValues({ ...values, email: '' });
  }

  return (
    <>
      <PageHeader title="Invitations" subtitle="No email is sent: copy the link and give it to the person" />
      <div className="grid gap-4 xl:grid-cols-3">
        <Card title="Invite someone">
          <form onSubmit={send} className="space-y-3">
            <Field label="Email"><input className="input" type="email" required value={values.email} onChange={(e) => setValues({ ...values, email: e.target.value })} /></Field>
            <Field label="Role">
              <select className="input" value={values.role} onChange={(e) => setValues({ ...values, role: e.target.value })}>
                {(can.admin ? ROLES : ['Engineer', 'Viewer']).map((r) => <option key={r}>{r}</option>)}
              </select>
            </Field>
            <Field label="Department">
              <select className="input" value={departmentId ?? ''} onChange={(e) => setValues({ ...values, departmentId: e.target.value })}>
                {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
              </select>
            </Field>
            <button className="btn btn-primary">Create invitation</button>
          </form>
          {link && (
            <div className="mt-4 space-y-2">
              <Field label="Invitation link (shown once, valid for 7 days)"><input className="input" readOnly value={link} onFocus={(e) => e.target.select()} /></Field>
              <button className="btn" onClick={() => navigator.clipboard?.writeText(link)}>Copy link</button>
            </div>
          )}
        </Card>
        <Card title="Sent invitations" className="xl:col-span-2">
          <State request={list}>
            {(data) => (
              <ul className="divide-y divide-white/10">
                {!data.length && <Empty message="No invitations yet" />}
                {data.map((i) => (
                  <li key={i._id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                    <span>{i.invitedEmail}<span className="block text-xs text-white/55">{i.intendedRole}{i.departmentId ? ` · ${i.departmentId.name}` : ''} · by {i.invitedBy?.name} · {formatDate(i.createdAt)}</span></span>
                    <span className="flex items-center gap-2">
                      <Badge value={i.status} />
                      {i.status === 'pending' && <button className="btn !py-1" onClick={() => act(() => http.patch(`/invitations/${i._id}/revoke`), 'Invitation revoked')}>Revoke</button>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </State>
        </Card>
      </div>
    </>
  );
}

export function JoinRequests() {
  const list = useApi('/join-requests');
  const workspace = useApi('/workspace');
  const act = useAction(list.reload);
  const [choice, setChoice] = useState({});
  const departments = workspace.data?.departments ?? [];
  return (
    <>
      <PageHeader title="Join Requests" subtitle="Nobody gets access until you approve" />
      <State request={list}>
        {(data) => (
          <Card>
            {!data.length && <Empty message="No join requests" />}
            <ul className="divide-y divide-white/10">
              {data.map((r) => {
                const picked = { role: 'Engineer', departmentId: r.requestedDepartmentId?._id ?? departments[0]?._id, ...choice[r._id] };
                const set = (key, value) => setChoice({ ...choice, [r._id]: { ...picked, [key]: value } });
                const decide = (decision) => act(() => http.patch(`/join-requests/${r._id}`, { decision, ...picked }), decision === 'approve' ? 'Approved' : 'Rejected');
                return (
                  <li key={r._id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <span>{r.requestedBy?.name} <span className="text-white/55">{r.requestedBy?.email}</span>{r.reason && <span className="block text-xs text-white/55">“{r.reason}”</span>}</span>
                    {r.status === 'Pending' ? (
                      <span className="flex flex-wrap items-center gap-2">
                        <select className="input !w-auto" aria-label="Role" value={picked.role} onChange={(e) => set('role', e.target.value)}>{ROLES.map((x) => <option key={x}>{x}</option>)}</select>
                        <select className="input !w-auto" aria-label="Department" value={picked.departmentId ?? ''} onChange={(e) => set('departmentId', e.target.value)}>{departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}</select>
                        <button className="btn btn-primary" onClick={() => decide('approve')}>Approve</button>
                        <button className="btn" onClick={() => decide('reject')}>Reject</button>
                      </span>
                    ) : <Badge value={r.status} />}
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </State>
    </>
  );
}

const MATRIX = [
  ['See records', 'All departments', 'Own departments', 'Own department', 'Own department'],
  ['Create and edit incidents, tasks, handovers', 'Yes', 'Yes', 'Yes', 'No'],
  ['Delete others’ unsubmitted items', 'Yes', 'Yes', 'No', 'No'],
  ['Invite people', 'Any role', 'Engineers and viewers', 'No', 'No'],
  ['Departments, roles, join requests, company', 'Yes', 'No', 'No', 'No'],
];

export function RoleManagement() {
  const { user, can } = useAuth();
  const members = useApi('/users');
  const workspace = useApi('/workspace');
  const act = useAction(members.reload);
  const departments = workspace.data?.departments ?? [];
  if (!can.admin) return <ErrorState message="You do not have permission to do this" />;
  const update = (m, change) => act(() => http.patch(`/members/${m.membershipId}`, change), 'Member updated');
  return (
    <>
      <PageHeader title="Role Management" subtitle="A job title never grants access; only the role does" />
      <Card title="Members">
        <State request={members}>
          {(data) => (
            <ul className="divide-y divide-white/10">
              {data.map((m) => {
                const self = m._id === user._id;
                return (
                  <li key={m.membershipId} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <span>{m.name}{self && ' (you)'}<span className="block text-xs text-white/55">{m.email}</span></span>
                    <span className="flex flex-wrap items-center gap-2">
                      <select className="input !w-auto" aria-label={`Role of ${m.name}`} disabled={self} value={m.role} onChange={(e) => update(m, { role: e.target.value })}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select>
                      {departments.map((d) => {
                        const on = m.departments.some((x) => x._id === d._id);
                        const next = on ? m.departments.filter((x) => x._id !== d._id).map((x) => x._id) : [...m.departments.map((x) => x._id), d._id];
                        return (
                          <label key={d._id} className="flex items-center gap-1 text-xs">
                            <input type="checkbox" checked={on} disabled={self} onChange={() => update(m, { departmentIds: next })} />{d.name}
                          </label>
                        );
                      })}
                      <button className="btn !py-1" disabled={self} onClick={() => update(m, { status: m.status === 'active' ? 'inactive' : 'active' })}>{m.status === 'active' ? 'Deactivate' : 'Reactivate'}</button>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </State>
      </Card>
      <Card title="Permission matrix" className="mt-4">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="cap"><tr>{['Action', ...ROLES].map((h) => <th key={h} className="px-2 py-2">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-white/10">{MATRIX.map((row) => <tr key={row[0]}>{row.map((cell, i) => <td key={i} className="px-2 py-2">{cell}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
