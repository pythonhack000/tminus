import { execFileSync } from 'node:child_process';
import type { Page } from '@playwright/test';

const MAILPIT = 'http://127.0.0.1:54324/api/v1';
const FUNCTIONS = 'http://127.0.0.1:54321/functions/v1';
const INGEST_KEY = 'local-ingest-key-for-dev-only';
export const OWNER_EMAIL = 'owner@test.local';

/** Fresh local data: owner, profile, and the given catalogue items. */
export async function resetData(items: object[]): Promise<void> {
  execFileSync('./scripts/seed-local.sh', { stdio: 'ignore' });
  await fetch(`${MAILPIT}/messages`, { method: 'DELETE' });
  const res = await fetch(`${FUNCTIONS}/ingest`, {
    method: 'POST',
    headers: { 'x-ingest-key': INGEST_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ items }),
  });
  if (!res.ok) throw new Error(`ingest failed: ${res.status} ${await res.text()}`);
}

async function latestMagicLink(): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const list = (await (await fetch(`${MAILPIT}/messages`)).json()) as { messages: { ID: string }[] };
    if (list.messages.length) {
      const msg = (await (await fetch(`${MAILPIT}/message/${list.messages[0].ID}`)).json()) as { Text: string };
      const link = msg.Text.match(/http:\/\/127\.0\.0\.1:54321\/auth\/v1\/verify\S+/)?.[0];
      if (link) return link.replace(/&amp;/g, '&');
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('no magic link arrived in Mailpit');
}

export async function signIn(page: Page): Promise<void> {
  await page.goto('./');
  await page.getByPlaceholder('email').fill(OWNER_EMAIL);
  await page.getByRole('button', { name: 'Send link' }).click();
  await page.getByText('Link sent. Open it on this device.').waitFor();
  const link = (await latestMagicLink()).replace(/redirect_to=[^&]+/, 'redirect_to=http://127.0.0.1:4173/tminus/');
  await page.goto(link);
  await page.getByRole('navigation', { name: 'Main' }).waitFor();
}
