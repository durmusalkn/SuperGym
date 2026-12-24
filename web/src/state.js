// Uygulamanın verisi ve Go sunucusuyla konuşma.
import { isBodyweightName } from './howto.js'

// Go sunucusunun her açılışta ürettiği anahtar, sayfa adresinde (?t=...) gelir.
const token = new URLSearchParams(location.search).get('t') || ''

export const state = {
  data: null, // sunucudaki verilerin tamamı (core.Data)
}

export async function api(path, options = {}) {
  // Tarayıcıdaki deneme sürümünde sunucu yoktur; istek sayfanın içindeki Go koduna gider.
  const send = import.meta.env.MODE === 'deneme' ? (await import('./deneme.js')).request : fetch
  const res = await send(path, {
    ...options,
    headers: { ...options.headers, 'X-SuperGym-Token': token },
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.error || 'Bir hata oluştu')
  return body
}

// Değişiklikler sırayla gönderilir (art arda yapılan düzenlemeler karışmasın diye).
// Her değişiklik güncel verileri döner; yalnızca sıradaki son cevap ekrandaki veriyi
// değiştirir, böylece henüz gönderilmemiş yerel değişiklikler ezilmez.
let queue = Promise.resolve()
let pending = 0
let onError = () => {}

export function setErrorHandler(fn) {
  onError = fn
}

export function mutate(method, path, body) {
  pending++
  const run = queue.then(() =>
    api(path, {
      method,
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    }),
  )
  queue = run.catch(() => {})
  return run.then(
    (data) => {
      if (--pending === 0) state.data = data
      return data
    },
    (err) => {
      pending--
      onError(err)
      throw err
    },
  )
}

export async function reload() {
  state.data = await api('/api/data')
}

// --- Veriden türetilen bilgiler ---

export const exercise = (id) => state.data.exercises.find((e) => e.id === id)
export const activeExercises = () => state.data.exercises.filter((e) => !e.archived)
export const findWorkout = (date) => state.data.workouts.find((w) => w.date === date)

// O günün antrenmanı; yoksa boş bir tane (henüz kaydedilmemiş).
export function workoutFor(date) {
  return findWorkout(date) || { date, items: [], note: '' }
}

// Antrenmanı yerelde günceller ve sunucuya gönderir. Hareketi kalmayan gün silinir.
export function saveWorkout(w) {
  const list = state.data.workouts.filter((x) => x.date !== w.date)
  if (w.items.length || w.note) {
    list.push(w)
    list.sort((a, b) => a.date.localeCompare(b.date))
  }
  state.data.workouts = list
  return mutate('PUT', `/api/workouts/${w.date}`, { items: w.items, note: w.note || '', start: w.start || '', end: w.end || '', done: !!w.done, templateId: w.templateId || '' })
}

export const hasSets = (w) => w.items.some((it) => it.sets.length > 0)

// Antrenman süresi (dakika): ilk setten son sete. Saat kaydı yoksa 0.
export function workoutMinutes(w) {
  if (!w.start || !w.end) return 0
  return Math.max(0, Math.round((new Date(w.end) - new Date(w.start)) / 60000))
}

// Antrenmana gidilen günler (en az bir set girilmiş).
export const attendedDates = () => new Set(state.data.workouts.filter(hasSets).map((w) => w.date))

// Isınma setleri rekora, hacme, grafiğe ve "geçen sefer"e sayılmaz.
export const workSets = (sets) => sets.filter((s) => !s.warmup)

// Bir hareketin geçmişi: [{ date, sets }] (eskiden yeniye, yalnızca asıl setler).
export function history(exId) {
  const out = []
  for (const w of state.data.workouts) {
    for (const it of w.items) {
      const sets = it.exerciseId === exId ? workSets(it.sets) : []
      if (sets.length) out.push({ date: w.date, sets, note: it.note })
    }
  }
  return out
}

// O tarihten önceki son yapılış.
export function lastBefore(exId, date) {
  const h = history(exId).filter((x) => x.date < date)
  return h[h.length - 1] || null
}

// Vücut ağırlığıyla yapılan hareket: hazır listede öyle işaretli ya da hiç kilo girilmemiş.
export const isBodyweight = (ex) =>
  ex.kind === 'weight' && (isBodyweightName(ex) || (history(ex.id).length > 0 && history(ex.id).every((x) => x.sets.every((s) => !s.weight))))

// Antrenmanın programı. Eski kayıtlarda yazmaz; hareketlerinin en az yarısı ortak olan
// en yakın program sayılır.
export function templateOf(w) {
  const list = state.data.templates
  const own = list.find((t) => t.id === w.templateId)
  if (own) return own
  const ids = w.items.map((it) => it.exerciseId)
  const score = (t) => {
    const common = t.exerciseIds.filter((id) => ids.includes(id)).length
    return common / (new Set([...ids, ...t.exerciseIds]).size || 1)
  }
  const best = list.map((t) => [score(t), t]).sort((a, b) => b[0] - a[0])[0]
  return best?.[0] >= 0.5 ? best[1] : null
}

// Hazır programların doğal sırası.
const CYCLE = { push: 'pull', pull: 'legs', legs: 'push', upper: 'lower', lower: 'upper', fullbody: 'fullbody' }

// Sıradaki program: bu programdan sonra geçen sefer hangisi yapıldıysa o; ilk turda hazır
// programların doğal sırası; o da yoksa en uzun süredir yapılmayan. lastDone: id → tarih.
export function programPlan(date) {
  const done = state.data.workouts.filter((w) => w.date < date && hasSets(w)).map((w) => ({ date: w.date, t: templateOf(w) })).filter((x) => x.t)
  const lastDone = {}
  for (const x of done) lastDone[x.t.id] = x.date
  const usable = (t) => (t?.exerciseIds.length ? t : null)
  const last = done[done.length - 1]
  if (!last) return { next: null, lastDone }
  let next = null
  for (let k = done.length - 2; k >= 0 && !next; k--) if (done[k].t.id === last.t.id) next = usable(done[k + 1].t)
  // Aynı program üst üste yapıldıysa doğal sıra daha doğru bir tahmindir.
  if (!next || next.id === last.t.id) next = usable(state.data.templates.find((t) => t.builtin && t.builtin === CYCLE[last.t.builtin])) || next
  next ||= usable(state.data.templates.find((t) => t.id === Object.keys(lastDone).sort((a, b) => lastDone[a].localeCompare(lastDone[b]))[0]))
  return { next, lastDone }
}

// Tahmini tek tekrar maksimumu (Epley).
export const oneRM = (s) => (s.reps > 1 ? s.weight * (1 + s.reps / 30) : s.weight)
export const volume = (sets) => workSets(sets).reduce((sum, s) => sum + (s.reps || 0) * (s.weight || 0), 0)

// Rekorlar; exceptDate verilirse o gün hesaba katılmaz.
export function records(exId, exceptDate) {
  const r = { weight: 0, weightDate: null, oneRM: 0, km: 0, kmDate: null, minutes: 0, sessions: 0 }
  for (const { date, sets } of history(exId)) {
    if (date === exceptDate) continue
    r.sessions++
    for (const s of sets) {
      if ((s.weight || 0) > r.weight) [r.weight, r.weightDate] = [s.weight, date]
      r.oneRM = Math.max(r.oneRM, oneRM(s))
      if ((s.km || 0) > r.km) [r.km, r.kmDate] = [s.km, date]
      r.minutes = Math.max(r.minutes, s.minutes || 0)
    }
  }
  return r
}

// Artırma önerisi (çift aşamalı ilerleme): geçen sefer en ağır ağırlıktaki tüm setlerde
// hedef aralığın üst sınırına ulaşıldıysa ağırlığı artır, ulaşılmadıysa aynı ağırlıkla
// tekrarları artır. Ağırlık hareketi değilse ya da geçmiş yoksa null.
export function suggestion(ex, date) {
  if (ex.kind !== 'weight') return null
  const last = lastBefore(ex.id, date)
  if (!last) return null
  const repMin = ex.repMin || 8
  const repMax = ex.repMax || 12
  const top = Math.max(...last.sets.map((s) => s.weight || 0))
  const topSets = last.sets.filter((s) => (s.weight || 0) === top)
  const allDone = topSets.every((s) => (s.reps || 0) >= repMax)
  if (!top) {
    return allDone ? { weight: 0, reps: repMax, increase: true, text: `Tüm setlerde ${repMax}+ tekrar yaptın: ağırlık eklemeyi dene.` } : null
  }
  if (allDone) {
    const weight = Math.round((top + (ex.increment || 2.5)) * 100) / 100
    return { weight, reps: repMin, increase: true, text: `${weight.toLocaleString('tr-TR')} kg dene (geçen sefer tüm setlerde ${repMax}+ tekrar)` }
  }
  const reps = Math.min(repMax, Math.max(...topSets.map((s) => s.reps || 0)) + 1)
  return {
    weight: top,
    reps,
    increase: false,
    text: `${top.toLocaleString('tr-TR')} kg ile devam: hedef her sette ${repMax} tekrar`,
  }
}
