import { Link } from 'react-router-dom';
import { Card } from './ui';

const pathFor = (kind) => (kind === 'incident' ? '/incidents' : '/tasks');

/** What the server found. The browser never decides whether a handover is ready. */
export default function ReadinessPanel({ report, title = 'No-Drop readiness' }) {
  const { score, ready, blockers, warnings, completed, itemCount } = report;
  return (
    <Card title={title}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-4xl font-extralight tabular-nums">{score}%</span>
        <span className="text-xs text-white/55">{completed.length} of {itemCount} unresolved items complete</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Readiness" aria-valuenow={score} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full" style={{ width: `${score}%`, background: ready ? '#34d399' : '#fbbf24' }} />
      </div>
      <p className={`mt-3 text-sm ${ready ? 'text-emerald-300' : 'text-amber-300'}`} role="status">
        {ready ? 'Ready to submit.' : `Submission blocked: ${blockers.length} required ${blockers.length === 1 ? 'action is' : 'actions are'} incomplete.`}
      </p>
      <ul className="mt-2 space-y-1.5 text-sm">
        {blockers.map((b) => (
          <li key={`${b.itemId ?? ''}-${b.field}`}>
            {b.itemId ? <Link className="underline decoration-white/30 underline-offset-2" to={`${pathFor(b.kind)}/${b.itemId}`}>{b.message}</Link> : b.message}
          </li>
        ))}
        {warnings.map((w) => <li key={w.message} className="text-white/55">Warning: {w.message}</li>)}
      </ul>
    </Card>
  );
}
