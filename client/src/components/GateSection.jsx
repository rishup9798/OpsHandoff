import { Link } from 'react-router-dom';
import { Badge, Card, Empty } from './ui';

/** Live No-Drop figures, below the bento. Every number comes from the API. */
export default function GateSection({ gate, kpis }) {
  const figures = [
    ['Open incidents', kpis.openIncidents, '/incidents?state=unfinished'],
    ['Critical incidents', gate.criticalIncidents, '/incidents?state=unfinished&severity=Critical'],
    ['Pending tasks', kpis.pendingTasks, '/tasks?state=unfinished'],
    ['Overdue tasks', kpis.overdueTasks, '/tasks?overdue=true'],
    ['Unacknowledged handovers', kpis.unacknowledged, '/history'],
    ['Draft readiness', gate.readiness === null ? '–' : `${gate.readiness}%`, '/readiness'],
    ['Pending acceptance', gate.pendingAcceptance, '/history'],
    ['Clarification requests', gate.clarificationRequests, '/history'],
  ];
  return (
    <div className="mt-3.5 space-y-3.5">
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {figures.map(([label, value, to]) => (
          <Link key={label} to={to} className="glass rise block p-4">
            <span className="cap block">{label}</span>
            <span className="text-3xl font-extralight tabular-nums">{value}</span>
          </Link>
        ))}
      </div>
      <AtRisk gate={gate} />
    </div>
  );
}

export function AtRisk({ gate }) {
  return (
    <Card title={`At-risk handover items (${gate.atRiskTotal})`}>
      {!gate.atRisk.length && <Empty message="Nothing is at risk of being dropped" />}
      <ul className="divide-y divide-white/10">
        {gate.atRisk.map((item) => (
          <li key={item.id}>
            <Link to={`/${item.kind}s/${item.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <span>{item.title}<span className="ml-2 text-xs text-white/55">{item.reasons.join(' · ')}</span></span>
              <span className="flex items-center gap-2 text-xs text-white/55">{item.owner ?? 'Unassigned'}<Badge value={item.level} /></span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
