// Antrenman kaydının kuralları: planlanan set, sıradaki hareket, set ekleme ve düzeltme.
// Ekranlar (views/workout.js, views/session.js) bunları kullanır.
import { today, longDate, num, parseNum, hoursMinutes, clock } from './util.js'
import { state, exercise, workoutFor, saveWorkout, lastBefore, history, records, volume, workSets, suggestion, workoutMinutes } from './state.js'
import { ask, render, show } from './ui.js'

// Her gün için seçili hareketin sırası (yoksa bitmemiş ilk hareket).
const active = {}
export const setActive = (date, i) => (active[date] = i)

export function setsSummary(sets, cardio) {
  if (cardio) return sets.map((s) => [s.minutes ? `${num(s.minutes)} dk` : '', s.km ? `${num(s.km)} km` : ''].filter(Boolean).join(' ')).join(' · ')
  // Aynı kilodaki ardışık setler birleşir: "60 kg × 12, 11, 10".
  const parts = []
  for (const s of sets) {
    const last = parts[parts.length - 1]
    const reps = `${s.reps || 0}${s.rpe ? ` @${num(s.rpe)}` : ''}`
    if (last && last.weight === s.weight) last.reps.push(reps)
    else parts.push({ weight: s.weight, reps: [reps] })
  }
  return parts.map((p) => `${p.weight ? `${num(p.weight)} kg × ` : ''}${p.reps.join(', ')}`).join(' · ')
}

export function summaryText(w) {
  const sets = w.items.reduce((n, it) => n + workSets(it.sets).length, 0)
  if (!sets) return ''
  const parts = []
  const min = workoutMinutes(w)
  if (min) parts.push(hoursMinutes(min))
  else if (w.start) parts.push(`başlangıç ${clock(w.start)}`)
  const vol = w.items.reduce((n, it) => n + volume(it.sets), 0)
  if (vol) parts.push(`${num(Math.round(vol))} kg`)
  parts.push(`${sets} set`)
  return parts.join(' · ')
}

// Planlanan set sayısı: son üç yapılışın ortancası; yarıda kesilen tek bir gün planı
// küçültmesin diye. Yalnızca bir kez yapıldıysa en az 3, hiç yapılmadıysa 3 (kardiyoda 1).
export function planned(date, it) {
  const ex = exercise(it.exerciseId)
  const base = ex.kind === 'cardio' ? 1 : 3
  const counts = history(ex.id)
    .filter((x) => x.date < date)
    .slice(-3)
    .map((x) => x.sets.length)
    .sort((a, b) => a - b)
  if (!counts.length) return base
  if (counts.length === 1) return Math.max(base, counts[0])
  return counts[Math.floor(counts.length / 2)]
}

export const finished = (date, it) => workSets(it.sets).length >= planned(date, it)
export const allFinished = (date, w) => w.items.every((it) => finished(date, it))

// Süperset grubu: birbirine bağlı ardışık hareketler.
function groupStart(items, i) {
  while (i > 0 && items[i - 1].linkNext) i--
  return i
}
function groupEnd(items, i) {
  while (i < items.length - 1 && items[i].linkNext) i++
  return i
}

export function activeIndex(date, w) {
  const n = w.items.length
  let i = active[date]
  if (i == null || i >= n) {
    i = w.items.findIndex((it) => !finished(date, it))
    if (i < 0) i = n - 1
  }
  return Math.max(0, i)
}

// i. harekete set eklendikten sonra sıradaki hareket; bitmemiş hareket kalmadıysa -1.
// Atlanan hareketler unutulmaz: listenin sonuna gelince baştan bitmemişlere dönülür.
function nextIndex(date, w, i) {
  const { items } = w
  const open = (k) => !finished(date, items[k])
  const start = groupStart(items, i)
  const end = groupEnd(items, i)
  for (let k = i + 1; k <= end; k++) if (open(k)) return k
  for (let k = start; k <= i; k++) if (open(k)) return k
  // Plandan fazla set yapılıyorsa hareketten çıkarılmaz.
  if (workSets(items[i].sets).length > planned(date, items[i])) return i
  for (let k = end + 1; k < items.length; k++) if (open(k)) return k
  for (let k = 0; k < start; k++) if (open(k)) return k
  return -1
}

// Sıradaki setin kutularına gelecek değerler: artırma önerisi varsa o; yoksa geçen
// seferin aynı sırasındaki set. Yapılmamış tekrar kaydolmasın diye hedef değil, gerçekten
// yapılmış sayılar gelir. Bugün kilo değiştirildiyse bugünkü son set izlenir.
export function prefill(date, it) {
  const ex = exercise(it.exerciseId)
  const work = workSets(it.sets)
  const prev = work[work.length - 1]
  const last = lastBefore(ex.id, date)
  const ref = last?.sets[work.length]
  if (prev) return ref && ex.kind !== 'cardio' && (ref.weight || 0) === (prev.weight || 0) ? { weight: prev.weight, reps: ref.reps } : prev
  const tip = suggestion(ex, date)
  if (tip?.increase) return { weight: tip.weight, reps: tip.reps }
  return last?.sets[0] || {}
}

