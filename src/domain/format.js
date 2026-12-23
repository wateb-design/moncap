import { daysBetween, parseIso } from './dates.js';

const integer = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

// L'espace fine du français est trop serrée pour les gros chiffres : on l'élargit.
export const formatNumber = (value) =>
  integer.format(value).replace(/\u202f/g, '\u00a0').replace('-', '−');
export const formatMoney = (value) => `${formatNumber(value)}\u00a0F`;

export const formatDate = (iso, options = { day: 'numeric', month: 'long' }) =>
  parseIso(iso).toLocaleDateString('fr-FR', options).replace(/(^|\s)1 (?=\p{L})/u, '$11er ');

export const formatDays = (count) => `${count}\u00a0${count > 1 ? 'jours' : 'jour'}`;

export const formatDue = (iso, today) => {
  const days = daysBetween(today, iso);
  if (days < 0) return `En retard de ${formatDays(-days)}`;
  if (days === 0) return "Aujourd'hui";
  if (days === 1) return 'Demain';
  return `${formatDate(iso)}, dans ${formatDays(days)}`;
};
