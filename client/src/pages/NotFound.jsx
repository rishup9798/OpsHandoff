import { Link } from 'react-router-dom';
import { Card } from '../components/ui';

export default function NotFound() {
  return (
    <Card title="Page not found">
      <Link className="text-[var(--accent)] underline" to="/">Back to the dashboard</Link>
    </Card>
  );
}
