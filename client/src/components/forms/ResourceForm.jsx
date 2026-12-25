import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApi } from '../../hooks/useApi';
import { ownersFor } from '../../utils/members';
import { fromInputDate, toInputDate } from '../../utils/format';
import { Field } from '../ui';

function initialValues(fields, item) {
  return Object.fromEntries(
    fields.map((field) => {
      let value = item?.[field.name] ?? field.initial ?? '';
      if (field.type === 'user') value = item?.assignedTo?._id ?? '';
      if (field.type === 'datetime-local') value = toInputDate(value);
      return [field.name, value];
    })
  );
}

/** Create and edit form for incidents and tasks, built from a field list. */
export default function ResourceForm({ fields, item, submitLabel, onSubmit, extra }) {
  const users = useApi('/users');
  const workspace = useApi('/workspace');
  const { can } = useAuth();
  const [chosen, setChosen] = useState('');
  const departments = workspace.data?.departments ?? [];
  // An existing record keeps its department; a new one needs a choice only if there are several.
  const departmentId = item?.departmentId?._id ?? (chosen || departments[0]?._id);
  const [values, setValues] = useState(() => initialValues(fields, item));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    const payload = { ...values };
    if (!item && departmentId) payload.departmentId = departmentId;
    for (const field of fields) {
      if (field.type === 'datetime-local') payload[field.name] = fromInputDate(values[field.name]);
    }
    try {
      await onSubmit(payload);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function renderInput(field) {
    const props = {
      className: 'input',
      value: values[field.name],
      required: field.required,
      onChange: (e) => setValues({ ...values, [field.name]: e.target.value }),
    };
    if (field.type === 'textarea') return <textarea {...props} rows={3} maxLength={4000} />;
    if (field.type === 'select') {
      return <select {...props}>{field.options.map((o) => <option key={o}>{o}</option>)}</select>;
    }
    if (field.type === 'user') {
      return (
        <select {...props}>
          <option value="">Unassigned</option>
          {ownersFor(users.data, departmentId).map((u) => <option key={u._id} value={u._id}>{u.name}</option>)}
        </select>
      );
    }
    return <input {...props} type={field.type || 'text'} minLength={field.minLength} maxLength={field.maxLength} />;
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
      {!item && departments.length > 1 && (
        <Field label="Department *" className="sm:col-span-2">
          <select className="input" value={departmentId} onChange={(e) => { setChosen(e.target.value); setValues({ ...values, assignedTo: '' }); }}>
            {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
          </select>
        </Field>
      )}
      {fields.map((field) => (
        <Field key={field.name} label={`${field.label}${field.required ? ' *' : ''}`} className={field.wide ? 'sm:col-span-2' : ''}>
          {renderInput(field)}
        </Field>
      ))}
      {extra}
      {(error || users.error) && <p className="text-sm text-red-300 sm:col-span-2" role="alert">{error || users.error}</p>}
      <div className="sm:col-span-2">
        {can.write
          ? <button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : submitLabel}</button>
          : <p className="text-sm text-white/55">Your role can view this but not change it.</p>}
      </div>
    </form>
  );
}
