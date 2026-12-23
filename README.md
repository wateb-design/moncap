# MonCap

Combien puis-je dépenser quand je ne sais pas quand l'argent rentrera ?

Application web installable (PWA) en React. Les données restent sur l'appareil, chiffrées. Il n'y a pas de serveur.

## Lancer en local

Il faut [Node.js](https://nodejs.org) 22.19 ou plus récent.

```
npm install
npm run dev
```

Ouvrez ensuite http://localhost:5173.

| Commande | Effet |
| --- | --- |
| `npm test` | Lance les tests des calculs et du chiffrement |
| `npm run build` | Crée la version à publier dans `dist/` |
| `npm run preview` | Ouvre cette version, avec l'usage hors ligne |
| `npm run preview:cloudflare` | Fait de même avec les réglages de Cloudflare |
| `npm run deploy` | Teste, construit et met en ligne sur Cloudflare |

Le chiffrement du navigateur exige `https` ou `localhost`. Pour essayer sur un téléphone, il faut donc publier `dist/` à une adresse `https`.

## Mettre en ligne sur Cloudflare

Le dépôt GitHub est relié au Worker `moncap` de Cloudflare. Chaque pull request fusionnée dans `main` lance les tests, construit l'application et la publie. Les utilisateurs voient alors « Une nouvelle version est prête ».

Réglages dans Cloudflare, sous **Workers & Pages** > **moncap** > **Settings** > **Builds** :

| Réglage | Valeur |
| --- | --- |
| Branche de production | `main` |
| Build command | `npm test && npm run build` |
| Deploy command | `npx wrangler deploy` |
| Enable Preview Builds | décoché |

Avec `&&`, un test qui échoue empêche la publication. Avec un seul `&`, la publication continuerait.

En secours, on peut publier depuis un ordinateur : `npm install`, `npx wrangler login`, puis `npm run deploy`. Partez toujours de la dernière version de `main`, sinon une version plus ancienne remplacera celle en ligne.

**Choisissez l'adresse définitive avant d'inviter des utilisateurs.** Leurs données sont liées à l'adresse. Si elle change, ils doivent sauvegarder à l'ancienne adresse, puis restaurer à la nouvelle.

Pour utiliser votre propre domaine, il doit être géré par Cloudflare. Ajoutez alors dans `wrangler.jsonc`, avec votre nom de domaine :

```
"routes": [{ "pattern": "app.exemple.com", "custom_domain": true }],
```

et passez `workers_dev` à `false`.

- `wrangler.jsonc` : nom du projet et dossier publié.
- `public/_headers` : sécurité et cache. Tout nouveau service externe doit y être autorisé.

## Organisation

- `src/domain/` : règles de gestion, sans interface. `ledger.js` calcule, `commands.js` modifie.
- `src/storage/` : chiffrement (`crypto.js`), coffre et sauvegardes (`vault.js`), IndexedDB (`db.js`).
- `src/state/` : session ouverte, enregistrement, verrouillage.
- `src/screens/` et `src/components/` : interface.

## Règles à connaître

- **Solde** : il est toujours recalculé à partir des opérations, jamais stocké.
- **Jours que l'on peut tenir** : disponible, moins la dépense habituelle de chaque jour et les échéances à payer. L'argent attendu n'est pas compté.
- **Dépense habituelle** : moyenne des trois derniers mois complets, sans les catégories « à date fixe ». Avant le premier mois complet, l'estimation de l'utilisateur sert.
- **Chiffrement** : une clé aléatoire AES-256 chiffre les données. Le mot de passe et le code de sauvegarde ouvrent chacun une copie de cette clé (PBKDF2, 600 000 tours).
- **Sauvegarde** : le fichier s'ouvre avec le code, pas avec le mot de passe.

## Pas encore fait

Prévision, bilans et PDF, calendrier (.ics), notification du lundi, sauvegarde automatique, licence et parrainage.
