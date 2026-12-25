import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ActivityList from '../components/ActivityList';
import ResourceForm from '../components/forms/ResourceForm';
import { Badge, Card, ConfirmDialog, ErrorState, Loading, PageHeader } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useApi } from '../hooks/useApi';
import http from '../services/api';
import { formatDate, isOverdue } from '../utils/format';
import { RESOURCES } from '../utils/resources';

export default function ResourceDetails({ type }) {
  const config = RESOURCES[type];
  const { id } = useParams();
  const { user, can } = useAuth();
  const navigate = useNavigate();
  const notify = useToast();
  const { data: item, loading, error, reload } = useApi(`${config.path}/${id}`);
  const drafts = useApi('/handovers?status=draft&mine=outgoing');
  const [confirming, setConfirming] = useState(false);

  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const draft = drafts.data?.[0];
  const canDelete = can.write && (can.moderate || item.createdBy?._id === user._id);

  async function act(request, message) {
    try {
      await request();
      notify(message);
      reload();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function remove() {
    try {
      await http.delete(`${config.path}/${id}`);
      notify('Deleted');
      navigate(config.path);
    } catch (err) {
      notify(err.message, 'error');
      setConfirming(false);
    }
  }

  return (
    <>
      <PageHeader
        stat={item.previousHandovers.length}
        statLabel="previous handovers"
        tiles={[
          { label: config.level === 'severity' ? 'Severity' : 'Priority', value: item[config.level] },
          { label: 'Status', value: item.status },
        ]}
        title={item.title}
        subtitle={`Created by ${item.createdBy?.name} on ${formatDate(item.createdAt)} · updated ${formatDate(item.updatedAt)}`}
        actions={
          <>
            <Badge value={item[config.level]} />
            <Badge value={item.status} />
            {type === 'tasks' && isOverdue(item) && <Badge value="Overdue" />}
            {canDelete && <button className="btn btn-danger" onClick={() => setConfirming(true)}><Trash2 size={15} />Delete</button>}
          </>
        }
      />
      <div className="grid gap-4 xl:grid-cols-3">
        <Card title="Details" className="xl:col-span-2">
          <ResourceForm
            key={item.updatedAt}
            fields={config.fields}
            item={item}
            submitLabel="Save changes"
            onSubmit={async (values) => {
              await http.patch(`${config.path}/${id}`, values);
              notify('Saved');
              reload();
            }}
          />
        </Card>
        <div className="space-y-4">
          <Card title="Handovers">
            <p className="text-xs text-white/55">Current</p>
            {item.currentHandover ? (
              <Link className="text-sm text-[var(--accent)] underline" to={`/handovers/${item.currentHandover._id}`}>{item.currentHandover.shiftName}</Link>
            ) : draft ? (
              <button className="btn mt-1" onClick={() => act(() => http.patch(`${config.path}/${id}`, { handoverId: draft._id }), 'Added to your draft')}>
                Add to “{draft.shiftName}”
              </button>
            ) : <p className="text-sm">Not in a handover</p>}
            <p className="mt-3 text-xs text-white/55">Previous ({item.previousHandovers.length})</p>
            <ul className="text-sm">
              {item.previousHandovers.map((h) => (
                <li key={h._id}><Link className="underline" to={`/handovers/${h._id}`}>{h.shiftName}</Link> <span className="text-white/55">{formatDate(h.startTime)}</span></li>
              ))}
              {!item.previousHandovers.length && <li>None</li>}
            </ul>
          </Card>
          <Card title="History"><ActivityList items={item.history} /></Card>
        </div>
      </div>
      {confirming && <ConfirmDialog title={`Delete ${config.singular}?`} message="This cannot be undone." confirmLabel="Delete" onConfirm={remove} onCancel={() => setConfirming(false)} />}
    </>
  );
}
