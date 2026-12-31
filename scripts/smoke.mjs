// Browser smoke test: search, period control, Overview → Operations, Finance payment recording, sidebar, notifications and governance update.
// Usage: start `npm run dev`, then `node scripts/smoke.mjs [baseUrl]`.
import { chromium } from 'playwright-core';
const BASE = process.argv[2] ?? 'http://127.0.0.1:5173/';
const exe = process.env.CHROME_PATH ?? '/opt/pw-browsers/chromium_headless_shell';
const b = await chromium.launch({ executablePath: exe });
const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
let fails = 0;
const check = (name, ok, d = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${d}`); if (!ok) fails++; };
const nav = (name) => p.getByRole('navigation', { name: 'Primary' }).getByRole('button', { name }).click();

await p.goto(BASE); await p.waitForTimeout(900);

// Pages render
for (const page of [/Finance/, /Operations/, /Issuers/, /Technology/, /Governance/, /Executive Overview/]) {
  await nav(page); await p.waitForTimeout(250);
}
check('All six pages render', errors.length === 0);

// Inline search: no dialog opens; results drop down under the field
const box = p.getByRole('combobox', { name: /Search tranches/ });
await box.click();
check('Clicking search opens no dialog', (await p.locator('[role=dialog]').count()) === 0);
await box.fill('arus');
await p.waitForTimeout(150);
const opts = await p.getByRole('option').allInnerTexts();
check('Typing shows results under the field', opts.some((t) => t.includes('Arus Marine Note 2')), `(${opts.length} results)`);
await p.keyboard.press('Enter'); await p.waitForTimeout(300);
const drawerTitle = await p.locator('[role=dialog] h2').first().innerText().catch(() => '');
check('Enter opens the first result', drawerTitle.length > 0, `(${drawerTitle})`);
await p.keyboard.press('Escape'); await p.waitForTimeout(200);
await p.keyboard.press('Control+k');
check('Ctrl+K focuses the search field', await box.evaluate((el) => el === document.activeElement));
await p.keyboard.press('Escape');

// Period control
await p.locator('#period').selectOption({ label: 'September 2026' }); await p.waitForTimeout(200);
check('Month pick sets dates (day first)', (await p.locator('#from').inputValue()) === '01/09/2026' && (await p.locator('#to').inputValue()) === '30/09/2026');
check('Dates are greyed out while a month is selected', await p.locator('#from').isDisabled() && await p.locator('#to').isDisabled());
await p.locator('#period').selectOption({ label: 'Custom dates' }); await p.waitForTimeout(150);
check('Custom dates keeps the range and unlocks the dates', !(await p.locator('#from').isDisabled()) && (await p.locator('#from').inputValue()) === '01/09/2026');
await p.locator('#from').fill('10/09/2026'); await p.locator('#from').press('Enter'); await p.waitForTimeout(200);
check('Editing a date keeps a custom range', (await p.locator('#period').inputValue()) === 'CUSTOM' && (await p.locator('#from').inputValue()) === '10/09/2026');
await p.locator('#period').selectOption({ label: 'Year to date 2026' }); await p.waitForTimeout(200);
check('Year to date option', (await p.locator('#from').inputValue()) === '01/01/2026');
check('No demo settings button', (await p.getByRole('button', { name: /Demo settings/ }).count()) === 0);

// Investors page: activity feed and exceptions
await nav(/Operations/); await p.waitForTimeout(300);
check('Investors page shows activity feed', await p.getByText('Recent investor activity').isVisible());
await p.getByRole('tab', { name: 'Profile', exact: true }).click(); await p.waitForTimeout(150);
check('Profile updates name the field only', await p.evaluate(() => document.body.innerText.includes('Updated investor classification') && !document.body.innerText.includes('→ Sophisticated')));
check('Account alerts card replaces Priority exceptions', await p.getByText('Account alerts').first().isVisible());
check('Risk card: no Awaiting review list', !(await p.locator('section', { hasText: 'Risk rating' }).first().innerText()).includes('Awaiting review'));
await p.getByRole('button', { name: /^Pending review/ }).click(); await p.waitForTimeout(200);
{ const t = await p.getByTestId('risk-popover').innerText(); check('Risk card: Pending review opens a popover with IDs and names', /\d{5} · [A-Z][a-z]+/.test(t) && /Show (all [\d,]+ )?in table/.test(t)); }
await p.keyboard.press('Escape'); await p.waitForTimeout(100);
check('Risk popover closes on Escape', (await p.getByTestId('risk-popover').count()) === 0);
await p.getByRole('button', { name: /need an enhanced review/ }).click(); await p.waitForTimeout(200);
await p.getByTestId('risk-popover').getByRole('button', { name: /Show in table/ }).click(); await p.waitForTimeout(500);
const riskText = await p.locator('#investor-table').innerText();
check('Risk card "need review" filters the table to high-risk reviews', /High risk · awaiting review/.test(riskText) && /\b3 investors\b/.test(riskText), riskText.match(/[\d,]+ investors/)?.[0] ?? '');
{
  const alerts = p.locator('section', { hasText: 'Account alerts' }).first();
  check('Alerts list shows 6 per page', /1–6 of \d+/.test(await alerts.getByTestId('pager').innerText()) && (await alerts.locator('tbody tr').count()) === 6);
  const act = p.locator('section', { hasText: 'Recent investor activity' }).first();
  await p.getByRole('tab', { name: 'All', exact: true }).first().click(); await p.waitForTimeout(150);
  check('Activity list shows 6 per page with a pager', /1–6 of \d+/.test(await act.getByTestId('pager').innerText()));
  await act.getByRole('button', { name: 'Next page' }).click(); await p.waitForTimeout(100);
  check('Activity pager moves to the next page', /7–12 of/.test(await act.getByTestId('pager').innerText()));
  await act.getByRole('button', { name: 'Download activity' }).click(); await p.waitForTimeout(100);
  const items = await p.getByRole('menuitem').allInnerTexts();
  check('Download menu offers CSV, Excel and PDF', items.length === 3 && /CSV/.test(items[0]) && /Excel/.test(items[1]) && /PDF/.test(items[2]), items.join(' | '));
  await p.keyboard.press('Escape');
  for (let i = 0; i < 4 && !(await p.getByRole('button', { name: /Recent bank-account change/ }).count()); i++) { await alerts.getByRole('button', { name: 'Next page' }).click(); await p.waitForTimeout(100); }
}
await p.getByRole('button', { name: /Recent bank-account change/ }).click(); await p.waitForTimeout(500);
const tableText = await p.locator('#investor-table').innerText();
check('Alert row filters the investor table', /Recent bank-account change/.test(tableText) && /\b2 investors\b/.test(tableText), tableText.match(/[\d,]+ investors/)?.[0] ?? '');
check('Investor table shows the name with the account ID', /Amir Goh 1158/.test(tableText) && /63024/.test(tableText));
const feedText = await p.locator('section', { hasText: 'Recent investor activity' }).first().innerText();
check('Activity feed shows ID and name', /\d{5} · [A-Z][a-z]+/.test(feedText));
await p.locator('#investor-table').getByRole('button', { name: /Remove filter/ }).first().click(); await p.waitForTimeout(200);
{ const t = (await p.locator('#investor-table').innerText()).match(/[\d,]+ investors/)?.[0]; check('Clearing the filter restores the full table', t === '1,861 investors', t ?? ''); }
check('Investor table pages 25 rows at a time', (await p.locator('#investor-table tbody tr').count()) === 25 && /1–25 of 1,861/.test(await p.locator('#investor-table').getByTestId('pager').innerText()));
await p.getByRole('button', { name: /View all activity/ }).click(); await p.waitForTimeout(300);
check('View all activity opens the full feed', (await p.locator('[role=dialog] h2').first().innerText()) === 'Investor activity');
await p.keyboard.press('Escape'); await p.waitForTimeout(200);

// Overview subscription progress: hover shows detail, click goes to Operations (no drawer)
await nav(/Executive Overview/); await p.waitForTimeout(400);
const ovRow = p.locator('[role=button][aria-label*="Open in Operations"]').first();
const ovId = (await ovRow.getAttribute('aria-label')).split(' ')[0];
check('Overview progress shows verdicts, no recently closed', await p.evaluate(() => /Upcoming/i.test(document.body.innerText) && /At risk/.test(document.body.innerText) && /at close|on pace to fill/.test(document.body.innerText) && !/Recently closed/i.test(document.body.innerText)));
await ovRow.hover(); await p.waitForTimeout(200);
check('Hovering a tranche shows the detail card', await p.getByRole('tooltip').filter({ hasText: 'Operations' }).isVisible());
await ovRow.click(); await p.waitForTimeout(700);
check('Clicking a tranche opens no drawer', (await p.locator('[role=dialog]').count()) === 0);
check('…and lands on Operations with the row highlighted', await p.locator(`#sp-${ovId}`).evaluate((el) => el.className.includes('bg-accent-soft')), ovId);
const spText = await p.locator('#subscription-progress').innerText();
check('Subscription progress: one table with Product and After close, no Gross requests or Daily pace', /Product/.test(spText) && /After close/.test(spText) && /Investment note/.test(spText) && !/Gross requests|Daily pace/i.test(spText) && !/Allocation & minting/i.test(await p.evaluate(() => document.body.innerText)));
{ const c = await p.locator('#sp-TR-2605 td').first().innerText(); check('Subscription progress: tranche cell shows the note number, not the issuer again', /Note 1/.test(c) && !/Arus Marine/.test(c), c.replace(/\s+/g, ' ')); }
check('Subscription progress: product column uses coloured tags', (await p.locator('#subscription-progress [data-testid=product-tag]').count()) > 5);
await p.getByTestId('groups-button').click();
for (const g of [/^Current/, /^Active/]) await p.getByRole('menuitemcheckbox', { name: g }).click();
await p.keyboard.press('Escape'); await p.waitForTimeout(150);
check('Subscription progress: hiding Current and Active leaves only upcoming tranches', (await p.locator('#subscription-progress tbody tr[id^=sp-]').count()) === 1 && /in \d+ (days|weeks)/.test(await p.locator('#subscription-progress').innerText()));
const invHead = (await p.locator('#investor-table thead th').evaluateAll((ts) => ts.map((t) => (t.querySelector('button > span') ?? t).textContent))).join(' | ');
const invTips = await p.locator('#investor-table thead th').evaluateAll((ts) => ts.map((t) => t.getAttribute('title') ?? ''));
check('Subscription progress: hidden groups listed with Show', /Current · \d+ Show/.test(await p.getByTestId('hidden-groups').innerText()));
for (const g of ['Current', 'Active']) await p.getByTestId('hidden-groups').getByRole('button', { name: new RegExp(`^${g}`) }).click();
await p.locator('#subscription-progress thead').getByRole('button', { name: 'Target' }).click(); await p.waitForTimeout(150);
{
  const targets = await p.locator('#subscription-progress tbody tr[id^=sp-]').evaluateAll((rs) => rs.map((r) => r.children[0].closest('tr')).map((r) => Number(r.children[5].innerText.replace(/[^0-9]/g, ''))));
  // Sorted within each group: the first row of the table is the largest Current target.
  check('Subscription progress: header click sorts by Target, largest first', targets.length > 10 && targets[0] >= targets[1] && targets[1] >= targets[2], targets.slice(0, 3).join(','));
}
await p.locator('#sp-product').selectOption('Fund'); await p.waitForTimeout(100);
check('Subscription progress: product filter', (await p.locator('#subscription-progress [data-testid=product-tag]').allInnerTexts()).every((t) => t === 'Fund'));
await p.getByRole('button', { name: 'Reset', exact: true }).click();
check('Investor table: separate KYC and AML columns, Risk rating, Waiting; no Account, Review or CTOS', !/Account|Review|CTOS|KYC → AML/.test(invHead) && /\bKYC \| AML\b/.test(invHead) && /Risk rating/.test(invHead) && /Waiting/.test(invHead), invHead);
check('Investor table: every column header explains itself on hover; Risk rating says it is not the risk profile', invTips.every((t) => t.length > 10) && /not the investor’s risk profile/.test(invTips[invHead.split(' | ').indexOf('Risk rating')]));
check('Investor table: icon download (no CSV text) and tranche filter present', await p.locator('#investor-table').getByRole('button', { name: 'Download investors' }).isVisible() && !(await p.locator('#investor-table').innerText()).includes('Download CSV') && await p.locator('#inv-tr').isVisible());
check('Investor table: first row is waiting on AML (urgency sort)', /AML · [\d,]+ days/.test(await p.locator('#investor-table tbody tr').first().innerText()));
check('Panels say whether the period changes them', (await p.locator('[data-scope=period]').count()) >= 1 && (await p.locator('[data-scope=snapshot]').count()) >= 3);

// Phone: Overview progress fits without sideways scrolling
{
  const m = await b.newPage({ viewport: { width: 390, height: 844 } });
  await m.goto(BASE); await m.waitForTimeout(900);
  check('Phone: no sideways overflow on Overview', await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const fits = await m.locator('[role=button][aria-label*="Open in Operations"]').evaluateAll((els) => els.every((el) => { const r = el.getBoundingClientRect(); const c = el.closest('section').getBoundingClientRect(); return r.left >= c.left - 1 && r.right <= c.right + 1; }));
  check('Phone: every tranche block fully visible in its card', fits);
  await m.close();
}

// Top period dates read day first
check('Period dates read dd/mm/yyyy', /^\d{2}\/\d{2}\/\d{4}$/.test(await p.locator('#from').inputValue()) && /^\d{2}\/\d{2}\/\d{4}$/.test(await p.locator('#to').inputValue()));

// Sidebar: 'Operations' stays on one line when selected
await nav(/Operations/); await p.waitForTimeout(200);
const navBtn = p.getByRole('navigation', { name: 'Primary' }).getByRole('button', { name: /Operations/ });
const lineH = await navBtn.evaluate((el) => { const s = el.querySelector('span.flex-1'); return { h: s.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(s).lineHeight) }; });
check('Sidebar: "Operations" fits on one line when selected', lineH.h <= lineH.lh * 1.3, `${Math.round(lineH.h)}px`);

// Finance: pipeline, tranche position, payment schedule recording
await nav(/Finance/); await p.waitForTimeout(500);
const pipe = p.locator('section', { has: p.locator('h2', { hasText: 'Tranche pipeline' }) });
await pipe.getByText('Kilau Halal Foods Note 3').hover(); await p.waitForTimeout(150);
check('Pipeline: hovering a tranche name shows its card (no drawer)', (await p.getByRole('tooltip').innerText()).includes('TR-2617') && (await p.locator('[role=dialog]').count()) === 0);
await pipe.getByRole('button', { name: /Closed/ }).click(); await p.waitForTimeout(300);
const pos = p.locator('#payments');
check('Pipeline: clicking a stage filters the table', (await pos.locator('tbody > tr.cursor-pointer').count()) === 2);
check('Tranche position: separate Issuer column', /\bIssuer\b/.test(await pos.locator('thead').first().innerText()));
await pos.getByRole('button', { name: 'Clear stage filter' }).click(); await p.waitForTimeout(200);
const mer = pos.locator('tbody > tr', { hasText: 'TR-2601' }).first();
check('Tranche position: Cendana Note 1 shows the issuer shortfall on the maturity payment', /RM 587,538 · P2 short/.test(await mer.innerText()) && /Await issuer P2/.test(await mer.innerText()));
const perm = pos.locator('tbody > tr', { hasText: 'TR-2621' }).first();
check('Tranche position: Permata is not open yet and owes KLDX fees', /Not open yet/.test(await perm.innerText()) && /Owed RM 80,000/.test(await perm.innerText()));
const sched = pos.locator('table').nth(1);
const issuerP2 = sched.locator('tbody tr', { hasText: 'Issuer' }).filter({ hasText: 'P2' }).first();
check('Schedule: no bank ref or date columns; a Done checkbox per line', !/Bank ref|\bDate\b/.test(await sched.locator('thead').innerText()) && (await sched.getByRole('checkbox').count()) >= 2);
await issuerP2.getByRole('checkbox').check(); await p.waitForTimeout(250);
check('Schedule: ticking the issuer payment done moves the next action to paying investors', /Pay investors P2/.test(await mer.innerText()));
await issuerP2.getByRole('checkbox').uncheck(); await p.waitForTimeout(250);
check('Schedule: unticking restores the shortfall', /RM 587,538 · P2 short/.test(await mer.innerText()));

// Phase 2: waterfall funnel, trading activity, alert tabs, upcoming payments, Issuers investors, Overview revenue
await nav(/Operations/); await p.waitForTimeout(400);
check('Funnel: opens on All investors, headline counts who stopped', (await p.getByRole('tab', { name: 'All investors' }).getAttribute('aria-selected')) === 'true' && /[\d,]+ of 1,861 hold tokens now · [\d,]+ stopped/.test((await p.getByTestId('funnel-headline').innerText()).replace(/\s+/g, ' ')));
{ const f = await p.locator('section', { has: p.locator('h2', { hasText: 'Onboarding funnel' }) }).innerHTML(); check('Funnel: Email verified step and an Invest step before Holding', /Email not verified/.test(f) && /Never invested/.test(f)); }
check('Risk rating says Pending review, not Pending (AML)', /Pending review/.test(await p.locator('section', { has: p.locator('h2', { hasText: 'Risk rating' }) }).innerText()) && !(await p.evaluate(() => document.body.innerText.includes('Pending (AML)'))));
check('Value bands moved off Operations', (await p.locator('h2', { hasText: 'Value bands' }).count()) === 0);
await p.locator('[role=button][aria-label*="List investors"]').nth(1).hover(); await p.waitForTimeout(150);
{ const t = await p.getByTestId('funnel-tip').innerText(); check('Funnel: hovering a step shows percentages', /% of the [\d,]+ who reached this step/.test(t) && /% of registered/.test(t), t.replace(/\s+/g, ' ')); }
await p.locator('[role=button][aria-label*="List investors"]').first().click(); await p.waitForTimeout(500);
check('Funnel: clicking a red step lists who stopped there', /Stopped at/.test(await p.locator('#investor-table').innerText()));
await p.getByRole('tab', { name: 'Trading', exact: true }).click(); await p.waitForTimeout(150);
{ const t = await p.locator('section', { hasText: 'Recent investor activity' }).first().innerText(); check('Activity: Trading tab shows Bought and Sold lines', /Bought · TR-/.test(t) && /Sold · TR-/.test(t)); }
check('Activity tabs carry no counts', (await p.getByRole('tablist', { name: 'Activity type' }).innerText()).replace(/\s+/g, ' ').trim() === 'All Subscriptions Deposits Withdrawals Trading Redemptions Profile');
await p.getByRole('tab', { name: 'Anomalies' }).click(); await p.waitForTimeout(150);
{ const t = await p.locator('section', { hasText: 'Account alerts' }).first().innerText(); check('Alerts: Anomalies tab lists control failures', /Money moved before verification/.test(t) && /Spend exceeds wallet/.test(t) && /Withdrawal after bank change/.test(t) && /Dormant account spike/.test(t) && /Activity while under review/.test(t) && !/Unusual price move/.test(t)); }
await p.getByRole('tab', { name: 'Surveillance' }).click(); await p.waitForTimeout(150);
{ const t = await p.locator('section', { hasText: 'Account alerts' }).first().innerText(); check('Alerts: Surveillance tab shows trading alerts only', /Unusual price move/.test(t) && /Linked accounts trading together/.test(t) && !/AML aging/.test(t)); }
const pay = p.locator('section', { has: p.locator('h2', { hasText: 'Upcoming payments' }) });
check('Upcoming payments at 30 days by default', /1 due/.test(await pay.getByTestId('payments-summary').innerText()) && /TR-2606/.test(await pay.innerText()));
await pay.getByRole('tab', { name: '7 days' }).click(); await p.waitForTimeout(150);
check('Upcoming payments: 7-day filter shows the empty state', /Nothing due in the next 7 days/.test(await pay.innerText()));
await pay.getByRole('tab', { name: '90 days' }).click(); await p.waitForTimeout(150);
check('Upcoming payments: 90-day filter adds later payments', Number((await pay.getByTestId('payments-summary').innerText()).match(/(\d+) due/)?.[1] ?? 0) > 1);
await nav(/Issuers/); await p.waitForTimeout(400);
check('Issuers: Investor AUM (with concentration) and Subscription run-rate', /Concentrated|Normal/.test(await p.locator('section', { has: p.locator('h2', { hasText: 'Investor AUM' }) }).innerText()) && /needs RM [\d.]+k\/day/.test(await p.locator('section', { has: p.locator('h2', { hasText: 'Subscription run-rate' }) }).innerText()));
const who = p.locator('section', { has: p.locator('h2', { hasText: 'Who invests' }) });
const w1 = await who.innerText();
{ const dots = await who.getByTestId('who-dot').count(); check('Issuers: Who invests shows people dots, one block per tranche with subscribers (29)', /Meranti Hartanah Development/.test(w1) && (await who.getByTestId('who-tranche').count()) === 29 && dots > 300, `${dots} dots`); }
await who.getByLabel('Sort').selectOption('n'); await p.waitForTimeout(150);
check('Issuers: Who invests sorts by most tranches (Meranti Hartanah, 5, first)', /Meranti Hartanah/.test(await who.getByTestId('who-row').first().innerText()));
{ const xs = new Set((await who.getByTestId('who-row').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left))))); check('Issuers: Who invests uses two columns on a wide screen', xs.size === 2, [...xs].join(',')); }
check('Issuers: Who invests shows counts only (no investor IDs)', !/\b\d{5} · /.test(await who.innerText()));
const prof = p.locator('section', { has: p.locator('h2', { hasText: 'Investor profile' }) });
check('Issuers: Investor profile breaks down 493 fully verified investors and lists referrals', /493 investors/.test(await prof.innerText()) && (await prof.getByTestId('referrals').locator('li').count()) > 0);
await prof.getByTestId('referrals').getByRole('button').first().click(); await p.waitForTimeout(400);
await p.locator('[role=dialog]').getByText('More figures', { exact: false }).first().click(); await p.waitForTimeout(200);
{ const d = await p.locator('[role=dialog]').innerText(); check('Investor drawer shows the name, Referred by and the Profile section', /\d{5} · [A-Z][a-z]+/.test(d) && /Referred by/.test(d) && /PROFILE|Profile/.test(d)); }
await p.keyboard.press('Escape'); await p.waitForTimeout(200);
await nav(/Executive Overview/); await p.waitForTimeout(400);
check('Overview: revenue vs target with year-to-date progress', /of RM [\d.]+m target this year/.test(await p.getByTestId('ytd-line').innerText()) && /forecast \d+%/.test(await p.getByTestId('ytd-line').innerText()));
const prod = p.locator('section', { has: p.locator('h2', { hasText: 'By product' }) });
const pr1 = await prod.innerText();
await prod.getByRole('tab', { name: 'In circulation' }).click(); await p.waitForTimeout(150);
check('Overview: By product toggles revenue / in circulation now', /Investment note/.test(pr1) && /in circulation now/.test(await prod.innerText()) && (await prod.innerText()) !== pr1);
await prod.getByRole('tab', { name: 'Revenue' }).click(); await p.waitForTimeout(150);
{
  const dec = await prod.innerText(); const before = await p.locator('#period').inputValue();
  await p.locator('#period').selectOption('M:2026-11'); await p.waitForTimeout(300);
  const nov = await prod.innerText();
  check('Overview: By product revenue follows the period picker', /November 2026/.test(nov) && /\brevenue\b/.test(nov) && dec !== nov);
  check('Overview: Revenue vs target totals the selected month', /November 2026: RM [\d,]+ of RM [\d,]+ budget/.test(await p.getByTestId('period-revenue').innerText()));
  await p.locator('#period').selectOption(before); await p.waitForTimeout(300);
}
check('KPI cards explain themselves on hover', await (async () => { await p.locator('[data-testid=kpi-tip]').first().locator('..').hover(); await p.waitForTimeout(100); return p.locator('[data-testid=kpi-tip]').first().isVisible(); })());
await p.getByTestId('scope-note').getByRole('button').click(); await p.waitForTimeout(100);
check('Period picker explains which panels it changes behind an (i); no pill tags', /follow this period/.test(await p.getByTestId('scope-note').innerText()) && (await p.locator('[data-scope=period]').first().innerText()).length > 0);
check('Overview: a filled tranche says "target reached", not a second %', !/\d+% of target/.test(await p.locator('section', { has: p.locator('h2', { hasText: 'Subscription progress' }) }).innerText()));
await nav(/Finance/); await p.waitForTimeout(400);
{
  const fee = p.locator('section', { has: p.locator('h2', { hasText: 'Revenue by fee type' }) });
  const all = await fee.getByTestId('fee-ytd-total').innerText();
  const lineAll = await fee.locator('.recharts-line').count();
  await fee.getByRole('tab', { name: 'Investment notes' }).click(); await p.waitForTimeout(200);
  check('Finance: target line shows for all products', lineAll === 1);
  check('Finance: product filter changes the total and hides the company target', (await fee.getByTestId('fee-ytd-total').innerText()) !== all && (await fee.locator('.recharts-line').count()) === 0 && /not per product/.test(await fee.getByTestId('fee-target-note').innerText()));
}
{
  const m = await b.newPage({ viewport: { width: 390, height: 844 } });
  for (const pg of ['investors', 'issuers', 'finance']) { await m.goto(`${BASE}#/${pg}`); await m.waitForTimeout(800); check(`Phone: no sideways overflow on ${pg}`, await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); }
  await m.close();
}

