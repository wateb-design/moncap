import { addDays } from '../domain/dates.js';

const DAYS = 30;

// Un losange par jour, d'après les motifs du tissu ndop.
function Day({ index, covered, due }) {
  const state = due ? 'due' : covered ? 'covered' : 'open';
  return (
    <svg className={`day ${state}`} viewBox="0 0 24 24" style={{ '--i': index }}>
      <path className="shape" d="M12 1 23 12 12 23 1 12z" />
      <path className="mark" d={index % 2 ? 'M12 6v12M6 12h12' : 'M12 6.5 17.5 12 12 17.5 6.5 12z'} />
    </svg>
  );
}

export default function DayGrid({ covered, dueDates, today }) {
  const label = `${Math.min(covered, DAYS)} jours couverts sur les ${DAYS} prochains`;
  return (
    <div className="day-grid" role="img" aria-label={label}>
      {Array.from({ length: DAYS }, (_, index) => (
        <Day
          key={index}
          index={index}
          covered={index < covered}
          due={dueDates.has(addDays(today, index + 1)) || (index === 0 && dueDates.has(today))}
        />
      ))}
    </div>
  );
}
