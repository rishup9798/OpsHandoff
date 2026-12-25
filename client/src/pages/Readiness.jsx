import { Link } from 'react-router-dom';
import { AtRisk } from '../components/GateSection';
import ReadinessPanel from '../components/ReadinessPanel';
import { Card, Empty, ErrorState, Loading, PageHeader } from '../components/ui';
import { useApi } from '../hooks/useApi';

export default function Readiness() {
  const { data, loading, error, reload } = useApi('/readiness');
  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  return (
    <>
      <PageHeader title="No-Drop Readiness" subtitle="Unresolved work shouldn't disappear when a shift ends." stat={data.atRiskTotal} statLabel="items at risk"
        tiles={[{ label: 'Pending acceptance', value: data.pendingAcceptance }, { label: 'Clarification requests', value: data.clarificationRequests }]} />
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="space-y-4">
          {data.drafts.map((draft) => (
            <div key={draft.id} className="space-y-2">
              <ReadinessPanel report={draft} title={draft.shiftName} />
              <Link className="btn" to={`/handovers/${draft.id}`}>Open draft</Link>
            </div>
          ))}
          {!data.drafts.length && <Card title="Your draft"><Empty message="You have no draft handover to check" /></Card>}
        </div>
        <AtRisk gate={data} />
      </div>
    </>
  );
}
