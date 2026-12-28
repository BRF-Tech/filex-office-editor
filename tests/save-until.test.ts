// Before filex takes the members out of a session (a new folder key), what is
// typed is saved until the last moment, not once.
import { describe, expect, it } from 'vitest';
import { saveUntil } from '../src/app/save-until';

function page() {
  const p = {
    at: 0, here: true, dirty: false, saves: [] as number[], fail: 0,
    typing: (_at: number) => {},
    run: (end: number) =>
      saveUntil({
        end,
        now: () => p.at,
        sleep: async (ms) => {
          p.at += ms;
          p.typing(p.at);
        },
        here: () => p.here,
        settle: async () => {},
        due: () => p.dirty,
        save: async () => {
          if (p.fail-- > 0) throw new Error('no');
          p.saves.push(p.at);
          p.dirty = false;
        },
      }),
  };
  return p;
}

describe('saveUntil', () => {
  it('saves what is typed after the first save too', async () => {
    const p = page();
    p.dirty = true;
    p.typing = (at) => {
      if (at === 3000 || at === 7000) p.dirty = true;
    };
    await p.run(10_000);
    expect(p.saves).toEqual([0, 3000, 7000]);
    expect(p.dirty).toBe(false);
    expect(p.at).toBe(10_000);
  });

  it('stops when the page is out of the session', async () => {
    const p = page();
    p.typing = (at) => {
      p.dirty = true;
      if (at === 2000) p.here = false;
    };
    await p.run(60_000);
    expect(p.at).toBe(2000);
    expect(p.saves).toEqual([1000]);
  });

  it('tries a save that failed again', async () => {
    const p = page();
    p.dirty = true;
    p.fail = 2;
    await p.run(5000);
    expect(p.saves).toEqual([2000]);
  });
});
