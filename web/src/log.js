// Antrenman kaydının kuralları: planlanan set, sıradaki hareket, set ekleme ve düzeltme.
// Ekranlar (views/workout.js, views/session.js) bunları kullanır.
import { longDate, num, parseNum, hoursMinutes, clock, minutesText } from './util.js'
import { state, exercise, workoutFor, saveWorkout, lastBefore, history, records, workSets, suggestion, workoutMinutes, isBodyweight, isTimed, currentDay, breakMinutes, currentSets, isAssisted, itemVolume } from './state.js'
import { ask, render, show } from './ui.js'

// Her gün için seçili hareketin sırası (yoksa bitmemiş ilk hareket).
const active = {}
export const setActive = (date, i) => (active[date] = i)

export function setsSummary(sets, cardio) {
  if (cardio) return sets.map((s) => [s.minutes ? minutesText(s.minutes) : '', s.km ? `${num(s.km)} km` : ''].filter(Boolean).join(' ')).join(' · ')
  // Aynı kilodaki ardışık setler birleşir: "60 kg × 12, 11, 10".
  const parts = []
  for (const s of sets) {
    const last = parts[parts.length - 1]
    const reps = `${s.reps || 0}${s.rpe ? ` @${num(s.rpe)}` : ''}`
    if (last && last.weight === (s.weight || 0) && last.warmup === !!s.warmup) last.reps.push(reps)
    else parts.push({ weight: s.weight || 0, warmup: !!s.warmup, reps: [reps] })
  }
  return parts.map((p) => (p.warmup ? 'Isınma ' : '') + (p.weight ? `${num(p.weight)} kg × ${p.reps.join(', ')}` : `${p.reps.join(', ')} tekrar`)).join(' · ')
}

export function summaryText(w) {
  const sets = w.items.reduce((n, it) => n + workSets(it.sets).length, 0)
  if (!sets) return ''
  const parts = []
  const min = workoutMinutes(w)
  if (min) parts.push(hoursMinutes(min))
  else if (w.start) parts.push(`başlangıç ${clock(w.start)}`)
  const vol = w.items.reduce((n, it) => n + itemVolume(it), 0)
  if (vol) parts.push(`${num(Math.round(vol))} kg`)
  parts.push(`${sets} set`)
  return parts.join(' · ')
}

