// Uygulamanın verisi ve Go sunucusuyla konuşma.
import { today, addDays, parseDate, num } from './util.js'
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
  return mutate('PUT', `/api/workouts/${w.date}`, { items: w.items, note: w.note || '', start: w.start || '', end: w.end || '', done: !!w.done, templateId: w.templateId || '', pause: w.pause || 0 })
}

export const hasSets = (w) => w.items.some((it) => it.sets.length > 0)

// Antrenman süresi (dakika): ilk setten son sete. Saat kaydı yoksa 0.
// Bir saatten uzun boşluk (sabah ve akşam iki antrenman) süreye sayılmaz; dakika.
export function breakMinutes(w) {
  const min = w.end ? Math.round((Date.now() - new Date(w.end)) / 60000) : 0
  return min > 60 ? min : 0
}

export function workoutMinutes(w) {
  if (!w.start || !w.end) return 0
  return Math.max(0, Math.round((new Date(w.end) - new Date(w.start)) / 60000) - (w.pause || 0))
}

// Antrenmana gidilen günler (en az bir set girilmiş).
export const attendedDates = () => new Set(state.data.workouts.filter(hasSets).map((w) => w.date))

// Şu an çalışılan gün: normalde bugün. Gece yarısını geçen antrenman başladığı güne aittir:
// dünkü antrenman bitirilmediyse ve son setinden 4 saat geçmediyse dün sayılır.
export const RESUME_MS = 4 * 3600e3
export function currentDay() {
  const t = today()
  const started = findWorkout(t)
  if (started && hasSets(started)) return t
  const y = findWorkout(addDays(t, -1))
  return y && !y.done && y.end && hasSets(y) && Date.now() - new Date(y.end) < RESUME_MS ? y.date : t
}

// Süreyle yapılan duruş hareketi (Plank): kardiyo değildir, saniyeyle girilir.
export const isTimed = (ex) => ex.kind === 'cardio' && ex.group !== 'Kardiyo'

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

// Sıradaki program. Kullanıcının kendi programı varsa (ve bırakıp hazırlara dönmediyse)
// yalnızca onlardan seçilir. Son programdan sonra geçmişte hangisi yapıldıysa o; bilinmiyorsa
// kendi programlarında listedeki sonraki, hazırlarda doğal sıra. lastDone: id → tarih.
export function programPlan(date) {
  const done = state.data.workouts.filter((w) => w.date < date && hasSets(w)).map((w) => ({ date: w.date, t: templateOf(w) })).filter((x) => x.t)
  const lastDone = {}
  for (const x of done) lastDone[x.t.id] = x.date
  const usable = state.data.templates.filter((t) => t.exerciseIds.length)
  const own = usable.filter((t) => !t.builtin)
  const useOwn = own.length && (!own.some((t) => lastDone[t.id]) || done.slice(-5).some((x) => !x.t.builtin))
  const pool = useOwn ? own : usable
  const last = done[done.length - 1]
  if (!last || !pool.includes(last.t)) {
    // Kendi programına yeni başlıyor ya da araya başka program girmiş: en uzun süredir yapılmayan.
    const oldest = [...pool].sort((x, y) => (lastDone[x.id] || '').localeCompare(lastDone[y.id] || ''))[0]
    return { next: useOwn ? oldest : null, lastDone }
  }
  let next = null
  for (let k = done.length - 2; k >= 0 && !next; k--) if (done[k].t.id === last.t.id && pool.includes(done[k + 1].t)) next = done[k + 1].t
  // Aynı program üst üste yapıldıysa sıra daha doğru bir tahmindir.
  if (!next || next.id === last.t.id) next = (useOwn ? own[(own.indexOf(last.t) + 1) % own.length] : usable.find((t) => t.builtin && t.builtin === CYCLE[last.t.builtin])) || next || last.t
  return { next, lastDone }
}

// Kilo artışı. Küçük (tek eklemli) hareketlerde 15 kg'ın altında 1 kg: 5'ten 7,5'e çıkmak
// %50 artış olurdu. Kullanıcı artışı kendi değiştirdiyse o geçerlidir.
const DEFAULT_STEP = 2.5
export const weightStep = (ex, weight) => {
  const step = ex.increment || DEFAULT_STEP
  return step === DEFAULT_STEP && !ex.compound && (weight || 0) < 15 ? 1 : step
}

