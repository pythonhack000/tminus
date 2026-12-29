import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { prayersOf } from './day.js';
import { Prayers } from './Prayers.jsx';
import { Suns } from './Suns.jsx';

const DAY = '2026-12-29', at = clock => Date.parse(`${DAY}T${clock}:00+05:00`);
/** The prayers whose button cannot be pressed, by the name in its label. */
const shut = html => [...html.matchAll(/<button[^>]*>/g)].map(([tag]) => tag).filter((tag) => /\sdisabled=""/.test(tag)).map((tag) => /Фаджр|Зухр|Аср|Магриб|Иша/.exec(tag)?.[0]);
const nothing = () => undefined;

describe('a prayer whose time has not come', () => {
  const path = (marks, clock) => shut(renderToStaticMarkup(createElement(Prayers, { today: prayersOf(marks, at(clock)), now: at(clock), meant: null, onMark: nothing })));
  it('cannot be marked on the path of the sun, and the ones behind it can', () => {
    expect(path([], '10:00')).toEqual(['Зухр', 'Аср', 'Магриб', 'Иша']);
    expect(path(['fajr'], '16:00')).toEqual(['Магриб', 'Иша']);
    expect(path([], '22:00')).toEqual([]);
  });
  it('cannot be marked in the week either', () => {
    const soon = prayersOf([], at('16:00')).prayers.filter((p) => p.state === 'ahead').map((p) => p.id);
    const week = days => shut(renderToStaticMarkup(createElement(Suns, { days, prayed: new Map(), today: DAY, soon, onMark: nothing })));
    expect(week([DAY])).toEqual(['Магриб', 'Иша']);
    expect(week(['2026-12-28'])).toEqual([]);
  });
});
