export const DATA_VERSION = 1;

// Effet de chaque type d'opération sur le solde global.
// `saved` et `withdrawn` déplacent l'argent entre « disponible » et « mis de côté ».
export const OPERATION_TYPES = {
  opening: { label: 'Argent au départ', sign: 1 },
  income: { label: 'Entrée', sign: 1 },
  expense: { label: 'Dépense', sign: -1 },
  borrowed: { label: 'Emprunt reçu', sign: 1 },
  lent: { label: 'Prêt accordé', sign: -1 },
  debtPaid: { label: 'Dette remboursée', sign: -1 },
  debtCollected: { label: 'Remboursement reçu', sign: 1 },
  saved: { label: 'Mis de côté', sign: 0 },
  withdrawn: { label: "Repris sur l'épargne", sign: 0 },
};

export const RESERVE_ID = 'reserve';

const category = (id, name, extra = {}) => ({ id, name, hidden: false, ...extra });

// `fixed` : dépense à date connue (loyer). Elle compte comme échéance,
// pas dans la dépense habituelle par jour.
const defaultCategories = () => ({
  income: [
    category('sales', 'Ventes'),
    category('jobs', 'Petits travaux'),
    category('salary', 'Salaire'),
    category('family-help', 'Aide de la famille'),
    category('other-income', 'Autres entrées'),
  ],
  expense: [
    category('food', 'Alimentation', { fixed: false }),
    category('transport', 'Transport', { fixed: false }),
    category('rent', 'Loyer', { fixed: true }),
    category('utilities', 'Électricité et eau', { fixed: true }),
    category('phone', 'Téléphone', { fixed: false }),
    category('health', 'Santé', { fixed: false }),
    category('school', 'École', { fixed: true }),
    category('other-expense', 'Autres dépenses', { fixed: false }),
  ],
  debt: [
    category('family', 'Famille'),
    category('friends', 'Amis'),
    category('shop', 'Boutique'),
    category('microfinance', 'Microfinance'),
  ],
  saving: [
    category(RESERVE_ID, 'Réserve', { goal: 0 }),
    category('project', 'Projet', { goal: 0 }),
    category('investment', 'Placement', { goal: 0 }),
  ],
});

export function createData({ today, openingBalance = 0, dailyEstimate = 0 }) {
  return {
    version: DATA_VERSION,
    operations: openingBalance
      ? [
          {
            id: crypto.randomUUID(),
            type: 'opening',
            amount: openingBalance,
            fee: 0,
            categoryId: null,
            debtId: null,
            date: today,
            note: '',
            status: 'done',
            monthly: false,
          },
        ]
      : [],
    debts: [],
    categories: defaultCategories(),
    settings: { dailyEstimate, codeSaved: false, lastBackup: null, createdOn: today },
  };
}
