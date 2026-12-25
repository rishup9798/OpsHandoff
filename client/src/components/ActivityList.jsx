import { formatDate } from '../utils/format';
import { Empty } from './ui';

export default function ActivityList({ items }) {
  if (!items.length) return <Empty message="No activity yet" />;
  return (
    <ol className="space-y-4 border-l border-white/10 pl-4">
      {items.map((item) => (
        <li key={item._id} className="relative">
          <span className="absolute top-1.5 -left-[21px] size-2 rounded-full bg-[var(--accent)]" />
          <p className="text-sm">{item.description}</p>
          <p className="text-xs text-white/55">{item.actor?.name} · {formatDate(item.createdAt)}</p>
        </li>
      ))}
    </ol>
  );
}
