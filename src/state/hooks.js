import { useEffect, useState, useSyncExternalStore } from 'react';
import { toIso } from '../domain/dates.js';

// La date du jour, mise à jour si l'application reste ouverte après minuit.
export function useToday() {
  const [today, setToday] = useState(() => toIso(new Date()));
  useEffect(() => {
    const update = () => setToday(toIso(new Date()));
    const timer = setInterval(update, 60_000);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return today;
}

const subscribe = (listener) => {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
};

// La route vit dans l'adresse : le bouton Retour du téléphone fonctionne.
export const useRoute = () =>
  useSyncExternalStore(subscribe, () => window.location.hash.slice(1) || 'accueil');
