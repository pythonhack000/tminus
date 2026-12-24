import { z } from 'zod';

const PLAN_MAX = 20;
const perWeek = z.number().int().min(0).max(PLAN_MAX);
/** How many of each he wants in a week: things sent out, and things done by hand. */
export const weekPlan = z.object({
  hack: perWeek, intern: perWeek, job: perWeek, grant: perWeek, body: perWeek, film: perWeek, biz: perWeek, money: perWeek,
});
export type WeekPlan = z.infer<typeof weekPlan>;
export const WEEK_PLAN: WeekPlan = { hack: 1, intern: 2, job: 3, grant: 1, body: 3, film: 2, biz: 2, money: 1 };
