import { expect, test } from '@playwright/test';

const run = Date.now(); // unique names, so the test can be repeated
const PASSWORD = 'Passw0rd!e2e';
const email = (name) => `${name.toLowerCase()}.${run}@e2e.test`;
const shot = (page, name) =>
  process.env.SCREENSHOTS ? page.screenshot({ path: `${process.env.SCREENSHOTS}/${name}.png` }) : null;
const dashboard = (page) => expect(page.getByRole('heading', { name: /Overview/ })).toBeVisible();

async function createCompany(page, companyName, admin) {
  await page.goto('/login');
  await page.getByRole('link', { name: 'Create Company Workspace' }).click();
  await page.getByLabel('Company name').fill(companyName);
  await page.getByLabel('Industry').fill('Software');
  await page.getByLabel('Country').fill('India');
  await page.getByLabel('Your full name').fill(admin);
  await page.getByLabel('Work email').fill(email(admin));
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirm password').fill(PASSWORD);
  await shot(page, '14-company-registration');
  await page.getByRole('button', { name: 'Create workspace' }).click();
  await dashboard(page);
}

async function invite(admin, name, role = 'Engineer') {
  await admin.goto('/invitations');
  await admin.getByLabel('Email').fill(email(name));
  await admin.getByLabel('Role').selectOption(role);
  await admin.getByRole('button', { name: 'Create invitation' }).click();
  return admin.getByLabel(/Invitation link/).inputValue();
}

async function accept(page, link, name) {
  await page.goto(link);
  await page.getByLabel('Your full name').fill(name);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await shot(page, '15-accept-invitation');
  await page.getByRole('button', { name: 'Accept invitation' }).click();
  await dashboard(page);
}

