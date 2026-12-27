import { describe, it, expect } from 'vitest'
import { weekOf, isDeload, setsFor, dayPlan, applyWeekSets, missingRoutines, PLAN_ROUTINES, refreshPlan, planOutdated, MOBILITY_V, R } from './my-plan.js'

describe('my plan', () => {
  it('numbers the weeks from Monday 28 December 2026', () => {
    expect(weekOf('2026-12-27')).toBe(0)
    expect(weekOf('2026-12-28')).toBe(1)
    expect(weekOf('2027-01-03')).toBe(1)
    expect(weekOf('2027-01-04')).toBe(2)
    expect(weekOf('2027-01-18')).toBe(4)
    expect(isDeload(4)).toBe(true)
    expect(isDeload(8)).toBe(true)
    expect(isDeload(5)).toBe(false)
  })
  it('keeps full sets except on a deload week, where it halves them', () => {
    expect(setsFor(5, 1)).toBe(5)
    expect(setsFor(3, 2)).toBe(3)
    expect(setsFor(5, 4)).toBe(3)
    expect(setsFor(2, 8)).toBe(1)
  })
  it('alternates push and pull Monday to Saturday and keeps Sunday to mobility', () => {
    expect(dayPlan('2026-12-28').kb).toBe(R.push)
    expect(dayPlan('2026-12-29').kb).toBe(R.pull)
    expect(dayPlan('2026-12-30').kb).toBe(R.push)
    expect(dayPlan('2027-01-02').kb).toBe(R.pull)
    expect(dayPlan('2027-01-03').kb).toBeNull()
    expect(dayPlan('2026-12-27').kb).toBe(R.pull)
    expect(dayPlan('2026-12-20').kb).toBeNull()
  })
  it('trims only the kettlebell entries on a deload, keeping warm-ups', () => {
    const active = { entries: [
      { rid: 'm', target: { sets: 2 }, sets: [{}, {}] },
      { rid: 'k', target: { sets: 4 }, sets: [{ phase: 'warmup' }, {}, {}, {}, {}] },
    ] }
    applyWeekSets(active, 4, 'k')
    expect(active.entries[0].sets.length).toBe(2)
    expect(active.entries[1].sets.length).toBe(3)
    expect(active.entries[1].target.sets).toBe(2)
  })
  it('adds only the routines that are missing', () => {
    expect(missingRoutines([]).length).toBe(PLAN_ROUTINES.length)
    expect(missingRoutines([{ name: R.push }]).map(r => r.name)).not.toContain(R.push)
  })
  it('swaps an older morning mobility routine for version 3, keeping its id', () => {
    const routines = [{ id: 'm1', name: 'Morning mobility', planV: 2, ex: [{ id: '11572' }] }, { id: 'u1', name: 'Upper', ex: [{ id: '0652' }] }]
    expect(planOutdated(routines)).toBe(true)
    expect(refreshPlan(routines)).toBe(true)
    expect(routines[0].id).toBe('m1')
    expect(routines[0].planV).toBe(MOBILITY_V)
    const ids = routines[0].ex.map(e => e.id)
    expect(ids.length).toBe(13)
    expect(ids.slice(0, 8)).toEqual(['4580', '3149', '4601', '2941', '0688', '4633', '4555', '1053'])
    expect(ids).toContain('7622')
    expect(ids).toContain('0276')
    expect(routines[1].ex).toEqual([{ id: '0652' }])
    expect(refreshPlan(routines)).toBe(false)
    expect(refreshPlan([])).toBe(false)
  })
  it('updates synced kettlebell routines to the current weights', () => {
    const routines = [{ id: 'k1', name: R.push, ex: [{ id: '0549', weight: 0 }] }]
    expect(refreshPlan(routines)).toBe(true)
    expect(routines[0].id).toBe('k1')
    expect(routines[0].ex.find(e => e.id === '0549').weight).toBe(16)
    expect(refreshPlan(routines)).toBe(false)
  })
  it('uses only exercises that exist in the catalogue', async () => {
    const { EXDB } = await import('./exercises-data.js')
    const have = new Set(EXDB.map(e => e.id))
    for (const r of PLAN_ROUTINES) for (const e of r.ex) expect(have.has(e.id)).toBe(true)
  })
})
