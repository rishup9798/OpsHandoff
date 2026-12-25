import { Activity, AlertOctagon, ArrowLeftRight, Building2, CheckSquare, Clock, Hash, History, LayoutDashboard, LogOut, Mail, Search, Settings, ShieldCheck, SlidersHorizontal, User, UserPlus, Users } from 'lucide-react';

const child = (title, to) => ({ title, to, icon: Hash });

/** The sidebar for this person. Hiding a link is convenience only; the server enforces access. */
export function navGroups(can) {
  const list = (title, icon, path, all, add) =>
    can.write
      ? { title, icon, children: [child(all, path), child(add, `${path}/new`)] }
      : { title, icon, to: path };
  const administration = [
    ...(can.admin ? [{ title: 'Company Settings', to: '/company', icon: SlidersHorizontal }] : []),
    ...(can.invite ? [{ title: 'Invitations', to: '/invitations', icon: Mail }] : []),
    ...(can.admin
      ? [{ title: 'Join Requests', to: '/join-requests', icon: UserPlus }, { title: 'Role Management', to: '/roles', icon: ShieldCheck }]
      : []),
  ];
  return [
    { items: [{ title: 'Search', action: 'search', icon: Search, shortcut: 'Ctrl K' }] },
    {
      heading: 'Main',
      items: [
        { title: 'Dashboard', to: '/', icon: LayoutDashboard },
        list('Handovers', ArrowLeftRight, '/handovers', 'All handovers', 'New handover'),
        list('Incidents', AlertOctagon, '/incidents', 'All incidents', 'New incident'),
        list('Tasks', CheckSquare, '/tasks', 'All tasks', 'New task'),
        { title: 'Activity', to: '/activity', icon: Activity },
      ],
    },
    {
      heading: 'Operations',
      items: [
        { title: 'Current Shift', to: '/current-shift', icon: Clock, badgeKey: 'waiting' },
        { title: 'Handover History', to: '/history', icon: History },
        { title: 'No-Drop Readiness', to: '/readiness', icon: ShieldCheck },
      ],
    },
    {
      heading: 'Organization',
      items: [
        { title: 'Departments', to: '/departments', icon: Building2 },
        { title: 'Team Members', to: '/team', icon: Users },
      ],
    },
    ...(administration.length ? [{ heading: 'Administration', items: administration }] : []),
  ];
}

export const BOTTOM_ITEMS = [
  { title: 'Profile', to: '/profile', icon: User },
  { title: 'Settings', to: '/settings', icon: Settings, shortcut: 'Ctrl ,' },
  { title: 'Log out', action: 'logout', icon: LogOut },
];
