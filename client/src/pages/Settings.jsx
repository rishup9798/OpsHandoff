import { useState } from 'react';
import { Card, Field, PageHeader } from '../components/ui';
import { useToast } from '../context/ToastContext';
import http, { tokenStore } from '../services/api';

const EMPTY = { currentPassword: '', newPassword: '' };

export default function Settings() {
  const notify = useToast();
  const [values, setValues] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const bind = (name) => ({ className: 'input', type: 'password', required: true, value: values[name], onChange: (e) => setValues({ ...values, [name]: e.target.value }) });

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const { data } = await http.patch('/auth/password', values);
      tokenStore.set(data.token); // other sessions are signed out
      setValues(EMPTY);
      notify('Password changed');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader title="Settings" subtitle="Changing your password signs out your other sessions" />
      <Card title="Change password" className="max-w-xl">
        <form onSubmit={save} className="space-y-4">
          <Field label="Current password"><input {...bind('currentPassword')} autoComplete="current-password" /></Field>
          <Field label="New password (8+ characters)"><input {...bind('newPassword')} minLength={8} autoComplete="new-password" /></Field>
          <button className="btn btn-primary" disabled={saving}>Change password</button>
        </form>
      </Card>
    </>
  );
}
