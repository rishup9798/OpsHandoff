import { useState } from 'react';
import ActivityList from '../components/ActivityList';
import { Card, ErrorState, FilterSelect, Loading, PageHeader, Pagination } from '../components/ui';
import { useApi } from '../hooks/useApi';

export default function ActivityPage() {
  const [type, setType] = useState('');
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload } = useApi(`/activities?type=${type}&page=${page}`);

  return (
    <>
      <PageHeader title="Activity" stat={meta?.total ?? 0} statLabel="events" subtitle="Who did what, and when" />
      <Card>
        <div className="mb-4">
          <FilterSelect label="Record type" value={type} onChange={(v) => { setType(v); setPage(1); }} options={['Handover', 'Incident', 'Task']} />
        </div>
        {loading && <Loading />}
        {error && <ErrorState message={error} onRetry={reload} />}
        {data && <ActivityList items={data} />}
        <Pagination meta={meta} onPage={setPage} />
      </Card>
    </>
  );
}
