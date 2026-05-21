import type { AktivaErfassung, PassivaErfassung } from './app';

export type EnrichedAktivaErfassung = AktivaErfassung & {
  unternehmenName: string;
};

export type EnrichedPassivaErfassung = PassivaErfassung & {
  unternehmenName: string;
};
