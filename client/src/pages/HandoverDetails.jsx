import { Copy } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Badge, Card, ConfirmDialog, Empty, ErrorState, Loading, PageHeader } from '../components/ui';
import ReadinessPanel from '../components/ReadinessPanel';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useApi } from '../hooks/useApi';
import http from '../services/api';
import { formatDate, isOverdue } from '../utils/format';
import { buildReport } from '../utils/report';

function Items({ title, items, path, level, states, onAccept, onAsk, busy }) {
  const open = items.filter((i) => i.status !== 'Resolved' && i.status !== 'Completed').length;
  return (
    <Card title={`${title} (${open} unfinished of ${items.length})`}>
      {!items.length && <Empty message="None" />}
      <ul className="divide-y divide-white/10">
        {items.map((item) => {
          const state = states.find((s) => s.itemId === item._id);
          return (
            <li key={item._id} className="py-2 text-sm">
              <Link to={`${path}/${item._id}`} className="flex flex-wrap items-center justify-between gap-2">
                <span>{item.title}{item.previousHandovers.length > 0 && <span className="ml-2 text-xs text-[var(--accent)]">carried forward</span>}</span>
                <span className="flex gap-1">
                  <Badge value={item[level]} /><Badge value={item.status} />
                  {item.dueDate && isOverdue(item) && <Badge value="Overdue" />}
                </span>
              </Link>
              {item.nextAction && <p className="mt-1 text-xs text-white/55">Next: {item.nextAction}</p>}
              {state && (
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <Badge value={state.status} />
                  {state.reason && <span className="text-xs text-white/55">“{state.reason}”</span>}
                  {onAccept && state.status !== 'Accepted' && (
                    <>
                      <button type="button" className="btn !py-1" disabled={busy} onClick={() => onAccept(item)} aria-label={`Accept ${item.title}`}>Accept</button>
                      <button type="button" className="btn !py-1" disabled={busy} onClick={() => onAsk(item)} aria-label={`Ask about ${item.title}`}>Ask</button>
                    </>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
export default function HandoverDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const notify = useToast();
  const { data: h, loading, error, reload } = useApi(`/handovers/${id}`);
  const [comment, setComment] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(null);
  const [reason, setReason] = useState('');

  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const isAuthor = h.createdBy._id === user._id;
  const isIncoming = h.incomingEngineer._id === user._id;
  const isDraft = h.status === 'draft';
  const canRespond = !isDraft && isIncoming && h.acknowledgementStatus !== 'Acknowledged';
  const canComment = !isDraft && (isAuthor || isIncoming);

  async function run(request, message) {
    setBusy(true);
    try {
      await request();
      notify(message);
      setComment('');
      setAsking(null);
      reload();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  const answer = (item, decision, text) =>
    run(() => http.patch(`/handovers/${id}/items/${item._id}`, { decision, reason: text }), decision === 'accept' ? 'Item accepted' : 'Question sent');
  const itemProps = {
    states: h.itemStates ?? [],
    busy,
    onAccept: canRespond ? (item) => answer(item, 'accept') : null,
    onAsk: (item) => { setAsking(item); setReason(''); },
  };

  async function copyReport() {
    try {
      await navigator.clipboard.writeText(buildReport(h));
      notify('Report copied');
    } catch {
      notify('Your browser blocked clipboard access', 'error');
    }
  }

  const unfinished = (items) => items.filter((i) => i.status !== 'Resolved' && i.status !== 'Completed').length;
  const tiles = [
    { label: 'Unfinished incidents', value: unfinished(h.incidents), hint: `of ${h.incidents.length}` },
    { label: 'Unfinished tasks', value: unfinished(h.tasks), hint: `of ${h.tasks.length}` },
  ];
  const carried = [...h.incidents, ...h.tasks].filter((i) => i.previousHandovers.length > 0).length;

  return (
    <>
      <PageHeader
        stat={carried}
        statLabel="carried forward"
        tiles={tiles}
        title={h.shiftName}
        subtitle={`${h.createdBy.name} → ${h.incomingEngineer.name} · ${formatDate(h.startTime)} to ${formatDate(h.endTime)}`}
        actions={
          <>
            <Badge value={h.status} />
            {!isDraft && <Badge value={h.acknowledgementStatus} />}
            <button className="btn" onClick={copyReport}><Copy size={15} />Copy report</button>
            {isDraft && isAuthor && <Link className="btn" to={`/handovers/${id}/edit`}>Edit draft</Link>}
            {isDraft && isAuthor && (
              <button className="btn btn-primary" disabled={!h.readiness.ready} title={h.readiness.ready ? undefined : h.readiness.blockers[0]?.message} onClick={() => setConfirming(true)}>Submit handover</button>
            )}
          </>
        }
      />
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <Card title="Shift summary"><p className="text-sm whitespace-pre-wrap">{h.summary || 'No summary yet.'}</p></Card>
          <Items title="Incidents" items={h.incidents} path="/incidents" level="severity" {...itemProps} />
          <Items title="Tasks" items={h.tasks} path="/tasks" level="priority" {...itemProps} />
          <p className="text-xs text-white/55">Item statuses are live: they show the latest state, not the state at submission.</p>
        </div>
        <div className="space-y-4">
          {isDraft && <ReadinessPanel report={h.readiness} />}
          {asking && canRespond && (
            <Card title="Ask about an item">
              <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); answer(asking, 'clarify', reason); }}>
                <p className="text-sm">{asking.title}</p>
                <textarea className="input" rows={3} autoFocus required minLength={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} aria-label="What needs clarifying" />
                <div className="flex gap-2">
                  <button className="btn btn-primary" disabled={busy}>Send question</button>
                  <button type="button" className="btn" onClick={() => setAsking(null)}>Cancel</button>
                </div>
              </form>
            </Card>
          )}
          <Card title="Acknowledgement">
            {isDraft && <p className="text-sm text-white/55">Available after submission.</p>}
            {!isDraft && (
              <p className="text-sm">
                <Badge value={h.acknowledgementStatus} />
                {h.acknowledgedBy && <span className="ml-2 text-white/55">{h.acknowledgedBy.name}, {formatDate(h.acknowledgedAt)}</span>}
              </p>
            )}
            {canRespond && (
              <button className="btn btn-primary mt-3 w-full" disabled={busy} onClick={() => run(() => http.patch(`/handovers/${id}/acknowledge`), 'Handover acknowledged')}>
                Acknowledge and accept all items
              </button>
            )}
          </Card>
          <Card title="Clarification & comments">
            <ul className="space-y-3">
              {h.comments.map((c) => (
                <li key={c._id} className="text-sm"><p className="whitespace-pre-wrap">{c.text}</p><p className="text-xs text-white/55">{c.author?.name} · {formatDate(c.createdAt)}</p></li>
              ))}
              {!h.comments.length && <li className="text-sm text-white/55">No comments</li>}
            </ul>
            {canComment && (
              <form
                className="mt-3 space-y-2"
                onSubmit={(e) => { e.preventDefault(); run(() => http.post(`/handovers/${id}/comments`, { comment }), 'Comment added'); }}
              >
                <textarea className="input" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} required minLength={3} maxLength={1000} placeholder="Write a question or reply" aria-label="Comment" />
                <div className="flex flex-wrap gap-2">
                  <button className="btn" disabled={busy}>Add comment</button>
                  {canRespond && (
                    <button type="button" className="btn" disabled={busy || comment.trim().length < 3} onClick={() => run(() => http.patch(`/handovers/${id}/clarification`, { comment }), 'Clarification requested')}>
                      Request clarification
                    </button>
                  )}
                </div>
              </form>
            )}
          </Card>
          {h.history?.length > 0 && (
            <Card title="Handover history">
              <ul className="space-y-2">
                {h.history.map((entry, i) => (
                  <li key={i} className="text-sm">{entry.action}<p className="text-xs text-white/55">{entry.by?.name} · {formatDate(entry.at)}</p></li>
                ))}
              </ul>
            </Card>
          )}
          <p className="text-xs text-white/55">Created {formatDate(h.createdAt)} · updated {formatDate(h.updatedAt)}</p>
        </div>
      </div>
      {confirming && (
        <ConfirmDialog
          title="Submit handover?" message="After submitting you cannot edit it." confirmLabel="Submit" busy={busy}
          onConfirm={() => run(() => http.patch(`/handovers/${id}/submit`), 'Handover submitted')} onCancel={() => setConfirming(false)}
        />
      )}
    </>
  );
}
