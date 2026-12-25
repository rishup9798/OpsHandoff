import { Link } from 'react-router-dom';
import { Badge, Card, Empty, ErrorState, Loading, PageHeader } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useApi } from '../hooks/useApi';

/** What the signed-in engineer needs right now. */
export default function CurrentShift() {
  const { user, can } = useAuth();
  const draft = useApi('/handovers?status=draft&mine=outgoing');
  const incoming = useApi('/handovers?status=submitted&mine=incoming&limit=100');
  const incidents = useApi(`/incidents?state=unfinished&limit=100&assignedTo=${user._id}`);
  const tasks = useApi(`/tasks?state=unfinished&limit=100&assignedTo=${user._id}`);
  const requests = [draft, incoming, incidents, tasks];

  const failed = requests.find((r) => r.error);
  if (failed) return <ErrorState message={failed.error} onRetry={failed.reload} />;
  if (requests.some((r) => r.loading)) return <Loading />;

  const waiting = incoming.data.filter((h) => h.acknowledgementStatus !== 'Acknowledged');
  const List = ({ items, path, label, badge, empty }) =>
    items.length ? (
      <ul className="divide-y divide-white/10">
        {items.map((item) => (
          <li key={item._id}><Link to={`${path}/${item._id}`} className="flex justify-between gap-2 py-2 text-sm"><span>{item[label]}</span><Badge value={item[badge]} /></Link></li>
        ))}
      </ul>
    ) : <Empty message={empty} />;

  return (
    <>
      <PageHeader title="Current Shift" stat={waiting.length} statLabel="waiting for you" tiles={[{ label: 'Your incidents', value: incidents.data.length, hint: 'unresolved' }, { label: 'Your tasks', value: tasks.data.length, hint: 'unfinished' }]} subtitle="Your draft, handovers waiting for you and work assigned to you" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Waiting for your acknowledgement"><List items={waiting} path="/handovers" label="shiftName" badge="acknowledgementStatus" empty="Nothing waiting" /></Card>
        <Card title="Your draft handover" actions={can.write && !draft.data.length && <Link className="btn" to="/handovers/new">Start one</Link>}>
          <List items={draft.data} path="/handovers" label="shiftName" badge="status" empty="No draft in progress" />
        </Card>
        <Card title="Your unresolved incidents"><List items={incidents.data} path="/incidents" label="title" badge="severity" empty="None assigned to you" /></Card>
        <Card title="Your unfinished tasks"><List items={tasks.data} path="/tasks" label="title" badge="priority" empty="None assigned to you" /></Card>
      </div>
    </>
  );
}
