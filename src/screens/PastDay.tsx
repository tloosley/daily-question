import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router';
import { DayPanel } from '../components/DayPanel.tsx';
import { useToday } from '../data/hooks.ts';
import { formatDate, isDate } from '../lib/dates.ts';

/** Any one day. Past days can still be answered, on the same terms as today. */
export function PastDay() {
  const { date } = useParams();
  const today = useToday();
  const { key } = useLocation();
  const navigate = useNavigate();
  if (!isDate(date) || date > today) return <Navigate to="/history" replace />;
  return (
    <>
      <header>
        <Link
          to="/history"
          className="-ml-1 inline-flex min-h-11 items-center px-1 font-medium text-accent"
          onClick={(event) => {
            if (key === 'default') return; // Opened directly, so there is nothing to go back to.
            event.preventDefault();
            void navigate(-1);
          }}
        >
          ← Back
        </Link>
        <h1 className="text-3xl">{formatDate(date)}</h1>
        <p className="text-muted">{date.slice(0, 4)}</p>
      </header>
      <DayPanel key={date} date={date} live={date === today} />
    </>
  );
}
