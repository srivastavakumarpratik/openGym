// A phone-first workout screen for this fork (#/go): today's list, then one exercise per screen
// with its animation, and a tap on a set row to complete it. Superset pairs take turns on their
// own and the rest countdown starts by itself (lib/simple-flow.js). It runs the same openGym
// session as the full workout screen, so logs, finish and sync are unchanged.
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { todayISO, uid } from '../lib/format.js'
import { exOr } from '../lib/exercises.js'
import { exerciseNameFor } from '../lib/i18n.js'
import { beep, vibrate } from '../lib/sound.js'
import { buildCombinedEntries, deriveSessionName } from '../lib/session-merge.js'
import { afterTick, planMeta, nextUnfinished } from '../lib/simple-flow.js'
import { R, dayPlan, routineNamed, missingRoutines, planOutdated, refreshPlan, applyWeekSets, SHORT } from '../lib/my-plan.js'
import { finishWorkout } from '../sheets.jsx'
import Media from '../components/Media.jsx'
import Icon from '../components/Icon.jsx'
import './Simple.css'

const nameOf = id => SHORT[id] || exerciseNameFor(exOr(id))
const fmt = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
const doneCount = e => e.sets.filter(s => s.done).length

export default function Simple() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const A = S.active
  const plan = dayPlan(todayISO())
  const missing = missingRoutines(S.routines)
  const outdated = planOutdated(S.routines)
  useEffect(() => { if (outdated) update(s => { refreshPlan(s.routines) }) }, [outdated])
  const mobility = routineNamed(S.routines, R.mobility)
  const kb = plan.kb ? routineNamed(S.routines, plan.kb) : null
  const parts = [mobility, kb].filter(Boolean)

  const [rest, setRest] = useState(null) // { end, total }
  const [now, setNow] = useState(Date.now())
  const [adjust, setAdjust] = useState(false)
  const [list, setList] = useState(false)
  useEffect(() => {
    if (!rest) return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [rest])
  const restLeft = rest ? Math.max(0, Math.ceil((rest.end - now) / 1000)) : 0
  useEffect(() => {
    if (rest && restLeft === 0) { beep(S.sound, 880, 0.25); vibrate([60, 60, 60]); setRest(null) }
  }, [rest, restLeft])

  const meta = useMemo(() => A ? planMeta(A.entries, S.routines) : [], [A?.id, A?.entries?.length, S.routines])

  const start = () => {
    if (!parts.length) return
    const { entries, routineIds, routines } = buildCombinedEntries(S, parts.map(r => r.id))
    update(s => {
      s.active = { id: uid(), d: todayISO(), start: Date.now(), routineIds, name: deriveSessionName(routines.map(r => r.name)),
        bw: null, cur: 0, entries, workoutView: s.workoutView || 'cards' }
      if (kb) applyWeekSets(s.active, plan.week, kb.id)
    })
  }

  // ---- Before a session: today's list and one Start button ----
  if (!A) {
    const done = parts.length && (S.workouts || []).some(w => w?.d === todayISO() && parts.every(r => (w.routineIds || []).includes(r.id)))
    return <div className="sx">
      <header className="sx-top">
        <button className="sx-link" data-back="/home" onClick={() => nav('/home')}><Icon name="chevronLeft" /> Full app</button>
      </header>
      <h1 className="sx-h1">{plan.kb ? 'Mobility + kettlebell' : 'Mobility'}</h1>
      <p className="sx-sub">{plan.kb ? 'About 50 min · ' + plan.kb : 'About 20 min'}{plan.deload ? ' · lighter week' : ''}</p>
      {missing.length > 0 && <button className="sx-big ghost" onClick={() => update(s => { s.routines.push(...missingRoutines(s.routines)); s.gifSize = 'full' })}>Add my plan first</button>}
      {parts.map(r => <section key={r.id} className="sx-part">
        <div className="sx-label">{r.name === R.mobility ? 'Mobility' : r.name}</div>
        {r.ex.map((e, i) => <div key={i} className="sx-li"><span>{nameOf(e.id)}</span><span className="sx-dim">{(e.sets > 1 ? e.sets + ' × ' : '') + (e.repsMin && e.repsMin !== e.reps ? e.repsMin + '–' + e.reps : e.reps)}{e.weight ? ' · ' + e.weight + ' kg' : ''}</span></div>)}
      </section>)}
      <div className="sx-bar">
        {done ? <div className="sx-done"><Icon name="check" /> Done for today</div>
          : <button className="sx-big" disabled={!parts.length} onClick={start}>Start</button>}
      </div>
    </div>
  }

  // ---- During a session: one exercise per screen ----
  const entries = A.entries
  const idx = Math.min(Math.max(0, A.cur || 0), entries.length - 1)
  const e = entries[idx]
  const m = meta[idx] || {}
  const go = i => { setAdjust(false); update(s => { s.active.cur = i }); window.scrollTo(0, 0) }
  const totalSets = entries.reduce((n, x) => n + x.sets.length, 0)
  const setsDone = entries.reduce((n, x) => n + doneCount(x), 0)
  const allDone = setsDone === totalSets
  const routineName = (A.routineIds || []).length > 1 ? (S.routines.find(r => r.id === e.rid)?.name || '') : ''
  const partner = e.sg ? entries.find((x, i) => i !== idx && x.sg === e.sg && x.rid === e.rid && Math.abs(i - idx) <= 2) : null
  const kg = e.sets.some(s => s.w > 0)
  const step = 2

  // A session started before today's kettlebell routine was planned (or from the full app with
  // mobility only) gets it appended at the end.
  const kbMissing = !!kb && !(A.routineIds || []).includes(kb.id)
  const addKb = () => {
    const { entries: more } = buildCombinedEntries(S, [kb.id])
    update(s => {
      if (!s.active) return
      const from = s.active.entries.length
      s.active.entries.push(...more)
      s.active.routineIds = [...(s.active.routineIds || []), kb.id]
      s.active.name = deriveSessionName(s.active.routineIds.map(id => s.routines.find(x => x.id === id)?.name).filter(Boolean))
      applyWeekSets({ entries: s.active.entries.slice(from) }, plan.week, kb.id)
    })
  }

  const tick = k => {
    const wasDone = e.sets[k].done
    update(s => {
      const row = s.active.entries[idx].sets[k]
      row.done = !row.done
      if (row.done) row.at = Date.now()
    })
    if (wasDone) return
    beep(S.sound, 1040, 0.12); vibrate(30)
    const fresh = useStore.getState().S.active
    const next = afterTick(fresh.entries, meta, idx)
    if (next.rest > 0) setRest({ end: Date.now() + next.rest * 1000, total: next.rest })
    if (next.go !== idx && next.go !== -1) setTimeout(() => go(next.go), 450)
  }
  const change = (k, field, d) => update(s => {
    const sets = s.active.entries[idx].sets
    const v = Math.max(0, Math.round(((sets[k][field] || 0) + d) * 10) / 10)
    for (let j = k; j < sets.length; j++) if (j === k || !sets[j].done) sets[j][field] = v
  })

  return <div className="sx">
    <header className="sx-top">
      <button className="sx-link" data-back="/home" onClick={() => nav('/home')}><Icon name="chevronLeft" /> Full app</button>
      <button className="sx-link" onClick={() => setList(true)}>{idx + 1} / {entries.length} <Icon name="list" /></button>
    </header>
    <div className="sx-progress"><i style={{ width: (setsDone / totalSets * 100) + '%' }} /></div>
    {kbMissing && <button className="sx-big ghost sx-add" onClick={addKb}>Add today’s kettlebell ({kb.name})</button>}

    <div className="sx-media"><Media ex={exOr(e.id)} key={e.id + idx} /></div>
    {routineName && <div className="sx-label">{routineName === R.mobility ? 'Mobility' : routineName}</div>}
    <h1 className="sx-h1">{nameOf(e.id)}</h1>
    {m.note && <p className="sx-note">{m.note}</p>}
    {partner && <p className="sx-pair">Paired with {nameOf(partner.id)}. It switches after each set.</p>}

    <div className="sx-sets">
      {e.sets.map((s, k) => <div key={k} className={'sx-set' + (s.done ? ' on' : '')}>
        <button className="sx-tap" onClick={() => tick(k)} aria-pressed={!!s.done}>
          <span className="sx-n">{k + 1}</span>
          <span className="sx-what">{s.r ?? ''} reps{kg ? ' · ' + (s.w || 0) + ' kg' : ''}</span>
          <span className="sx-check">{s.done ? <Icon name="check" /> : null}</span>
        </button>
        {adjust && <div className="sx-adj">
          <span>Reps</span><button onClick={() => change(k, 'r', -1)}>−</button><b>{s.r ?? 0}</b><button onClick={() => change(k, 'r', 1)}>+</button>
          {kg && <><span>kg</span><button onClick={() => change(k, 'w', -step)}>−</button><b>{s.w || 0}</b><button onClick={() => change(k, 'w', step)}>+</button></>}
        </div>}
      </div>)}
    </div>
    <button className="sx-link sx-adjbtn" onClick={() => setAdjust(a => !a)}>{adjust ? 'Done adjusting' : 'Change reps or weight'}</button>

    <div className="sx-bar">
      {rest && <button className="sx-rest" onClick={() => setRest(null)}>
        <span>Rest</span><b>{fmt(restLeft)}</b><span className="sx-dim">Tap to skip</span>
        <i style={{ width: (restLeft / rest.total * 100) + '%' }} />
      </button>}
      <div className="sx-nav">
        <button className="sx-big ghost" disabled={idx === 0} onClick={() => go(idx - 1)}><Icon name="chevronLeft" /></button>
        {allDone || idx === entries.length - 1
          ? <button className="sx-big" onClick={finishWorkout}>Finish</button>
          : <button className="sx-big" onClick={() => go(idx + 1)}>Next</button>}
      </div>
    </div>

    {list && <div className="sx-sheet" onClick={() => setList(false)}>
      <div className="sx-sheet-in" onClick={ev => ev.stopPropagation()}>
        <div className="sx-row-head"><b>Today</b><button className="sx-link" onClick={() => setList(false)}>Close</button></div>
        {entries.map((x, i) => <button key={i} className={'sx-li sx-jump' + (i === idx ? ' cur' : '')} onClick={() => { setList(false); go(i) }}>
          <span>{nameOf(x.id)}</span>
          <span className="sx-dim">{doneCount(x) === x.sets.length ? <Icon name="check" /> : doneCount(x) + '/' + x.sets.length}</span>
        </button>)}
        {!allDone && <button className="sx-link" style={{ marginTop: 10 }} onClick={() => { setList(false); go(Math.max(0, nextUnfinished(entries, -1))) }}>Go to the next unfinished set</button>}
      </div>
    </div>}
  </div>
}
