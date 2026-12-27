import { describe, it, expect } from 'vitest'
import { groupOf, nextUnfinished, afterTick, planMeta } from './simple-flow.js'

const E = (done, sg, rid = 'k') => ({ rid, sg, sets: done.map(d => ({ done: d })) })

describe('simple workout flow', () => {
  it('finds a superset group within one routine', () => {
    const entries = [E([0], undefined), E([0], 'a'), E([0], 'a'), E([0], 'b')]
    expect(groupOf(entries, 1)).toEqual([1, 2])
    expect(groupOf(entries, 0)).toEqual([0])
    expect(groupOf(entries, 3)).toEqual([3])
  })
  it('stays on a single exercise until its sets are done, resting between sets', () => {
    const entries = [E([1, 0]), E([0])]
    expect(afterTick(entries, [{ rest: 45 }, { rest: 60 }], 0)).toEqual({ go: 0, rest: 45 })
    entries[0].sets[1].done = true
    expect(afterTick(entries, [{ rest: 45 }, { rest: 60 }], 0)).toEqual({ go: 1, rest: 45 })
  })
  it('alternates a superset pair, resting after each round', () => {
    const entries = [E([1, 0], 'a'), E([0, 0], 'a'), E([0])]
    const meta = [{ sgRest: 75 }, {}, { rest: 60 }]
    expect(afterTick(entries, meta, 0)).toEqual({ go: 1, rest: 0 })
    entries[1].sets[0].done = true
    expect(afterTick(entries, meta, 1)).toEqual({ go: 0, rest: 75 })
    entries[0].sets[1].done = true; entries[1].sets[1].done = true
    expect(afterTick(entries, meta, 1)).toEqual({ go: 2, rest: 75 })
  })
  it('reports the end of the session', () => {
    const entries = [E([1]), E([1])]
    expect(afterTick(entries, [{ rest: 30 }, { rest: 30 }], 1)).toEqual({ go: -1, rest: 0 })
    expect(nextUnfinished([E([0]), E([1])], 1)).toBe(0)
  })
  it('reads notes and rest from the routines in order', () => {
    const routines = [{ id: 'm', ex: [{ id: '1', note: 'a', restOff: true }, { id: '1', note: 'b', restSec: 30 }] },
      { id: 'k', ex: [{ id: '2', sg: 'a', sgRest: 75 }, { id: '3', sg: 'a' }] }]
    const entries = [{ id: '1', rid: 'm' }, { id: '1', rid: 'm' }, { id: '2', rid: 'k' }, { id: '3', rid: 'k' }]
    expect(planMeta(entries, routines)).toEqual([
      { note: 'a', rest: 0 }, { note: 'b', rest: 30 }, { note: '', rest: undefined, sgRest: 75 }, { note: '', rest: undefined },
    ])
  })
})
