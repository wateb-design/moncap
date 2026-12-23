const PATHS = {
  home: 'M3 11l9-7 9 7v9h-6v-6H9v6H3z',
  moves: 'M7 20V5M3 9l4-4 4 4M17 4v15M13 15l4 4 4-4',
  debts: 'M3 8h15l-4-4M21 16H6l4 4',
  savings: 'M4 10h16v10H4zM8 10V7a4 4 0 0 1 8 0v3M12 14v2',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  close: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  lock: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3',
};

export default function Icon({ name }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
