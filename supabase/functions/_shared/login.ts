import { z } from 'zod';
import { safeEqual } from './opportunity.ts';

export const loginBody = z.object({ email: z.string().trim().min(3).max(320) });

/** One code per minute at most, so a leaked address cannot flood the owner's chat. */
export const LOGIN_WINDOW_MS = 60_000;

export const sameEmail = (given: string, owner: string): boolean =>
  safeEqual(given.trim().toLowerCase(), owner.trim().toLowerCase());

/** Ledger key for the current minute; a second request in the same minute hits the unique key. */
export const loginKey = (now: Date): string => `login:${Math.floor(now.getTime() / LOGIN_WINDOW_MS)}`;

export const loginMessage = (code: string): string =>
  `T-minus\nКод входа: ${code}\nВведи его на экране входа. Действует час. Если это не ты, ничего не делай.`;
