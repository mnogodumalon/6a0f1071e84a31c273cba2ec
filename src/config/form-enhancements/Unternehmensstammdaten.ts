import type { FormEnhancements } from './types';

export const formEnhancements: FormEnhancements = {
  fieldOrder: [
    'unternehmensname',
    'geschaeftsjahr',
    'branche',
    'rechtsform',
    'waehrung',
    'analysedatum',
    'analyst',
    'anmerkungen',
  ],
  defaults: {
    'analysedatum': { kind: 'today' },
    'waehrung': { kind: 'lookup', key: 'eur', label: 'Euro (€)' },
  },
  computed: {},
};

export const computedDeps: Record<string, string[]> = {};
export const computedApplookupRefs: Record<string, {lookupKey: string}[]> = {};
