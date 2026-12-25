import { useState } from 'react';
import { Card, Field, PageHeader } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import http from '../services/api';
import { formatDate } from '../utils/format';

const OCCUPATIONS = ['DevOps Engineer', 'Site Reliability Engineer', 'Cloud Engineer', 'Backend Developer', 'Frontend Developer', 'Full Stack Developer', 'System Engineer', 'Network Engineer', 'Security Engineer', 'IT Support Engineer', 'Engineering Manager'];

export default function Profile() {
  const { user, setUser, membership } = useAuth();
  const notify = useToast();
  const [name, setName] = useState(user.name);
  const current = membership.occupation || '';
  const [choice, setChoice] = useState(current && !OCCUPATIONS.includes(current) ? 'Other' : current);
  const [custom, setCustom] = useState(choice === 'Other' ? current : '');
  const [saving, setSaving] = useState(false);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const { data } = await http.patch('/auth/me', { name, occupation: choice === 'Other' ? custom : choice });
      setUser(data);
      notify('Profile updated');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  const facts = [
    ['Work email', user.email], ['Company', membership.companyName],
    ['Department', membership.departments.map((d) => d.name).join(', ') || 'All departments'],
    ['Role', membership.role], ['Account status', membership.status], ['Joined', formatDate(membership.joinedAt)],
  ];

  return (
    <>
      <PageHeader title="Profile" />
      <Card className="max-w-xl">
        <span className="mb-4 grid size-14 place-items-center rounded-full border border-white/20 bg-white/10 text-xl font-semibold" aria-hidden="true">
          {user.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()}
        </span>
        <form onSubmit={save} className="space-y-4">
          <Field label="Full name"><input className="input" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} /></Field>
          <Field label="Occupation / job title">
            <select className="input" value={choice} onChange={(e) => setChoice(e.target.value)}>
              <option value="">Not set</option>
              {[...OCCUPATIONS, 'Other'].map((o) => <option key={o}>{o}</option>)}
            </select>
          </Field>
          {choice === 'Other' && <Field label="Your job title"><input className="input" value={custom} onChange={(e) => setCustom(e.target.value)} required maxLength={80} /></Field>}
          <dl className="grid grid-cols-2 gap-y-1 text-sm">
            {facts.map(([k, v]) => <div key={k} className="contents"><dt className="text-white/55">{k}</dt><dd className="truncate text-right">{v}</dd></div>)}
          </dl>
          <button className="btn btn-primary" disabled={saving}>Save</button>
        </form>
      </Card>
    </>
  );
}
