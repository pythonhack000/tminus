import { describe, expect, it } from 'vitest';
import { reasonLabel, requirementLines, scaleOf, tierOf, type TierInput } from './tier';

const NOW = new Date('2026-11-29T12:00:00Z');
const days = (n: number) => new Date(NOW.getTime() + n * 24 * 3600 * 1000).toISOString();
const base: TierInput = {
  kind: 'hackathon', prize_usd: null, participants: null, verdict: 'maybe', apply_deadline: days(30), themes: [], funding: null,
};

describe('tierOf', () => {
  it('puts a rich, roomy, eligible hackathon in my stack at S', () => {
    const t = tierOf({ ...base, prize_usd: 60000, participants: 1500, verdict: 'yes', themes: ['Machine Learning/AI'] }, NOW);
    expect(t.tier).toBe('S');
    expect(t.reasons.map((r) => r.code)).toEqual(['prize', 'per_head', 'eligible', 'stack']);
  });

  it('drops a crowded one with little time', () => {
    const t = tierOf({ ...base, prize_usd: 10000, participants: 20000, apply_deadline: days(2) }, NOW);
    expect(t.tier).toBe('C');
    expect(t.reasons.map((r) => r.code)).toContain('rush');
  });

  it('rewards a small field', () => {
    const t = tierOf({ ...base, prize_usd: 3000, participants: 120 }, NOW);
    expect(t.reasons.map((r) => r.code)).toContain('small_field');
    expect(t.tier).toBe('A');
  });

  it('values a fully funded program', () => {
    expect(tierOf({ ...base, kind: 'summer_school', funding: 'fully_funded', verdict: 'yes' }, NOW).tier).toBe('S');
  });

  it('counts security, CTF, trading and fintech as his stack', () => {
    for (const theme of ['CTF', 'Security', 'Cybersecurity', 'Trading', 'Fintech', 'Quant', 'Blockchain']) {
      expect(tierOf({ ...base, themes: [theme] }, NOW).reasons.map((r) => r.code)).toContain('stack');
    }
  });

  it('puts security and trading first: focus from the title or the themes', () => {
    const sec = tierOf({ ...base, kind: 'internship', title: 'Junior Penetration Tester', themes: [] }, NOW);
    expect(sec.reasons.map((r) => r.code)).toContain('focus');
    expect(tierOf({ ...base, kind: 'job', themes: ['Quant'] }, NOW).reasons.map((r) => r.code)).toContain('focus');
    expect(tierOf({ ...base, kind: 'job', title: 'React Native Developer', themes: ['Mobile'] }, NOW).reasons.map((r) => r.code)).not.toContain('focus');
    expect(sec.score).toBeGreaterThan(tierOf({ ...base, kind: 'internship', title: 'Software intern' }, NOW).score);
  });

  it('gives an unknown with no data a C', () => {
    expect(tierOf(base, NOW).tier).toBe('C');
  });
});

describe('reasonLabel', () => {
  it('speaks Russian for the bot and English for the site', () => {
    expect(reasonLabel({ code: 'prize', value: 60000 }, 'ru')).toBe('приз $60k');
    expect(reasonLabel({ code: 'per_head', value: 40 }, 'en')).toBe('$40 per entrant');
    expect(reasonLabel({ code: 'crowded', value: 20000 }, 'ru')).toBe('20k участников, тесно');
  });
});

describe('requirementLines', () => {
  it('turns requirements into plain lines', () => {
    expect(requirementLines({ citizenships_allowed: ['US', 'CA'], students_only: true, english_cert_required: true, team_size: '1-4' }, 'ru'))
      .toEqual(['Только граждане: US, CA', 'Только студенты', 'Нужен IELTS/TOEFL', 'Команда: 1-4']);
    expect(requirementLines({ citizenships_excluded: ['IR'], age_min: 18, max_year: 2027 }, 'en'))
      .toEqual(['Not open to: IR', 'Age 18+', 'Graduating by 2027']);
  });

  it('says when nothing is verified', () => {
    expect(requirementLines({}, 'ru')).toEqual(['Требования ещё не проверены']);
  });
});

describe('scaleOf', () => {
  it.each([["L'Oréal Brandstorm 2027", "L'Oréal"], ['Breast Cancer Progression Prediction', 'Novartis / Kaggle'], ['Yandex Cup', 'Yandex']])('counts %s as large with no prize named', (title, org) => {
    expect(scaleOf({ title, org, prize_usd: null, participants: null })).toBe(3);
  });

  it('leaves a school club small, whatever name it borrows', () => {
    expect(scaleOf({ title: 'Huawei campus group night', org: null, prize_usd: 100, participants: 20 })).toBe(0);
  });
});