// Set sonrası dinlenme: hareketin kendi süresi, yoksa genel ayar; ısınmada en çok 45 sn.
export function restFor(ex, warmup) {
  const sec = ex.restSeconds || state.data.settings.restSeconds
  return warmup ? Math.min(45, sec) : sec
}

// Seti kaydeder. Eksikse null; değilse { next, superset }: sıradaki hareket (-1: hepsi
// bitti) ve süpersetin içinde dinlenmeden mi geçildiği.
export function addSet(date, i, set) {
  const w = workoutFor(date)
  const it = w.items[i]
  const ex = exercise(it.exerciseId)
  if (ex.kind === 'cardio' ? !set.minutes && !set.km : !set.reps) {
    show(ex.kind === 'cardio' ? 'Süre ya da mesafe girin.' : 'Tekrar sayısını girin.', false)
    return null
  }
  const rec = records(ex.id, date)
  const bestToday = Math.max(0, ...workSets(it.sets).map((s) => s.weight || 0))
  it.sets.push(set)
  // Bugünün antrenmanında süre tutulur: ilk set başlangıç, son set bitiş.
  if (date === today()) {
    const now = new Date().toISOString()
    w.start ||= now
    w.end = now
  }
  saveWorkout(w)
  if (ex.kind === 'weight' && !set.warmup && rec.sessions && set.weight > rec.weight && set.weight > bestToday) {
    show(`Yeni rekor! ${ex.name}: ${num(set.weight)} kg`)
  }
  const next = set.warmup ? i : nextIndex(date, w, i)
  setActive(date, next < 0 ? i : next)
  return { next, superset: next > i && next <= groupEnd(w.items, i) }
}

// Kutudaki değer değişince kaydeder; ekran yeniden çizilmez (klavye kapanmasın diye).
export function editSet(date, i, j, key, raw) {
  const w = workoutFor(date)
  const s = w.items[i]?.sets[j]
  if (!s) return
  if (key === 'rpe') {
    const v = parseNum(raw)
    if (v) s.rpe = Math.min(10, Math.max(1, Math.round(v * 2) / 2))
    else delete s.rpe
  } else {
    s[key] = key === 'reps' ? Math.round(parseNum(raw)) : parseNum(raw)
  }
  saveWorkout(w)
  const summary = document.getElementById('day-summary')
  if (summary) summary.textContent = summaryText(w) || longDate(date)
}

export function toggleWarmup(date, i, j) {
  const w = workoutFor(date)
  const s = w.items[i]?.sets[j]
  if (!s) return
  if (s.warmup) delete s.warmup
  else s.warmup = true
  saveWorkout(w)
  render()
}

export async function removeSet(date, i, j) {
  const { exerciseId, sets } = workoutFor(date).items[i]
  const ex = exercise(exerciseId)
  if (!(await ask(`${ex.name}: ${setsSummary([sets[j]], ex.kind === 'cardio')} silinsin mi?`))) return
  const w = workoutFor(date)
  w.items[i].sets.splice(j, 1)
  saveWorkout(w)
  render()
}

export function toggleLink(date, i) {
  const w = workoutFor(date)
  if (w.items[i].linkNext) delete w.items[i].linkNext
  else w.items[i].linkNext = true
  saveWorkout(w)
  render()
}

// Hareketin yerini değiştirir. Taşınan iki hareketin süperset bağları çözülür (bağlar
// sıraya göre tutulduğu için yer değişince anlamsızlaşır).
export function moveItem(date, i, d) {
  const w = workoutFor(date)
  const j = i + d
  if (j < 0 || j >= w.items.length) return
  // Seçili hareket, sırası değişse de seçili kalır.
  if (active[date] === i) active[date] = j
  else if (active[date] === j) active[date] = i
  for (const k of [i - 1, i, j - 1, j]) if (w.items[k]) delete w.items[k].linkNext
  ;[w.items[i], w.items[j]] = [w.items[j], w.items[i]]
  saveWorkout(w)
  render()
}

export async function removeItem(date, i) {
  const it = workoutFor(date).items[i]
  if (it.sets.length && !(await ask(`"${exercise(it.exerciseId).name}" ve ${it.sets.length} seti bu antrenmandan çıkarılsın mı?`))) return
  const w = workoutFor(date)
  // Önceki hareket bu harekete bağlıysa, bu hareketin kendi bağı yoksa bağ çözülür.
  const prevItem = w.items[i - 1]
  if (prevItem?.linkNext && !w.items[i].linkNext) delete prevItem.linkNext
  w.items.splice(i, 1)
  delete active[date]
  saveWorkout(w)
  render()
}

export function addExercise(date, exId) {
  const w = workoutFor(date)
  let i = w.items.findIndex((it) => it.exerciseId === exId)
  if (i < 0) {
    w.items.push({ exerciseId: exId, sets: [] })
    i = w.items.length - 1
    saveWorkout(w)
  }
  return i
}

export function addTemplate(date, t) {
  const w = workoutFor(date)
  for (const id of t.exerciseIds) {
    const ex = exercise(id)
    if (ex && !ex.archived && !w.items.some((it) => it.exerciseId === id)) w.items.push({ exerciseId: id, sets: [] })
  }
  delete active[date]
  saveWorkout(w)
}
