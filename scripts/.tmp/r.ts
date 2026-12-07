import { DEFAULT_THRESHOLDS as th } from '../../src/data/thresholds';
import { FY_MONTHS, revenueBudget } from '../../src/data/pnl';
import { feesByMonth, feesIn, revenueByProduct, circulationByProduct } from '../../src/lib/selectors/fees';
const m = feesByMonth(th, FY_MONTHS);
console.log(m.map((r, i) => `${r.month} ${Math.round(r.total as number)} / ${revenueBudget(FY_MONTHS[i])}`).join('\n'));
console.log('ytd', feesIn(th, '2026-01-01', '2026-10-23'), 'fy budget', FY_MONTHS.reduce((a, x) => a + revenueBudget(x), 0));
console.log(revenueByProduct(th, '2026-01-01', '2026-10-23'), circulationByProduct(th));