// Planlanan set sayısı: programda ya da antrenmanda yazılan; yoksa son üç yapılışın ortancası; yarıda kesilen tek bir gün planı
// küçültmesin diye. Yalnızca bir kez yapıldıysa en az 3, hiç yapılmadıysa 3 (kardiyoda 1).
export function planned(date, it) {
  if (it.closed) return Math.max(1, workSets(it.sets).length)
  if (it.target) return it.target
  const ex = exercise(it.exerciseId)
  const base = ex.kind === 'cardio' && !isTimed(ex) ? 1 : 3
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
// yapılmış sayılar gelir. Bugün geçen seferden bir fazla yapılıyorsa sonraki setler de öyle
// gelir (her sette yeniden düzeltilmesin). Kilo değiştirildiyse bugünkü son set izlenir.
export function prefill(date, it) {
  const ex = exercise(it.exerciseId)
  const work = workSets(currentSets(it))
  // Aynı gün ikinci kez yapılıyorsa ilk set, önceki antrenmanın ilk seti gibi gelir.
  if (!work.length && it.splits?.length && workSets(it.sets).length) return workSets(it.sets)[0]
  const prev = work[work.length - 1]
  const last = lastBefore(ex.id, date)
  const ref = last?.sets[work.length]
  if (prev) {
    const before = last?.sets[work.length - 1]
    const same = (s) => s && (s.weight || 0) === (prev.weight || 0)
    if (ex.kind === 'cardio' || !same(ref)) return prev
    const diff = same(before) ? prev.reps - before.reps : 0
    return { weight: prev.weight, reps: Math.max(1, ref.reps + diff) }
  }
  const tip = suggestion(ex, date)
  if (tip?.increase || tip?.lighter) return { weight: tip.weight, reps: tip.reps }
  return last?.sets[0] || {}
}

// Set sonrası dinlenme: hareketin kendi süresi, yoksa genel ayar; ısınmada en çok 45 sn.
export function restFor(ex, warmup) {
  const sec = ex.restSeconds || state.data.settings.restSeconds
  return warmup ? Math.min(45, sec) : sec
}

// Yazım hatasını yakalar (30 yerine 300): alışılmadık değerde sorulacak soru, yoksa ''.
// others: bugünkü diğer setler.
export function oddSet(date, ex, set, others = []) {
  if (ex.kind === 'cardio') return ''
  if (set.reps > 50) return `${set.reps} tekrar doğru mu?`
  if (isAssisted(ex)) return set.weight > 150 ? `${num(set.weight)} kg yardım doğru mu?` : ''
  const best = Math.max(records(ex.id, date).weight, ...workSets(others).map((s) => s.weight || 0))
  const kg = set.weight || 0
  if (!kg && !isBodyweight(ex) && set.reps) return 'Kilo girmedin. Kilosuz mu yaptın?'
  if (best ? kg > best * 1.6 && kg > best + 20 : kg > (isBodyweight(ex) || !ex.compound ? 100 : 180)) {
    return `${num(kg)} kg doğru mu?${best ? ` Bu harekette en çok ${num(best)} kg kaldırmıştın.` : ''}`
  }
  return ''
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
  const assisted = isAssisted(ex)
  const harder = (a, b) => (assisted ? a < b : a > b)
  const today = workSets(it.sets).map((s) => s.weight || 0)
  it.sets.push(set)
  delete w.done
  // Bugünün antrenmanında süre tutulur: ilk set başlangıç, son set bitiş.
  if (date === currentDay()) {
    const now = new Date().toISOString()
    w.start ||= now
    const gap = breakMinutes(w)
    if (gap) w.pause = (w.pause || 0) + gap
    w.end = now
  }
  saveWorkout(w)
  if (ex.kind === 'weight' && !set.warmup && rec.sessions && harder(set.weight || 0, rec.weight) && today.every((kg) => harder(set.weight || 0, kg))) {
    show(`Yeni rekor! ${ex.name}: ${num(set.weight)} kg${assisted ? ' yardım' : ''}`)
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
  const it = w.items[i]
  it.sets.splice(j, 1)
  if (it.splits) it.splits = it.splits.map((k) => (k > j ? k - 1 : k))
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
    delete w.done
    i = w.items.length - 1
    saveWorkout(w)
  }
  return i
}

export function addTemplate(date, t) {
  const w = workoutFor(date)
  // Bitirilmiş antrenmandan sonra ikinci program: öncekinden kalan yarım işler sıraya girmez.
  const second = w.done
  if (second) {
    w.items = w.items.filter((it) => it.sets.length)
    for (const it of w.items) if (!finished(date, it)) it.closed = true
    if (w.templateId) w.earlierIds = [...(w.earlierIds || []), w.templateId].slice(-10)
    w.templateId = t.id
  }
  w.templateId ||= t.id
  delete w.done
  for (const id of t.exerciseIds) {
    const ex = exercise(id)
    const same = w.items.find((it) => it.exerciseId === id)
    // Hareket iki programda da varsa ikinci programın setleri üstüne eklenir.
    if (same && second) {
      delete same.closed
      same.splits = [...(same.splits || []), same.sets.length]
      same.target = Math.min(20, workSets(same.sets).length + (t.sets?.[id] || planned(date, { exerciseId: id, sets: [] })))
    }
    if (ex && !ex.archived && !same) w.items.push(t.sets?.[id] ? { exerciseId: id, sets: [], target: t.sets[id] } : { exerciseId: id, sets: [] })
  }
  delete active[date]
  saveWorkout(w)
}

// Hareketi başka bir hareketle değiştirir. Seti varsa eskisi yaptığı kadarıyla bitmiş
// sayılır, yenisi hemen arkasına gelir.
export function swapItem(date, i, exId) {
  const w = workoutFor(date)
  const it = w.items[i]
  let k = w.items.findIndex((x) => x.exerciseId === exId)
  if (k < 0) {
    const fresh = { exerciseId: exId, sets: [] }
    if (it.linkNext) fresh.linkNext = true
    if (it.target) fresh.target = Math.max(1, it.target - workSets(it.sets).length)
    if (it.sets.length) {
      it.closed = true
      delete it.linkNext
      // Süpersetin önceki halkası yenisine bağlansın diye biten hareket gruptan önce durur.
      let at = i
      while (at > 0 && w.items[at - 1].linkNext) at--
      w.items.splice(i, 1)
      w.items.splice(at, 0, it)
      w.items.splice(i + 1, 0, fresh)
      k = i + 1
    } else {
      w.items[i] = fresh
      k = i
    }
  }
  delete w.done
  setActive(date, k)
  saveWorkout(w)
  return k
}

// Günün bütün hareketlerini kaldırır (yanlış program seçildiyse). Set varsa sorar.
export async function clearDay(date) {
  const sets = workoutFor(date).items.reduce((n, it) => n + it.sets.length, 0)
  if (sets && !(await ask(`Bu antrenman ve ${sets} seti silinsin mi? Geri alınamaz.`))) return false
  delete active[date]
  saveWorkout({ date, items: [], note: '' })
  return true
}

export function finishWorkout(date) {
  const w = workoutFor(date)
  if (!w.items.some((it) => it.sets.length) || w.done) return
  w.done = true
  saveWorkout(w)
}

// Hareketin bugünkü set sayısını değiştirir (yapılandan az olamaz).
export function setTarget(date, i, n) {
  const w = workoutFor(date)
  const it = w.items[i]
  it.target = Math.min(20, Math.max(1, workSets(it.sets).length, n))
  delete it.closed
  if (!finished(date, it)) delete w.done
  saveWorkout(w)
}

// Sıradaki sette denenecek tekrar: geçen seferin aynı setinden bir fazla (üst sınıra kadar).
export function goalReps(date, it) {
  const ex = exercise(it.exerciseId)
  if (it.splits?.length && !workSets(currentSets(it)).length) return 0
  const tip = suggestion(ex, date)
  const ref = lastBefore(ex.id, date)?.sets[workSets(currentSets(it)).length]
  const p = prefill(date, it)
  if (!tip?.goal || !ref || (ref.weight || 0) !== (p.weight || 0)) return 0
  const goal = Math.min(tip.goal, ref.reps + 1)
  return p.reps < goal ? goal : 0
}