async function createItem(page, type, title, { select = {}, fill = {} } = {}) {
  await page.goto(`/${type}/new`);
  await page.getByLabel('Title *').fill(title);
  if (type === 'incidents') {
    await page.getByLabel('Affected service *').fill('payments');
    await page.getByLabel('Description *').fill('Seen during the shift');
  } else {
    await page.getByLabel('Due date *').fill('2030-01-01T10:00');
  }
  for (const [label, value] of Object.entries(select)) await page.getByLabel(label).selectOption(value);
  for (const [label, value] of Object.entries(fill)) await page.getByLabel(label).fill(value);
  await page.getByRole('button', { name: /^Create/ }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  return page.url().split('/').pop();
}

async function createHandover(page, name, incoming, tick = []) {
  await page.goto('/handovers/new');
  await page.getByLabel('Shift name *').fill(name);
  await page.getByLabel('Incoming engineer *').selectOption({ label: incoming });
  await page.getByLabel(/^Summary/).fill(`Summary for ${name}`);
  for (const title of tick) await page.getByRole('checkbox', { name: new RegExp(title) }).check();
  await page.getByRole('button', { name: 'Create draft' }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
  return page.url().split('/').pop();
}

test('a company hands over unresolved work and nothing is dropped', async ({ browser }) => {
  const errors = [];
  const open = async () => {
    const page = await (await browser.newContext()).newPage();
    page.on('pageerror', (error) => errors.push(error.message));
    return page;
  };
  const [boss, a, b, outsider] = [await open(), await open(), await open(), await open()];
  const [admin, alice, bob] = [`Admin${run}`, `Asha${run}`, `Ravi${run}`];

  await createCompany(boss, `Alpha ${run}`, admin);
  await accept(a, await invite(boss, alice), alice);
  const bobLink = await invite(boss, bob);
  await accept(b, bobLink, bob);
  await outsider.goto(bobLink); // a used link says so
  await expect(outsider.getByRole('alert')).toContainText('already been used');

  const incident = await createItem(a, 'incidents', `Payment outage ${run}`, { select: { Severity: 'Critical' } });
  const task = await createItem(a, 'tasks', `Restart worker ${run}`);
  const first = await createHandover(a, `Night ${run}`, bob, [`Payment outage ${run}`, `Restart worker ${run}`]);

  // The gate: submission is blocked and says why.
  await expect(a.getByRole('button', { name: 'Submit handover' })).toBeDisabled();
  await expect(a.getByText(/Submission blocked: \d+ required actions are incomplete/)).toBeVisible();
  await expect(a.getByRole('link', { name: `Incident "Payment outage ${run}" is missing a next action` })).toBeVisible();
  await shot(a, '16-nodrop-blocked');

  await a.goto(`/incidents/${incident}`);
  await a.getByLabel('Assigned engineer').selectOption({ label: alice });
  await a.getByLabel(/^Latest progress notes/).fill('Connection pool is exhausted');
  await a.getByLabel(/^Next action/).fill('Raise the pool size');
  await a.getByRole('button', { name: 'Save changes' }).click();
  await expect(a.getByText('Saved', { exact: true })).toBeVisible();
  await a.goto(`/tasks/${task}`);
  await a.getByLabel('Assigned engineer').selectOption({ label: bob });
  await a.getByLabel(/^Instructions/).fill('Follow runbook 4');
  await a.getByLabel(/^Next action/).fill('Restart after 6am');
  await a.getByRole('button', { name: 'Save changes' }).click();
  await expect(a.getByText('Saved', { exact: true })).toBeVisible();

  await a.goto(`/handovers/${first}`);
  await expect(a.getByText('Ready to submit.')).toBeVisible();
  await a.getByRole('button', { name: 'Submit handover' }).click();
  await a.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(a.getByText('Handover submitted', { exact: true })).toBeVisible();

  // The incoming engineer asks about one item and accepts the other.
  await b.goto(`/handovers/${first}`);
  await b.getByRole('button', { name: `Ask about Payment outage ${run}` }).click();
  await b.getByLabel('What needs clarifying').fill('Which pool?');
  await b.getByRole('button', { name: 'Send question' }).click();
  await expect(b.getByText('Question sent', { exact: true })).toBeVisible();
  await b.getByRole('button', { name: `Accept Restart worker ${run}` }).click();
  await expect(b.getByText('Item accepted', { exact: true })).toBeVisible();
  await b.getByRole('button', { name: 'Acknowledge and accept all items' }).click();
  await expect(b.getByText(/before acknowledging/)).toBeVisible();

  await a.reload();
  await a.getByLabel('Comment').fill('The primary database pool.');
  await a.getByRole('button', { name: 'Add comment' }).click();
  await expect(a.getByText('The primary database pool.').first()).toBeVisible();

  await b.reload();
  await expect(b.getByRole('button', { name: `Accept Payment outage ${run}` })).toBeVisible();
  await b.waitForTimeout(900);
  await shot(b, '17-item-acceptance');
  await b.getByRole('button', { name: `Accept Payment outage ${run}` }).click();
  await expect(b.getByText('Item accepted', { exact: true })).toBeVisible();
  await b.getByRole('button', { name: 'Acknowledge and accept all items' }).click();
  await expect(b.getByText('Handover acknowledged', { exact: true })).toBeVisible();

  // Carry-forward keeps the same records.
  await createHandover(b, `Morning ${run}`, alice);
  const links = await b.getByRole('main').getByRole('link').evaluateAll((all) => all.map((l) => l.getAttribute('href')));
  expect(links).toContain(`/incidents/${incident}`);
  expect(links).toContain(`/tasks/${task}`);

  await boss.goto('/');
  await dashboard(boss);
  await expect(boss.getByRole('link', { name: /^Open incidents 1$/i })).toBeVisible();
  await expect(boss.getByRole('link', { name: /^Critical incidents 1$/i })).toBeVisible();
  await boss.setViewportSize({ width: 1440, height: 1000 });
  await boss.waitForTimeout(2500);
  await shot(boss, '02-dashboard');
  if (process.env.SCREENSHOTS) await boss.screenshot({ path: `${process.env.SCREENSHOTS}/25-dashboard-full.png`, fullPage: true });
  for (const [path, heading, name] of [
    ['/departments', 'Departments', '18-departments'], ['/readiness', 'No-Drop Readiness', '19-readiness'],
    ['/roles', 'Role Management', '20-roles'], ['/company', 'Company Settings', '21-company-settings'],
    ['/team', 'Team Members', '22-team'],
  ]) {
    await boss.goto(path);
    await expect(boss.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
    await boss.waitForTimeout(700);
    await shot(boss, name);
  }
  await boss.goto('/company');
  const code = await boss.getByTestId('join-code').innerText();

  // Another company sees nothing of Alpha.
  await createCompany(outsider.context().pages()[0], `Beta ${run}`, `Other${run}`);
  await outsider.goto(`/incidents/${incident}`);
  await expect(outsider.getByText('Incident not found')).toBeVisible();
  await outsider.goto('/incidents');
  await expect(outsider.getByText(`Payment outage ${run}`)).toHaveCount(0);

  // A join request gives no access until an admin approves it.
  const applicant = await open();
  await applicant.goto('/register');
  await applicant.getByLabel('Name').fill(`New${run}`);
  await applicant.getByLabel('Work email').fill(email(`New${run}`));
  await applicant.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await applicant.getByRole('button', { name: 'Create account' }).click();
  await expect(applicant.getByRole('heading', { name: 'Join Existing Company' })).toBeVisible();
  await applicant.getByLabel('Workspace code').fill(code);
  await applicant.getByRole('button', { name: 'Find workspace' }).click();
  await applicant.getByRole('button', { name: 'Request to join' }).click();
  await expect(applicant.getByText(`Alpha ${run}: Pending`)).toBeVisible();
  await shot(applicant, '23-join-request');
  await applicant.goto('/incidents');
  await expect(applicant).toHaveURL(/\/join$/);

  await boss.goto('/join-requests');
  await boss.getByLabel('Role').selectOption('Viewer');
  await boss.getByRole('button', { name: 'Approve' }).click();
  await expect(boss.getByText('Approved', { exact: true }).first()).toBeVisible();
  await applicant.goto('/incidents');
  await expect(applicant.getByRole('link', { name: `Payment outage ${run}` })).toBeVisible();
  await expect(applicant.getByRole('link', { name: 'New incident' })).toHaveCount(0); // viewers only read

  // Phone width: no sideways scrolling on the new screens.
  await boss.setViewportSize({ width: 390, height: 844 });
  for (const path of ['/', '/departments', '/readiness', '/roles', '/invitations', `/handovers/${first}`]) {
    await boss.goto(path);
    await boss.waitForLoadState('networkidle');
    const extra = await boss.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(extra, path).toBeLessThanOrEqual(0);
    if (path === `/handovers/${first}`) await shot(boss, '24-mobile-handover');
  }
  expect(errors).toEqual([]);
});
