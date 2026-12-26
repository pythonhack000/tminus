import { describe, expect, it } from 'vitest';
import { categoryOf, parseUpdate, rankRadar } from './bot';

const OWNER = 555;
const NOW = new Date('2026-11-29T12:00:00Z');
const cb = (data: string, chat = OWNER) => ({ callback_query: { id: 'cb1', data, message: { chat: { id: chat }, message_id: 7 } } });

describe('parseUpdate', () => {
  it('reads commands from the owner', () => {
    expect(parseUpdate({ message: { message_id: 1, chat: { id: OWNER }, text: '/week' } }, OWNER)).toEqual({ kind: 'command', name: 'week' });
    expect(parseUpdate({ message: { message_id: 1, chat: { id: OWNER }, text: '/stats@some_bot' } }, OWNER)).toEqual({ kind: 'command', name: 'stats' });
  });

  it('keeps the message a note answers and when it was sent', () => {
    const reply = { message_id: 9, chat: { id: OWNER }, date: 1_766_400_000, text: 'Лилит', reply_to_message: { message_id: 5 } };
    expect(parseUpdate({ message: reply }, OWNER)).toMatchObject({
      kind: 'note', incoming: { text: 'Лилит', replyTo: 5, at: new Date(1_766_400_000_000) },
    });
  });

  it('sends to the Mac what he says to her, and leaves the words of others among the notes', () => {
    const says = (more: object) => parseUpdate({ message: { message_id: 3, chat: { id: OWNER }, text: 'лили открой ютуб', ...more } }, OWNER);
    expect(says({})).toEqual({ kind: 'word', text: 'лили открой ютуб' });
    expect(says({ text: 'и закрой', reply_to_message: { message_id: 2, text: 'С мака: Открыла.' } })).toEqual({ kind: 'word', text: 'и закрой' });
    expect(says({ forward_origin: { type: 'user', sender_user: { id: 999 } } })).toMatchObject({ kind: 'note' });
    expect(parseUpdate({ message: { message_id: 3, chat: { id: 999 }, text: 'лили открой ютуб' } }, OWNER)).toEqual({ kind: 'ignore' });
  });

  it('reads his yes or no together with the name of the question', () => {
    expect(parseUpdate(cb('ok:req-1'), OWNER)).toEqual({ kind: 'verdict', wish: 'req-1', yes: true, callbackId: 'cb1', messageId: 7 });
    expect(parseUpdate(cb('not:req-1'), OWNER)).toMatchObject({ kind: 'verdict', yes: false });
    expect(parseUpdate(cb('ok:req-1', 999), OWNER)).toEqual({ kind: 'ignore' });
  });

  it('turns a reaction he puts on a message into a move, and ignores one taken back or from elsewhere', () => {
    const react = (chat: number, reactions: unknown[]) => ({ message_reaction: { chat: { id: chat }, message_id: 12, new_reaction: reactions } });
    expect(parseUpdate(react(OWNER, [{ type: 'emoji', emoji: '👍' }]), OWNER)).toEqual({ kind: 'reaction', messageId: 12 });
    expect(parseUpdate(react(OWNER, []), OWNER)).toEqual({ kind: 'ignore' });
    expect(parseUpdate(react(999, [{ type: 'emoji', emoji: '👍' }]), OWNER)).toEqual({ kind: 'ignore' });
    expect(parseUpdate({ message_reaction: { chat: { id: OWNER }, message_id: 12 } }, OWNER)).toEqual({ kind: 'ignore' });
  });

  it('greets on a command it does not know, the ones from before the app included', () => {
    expect(parseUpdate({ message: { message_id: 1, chat: { id: OWNER }, text: '/radar' } }, OWNER)).toEqual({ kind: 'command', name: 'help' });
    expect(parseUpdate({ message: { message_id: 1, chat: { id: OWNER }, text: '/привет' } }, OWNER)).toEqual({ kind: 'command', name: 'help' });
    expect(parseUpdate({ message: { message_id: 2, chat: { id: OWNER }, text: '/lilit' } }, OWNER)).toEqual({ kind: 'command', name: 'lilit' });
  });

  it('files plain text, voice notes and photos as notes', () => {
    expect(parseUpdate({ message: { message_id: 2, chat: { id: OWNER }, text: 'бот для барберов' } }, OWNER))
      .toMatchObject({ kind: 'note', incoming: { kind: 'text', text: 'бот для барберов' } });
    expect(parseUpdate({ message: { message_id: 3, chat: { id: OWNER }, voice: { file_id: 'v', duration: 5 } } }, OWNER))
      .toMatchObject({ kind: 'note', incoming: { kind: 'voice', fileId: 'v' } });
    expect(parseUpdate({ message: { message_id: 4, chat: { id: 999 }, voice: { file_id: 'v', duration: 5 } } }, OWNER))
      .toEqual({ kind: 'ignore' });
  });

  it('reads button presses', () => {
    expect(parseUpdate(cb('tick:m1'), OWNER)).toEqual({ kind: 'callback', op: 'tick', id: 'm1', index: 0, callbackId: 'cb1', messageId: 7 });
    expect(parseUpdate(cb('resp:10000000-0000-0000-0000-000000000001:3'), OWNER)).toMatchObject({ op: 'resp', id: '10000000-0000-0000-0000-000000000001', index: 3 });
  });

  it('knows the buttons of the lists that were in the chat before the app', () => {
    const outdated = { kind: 'outdated', callbackId: 'cb1', messageId: 7 };
    expect(['pg:2:school', 'op:h1:0:all', 'in:h1:3:job', 'skip:h1:0:all', 'steps:t1', 'pick:h1', 'unpick:t1'].map((d) => parseUpdate(cb(d), OWNER))).toEqual(Array(7).fill(outdated));
  });

  it('ignores everyone except the owner', () => {
    expect(parseUpdate({ message: { message_id: 1, chat: { id: 999 }, text: '/radar' } }, OWNER)).toEqual({ kind: 'ignore' });
    expect(parseUpdate(cb('in:abc:0', 999), OWNER)).toEqual({ kind: 'ignore' });
  });

  it('ignores malformed button data', () => {
    expect(parseUpdate(cb('drop table'), OWNER)).toEqual({ kind: 'ignore' });
    expect(parseUpdate(cb('resp:t1:-1'), OWNER)).toEqual({ kind: 'ignore' });
    expect(parseUpdate(cb('tick:a b'), OWNER)).toEqual({ kind: 'ignore' });
  });
});

