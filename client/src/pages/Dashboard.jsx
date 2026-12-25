import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ErrorState, Loading } from '../components/ui';
import FinanceBento from '../components/ui/finance-bento';
import GateSection from '../components/GateSection';
import { useApi } from '../hooks/useApi';

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

export default function Dashboard() {
  const navigate = useNavigate();
  const [days, setDays] = useState(30);
  const { data, error, reload } = useApi(`/dashboard/stats?days=${days}&tz=${encodeURIComponent(timeZone)}`);
  // Keep the last figures on screen while another date range loads.
  const [shown, setShown] = useState(null);
  if (data && shown?.data !== data) {
    const time = new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    setShown({ data, subtitle: `Updated today, ${time}` });
  }

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!shown) return <Loading />;
  return (
    <>
      <FinanceBento data={shown.data} subtitle={shown.subtitle} period={shown.data.range.days} onPeriod={setDays} onNavigate={navigate} />
      <GateSection gate={shown.data.gate} kpis={shown.data.kpis} />
    </>
  );
}
