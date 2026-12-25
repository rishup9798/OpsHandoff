/**
 * "Dashboard Sidebar" (SidebarNav) by @arunjdass
 * https://21st.dev/@arunjdass/components/dashboard-sidebar
 * Markup and classes are the component's own. Changed for OpsHandoff: items come
 * from props and are React Router links, clickable divs are buttons, and the
 * sample workspaces are replaced by the one that exists.
 */
import React, { useState } from 'react';
import { Check, ChevronDown, ChevronRight } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

export type NavItemData = {
  title: string;
  icon: React.ElementType;
  to?: string;
  action?: string;
  shortcut?: string;
  badgeKey?: string;
  children?: NavItemData[];
};

export type NavGroupData = { heading?: string; items: NavItemData[] };

type Shared = { badges?: Record<string, number | undefined>; onAction: (action: string) => void; onNavigate?: () => void };

const isCurrent = (to: string, pathname: string) =>
  to === pathname || (to !== '/' && pathname.startsWith(`${to}/`) && !pathname.endsWith('/new'));

function WorkspaceSwitcher({ onNavigate }: { onNavigate?: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-label="Workspace menu"
        className="flex w-full items-center justify-between px-2 py-2 mb-4 rounded-lg hover:bg-white/5 cursor-pointer transition-colors select-none text-left group"
      >
        <span className="flex items-center gap-3">
          <span className="w-8 h-8 rounded-[6px] bg-primary text-primary-foreground flex items-center justify-center font-semibold text-[13px] shadow-sm">O</span>
          <span className="flex flex-col overflow-hidden">
            <span className="text-[13px] font-medium leading-none mb-1 text-foreground truncate max-w-[120px]">OpsHandoff</span>
            <span className="text-[11px] text-muted-foreground leading-none">Engineering team</span>
          </span>
        </span>
        <ChevronDown className="w-4 h-4 text-muted-foreground/50 group-hover:text-foreground/70 transition-colors shrink-0" strokeWidth={1.5} />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="rise absolute top-[52px] left-0 w-full bg-card border border-border rounded-lg shadow-xl z-50 py-1 flex flex-col gap-0.5">
            <span className="flex items-center justify-between px-3 py-2 mx-1 text-[13px] rounded-md bg-primary/10 text-primary font-medium">OpsHandoff <Check size={14} /></span>
            <div className="h-px bg-border my-1 mx-2" />
            <Link
              to="/team"
              onClick={() => { setIsOpen(false); onNavigate?.(); }}
              className="px-3 py-2 mx-1 text-[13px] text-muted-foreground hover:bg-white/5 rounded-md transition-colors"
            >
              Manage team
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

function NavItem({ item, level = 0, badges, onAction, onNavigate }: Shared & { item: NavItemData; level?: number }) {
  const { pathname } = useLocation();
  const hasChildren = !!item.children;
  const holdsActive = hasChildren && item.children!.some((c) => isCurrent(c.to!, pathname));
  const isActive = item.to ? isCurrent(item.to, pathname) : false;
  const [toggled, setToggled] = useState<boolean | null>(null); // null = follow the route
  const isOpen = toggled ?? holdsActive;
  const badge = item.badgeKey ? badges?.[item.badgeKey] : undefined;

  const className = `group flex w-full items-center justify-between px-2.5 py-[7px] rounded-[6px] cursor-pointer transition-all duration-200 select-none text-left
    ${isActive ? 'bg-white/10 text-foreground font-medium' : 'text-muted-foreground hover:bg-white/5 hover:text-foreground/90'}`;
  const style = { paddingLeft: `${level * 12 + 10}px` };
  const content = (
    <>
      <span className="flex items-center gap-2.5">
        <item.icon
          className={`w-[16px] h-[16px] transition-colors ${isActive ? 'text-foreground' : 'text-muted-foreground/70 group-hover:text-foreground/70'}`}
          strokeWidth={1.5}
        />
        <span className="text-[13px] tracking-wide truncate">{item.title}</span>
      </span>
      <span className="flex items-center gap-2">
        {item.shortcut && (
          <kbd className="hidden group-hover:inline-flex items-center justify-center h-5 px-1.5 text-[10px] font-medium font-mono text-muted-foreground/60 bg-background/50 border border-border rounded-[4px]">
            {item.shortcut}
          </kbd>
        )}
        {!!badge && (
          <span className="flex items-center justify-center min-w-[20px] h-5 px-1.5 text-[10px] font-medium rounded-full bg-primary/10 text-primary">{badge}</span>
        )}
        {hasChildren && (
          <ChevronRight className={`w-3.5 h-3.5 text-muted-foreground/50 transition-transform duration-200 ${isOpen ? 'rotate-90' : ''}`} strokeWidth={2} />
        )}
      </span>
    </>
  );

  return (
    <div className="flex flex-col w-full">
      {item.to ? (
        <Link to={item.to} className={className} style={style} onClick={onNavigate} aria-current={isActive ? 'page' : undefined}>{content}</Link>
      ) : (
        <button className={className} style={style} aria-expanded={hasChildren ? isOpen : undefined}
          onClick={() => (hasChildren ? setToggled(!isOpen) : onAction(item.action!))}>
          {content}
        </button>
      )}

      {hasChildren && (
        <div className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${isOpen ? 'grid-rows-[1fr] opacity-100' : 'invisible grid-rows-[0fr] opacity-0'}`}>
          <div className="overflow-hidden min-h-0 relative flex flex-col gap-0.5 mt-0.5">
            <div className="absolute top-0 bottom-0 border-l border-white/5" style={{ left: `${level * 12 + 17.5}px` }} />
            {item.children!.map((child) => (
              <NavItem key={child.to} item={child} level={level + 1} onAction={onAction} onNavigate={onNavigate} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function SidebarNav({ className = '', groups, bottomItems, ...shared }: Shared & { className?: string; groups: NavGroupData[]; bottomItems: NavItemData[] }) {
  return (
    <aside className={`flex flex-col w-[260px] h-full bg-card/50 border-r border-border p-3 font-sans ${className}`}>
      <WorkspaceSwitcher onNavigate={shared.onNavigate} />

      <nav aria-label="Main" className="flex-1 min-h-0 overflow-y-auto [scrollbar-width:thin] [scrollbar-color:#3f3f46_transparent] flex flex-col gap-4 mt-2">
        {groups.map((group, idx) => (
          <div key={idx} className="flex flex-col gap-0.5">
            {group.heading && (
              <span className="px-2.5 mb-1 text-[11px] font-semibold tracking-wider text-muted-foreground/50 uppercase">{group.heading}</span>
            )}
            {group.items.map((item) => <NavItem key={item.title} item={item} {...shared} />)}
          </div>
        ))}
      </nav>

      <div className="mt-auto pt-4 border-t border-border flex flex-col gap-0.5">
        {bottomItems.map((item) => <NavItem key={item.title} item={item} {...shared} />)}
      </div>
    </aside>
  );
}

export default SidebarNav;
