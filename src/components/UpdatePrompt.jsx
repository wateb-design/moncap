import { useRegisterSW } from 'virtual:pwa-register/react';

// Une nouvelle version attend l'accord de l'utilisateur : aucune saisie n'est interrompue.
export default function UpdatePrompt() {
  const { needRefresh: [ready], updateServiceWorker } = useRegisterSW();
  if (!ready) return null;
  return (
    <div className="banner" role="status">
      <span>Une nouvelle version est prête.</span>
      <button type="button" onClick={() => updateServiceWorker(true)}>Mettre à jour</button>
    </div>
  );
}
