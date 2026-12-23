import { useEffect, useState } from 'react';
import Icon from './components/Icon.jsx';
import { ActiveSheet } from './components/sheets.jsx';
import UpdatePrompt from './components/UpdatePrompt.jsx';
import { settleOperation } from './domain/commands.js';
import Debts from './screens/Debts.jsx';
import Home from './screens/Home.jsx';
import Moves from './screens/Moves.jsx';
import Savings from './screens/Savings.jsx';
import Security from './screens/Security.jsx';
import { Categories, Settings } from './screens/Settings.jsx';
import Onboarding from './screens/access/Onboarding.jsx';
import SaveCode from './screens/access/SaveCode.jsx';
import Unlock from './screens/access/Unlock.jsx';
import { useRoute, useToday } from './state/hooks.js';
import { useVault } from './state/VaultContext.jsx';

const TABS = [
  ['accueil', 'Accueil', 'home'],
  ['mouvements', 'Mouvements', 'moves'],
  ['dettes', 'Dettes', 'debts'],
  ['epargne', 'Épargne', 'savings'],
];
const SCREENS = {
  accueil: Home,
  mouvements: Moves,
  dettes: Debts,
  epargne: Savings,
  reglages: Settings,
  categories: Categories,
  securite: Security,
};

function Toast() {
  const { toast, closeToast } = useVault();
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(closeToast, 7000);
    return () => clearTimeout(timer);
  }, [toast, closeToast]);
  return (
    <div className="toast-area" role="status">
      {toast && (
        <div className="toast">
          <span>{toast.message}</span>
          <button type="button" onClick={() => { toast.undo?.(); closeToast(); }}>
            {toast.undo ? 'Annuler' : 'Fermer'}
          </button>
        </div>
      )}
    </div>
  );
}

function Workspace({ today }) {
  const { data, run, saveError, retrySave } = useVault();
  const route = useRoute();
  const [sheet, setSheet] = useState(null);
  const name = SCREENS[route] ? route : 'accueil';
  const Screen = SCREENS[name];
  const isTab = TABS.some(([id]) => id === name);

  useEffect(() => {
    window.scrollTo(0, 0);
    setSheet(null);
  }, [name]);

  const settle = (item) => {
    if (item.kind === 'debt') {
      setSheet({ name: 'repay', debtId: item.id });
      return;
    }
    const { type, amount } = data.operations.find((operation) => operation.id === item.id);
    run((value) => settleOperation(value, item.id, today), type === 'income' ? 'Entrée reçue' : 'Échéance payée');
    if (type === 'income') setSheet({ name: 'split', amount });
  };

  return (
    <div className="shell">
      <nav aria-label="Modules">
        <p className="nav-brand"><img src="/icon.svg" alt="" width="36" height="36" />MonCap</p>
        {TABS.map(([id, label, icon]) => (
          <a key={id} href={`#${id}`} aria-current={id === name ? 'page' : undefined}>
            <Icon name={icon} />{label}
          </a>
        ))}
        <a className="nav-settings" href="#reglages" aria-current={isTab ? undefined : 'page'}>
          <Icon name="settings" />Réglages
        </a>
      </nav>
      <main className={name === 'accueil' ? 'content wide' : 'content'}>
        {saveError && (
          <div className="banner" role="alert">
            <span>L’enregistrement a échoué. Vérifiez l’espace libre de l’appareil.</span>
            <button type="button" onClick={retrySave}>Réessayer</button>
          </div>
        )}
        <Screen today={today} open={setSheet} onSettle={settle} />
      </main>
      {isTab && (
        <button type="button" className="add" onClick={() => setSheet({ name: 'add' })}>
          <Icon name="plus" />Ajouter
        </button>
      )}
      <ActiveSheet sheet={sheet} today={today} open={setSheet} close={() => setSheet(null)} />
    </div>
  );
}

function Message({ title, children }) {
  return <main className="access"><h1>{title}</h1><p>{children}</p></main>;
}

function CurrentView() {
  const { status, data } = useVault();
  const today = useToday();
  if (status === 'loading') return null;
  if (status === 'unsupported') {
    return <Message title="Connexion non sécurisée">MonCap chiffre vos données et ne s’ouvre qu’à une adresse https, ou sur localhost pendant le développement.</Message>;
  }
  if (status === 'broken') {
    return <Message title="Stockage indisponible">Le navigateur refuse d’enregistrer des données ici. Quittez la navigation privée, puis réessayez.</Message>;
  }
  if (status === 'new') return <Onboarding today={today} />;
  if (status === 'locked') return <Unlock />;
  if (!data.settings.codeSaved) return <SaveCode />;
  return <Workspace today={today} />;
}

export default function App() {
  return (
    <>
      <CurrentView />
      <Toast />
      <UpdatePrompt />
    </>
  );
}
