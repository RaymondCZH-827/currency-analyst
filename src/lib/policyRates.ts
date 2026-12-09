// Foreign policy-rate table for the rate-differential view.
// Indicative levels carried over from the approved dummy design — verify
// against each central bank before relying on them. BNM OPR is 3.00%.

export const BNM_OPR = 3.0;

export interface PolicyRate {
  code: string;          // pair code
  centralBank: string;   // e.g. 'Fed'
  ratePct: number | null; // null when no comparable single policy rate (MAS)
  meetingNote: string;
}

export const POLICY_RATES: PolicyRate[] = [
  { code: 'USDMYR', centralBank: 'Fed',                ratePct: 5.25, meetingNote: 'FOMC decision — see calendar' },
  { code: 'SGDMYR', centralBank: 'MAS',                ratePct: null, meetingNote: 'MAS NEER statement — see calendar' },
  { code: 'EURMYR', centralBank: 'ECB',                ratePct: 3.75, meetingNote: 'ECB decision — see calendar' },
  { code: 'GBPMYR', centralBank: 'Bank of England',    ratePct: 5.25, meetingNote: 'BoE decision — see calendar' },
  { code: 'AUDMYR', centralBank: 'RBA',                ratePct: 4.35, meetingNote: 'RBA decision — see calendar' },
  { code: 'NZDMYR', centralBank: 'RBNZ',               ratePct: 3.00, meetingNote: 'RBNZ decision — see calendar' },
  { code: 'CNYMYR', centralBank: 'PBoC',               ratePct: 1.95, meetingNote: 'PBoC fixing/decision — see calendar' },
  { code: 'JPYMYR', centralBank: 'Bank of Japan',      ratePct: 0.10, meetingNote: 'BoJ decision — see calendar' },
  { code: 'THBMYR', centralBank: 'Bank of Thailand',   ratePct: 2.50, meetingNote: 'BoT decision — see calendar' },
];

export const policyFor = (code: string) =>
  POLICY_RATES.find((p) => p.code === code);
