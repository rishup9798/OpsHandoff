import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Badge, Card, Empty, ErrorState, Field, Loading, PageHeader } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useApi } from '../hooks/useApi';
import http from '../services/api';
import { fromInputDate, toInputDate } from '../utils/format';
import { ownersFor } from '../utils/members';

/** Choose items that are not in any handover yet, plus those already on this draft. */
function ItemPicker({ title, items, level, selected, onChange }) {
  const toggle = (id) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  return (
    <fieldset className="sm:col-span-2">
      <legend className="mb-1 text-sm text-white/75">{title}</legend>
      <div className="max-h-48 overflow-y-auto rounded-xl border border-white/10 p-2">
        {!items.length && <Empty message="Nothing available to add" />}
        {items.map((item) => {
          const carried = item.previousHandovers?.length > 0;
          return (
            <label key={item._id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-white/5">
              <input type="checkbox" checked={selected.includes(item._id)} disabled={carried} onChange={() => toggle(item._id)} />
              <span className="flex-1">{item.title}{carried && <span className="ml-2 text-xs text-[var(--accent)]">carried forward</span>}</span>
              <Badge value={item[level]} />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function Form({ handover, users, departments, incidents, tasks }) {
  const navigate = useNavigate();
  const notify = useToast();
  const [values, setValues] = useState({
    departmentId: handover?.departmentId?._id || departments[0]?._id || '',
    shiftName: handover?.shiftName || '',
    startTime: toInputDate(handover?.startTime || new Date(Date.now() - 8 * 3600_000)),
    endTime: toInputDate(handover?.endTime || new Date()),
    incomingEngineer: handover?.incomingEngineer._id || '',
    summary: handover?.summary || '',
    incidents: handover?.incidents.map((i) => i._id) || [],
    tasks: handover?.tasks.map((t) => t._id) || [],
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (name, value) => setValues({ ...values, [name]: value });
  const bind = (name) => ({ className: 'input', value: values[name], onChange: (e) => set(name, e.target.value) });

  // Items on the draft first, then unlinked, unfinished items.
  const merge = (own = [], free) => [...own, ...free.filter((f) => !f.currentHandover && f.departmentId?._id === values.departmentId)];

  async function save(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    const body = { ...values, startTime: fromInputDate(values.startTime), endTime: fromInputDate(values.endTime) };
    try {
      if (handover) {
        await http.put(`/handovers/${handover._id}`, body);
        notify('Draft saved');
        navigate(`/handovers/${handover._id}`);
      } else {
        const { data, meta } = await http.post('/handovers', body);
        notify(`Draft created. Carried forward ${meta.carried.incidents} incident(s) and ${meta.carried.tasks} task(s).`);
        navigate(`/handovers/${data._id}`);
      }
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
      {!handover && departments.length > 1 && (
        <Field label="Department *" className="sm:col-span-2">
          <select className="input" value={values.departmentId} onChange={(e) => setValues({ ...values, departmentId: e.target.value, incomingEngineer: '', incidents: [], tasks: [] })}>
            {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
          </select>
        </Field>
      )}
      <Field label="Shift name *"><input {...bind('shiftName')} required minLength={3} maxLength={100} placeholder="Night shift" /></Field>
      <Field label="Incoming engineer *">
        <select {...bind('incomingEngineer')} required>
          <option value="">Choose…</option>
          {ownersFor(users, values.departmentId).map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}
        </select>
      </Field>
      <Field label="Shift start *"><input {...bind('startTime')} type="datetime-local" required /></Field>
      <Field label="Shift end *"><input {...bind('endTime')} type="datetime-local" required /></Field>
      <Field label="Summary (required before submitting)" className="sm:col-span-2"><textarea {...bind('summary')} rows={5} maxLength={4000} /></Field>
      <ItemPicker title="Incidents" level="severity" items={merge(handover?.incidents, incidents)} selected={values.incidents} onChange={(v) => set('incidents', v)} />
      <ItemPicker title="Tasks" level="priority" items={merge(handover?.tasks, tasks)} selected={values.tasks} onChange={(v) => set('tasks', v)} />
      {error && <p className="text-sm text-red-300 sm:col-span-2" role="alert">{error}</p>}
      <div className="sm:col-span-2"><button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : handover ? 'Save draft' : 'Create draft'}</button></div>
    </form>
  );
}

export default function HandoverForm() {
  const { id } = useParams();
  const { user, can } = useAuth();
  const workspace = useApi('/workspace');
  const users = useApi('/users');
  const incidents = useApi('/incidents?state=unfinished&limit=100');
  const tasks = useApi('/tasks?state=unfinished&limit=100');
  const existing = useApi(id ? `/handovers/${id}` : '/handovers?status=draft&mine=outgoing');
  const requests = [users, incidents, tasks, existing, workspace];

  const failed = requests.find((r) => r.error);
  if (failed) return <ErrorState message={failed.error} onRetry={failed.reload} />;
  if (requests.some((r) => r.loading)) return <Loading />;

  if (!can.write) return <ErrorState message="Your role can view records but not change them" />;

  const openDraft = !id && existing.data[0];
  return (
    <>
      <PageHeader title={id ? 'Edit handover' : 'New handover'} subtitle="Unfinished items from submitted handovers are added automatically when you create the draft." />
      <Card className="max-w-3xl">
        {openDraft ? (
          <p className="text-sm">You already have a draft: <Link className="text-[var(--accent)] underline" to={`/handovers/${openDraft._id}`}>{openDraft.shiftName}</Link>. Submit it before starting another.</p>
        ) : (
          <Form handover={id ? existing.data : null} users={users.data.filter((u) => u._id !== user._id)} departments={workspace.data.departments} incidents={incidents.data} tasks={tasks.data} />
        )}
      </Card>
    </>
  );
}