const find = (id: string, extra = {}) => ({
  id, kind: 'hackathon', title: `Hack ${id}`, url: `https://h.dev/${id}`, summary: null, apply_deadline: '2026-12-10T00:00:00Z',
  prize_usd: 5000, funding: null, participants: 900, themes: ['Web'], requirements: {}, verdict: 'maybe', reason: 'requirements not verified',
  ...extra,
});
describe('rankRadar', () => {
  it('orders by tier first, then by the nearest deadline', () => {
    const ranked = rankRadar([
      find('c', { prize_usd: null, participants: null, themes: [] }),
      find('s', { prize_usd: 60000, participants: 1000, verdict: 'yes', themes: ['Machine Learning/AI'] }),
      find('b2', { apply_deadline: '2026-12-20T00:00:00Z' }),
      find('b1', { apply_deadline: '2026-12-12T00:00:00Z' }),
    ], NOW);
    expect(ranked.map((r) => [r.item.id, r.tier.tier])).toEqual([['s', 'S'], ['b1', 'B'], ['b2', 'B'], ['c', 'C']]);
  });
});

describe('categoryOf', () => {
  it('groups kinds into tabs', () => {
    expect(['hackathon', 'job', 'internship', 'summer_school', 'course', 'fellowship', 'conference', 'other'].map(categoryOf))
      .toEqual(['hack', 'job', 'intern', 'school', 'school', 'grant', 'grant', 'grant']);
  });
});
