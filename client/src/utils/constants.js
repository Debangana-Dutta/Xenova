// These arrays mirror the enums declared on the Mongoose schemas
// (server/models/Transaction.js and server/models/Activity.js). They were
// previously hardcoded a second time inside Finance.js and Activities.js, so a
// category added to the schema silently failed validation in the UI.
//
// Keeping one copy per side of the wire is the practical compromise for a
// non-monorepo setup: if you change a schema enum, change it here too.

export const TRANSACTION_CATEGORIES = [
  'Food',
  'Transport',
  'Books',
  'Entertainment',
  'Shopping',
  'Health',
  'Education',
  'Other',
];

export const TRANSACTION_TYPES = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
];

export const ACTIVITY_TYPES = [
  'Workshop',
  'Hackathon',
  'Certification',
  'Sports',
  'Volunteering',
  'Competition',
  'Other',
];

export const ACTIVITY_STATUSES = [
  { value: 'planned', label: 'Planned' },
  { value: 'ongoing', label: 'Ongoing' },
  { value: 'completed', label: 'Completed' },
];

// Chart + badge colours, keyed by category. A harmonised set (similar
// saturation and lightness) that stays on the emerald/teal brand while keeping
// eight categories distinguishable in the donut chart.
export const CATEGORY_COLORS = {
  Food: '#10B981',
  Transport: '#38BDF8',
  Books: '#A3E635',
  Entertainment: '#F59E0B',
  Shopping: '#F472B6',
  Health: '#FB7185',
  Education: '#818CF8',
  Other: '#94A3A5',
};
