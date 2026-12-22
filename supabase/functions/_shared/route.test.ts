import { matchTitle, routeNote, stems, THREAD_MS, type Prior, type IdeaWords } from './route';

const lilith: IdeaWords = { id: 'A', title: 'Лилит', words: [] };
const queue: IdeaWords = { id: 'B', title: 'Очередь в барбершоп', words: [] };
const at = (minute: number) => new Date(Date.UTC(2026, 11, 22, 10, minute));

/** Feeds notes one by one the way the bot does: each sees the note before it, filed or not, and teaches its idea. */
function replay(notes: { text: string; minute: number }[], start: IdeaWords[]) {
  let ideas = start;
  let last: Prior | null = null;
  return notes.map(({ text, minute }) => {
    const route = routeNote(text, at(minute), ideas, last);
    if (route) {
      const learned = stems(text).map((s) => s.stem);
      ideas = ideas.map((i) => (i.id === route.ideaId ? { ...i, words: [...new Set([...i.words, ...learned])] } : i));
    }
    last = { ideaId: route?.ideaId ?? null, at: at(minute) };
    return route;
  });
}

describe('stems', () => {
  it('folds word forms, drops short words, filler and swearing', () => {
    expect(stems('Лилиту нужен бот, блядь, короче бота надо').map((s) => s.stem)).toEqual(['лилит', 'нужен', 'бот']);
  });

  it('keeps the first spelling of each stem for display', () => {
    expect(stems('Барбершопы и барбершоп')).toEqual([{ stem: 'барбе', word: 'Барбершопы' }]);
  });
});

describe('routeNote', () => {
  it('files an A, B, A chain into two folders, not three', () => {
    const routes = replay([
      { text: 'Лилит должна ругаться в пуш-уведомлениях', minute: 0 },
      { text: 'Барбершоп хочет очередь через телеграм', minute: 2 },
      { text: 'Пуш-уведомления Лилит с матом по утрам', minute: 4 },
    ], [lilith, queue]);
    expect(routes.map((r) => r?.ideaId)).toEqual(['A', 'B', 'A']);
    expect(new Set(routes.map((r) => r?.ideaId)).size).toBe(2);
  });

  it('sends a voice note with no known words to the idea of the note right before it', () => {
    const routes = replay([
      { text: 'Лилит должна ругаться', minute: 0 },
      { text: 'Барбершоп хочет очередь', minute: 1 },
      { text: 'ну короче да, вот так', minute: 3 },
    ], [lilith, queue]);
    expect(routes[2]).toEqual({ ideaId: 'B', by: 'thread', word: null });
  });

  it('learns words from past notes, so a later note matches without the title', () => {
    const routes = replay([
      { text: 'Лилит считает призы в сомони', minute: 0 },
      { text: 'призы в сомони считать по курсу', minute: 40 },
    ], [lilith, queue]);
    expect(routes[1]).toMatchObject({ ideaId: 'A', by: 'word' });
  });

  it('says which word decided it, as he wrote it', () => {
    expect(routeNote('Очереди в барбершопах растут', at(0), [lilith, queue], null)).toEqual({ ideaId: 'B', by: 'word', word: 'Очереди' });
  });

  it('leaves the note without a folder after a 15 minute pause', () => {
    const last = { ideaId: 'A', at: at(0) };
    expect(routeNote('ну да', new Date(at(0).getTime() + THREAD_MS - 1), [lilith, queue], last)).toMatchObject({ ideaId: 'A', by: 'thread' });
    expect(routeNote('ну да', new Date(at(0).getTime() + THREAD_MS), [lilith, queue], last)).toBeNull();
  });

  it('treats a tie as no winner and falls back to the thread', () => {
    const a = { ...lilith, words: ['клиен'] };
    const b = { ...queue, words: ['клиен'] };
    expect(routeNote('клиент', at(5), [a, b], { ideaId: 'B', at: at(0) })).toMatchObject({ ideaId: 'B', by: 'thread' });
    expect(routeNote('клиент', at(5), [a, b], null)).toBeNull();
  });

  it('ignores a learned word two ideas share and lets a word only one of them has decide', () => {
    const a = { ...lilith, words: ['клиен'] };
    const b = { ...queue, words: ['клиен', 'запис'] };
    expect(routeNote('клиент записался', at(0), [a, b], null)).toMatchObject({ ideaId: 'B', word: 'записался' });
  });

  it('lets the name of an idea beat a word another idea learned', () => {
    const a = { ...lilith, words: ['очере'] };
    expect(routeNote('очередь', at(0), [a, queue], null)).toEqual({ ideaId: 'B', by: 'word', word: 'очередь' });
  });

  it('follows a note without a folder into no folder', () => {
    expect(routeNote('ну да', at(1), [lilith, queue], { ideaId: null, at: at(0) })).toBeNull();
  });

  it('never threads into an idea that is gone from the list', () => {
    expect(routeNote('ну да', at(1), [queue], { ideaId: 'A', at: at(0) })).toBeNull();
  });

  it('files nothing when there are no ideas', () => {
    expect(routeNote('Лилит', at(0), [], null)).toBeNull();
  });
});

describe('matchTitle', () => {
  it('finds an idea by its name or by a word only its name has', () => {
    expect(matchTitle('  «лилит» ', [lilith, queue])?.id).toBe('A');
    expect(matchTitle('барбершоп', [lilith, queue])?.id).toBe('B');
  });

  it('refuses long text, unknown words and names two ideas share', () => {
    expect(matchTitle('Лилит '.repeat(20), [lilith, queue])).toBeNull();
    expect(matchTitle('марс', [lilith, queue])).toBeNull();
    expect(matchTitle('бот', [{ id: 'X', title: 'Бот очереди', words: [] }, { id: 'Y', title: 'Бот Лилит', words: [] }])).toBeNull();
  });
});