// Notifications and governance close flow
const attention = async () => Number((await p.getByRole('button', { name: /Notifications:/ }).getAttribute('aria-label')).match(/\d+/)[0]);
await nav(/Executive Overview/); await p.waitForTimeout(300);
const before = await attention();
await p.getByRole('button', { name: /Open record: Internal audit/ }).click(); await p.waitForTimeout(300);
await p.getByRole('button', { name: 'Update', exact: true }).click(); await p.waitForTimeout(150);
await p.locator('#g-stage').selectOption('Closed'); await p.waitForTimeout(150);
await p.getByRole('button', { name: 'Set to Closed' }).click(); await p.waitForTimeout(300);
check('Toast shown after governance update', await p.evaluate(() => document.body.innerText.includes('Status set to Closed')));
await p.locator('summary', { hasText: 'Activity' }).click(); await p.waitForTimeout(150);
check('Activity history records change', await p.evaluate(() => document.body.innerText.includes('Status changed from Internal Review to Closed')));
await p.keyboard.press('Escape'); await p.waitForTimeout(200);
check('Attention count drops after closing item', (await attention()) === before - 1, `${before} → ${await attention()}`);
await p.getByRole('button', { name: /Notifications:/ }).click(); await p.waitForTimeout(200);
check('Notifications panel groups items', await p.evaluate(() => /OVERDUE/i.test(document.body.innerText) && /THIS WEEK/i.test(document.body.innerText)));
// Database-layout downloads and the Columns menu (Operations only)
await p.keyboard.press('Escape'); await p.waitForTimeout(150); await nav(/Executive Overview/); await p.waitForTimeout(400);
check('Executive Overview offers no database-layout downloads', (await p.getByTestId('export-extra').count()) === 0 && !(await p.evaluate(() => document.body.innerText.includes('database layout'))));
await nav(/Operations/); await p.waitForTimeout(500);
{ const tbl = p.locator('#investor-table');
  check('Investor table: contact columns hidden by default', !/@example\.invalid/.test(await tbl.innerText()));
  await tbl.getByRole('button', { name: 'Download investors' }).click(); await p.waitForTimeout(150);
  const ex = await p.getByTestId('export-extra').allInnerTexts();
  check('Investor download menu offers both database layouts as CSV and Excel', ex.length === 2 && /Individual Investors/.test(ex[0]) && /User Account Balances/.test(ex[1]) && ex.every((t) => /CSV/.test(t) && /Excel/.test(t)));
  await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  await tbl.getByRole('button', { name: 'Columns' }).click(); await p.waitForTimeout(150);
  await p.getByRole('dialog', { name: 'Choose columns' }).getByLabel('Email', { exact: true }).check(); await p.waitForTimeout(250);
  check('Columns menu: ticking Email adds a synthetic email column', /\d{5}@example\.invalid/.test(await tbl.locator('tbody').innerText()));
  await p.getByRole('dialog', { name: 'Choose columns' }).getByLabel('Email', { exact: true }).uncheck(); await p.keyboard.press('Escape'); await p.waitForTimeout(150); }

// Technology: admin accounts traced to the governance tracker
await p.keyboard.press('Escape'); await p.waitForTimeout(200); await nav(/Technology/); await p.waitForTimeout(400);
{ const box = p.getByTestId('admin-accounts');
  const flags = await box.locator('[data-testid=admin-row]').evaluateAll((els) => els.map((e) => e.getAttribute('data-flags')));
  const firstClean = flags.findIndex((f) => !f);
  check('Admin accounts: role bars and flagged rows first', (await box.getByTestId('admin-role').count()) === 5 && firstClean === 7 && flags.slice(firstClean).every((f) => !f), flags.join(';'));
  await box.getByRole('button', { name: 'GOV-127' }).click(); await p.waitForTimeout(400);
  check('Admin accounts: a GOV reference opens the item on Governance', /additional Super admin/i.test(await p.evaluate(() => document.body.innerText)) && /Governance/.test(await p.locator('h1').first().innerText())); }
check('No page errors', errors.length === 0, errors.join(' | '));
await b.close();
console.log(fails ? `\n${fails} failed` : '\nAll smoke checks passed');
process.exit(fails ? 1 : 0);
