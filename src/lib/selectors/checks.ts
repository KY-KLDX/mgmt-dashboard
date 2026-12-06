import { AS_OF, daysBetween } from '../../data/asOf';
import { PROFILE_CHANGES } from '../../data/profileChanges';
import { riskProfileFor } from '../../data/riskProfiles';
import type { Thresholds } from '../../data/thresholds';
import { isAmlIncomplete, isKycIncomplete, onboardingAge, type InvestorMetrics } from './investors';

/**
 * Manual checks an operations user should do on an investor, most urgent first.
 * rank: 0 AML pending · 1 KYC pending · 2 approval or profile change awaiting review · 3 high risk awaiting review ·
 * 4 failed deposits · 5 account under review · 9 nothing to check.
 */
export interface ManualCheck { rank: number; note: string }

const pendingChange = new Map<string, string[]>();
for (const c of PROFILE_CHANGES.filter((x) => x.status === 'Pending review')) {
  pendingChange.set(c.investorId, [...(pendingChange.get(c.investorId) ?? []), c.type.toLowerCase()]);
}

export function manualCheck(m: InvestorMetrics, th: Thresholds): ManualCheck {
  const i = m.inv;
  const notes: string[] = [];
  const ranks: number[] = [];
  const age = onboardingAge(i);
  if (isAmlIncomplete(i)) { ranks.push(0); notes.push(`AML screening pending · ${daysBetween(i.kycCompletedOn!, AS_OF)}d since KYC`); }
  if (isKycIncomplete(i)) { ranks.push(1); notes.push(`KYC not complete · ${age}d since registering${age > th.onboardingStaleDays ? ' (stale)' : ''}`); }
  if (i.amlCompletedOn && !i.approvedOn) { ranks.push(2); notes.push('Verified, awaiting account approval'); }
  const ch = pendingChange.get(i.id);
  if (ch) { ranks.push(2); notes.push(`Check changed ${ch.join(', ')}`); }
  const r = riskProfileFor(i.id);
  if (r.review === 'Pending review') { ranks.push(3); notes.push(`High risk: enhanced review (${r.factors.join(', ').toLowerCase()})`); }
  if (m.failedTopUps) { ranks.push(4); notes.push(`${m.failedTopUps} failed deposit${m.failedTopUps > 1 ? 's' : ''}`); }
  if (i.accountStatus === 'Under review') { ranks.push(5); notes.push('Source of funds check'); }
  return { rank: ranks.length ? Math.min(...ranks) : 9, note: notes.join(' · ') };
}

/** Sort key: urgency rank, then the oldest case first. */
export const urgencyKey = (m: InvestorMetrics, th: Thresholds) => manualCheck(m, th).rank * 10000 - Math.min(9999, onboardingAge(m.inv));
