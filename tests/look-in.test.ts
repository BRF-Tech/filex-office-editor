// SPDX-License-Identifier: AGPL-3.0-or-later
// Tests for filex-office-editor (see README.md and NOTICE).
//
// The reading view looks for a session to follow (src/app/look-in.ts).
import { describe, expect, it } from 'vitest';

import { LookIn } from '../src/app/look-in';
import type { JoinOutcome } from '../src/app/together';
import type { CoEditHello } from '../src/coedit';

const hello = (canEdit: boolean): JoinOutcome => ({
  ok: true,
  hello: { session: 's', me: { client: 'c2', user: 'u', name: 'A', indexUser: 2, canEdit }, head: 3, changesHead: 2, savedThrough: 0, created: false } as CoEditHello,
});
const no = (code: string, message: string): JoinOutcome => ({ ok: false, code, message, expected: true });

function reader(answers: JoinOutcome[]) {
  const seen = { asked: 0, left: 0, found: [] as string[], wanted: true };
  const look = new LookIn({
    join: async () => {
      seen.asked++;
      return answers.shift() ?? no('unavailable', 'nothing_to_watch');
    },
    leave: async () => void seen.left++,
    wanted: () => seen.wanted,
    found: (h) => seen.found.push(h.me.client),
  });
  return { look, seen };
}

describe('a reading view that opened with nobody editing', () => {
  it('looks again until somebody edits, and then follows', async () => {
    const { look, seen } = reader([no('unavailable', 'nothing_to_watch'), no('failed', 'failed'), hello(false)]);
    look.heard(no('unavailable', 'nothing_to_watch'));
    for (let i = 0; i < 3; i++) await look.look();
    expect(seen).toMatchObject({ asked: 3, found: ['c2'], left: 0 });
  });

  it('asks no more where there is nothing to follow for good', async () => {
    for (const r of [no('unknown_method', ''), no('not_granted', 'not_granted'), no('unavailable', 'coedit_off')]) {
      const { look, seen } = reader([]);
      look.heard(r);
      await look.look();
      expect(seen.asked).toBe(0);
    }
  });

  it("takes no writer's place: a filex that does not know `watch` is left and not asked again", async () => {
    const { look, seen } = reader([hello(true)]);
    await look.look();
    await look.look();
    expect(seen).toMatchObject({ asked: 1, found: [], left: 1 });
  });

  it('gives the membership back when the person went on to edit meanwhile, one question at a time', async () => {
    let answer: (r: JoinOutcome) => void = () => {};
    const seen = { asked: 0, left: 0, found: 0, wanted: true };
    const look = new LookIn({
      join: () => {
        seen.asked++;
        return new Promise((r) => (answer = r));
      },
      leave: async () => void seen.left++,
      wanted: () => seen.wanted,
      found: () => void seen.found++,
    });
    void look.look();
    void look.look();
    seen.wanted = false;
    let settled = false;
    const wait = look.settled().then(() => (settled = true));
    await Promise.resolve();
    expect(settled).toBe(false);
    answer(hello(false));
    await wait;
    expect(seen).toMatchObject({ asked: 1, left: 1, found: 0 });
  });
});
