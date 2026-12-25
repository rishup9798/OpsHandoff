/** Top bar from the sidebar reference: toggle, breadcrumb, search and avatar. */
import { PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const LABELS = { handovers: 'Handovers', incidents: 'Incidents', tasks: 'Tasks', activity: 'Activity', 'current-shift': 'Current Shift', history: 'Handover History', team: 'Team Members', settings: 'Settings', profile: 'Profile', readiness: 'No-Drop Readiness', departments: 'Departments', company: 'Company Settings', invitations: 'Invitations', 'join-requests': 'Join Requests', roles: 'Role Management', new: 'New', edit: 'Edit' };

export default function Header({ sidebarOpen, onToggle, onSearch }) {
  const { user, membership, memberships, switchCompany, role } = useAuth();
  const parts = useLocation().pathname.split('/').filter(Boolean);
  const Icon = sidebarOpen ? PanelLeftClose : PanelLeftOpen;

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-4 md:top-3">
      <div className="flex min-w-0 items-center gap-3">
        <button onClick={onToggle} aria-label="Toggle sidebar" className="cursor-pointer rounded-md p-1.5 text-white/55 hover:bg-white/5 hover:text-white">
          <Icon size={18} strokeWidth={1.5} />
        </button>
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm text-white/55">
          <Link to="/" className="hidden hover:text-white sm:inline">OpsHandoff</Link>
          <span className="hidden sm:inline">/</span>
          {!parts.length && <span className="font-medium text-white">Dashboard</span>}
          {parts.map((part, i) => (
            <span key={part} className="flex min-w-0 items-center gap-2">
              {i > 0 && <span>/</span>}
              <Link to={`/${parts.slice(0, i + 1).join('/')}`} className={`truncate hover:text-white ${i === parts.length - 1 ? 'font-medium text-white' : ''}`}>
                {LABELS[part] || 'Details'}
              </Link>
            </span>
          ))}
        </nav>
      </div>
      <div className="flex min-w-0 items-center gap-3">
        {memberships.length > 1 ? (
          <select aria-label="Company workspace" value={membership.companyId} onChange={(e) => switchCompany(e.target.value)} className="input !w-auto max-w-40 !py-1">
            {memberships.map((m) => <option key={m.companyId} value={m.companyId}>{m.companyName}</option>)}
          </select>
        ) : (
          <span className="max-w-36 truncate rounded-md border border-white/10 px-2 py-1 text-[13px] text-white/70" title="Company workspace">{membership.companyName}</span>
        )}
        <button onClick={onSearch} className="hidden h-8 w-64 cursor-pointer items-center gap-2 rounded-md bg-white/5 px-3 text-[13px] text-white/40 hover:bg-white/10 xl:flex">
          <Search size={14} /> Search… <kbd className="ml-auto font-mono text-[10px]">Ctrl K</kbd>
        </button>
        <button onClick={onSearch} aria-label="Search" className="rounded-md p-1.5 text-white/55 xl:hidden"><Search size={18} /></button>
        <Link to="/profile" title={`${user.name} (${role})`} aria-label="Your profile"
          className="grid size-8 place-items-center rounded-full border border-primary/20 bg-primary/10 text-[13px] font-semibold text-primary">
          {user.name[0].toUpperCase()}
        </Link>
      </div>
    </header>
  );
}
