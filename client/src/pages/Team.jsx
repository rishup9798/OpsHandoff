import { Badge, Card, ErrorState, Loading, PageHeader } from '../components/ui';
import { useApi } from '../hooks/useApi';

export default function Team() {
  const { data, loading, error, reload } = useApi('/users');
  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const count = (role) => data.filter((u) => u.role === role).length;
  return (
    <>
      <PageHeader title="Team Members" subtitle="People you work with in this company" stat={data.length} statLabel="members" tiles={[{ label: 'Engineers', value: count('Engineer') }, { label: 'Managers', value: count('Department Manager') }]} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {data.map((u) => (
          <Card key={u._id}>
            <div className="flex items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white/10 border border-white/20 font-semibold">{u.name[0].toUpperCase()}</span>
              <div className="min-w-0">
                <p className="truncate font-medium">{u.name}</p>
                <p className="truncate text-sm text-white/55">{u.email}</p>
                <p className="truncate text-xs text-white/55">{[u.occupation, ...u.departments.map((d) => d.name)].filter(Boolean).join(' · ')}</p>
                <span className="mt-1 flex gap-1"><Badge value={u.role} />{u.status !== 'active' && <Badge value={u.status} />}</span>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
