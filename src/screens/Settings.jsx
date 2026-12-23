import { useState } from 'react';
import { MoneyField } from '../components/fields.jsx';
import Icon from '../components/Icon.jsx';
import { PageHead } from '../components/ui.jsx';
import { toggleCategory, updateSettings } from '../domain/commands.js';
import { formatDate, formatMoney } from '../domain/format.js';
import { dailySpending } from '../domain/ledger.js';
import { useVault } from '../state/VaultContext.jsx';

export function Settings({ today }) {
  const { data, run, lock } = useVault();
  const { lastBackup, dailyEstimate } = data.settings;
  const [estimate, setEstimate] = useState(dailyEstimate);
  const daily = dailySpending(data, today);
  const links = [
    ['categories', 'Catégories', 'Ajouter, renommer, masquer'],
    ['securite', 'Sauvegarde et sécurité', lastBackup ? `Dernière sauvegarde le ${formatDate(lastBackup)}` : 'Aucune sauvegarde'],
  ];
  return (
    <>
      <PageHead title="Réglages" back="accueil" />
      <ul className="list">
        {links.map(([route, label, detail]) => (
          <li key={route}>
            <a className="row" href={`#${route}`}><span>{label}<small>{detail}</small></span><Icon name="next" /></a>
          </li>
        ))}
        <li>
          <button type="button" className="row" onClick={() => lock()}>
            <span>Verrouiller maintenant<small>Le mot de passe sera demandé</small></span><Icon name="lock" />
          </button>
        </li>
      </ul>
      <section>
        <h2>Dépense habituelle par jour</h2>
        <p className="muted">
          {daily.source === 'history'
            ? `${formatMoney(daily.amount)}, calculés sur vos derniers mois complets.`
            : 'Il n’y a pas encore de mois complet : votre estimation sert au calcul des jours.'}
        </p>
        {daily.source === 'estimate' && (
          <form onSubmit={(event) => { event.preventDefault(); run((value) => updateSettings(value, { dailyEstimate: estimate }), 'Estimation enregistrée'); }}>
            <MoneyField label="Mon estimation" value={estimate} onChange={setEstimate} />
            <button className="button soft">Enregistrer</button>
          </form>
        )}
      </section>
    </>
  );
}

export function Categories({ open }) {
  const { data, run, notify } = useVault();
  const toggle = (kind, category) => {
    try {
      run((value) => toggleCategory(value, kind, category.id), category.hidden ? 'Catégorie affichée' : 'Catégorie masquée, historique conservé');
    } catch (error) {
      notify(error.message);
    }
  };
  return (
    <>
      <PageHead title="Catégories" back="reglages" />
      <p className="muted">Masquer une catégorie garde son historique.</p>
      {[['income', 'Entrées'], ['expense', 'Sorties'], ['debt', 'Dettes'], ['saving', 'Épargne']].map(([kind, title]) => (
        <section key={kind}>
          <h2>{title}</h2>
          <ul className="list">
            {data.categories[kind].map((category) => (
              <li key={category.id} className="row">
                <span className={category.hidden ? 'muted' : ''}>{category.name}{category.hidden && ' (masquée)'}</span>
                <button type="button" className="link" onClick={() => open({ name: 'category', kind, category })} aria-label={`Modifier ${category.name}`}>Modifier</button>
                <button type="button" className="link" onClick={() => toggle(kind, category)} aria-label={`${category.hidden ? 'Afficher' : 'Masquer'} ${category.name}`}>{category.hidden ? 'Afficher' : 'Masquer'}</button>
              </li>
            ))}
          </ul>
          <button type="button" className="link" onClick={() => open({ name: 'category', kind })}>Ajouter une catégorie</button>
        </section>
      ))}
    </>
  );
}
