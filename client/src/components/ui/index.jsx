/** Small reusable building blocks shared by every page. */
import { AlertTriangle, Inbox, Loader2, Search } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import Backdrop from '../bento/Backdrop';
import DotNumber from '../bento/DotNumber';
import { COLORS } from '../../utils/format';

const EXTRA = {
  Open: '#f87171', Investigating: '#fb923c', Monitoring: '#fbbf24',
  Pending: '#fbbf24', 'In Progress': '#60a5fa', Completed: '#34d399',
  Acknowledged: '#34d399', 'Clarification Requested': '#fb923c',
  draft: '#94a3b8', submitted: '#a78bfa', Overdue: '#f87171',
};

export function Badge({ value }) {
  const color = COLORS[value] || EXTRA[value] || '#94a3b8';
  return (
    <span
      className="inline-flex h-[22px] items-center rounded-full bg-black/85 px-2.5 font-mono text-[11px] font-semibold whitespace-nowrap capitalize"
      style={{ color }}
    >
      {value}
    </span>
  );
}

export const Card = ({ title, actions, className = '', children }) => (
  <section className={`glass rise p-5 sm:p-6 ${className}`}>
    {(title || actions) && (
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {title && <h2 className="text-lg font-semibold tracking-[-0.02em]">{title}</h2>}
        {actions}
      </header>
    )}
    {children}
  </section>
);

const toneFor = (path) =>
  ({ incidents: 'pink', tasks: 'green', activity: 'copper', handovers: 'blue', 'current-shift': 'blue' })[path.split('/')[1]] || 'graph';

/** A small bento card: the first is the solid lime tile, the others dark glass with tick marks. */
function Tile({ label, value, hint, share, to, solid }) {
  const numeric = typeof value === 'number';
  const body = (
    <>
      {solid && <Backdrop tone="lime" />}
      <span className="relative flex items-center justify-between gap-2">
        <span className="cap">{label}</span>
        {hint && <span className="truncate text-[12.5px] font-medium text-white/45">{hint}</span>}
      </span>
      <span className={`relative block truncate font-extralight tracking-[-0.04em] tabular-nums ${numeric ? 'text-[40px] leading-none' : 'text-2xl leading-10'}`}>{value ?? '–'}</span>
      <span className="relative flex h-5 items-end justify-between" aria-hidden="true">
        {share !== undefined && Array.from({ length: 28 }, (_, i) => (
          <i key={i} className="w-[1.6px] rounded-full" style={{ height: i % 6 === 0 ? 18 : 12, background: share > 0 && i / 27 <= share ? 'var(--accent)' : 'rgba(255,255,255,.28)' }} />
        ))}
      </span>
    </>
  );
  const className = `rise relative col-span-1 flex h-[168px] min-w-0 flex-col justify-between overflow-hidden rounded-[28px] p-5 lg:col-span-3 ${
    solid ? 'shadow-[inset_0_1px_0_rgba(255,255,255,.5)]' : 'border border-white/12 bg-white/[0.06]'
  }`;
  return to ? <Link to={to} className={className}>{body}</Link> : <div className={className}>{body}</div>;
}

/**
 * Every page is laid out like the dashboard: a title row with its controls, then a
 * twelve-column row with a gradient card (dot-matrix figure) and two small tiles.
 */
export function PageHeader({ title, subtitle, actions, stat, statLabel, tiles = [] }) {
  const tone = toneFor(useLocation().pathname);
  const hasStat = stat !== undefined;
  return (
    <>
      <div className="mb-4 flex min-h-11 flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
          <h1 className="text-[28px] font-bold tracking-[-0.03em] break-words">{title}</h1>
          {subtitle && <span className="text-[15px] font-medium text-white/40">{subtitle}</span>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {(hasStat || tiles.length > 0) && (
        <div className="mb-3.5 grid grid-cols-2 gap-3.5 lg:grid-cols-12">
          {hasStat && (
            <div className="rise relative col-span-2 h-[168px] overflow-hidden rounded-[28px] shadow-[inset_0_1px_0_rgba(255,255,255,.2)] lg:col-span-6">
              <Backdrop tone={tone} />
              <div className="relative flex h-full flex-col justify-between p-5 sm:p-6">
                <span className="text-lg font-semibold tracking-[-0.02em] capitalize">{statLabel}</span>
                <DotNumber value={stat} pitch={9} />
              </div>
            </div>
          )}
          {tiles.map((tile, i) => <Tile key={tile.label} solid={i === 0} {...tile} />)}
        </div>
      )}
    </>
  );
}

export const Loading = () => (
  <div className="flex justify-center py-12 text-white/55" role="status">
    <Loader2 className="animate-spin" aria-label="Loading" />
  </div>
);

export const ErrorState = ({ message, onRetry }) => (
  <div className="glass flex flex-col items-center gap-3 p-8 text-center text-red-300" role="alert">
    <AlertTriangle />
    <p>{message}</p>
    {onRetry && <button className="btn" onClick={onRetry}>Try again</button>}
  </div>
);

export const Empty = ({ message }) => (
  <div className="flex flex-col items-center gap-2 py-8 text-sm text-white/55">
    <Inbox size={20} />
    <p>{message}</p>
  </div>
);

export const Field = ({ label, className = '', children }) => (
  <label className={`block text-sm ${className}`}>
    <span className="mb-1 block text-white/75">{label}</span>
    {children}
  </label>
);

export const SearchField = ({ value, onChange, placeholder }) => (
  <div className="relative min-w-52 flex-1">
    <Search size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-white/55" />
    <input className="input !pl-9" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
  </div>
);

export const FilterSelect = ({ label, value, onChange, options }) => (
  <select className="input !w-auto" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
    <option value="">{label[0].toUpperCase() + label.slice(1)}: all</option>
    {options.map((option) => {
      const [val, text] = Array.isArray(option) ? option : [option, option];
      return <option key={val} value={val}>{text}</option>;
    })}
  </select>
);

export const Pagination = ({ meta, onPage }) =>
  meta && meta.pages > 1 ? (
    <div className="mt-4 flex items-center justify-end gap-3 text-sm text-white/55">
      <button className="btn" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>Previous</button>
      <span>Page {meta.page} of {meta.pages}</span>
      <button className="btn" disabled={meta.page >= meta.pages} onClick={() => onPage(meta.page + 1)}>Next</button>
    </div>
  ) : null;

export function ConfirmDialog({ title, message, confirmLabel, busy, onConfirm, onCancel }) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="glass rise w-full max-w-sm !bg-card p-5">
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="mt-2 text-sm text-white/75">{message}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn" onClick={onCancel} autoFocus>Cancel</button>
          <button className="btn btn-primary" onClick={onConfirm} disabled={busy}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
