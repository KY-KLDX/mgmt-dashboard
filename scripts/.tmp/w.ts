import { whoInvests, sharesOf } from '../../src/lib/selectors/operations';
for (const i of whoInvests()) console.log(i.issuerId, i.totalAmount, i.totalInvestors, sharesOf(i.amount), i.tranches.map((t) => `${t.trancheId}:${sharesOf(t.amount)}/${t.investors}`).join(' '));
