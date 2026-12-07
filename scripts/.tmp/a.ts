import { investorExceptions } from '../../src/lib/selectors/activity';
import { DEFAULT_THRESHOLDS } from '../../src/data/thresholds';
import { funnel } from '../../src/lib/selectors/investors';
console.log(investorExceptions(DEFAULT_THRESHOLDS).map((e) => `${e.group} ${e.key} ${e.severity} ${e.count} ${e.ids.join(',')}`).join('\n'));
console.log(funnel(null).map((s: any) => `${s.stage} ${s.count} drop ${s.dropOff} ids ${s.ids.length}`).join('\n'));
