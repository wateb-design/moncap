// Les dates sont des chaînes « AAAA-MM-JJ » dans le fuseau de l'appareil.
const pad = (n) => String(n).padStart(2, '0');

export const toIso = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// Midi évite les décalages dus aux changements d'heure.
export const parseIso = (iso) => {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
};

export const addDays = (iso, days) => {
  const date = parseIso(iso);
  date.setDate(date.getDate() + days);
  return toIso(date);
};

export const daysBetween = (from, to) => Math.round((parseIso(to) - parseIso(from)) / 86_400_000);

export const monthOf = (iso) => iso.slice(0, 7);

export const addMonthsToMonth = (month, count) => {
  const [year, index] = month.split('-').map(Number);
  return monthOf(toIso(new Date(year, index - 1 + count, 1, 12)));
};

export const daysInMonth = (month) => {
  const [year, index] = month.split('-').map(Number);
  return new Date(year, index, 0).getDate();
};

// `anchorDay` garde le jour d'origine : un loyer du 31 repasse au 31 après février.
export const addMonths = (iso, count, anchorDay = Number(iso.slice(8))) => {
  const month = addMonthsToMonth(monthOf(iso), count);
  return `${month}-${pad(Math.min(anchorDay, daysInMonth(month)))}`;
};
