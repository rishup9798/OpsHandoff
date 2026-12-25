import { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useApi } from '../hooks/useApi';
import CommandMenu from './CommandMenu';
import Header from './Header';
import { BOTTOM_ITEMS, navGroups } from './navigation';
import SidebarNav from '../components/ui/dashboard-sidebar';

export default function AppLayout() {
  const { logout, can } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(true); // desktop sidebar
  const [drawer, setDrawer] = useState(false); // small screens
  const [searching, setSearching] = useState(false);

  // Badge: handovers waiting for me. Re-checked whenever the page changes.
  const incoming = useApi(`/handovers?status=submitted&mine=incoming&limit=100&at=${encodeURIComponent(pathname)}`);
  const badges = { waiting: incoming.data?.filter((h) => h.acknowledgementStatus !== 'Acknowledged').length };

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') { setSearching(false); setDrawer(false); }
      if (!(event.ctrlKey || event.metaKey)) return;
      if (event.key.toLowerCase() === 'k') { event.preventDefault(); setSearching(true); }
      if (event.key === ',') { event.preventDefault(); navigate('/settings'); }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);

  function onAction(action) {
    setDrawer(false);
    if (action === 'search') setSearching(true);
    if (action === 'logout') logout();
  }

  function toggle() {
    if (window.matchMedia('(min-width: 1024px)').matches) setIsOpen(!isOpen);
    else setDrawer(!drawer);
  }

  const nav = { groups: navGroups(can), bottomItems: BOTTOM_ITEMS, badges, onAction };

  // The framed window from the sidebar reference: one rounded panel holding sidebar, top bar and page.
  return (
    <div className="min-h-screen bg-background p-0 md:p-3">
      <div className="flex min-h-screen overflow-clip border-border bg-card ring-white/5 md:min-h-[calc(100vh-1.5rem)] md:rounded-xl md:border md:shadow-sm md:ring-1">
        <div className={`sticky top-3 hidden h-[calc(100vh-1.5rem)] shrink-0 overflow-hidden transition-all duration-300 ease-in-out lg:block ${isOpen ? 'w-[260px] opacity-100' : 'invisible w-0 opacity-0'}`}>
          <SidebarNav {...nav} />
        </div>

        {drawer && (
          <div className="fixed inset-0 z-40 flex bg-black/70 lg:hidden">
            <SidebarNav {...nav} onNavigate={() => setDrawer(false)} className="!bg-card" />
            <button className="flex-1" aria-label="Close navigation" onClick={() => setDrawer(false)} />
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col bg-white/[0.02]">
          <Header sidebarOpen={isOpen} onToggle={toggle} onSearch={() => setSearching(true)} />
          {/* The key resets page state when the route changes. */}
          <main key={pathname} className="mx-auto w-full max-w-[1320px] flex-1 bg-black p-3 sm:p-5"><Outlet /></main>
        </div>
      </div>

      {searching && <CommandMenu onClose={() => setSearching(false)} />}
    </div>
  );
}
