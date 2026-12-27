// Pratik's home plan (this fork only), from Monday 28 December 2026: one morning block a day.
// Mobility first (about 20 min), then a kettlebell session (about 30 min) with one kettlebell,
// body weight and a pull-up bar. Push day Mon/Wed/Fri, pull day Tue/Thu/Sat, Sunday mobility only.
// No runs and no evening sessions for now.
//
// Routines are found by name, so they stay ordinary openGym routines that sync, edit and log like
// any other. Pure helpers only: the Today screen (views/Today.jsx) reads them.
import { uid } from './format.js'
import { isWarmupRow } from './workout-model.js'

export const START = '2026-12-28'

// Short names for the Today screen; the workout screen keeps the catalogue's names.
export const SHORT = {
  '4580': 'Cat–cow', '3149': 'Chin tucks', '4601': 'Open book', '2941': 'Wall slides', '0688': 'Scapular pull-ups',
  '4633': 'World’s greatest stretch', '4555': '90/90 hip switches', '1053': 'Half-kneeling hip flexor stretch',
  '7622': 'Lying band hamstring stretch', '2936': 'Knee-to-wall ankle rocks', '1686': 'Deep squat with reach',
  '0276': 'Dead bug', '3013': 'Glute bridge',
  '0549': 'Kettlebell swing', '0534': 'Goblet squat', '2934': 'Half-kneeling one-arm press', '0662': 'Push-up',
  '1298': 'One-arm floor press', '5860': 'Overhead triceps extension', '5099': 'One-arm farmer’s carry',
  '0652': 'Pull-up', '0541': 'One-arm row', '4523': 'Single-leg deadlift', '4538': 'Kettlebell pullover',
  '5857': 'Kettlebell curl', '9819': 'Hanging knee raise',
}

export const R = {
  mobility: 'Morning mobility',
  push: 'Kettlebell A: push',
  pull: 'Kettlebell B: pull',
}

const dayNum = iso => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000)
const weekdayOf = iso => new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10))).getUTCDay()

/** Training week of a date: 0 before Monday 28 December 2026, then 1, 2, 3 … */
export const weekOf = iso => {
  const d = dayNum(iso) - dayNum(START)
  return d < 0 ? 0 : Math.floor(d / 7) + 1
}
export const isDeload = week => week > 0 && week % 4 === 0

/** Working sets for an exercise the plan writes as `base` sets: half on a deload week. */
export const setsFor = (base, week) => isDeload(week) ? Math.max(1, Math.ceil(base / 2)) : base

/** What a date holds: mobility every day, and the kettlebell routine name or null (Sunday). */
export function dayPlan(iso) {
  const week = weekOf(iso)
  const kb = { 1: R.push, 2: R.pull, 3: R.push, 4: R.pull, 5: R.push, 6: R.pull }[weekdayOf(iso)] || null
  return { iso, week, deload: isDeload(week), kb }
}

// [catalogue id, sets, reps or [min, max], extra]  extra: { w, sg, sgRest, rest, note, prog }
const ex = (id, sets, reps, extra = {}) => {
  const o = { id, sets, weight: extra.w ?? 0 }
  if (Array.isArray(reps)) { o.repsMin = reps[0]; o.reps = reps[1] } else o.reps = reps
  if (extra.sg) { o.sg = extra.sg; if (extra.sgRest) o.sgRest = extra.sgRest }
  if (extra.rest != null) { if (extra.rest > 0) o.restSec = extra.rest; else o.restOff = true }
  if (extra.note) o.note = extra.note
  if (extra.prog) o.prog = extra.prog
  return o
}

// Morning mobility, version 3 (27 December 2026): the 11 moves of version 1 (1 November), plus
// the two version 2 moves that cover what version 1 did not: the band hamstring stretch (version 1
// had nothing for the hamstrings) and the dead bug (core control against the forward pelvic tilt).
// Bump MOBILITY_V when the list changes so refreshPlan swaps the synced copy.
export const MOBILITY_V = 3
const MOBILITY = [
  ex('4580', 1, 10, { rest: 0, note: '10 slow reps. Round the back up, then let the chest sink' }),
  ex('3149', 1, 10, { rest: 0, note: 'Back against a wall. Pull the chin straight back, hold 2 breaths. 10 reps' }),
  ex('4601', 1, 8, { rest: 0, note: 'Lie on your side, knees bent. Open the top arm across like a book. 8 per side' }),
  ex('2941', 1, 10, { rest: 0, note: 'Back, head and forearms on the wall. Slide up and down slowly. 10 reps' }),
  ex('0688', 2, 8, { rest: 30, note: 'Hang with straight arms, pull the shoulder blades down without bending the elbows. 2 × 8' }),
  ex('4633', 1, 5, { rest: 0, note: '5 per side' }),
  ex('4555', 1, 8, { rest: 0, note: 'Sit with both knees bent to one side, switch to the other side. 8 per side' }),
  ex('1053', 1, 2, { rest: 0, note: 'Tuck the tailbone and squeeze the back-leg glute. Feel it at the front of the hip. 5 breaths per side' }),
  ex('7622', 1, 2, { rest: 0, note: 'Added for the hamstrings. Lie down, band around one foot, leg straight up. Hold 30 s, push the foot into the band gently for 5 s, relax and pull a little closer. Twice per side' }),
  ex('2936', 1, 10, { rest: 0, note: 'Foot a hand away from the wall, push the knee to the wall, heel down. 10 per side' }),
  ex('1686', 1, 5, { rest: 0, note: 'Sit in a deep squat, reach one arm up and turn. 5 per side' }),
  ex('0276', 1, 6, { rest: 0, note: 'Added for the hips. Low back stays pressed into the mat. Breathe out as the arm and leg go down. 6 per side, slow' }),
  ex('3013', 1, 12, { rest: 0, note: '12 reps, 2 s squeeze at the top' }),
]

