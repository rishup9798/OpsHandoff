import { Plus } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge, Card, Empty, ErrorState, FilterSelect, Loading, PageHeader, Pagination, SearchField } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useApi } from '../hooks/useApi';
import { formatDate } from '../utils/format';

/** Used for both "Handovers" and "Handover History" (submitted ones only). */
export default function HandoverList({ history = false }) {
  const [params, setParams] = useSearchParams();
  const { can } = useAuth();
  const query = new URLSearchParams(params);
  if (history) query.set('status', 'submitted');
  const { data, meta, loading, error, reload } = useApi(`/handovers?${query}`);

  const submitted = useApi('/handovers?status=submitted&limit=1');
  const waiting = useApi('/handovers?status=submitted&acknowledgement=Pending&limit=1');
  const acknowledged = useApi('/handovers?status=submitted&acknowledgement=Acknowledged&limit=1');
  const share = (part) => (submitted.meta?.total ? (part?.total ?? 0) / submitted.meta.total : 0);
  const tiles = [
    { label: 'Awaiting reply', value: waiting.meta?.total, hint: submitted.meta ? `of ${submitted.meta.total}` : '' },
    { label: 'Acknowledged', value: acknowledged.meta?.total, share: share(acknowledged.meta) },
  ];

  function setParam(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  }

  return (
    <>
      <PageHeader
        title={history ? 'Handover History' : 'Handovers'}
        subtitle={history ? 'Every submitted handover, newest first' : 'Submitted handovers and your own draft'}
        stat={meta?.total ?? 0}
        statLabel="matching"
        tiles={tiles}
        actions={can.write && <Link className="btn btn-primary" to="/handovers/new"><Plus size={16} />New handover</Link>}
      />
      <Card>
        <div className="mb-4 flex flex-wrap gap-2">
          <SearchField value={params.get('search') || ''} onChange={(v) => setParam('search', v)} placeholder="Search shift name or summary" />
          {!history && <FilterSelect label="Status" value={params.get('status') || ''} onChange={(v) => setParam('status', v)} options={['draft', 'submitted']} />}
          <FilterSelect label="Acknowledgement" value={params.get('acknowledgement') || ''} onChange={(v) => setParam('acknowledgement', v)} options={['Pending', 'Acknowledged', 'Clarification Requested']} />
          <FilterSelect label="Mine" value={params.get('mine') || ''} onChange={(v) => setParam('mine', v)} options={[['incoming', 'Handed to me'], ['outgoing', 'Written by me']]} />
        </div>
        {loading && <Loading />}
        {error && <ErrorState message={error} onRetry={reload} />}
        {data && !data.length && <Empty message="No handovers found" />}
        <ul className="divide-y divide-white/10">
          {data?.map((h) => (
            <li key={h._id}>
              <Link to={`/handovers/${h._id}`} className="flex flex-wrap items-center justify-between gap-3 px-2 py-3 hover:bg-white/5">
                <span>
                  <span className="block font-medium">{h.shiftName}</span>
                  <span className="text-xs text-white/55">{h.createdBy?.name} → {h.incomingEngineer?.name} · {formatDate(h.startTime)} · {h.incidents.length} incidents, {h.tasks.length} tasks</span>
                </span>
                <span className="flex gap-2"><Badge value={h.status} />{h.status === 'submitted' && <Badge value={h.acknowledgementStatus} />}</span>
              </Link>
            </li>
          ))}
        </ul>
        <Pagination meta={meta} onPage={(p) => setParam('page', String(p))} />
      </Card>
    </>
  );
}
