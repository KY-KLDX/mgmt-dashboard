// Export tables for the download menus. Pure, so scripts/verify-data.ts can check they match the screen.
import type { ExportTable } from '../export';
import type { Range } from '../period';
import type { Thresholds } from '../../data/thresholds';
import { investorNameById } from '../identity';
import { activityIn, investorExceptions, type ActivityTab, type AlertGroup } from './activity';

/** Every activity event in the period and tab (all pages, not just the visible one). */
export function activityExport(period: Range, tab: ActivityTab): ExportTable {
  return {
    name: `kldx-investor-activity-${period.start}-to-${period.end}`,
    title: `Recent investor activity · ${period.start} to ${period.end}`,
    header: ['Date', 'Time', 'Investor ID', 'Name', 'Type', 'What happened', 'Amount (RM)', 'Needs review'],
    rows: activityIn(period, tab).map((e) => [e.date, e.time, e.investorId, investorNameById(e.investorId), e.tag, e.text, e.amount ?? '', e.flag ? 'Yes' : '']),
  };
}

/** One row per alert and investor ID, for the alert tab shown. */
export function alertsExport(th: Thresholds, group: 'all' | AlertGroup): ExportTable {
  const ex = investorExceptions(th).filter((x) => group === 'all' || x.group === group);
  return {
    name: `kldx-account-alerts${group === 'all' ? '' : `-${group}`}`,
    title: 'Account alerts',
    header: ['Alert', 'Severity', 'Rule', 'Investor ID', 'Name'],
    rows: ex.flatMap((x) => x.ids.map((id) => [x.title, x.severity, x.rule, id, investorNameById(id)])),
  };
}