// Kettlebell sessions. One bell, so a set gets harder by reps, not by weight: when every set
// reaches the top of the range, slow the lowering to 3 s, then move to a heavier bell. Set the
// weight to your bell on the first session; it is saved from then on.
const PUSH = [
  ex('0549', 5, 10, { rest: 45, note: 'Hips throw the bell, arms just hold on. Stand tall at the top. Swings feel off: 10 deadlifts instead' }),
  ex('0534', 3, [8, 12], { rest: 60, note: 'Bell at the chest, sit down between the heels, heels stay down' }),
  ex('2934', 3, [6, 8], { sg: 'a', sgRest: 60, note: 'Per arm. Kneel on the same side as the bell, squeeze that glute, no leaning back' }),
  ex('0662', 3, [8, 15], { sg: 'a', note: 'Stop 2 reps before you could not do another. Body in one straight line' }),
  ex('1298', 3, [8, 12], { sg: 'b', sgRest: 60, note: 'Per arm. Lying on the floor, press straight up, elbow touches the floor at the bottom' }),
  ex('5860', 2, [10, 12], { sg: 'b', note: 'Hold the bell by the horns behind your head, elbows point up. Ribs down' }),
  ex('5099', 2, 2, { rest: 30, note: '30 s per hand. Walk tall, do not lean toward the bell' }),
]
const PULL = [
  ex('0549', 5, 10, { rest: 45, note: 'Same as the push day. Swings feel off: 10 deadlifts instead' }),
  ex('0652', 4, [3, 8], { sg: 'a', sgRest: 75, note: 'Each set: your max minus 1. Under 3 reps: jump up and lower slowly for 5 s, 3 times' }),
  ex('0541', 3, [8, 12], { sg: 'a', note: 'Per arm. Free hand on the front thigh, pull the elbow back to the hip' }),
  ex('4523', 3, [6, 8], { rest: 60, note: 'Per leg. Bell in the hand opposite the standing leg. Wobbly: keep the back toes on the floor' }),
  ex('4538', 2, [10, 12], { sg: 'b', sgRest: 60, note: 'Lie down, knees bent. Bell over the chest, lower it behind the head with bent elbows, low back stays down' }),
  ex('5857', 2, [10, 12], { sg: 'b', note: 'Elbows stay at your sides, no swinging' }),
  ex('9819', 3, [8, 12], { rest: 45, note: 'No swinging, knees up to hip height, lower slowly' }),
]

export const PLAN_ROUTINES = [
  { name: R.mobility, emoji: 'figureStrength', ex: MOBILITY, excludeFromProgression: true, planV: MOBILITY_V },
  { name: R.push, emoji: 'barbell', ex: PUSH, prog: 'off' },
  { name: R.pull, emoji: 'barbell', ex: PULL, prog: 'off' },
]

/** Fresh copies of the plan's routines that are missing from `routines` (matched by name). */
export function missingRoutines(routines) {
  const have = new Set((routines || []).map(r => r.name))
  return PLAN_ROUTINES.filter(r => !have.has(r.name)).map(r => ({ ...JSON.parse(JSON.stringify(r)), id: uid() }))
}

/** Whether the synced morning mobility routine is an older version of the plan's. */
export const mobilityOutdated = routines => {
  const r = (routines || []).find(r => r.name === R.mobility)
  return !!r && (r.planV || 1) < MOBILITY_V
}

/** Swaps an outdated morning mobility routine's moves for the current ones, keeping its id so its
 *  history stays linked. Mutates `routines`; returns whether anything changed. */
export function refreshPlan(routines) {
  if (!mobilityOutdated(routines)) return false
  const r = routines.find(r => r.name === R.mobility)
  const fresh = PLAN_ROUTINES.find(p => p.name === R.mobility)
  r.ex = JSON.parse(JSON.stringify(fresh.ex))
  r.planV = MOBILITY_V
  return true
}

export const routineNamed = (routines, name) => (routines || []).find(r => r.name === name) || null

/** Trims a just-started session to the week's sets (deload: half), touching only the entries
 *  that came from routine `rid` (all of them when `rid` is not given). Mutates `active`. */
export function applyWeekSets(active, week, rid) {
  if (!active || !Array.isArray(active.entries)) return
  for (const e of active.entries) {
    if (rid && e.rid !== rid) continue
    if (!Array.isArray(e.sets) || e.target?.mode === 'cardio' || e.target?.min != null) continue
    const base = e.target?.sets || e.sets.filter(s => !isWarmupRow(s)).length
    const keep = setsFor(base, week)
    let working = 0
    e.sets = e.sets.filter(s => isWarmupRow(s) ? true : ++working <= keep)
    if (e.target) e.target.sets = keep
  }
}
