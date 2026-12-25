import { Plus } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge, Card, Empty, ErrorState, FilterSelect, Loading, PageHeader, Pagination, SearchField } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useApi } from '../hooks/useApi';
import { formatDate, isOverdue, LEVELS } from '../utils/format';
import { RESOURCES } from '../utils/resources';

export default function ResourceList({ type }) {
  const config = RESOURCES[type];
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const { data, meta, loading, error, reload } = useApi(`${config.path}?${params}`);

  // Figures for the tiles. Totals come from the API's paging information.
  const open = useApi(`${config.path}?limit=1&state=unfinished`);
  const all = useApi(`${config.path}?limit=1`);
  const special = useApi(type === 'tasks' ? `${config.path}?limit=1&overdue=true` : `${config.path}?limit=1&state=unfinished&severity=Critical`);
  const share = (part) => (all.meta?.total ? (part?.total ?? 0) / all.meta.total : 0);
  const tiles = [
    { label: type === 'tasks' ? 'Unfinished' : 'Unresolved', value: open.meta?.total, hint: all.meta ? `of ${all.meta.total}` : '', to: `${config.path}?state=unfinished` },
    { label: type === 'tasks' ? 'Overdue' : 'Critical, unresolved', value: special.meta?.total, share: share(special.meta) },
  ];

  // Filters live in the URL, so they survive refresh and can be shared.
  function setParam(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  }

  return (
    <>
      <PageHeader title={config.title} stat={meta?.total ?? 0} statLabel="matching" tiles={tiles} actions={can.write && <Link className="btn btn-primary" to={`${config.path}/new`}><Plus size={16} />New {config.singular}</Link>} />
      <Card>
        <div className="mb-4 flex flex-wrap gap-2">
          <SearchField value={params.get('search') || ''} onChange={(v) => setParam('search', v)} placeholder="Search by title" />
          <FilterSelect label={config.level} value={params.get(config.level) || ''} onChange={(v) => setParam(config.level, v)} options={LEVELS} />
          <FilterSelect label="Status" value={params.get('status') || ''} onChange={(v) => setParam('status', v)} options={config.statuses} />
          <FilterSelect label="Show" value={params.get('state') || ''} onChange={(v) => setParam('state', v)} options={[['unfinished', `Not ${config.done.toLowerCase()}`]]} />
          {type === 'tasks' && <FilterSelect label="Due" value={params.get('overdue') || ''} onChange={(v) => setParam('overdue', v)} options={[['true', 'Overdue only']]} />}
        </div>
        {loading && <Loading />}
        {error && <ErrorState message={error} onRetry={reload} />}
        {data && !data.length && <Empty message={`No ${type} match. Create one or clear the filters.`} />}
        {data?.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="cap">
                <tr>{['Title', config.level, 'Status', 'Assigned', type === 'tasks' ? 'Due' : 'Service', 'Handover'].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {data.map((item) => (
                  <tr key={item._id} className="hover:bg-white/5">
                    <td className="px-3 py-3"><Link className="font-medium hover:text-[var(--accent)]" to={`${config.path}/${item._id}`}>{item.title}</Link></td>
                    <td className="px-3"><Badge value={item[config.level]} /></td>
                    <td className="px-3"><Badge value={item.status} /></td>
                    <td className="px-3 text-white/75">{item.assignedTo?.name || '—'}</td>
                    <td className="px-3 text-white/75">
                      {type === 'tasks' ? <>{formatDate(item.dueDate)} {isOverdue(item) && <Badge value="Overdue" />}</> : item.serviceName}
                    </td>
                    <td className="px-3 text-white/55">{item.currentHandover?.shiftName || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination meta={meta} onPage={(p) => setParam('page', String(p))} />
      </Card>
    </>
  );
}