// Hedef tekrar aralığı. Ayar varsayılansa (8–12) ama son antrenmanların çoğunda daha az tekrar
// yapıldıysa kişi ağır çalışıyordur: 5–8 ya da 3–5 kullanılır.
function repRange(ex, date) {
  const min = ex.repMin || 8
  const max = ex.repMax || 12
  if (min !== 8 || max !== 12) return [min, max]
  const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]
  const recent = history(ex.id)
    .filter((x) => x.date < date)
    .slice(-4)
    .map((x) => middle(x.sets.map((s) => s.reps || 0)))
  const low = recent.filter((r) => r < min)
  if (low.length <= recent.length / 2) return [min, max]
  return middle(low) < 5 ? [3, 5] : [5, 8]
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

// Kiloyu hafifletme önerisi: 3 haftadan uzun aradan sonra ya da aynı kiloda üst üste iki
// antrenman tekrar düştüyse. Gerekmiyorsa null.
function lighter(ex, date, last, top) {
  if (!top) return null
  const reduce = (rate, why) => {
    const step = weightStep(ex, top * rate - 0.01)
    const weight = Math.round(Math.min(Math.round((top * rate) / step) * step, top - step) * 100) / 100
    return weight > 0 ? { weight, reps: last.sets[0].reps || 0, lighter: true, text: `${why}: ${num(weight)} kg ile başla` } : null
  }
  const days = Math.round((parseDate(date) - parseDate(last.date)) / 86400000)
  if (days >= 21) return reduce(days > 42 ? 0.8 : 0.9, `${days} gün ara verdin`)
  const recent = history(ex.id)
    .filter((x) => x.date < date)
    .slice(-3)
  if (recent.length < 3 || recent.some((x) => Math.max(...x.sets.map((s) => s.weight || 0)) !== top)) return null
  const [a, b, c] = recent.map((x) => x.sets.reduce((n, s) => n + (s.reps || 0), 0) / x.sets.length)
  return a > b && b > c && a - c >= 2 ? reduce(0.9, 'Son antrenmanlarda tekrarın düştü') : null
}

// Artırma önerisi (çift aşamalı ilerleme): geçen sefer en ağır ağırlıktaki tüm setlerde
// hedef aralığın üst sınırına ulaşıldıysa ağırlığı artır, ulaşılmadıysa aynı ağırlıkla
// tekrarları artır. Ağırlık hareketi değilse ya da geçmiş yoksa null.
export function suggestion(ex, date) {
  if (ex.kind !== 'weight') return null
  const last = lastBefore(ex.id, date)
  if (!last) return null
  const [repMin, repMax] = repRange(ex, date)
  const top = Math.max(...last.sets.map((s) => s.weight || 0))
  const topSets = last.sets.filter((s) => (s.weight || 0) === top)
  const easier = lighter(ex, date, last, top)
  if (easier) return easier
  const allDone = topSets.every((s) => (s.reps || 0) >= repMax)
  if (!top) {
    return allDone ? { weight: 0, reps: repMax, increase: true, text: `Tüm setlerde ${repMax}+ tekrar yaptın: ağırlık eklemeyi dene.` } : null
  }
  if (allDone) {
    const weight = Math.round((top + weightStep(ex, top)) * 100) / 100
    return { weight, reps: repMin, increase: true, text: `${weight.toLocaleString('tr-TR')} kg dene (geçen sefer tüm setlerde ${repMax}+ tekrar)` }
  }
  // Bütün setler üst sınırda değil: aynı kiloda bir tekrar fazlası denenir (goal).
  const reps = Math.min(repMax, Math.max(...topSets.map((s) => s.reps || 0)) + 1)
  return {
    weight: top,
    reps,
    increase: false,
    goal: repMax,
    text: `${num(top)} kg ile devam: bir tekrar fazla dene, hedef her sette ${repMax}`,
  }
}
