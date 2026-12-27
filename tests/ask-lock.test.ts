// SPDX-License-Identifier: AGPL-3.0-or-later
// Tests for filex-office-editor (see README.md and NOTICE).
//
// The editor's lock requests without a connection (src/frame/ask-lock.ts).
// The connection object below is 10.0.0.169's, minified as it ships it (read
// 2026-12-27; the names it is given there, in the three bundles alike but for
// the letters).
import { describe, expect, it } from 'vitest';

import { LockRequests, findLockAsker } from '../src/frame/ask-lock';

const SAVING = 10;
const ASKING = 11;

function editor(names = { ask: 'K1c', state: 'GX', aside: 'tEd', flush: 'Mye' }) {
  const { ask, state, aside, flush } = names;
  const make = new Function('sent', `
    var k={DWb:2,Hyd:10,U7d:11};
    function f(v,x){this.kni=v?v.slice():null;this.vKb=x}
    function e(){this.${state}=k.DWb;this.$_={};this.KKb={};this.Ksc={};this.${aside}=[];this.i_c=[]}
    e.prototype.mra=function(v){0<this.${state}?sent.push(v):this.i_c.push(v)};
    e.prototype.${flush}=function(){for(var v,x=0,u=this.${aside}.length;x<u;++x)v=this.${aside}[x],this.${ask}(v.kni,v.vKb);this.${aside}=[]};
    e.prototype.${ask}=function(v,x){if(k.Hyd===this.${state}||k.U7d===this.${state})this.${aside}.push(new f(v,x));else{var G=v[0];this.KKb[G]=x;this.mra({type:"getLock",block:v})}};
    function d(){this.So=new e;this.b7=!0}
    d.prototype.${ask}=function(v,x){this.So.${ask}(v,x)};
    return new d;`);
  const sent: { type: string; block: string[] }[] = [];
  const outer = make(sent);
  return { api: { zm: outer, other: [1], wa: { La: {} } }, outer, inner: outer.So, sent, ask: (b: string) => outer[ask]([b], () => {}), names };
}

describe('lock requests without a connection', () => {
  it('are found by what the methods do, whatever they are called', () => {
    for (const names of [undefined, { ask: '$a', state: '$b', aside: '$c', flush: 'Zz' }]) {
      const x = editor(names);
      expect(findLockAsker(x.api)).toMatchObject({ owner: x.inner, ...x.names });
    }
    expect(findLockAsker({ zm: { So: {} } })).toBeNull();
    expect(new LockRequests(() => true).attach(null)).toBe(false);
  });

  it('go to the bridge at once, also while a batch waits for its answer', () => {
    const x = editor();
    let waiting = false;
    const locks = new LockRequests(() => waiting);
    expect(locks.attach(x.api)).toBe(true);
    x.inner.GX = SAVING;
    x.ask('p1');
    expect(x.sent, 'with a connection sdkjs asks after the answer, as ever').toEqual([]);
    waiting = true;
    locks.release();
    expect(x.sent).toEqual([{ type: 'getLock', block: ['p1'] }]);
    expect(x.inner.tEd).toEqual([]);
    x.ask('p2');
    expect(x.sent.at(-1)).toEqual({ type: 'getLock', block: ['p2'] });
    expect(x.inner.GX, 'the batch still waits').toBe(SAVING);
    x.inner.GX = ASKING;
    x.ask('p3');
    expect(x.sent).toHaveLength(3);
    expect(x.inner.GX).toBe(ASKING);
    waiting = false;
    x.ask('p4');
    expect(x.sent).toHaveLength(3);
  });

  it('a closed connection stays closed', () => {
    const x = editor();
    new LockRequests(() => true).attach(x.api);
    x.inner.GX = -1;
    x.ask('p1');
    expect(x.sent).toEqual([]);
  });
});
