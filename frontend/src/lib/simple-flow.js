// Where the simple workout screen (views/Simple.jsx, this fork only) goes after a set is ticked,
// and how long to rest first. One exercise shows at a time; exercises that share a superset group
// (`sg`) take turns set by set, with the rest after the last one of each round.
//
// `entries` are the active session's entries ({ sg, rid, sets: [{ done }] }); `meta[i]` holds the
// plan's rest for entry i: { rest } seconds after a set, or { sgRest } for its superset round.

const undone = e => (e?.sets || []).some(s => s && !s.done)

/** Indices of the superset group entry `idx` belongs to (just [idx] when it has none). */
export function groupOf(entries, idx) {
  const e = entries[idx]
  if (!e?.sg) return [idx]
  let a = idx, b = idx
  while (a > 0 && entries[a - 1]?.sg === e.sg && entries[a - 1]?.rid === e.rid) a--
  while (b < entries.length - 1 && entries[b + 1]?.sg === e.sg && entries[b + 1]?.rid === e.rid) b++
  return Array.from({ length: b - a + 1 }, (_, k) => a + k)
}

/** The first entry after `after` with a set left, wrapping round to the start; -1 when all are done. */
export function nextUnfinished(entries, after) {
  for (let k = after + 1; k < entries.length; k++) if (undone(entries[k])) return k
  for (let k = 0; k <= Math.min(after, entries.length - 1); k++) if (undone(entries[k])) return k
  return -1
}

const groupRest = (meta, group) => {
  for (const i of group) if (meta[i]?.sgRest != null) return meta[i].sgRest
  return 60
}

/** After a set of entry `idx` was ticked: { go: entry index (-1 when the session is done), rest: seconds }. */
export function afterTick(entries, meta, idx) {
  const group = groupOf(entries, idx)
  if (group.length === 1) {
    const rest = meta[idx]?.rest ?? 0
    if (undone(entries[idx])) return { go: idx, rest }
    const go = nextUnfinished(entries, idx)
    return { go, rest: go === -1 ? 0 : rest }
  }
  const pos = group.indexOf(idx)
  for (const i of group.slice(pos + 1)) if (undone(entries[i])) return { go: i, rest: 0 }
  const rest = groupRest(meta, group)
  for (const i of group) if (undone(entries[i])) return { go: i, rest }
  const go = nextUnfinished(entries, group[group.length - 1])
  return { go, rest: go === -1 ? 0 : rest }
}

/** Per-entry note and rest, read from the routines the session came from (matched in order). */
export function planMeta(entries, routines) {
  const seen = {}
  return entries.map(e => {
    const r = (routines || []).find(r => r.id === e.rid)
    const n = seen[e.rid] = (seen[e.rid] ?? -1) + 1
    const cfg = r?.ex?.[n]
    if (!cfg || cfg.id !== e.id) return { note: '', rest: 60 }
    return {
      note: cfg.note || '',
      rest: cfg.restOff ? 0 : cfg.restSec ?? (cfg.sg ? undefined : 60),
      ...(cfg.sgRest != null ? { sgRest: cfg.sgRest } : {}),
    }
  })
}
