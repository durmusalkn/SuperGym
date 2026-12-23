// Antrenman ekranı: günün hareketleri alt alta kartlar. Açık olan kartta setler satır
// satır; sıradaki set kilo/tekrar düğmeleriyle girilir.
import { h, today, addDays, longDate, shortDate, relativeDay, isValidDate, num, parseNum, hoursMinutes, clock, WEEKDAYS, parseDate } from '../util.js'
import { state, exercise, workoutFor, saveWorkout, lastBefore, records, volume, workSets, suggestion, workoutMinutes } from '../state.js'
import { ask, go, render, show, button, icon, roundBtn } from '../ui.js'
import { pickExercise, editTemplate, editExercise } from '../sheets.js'
import { startRest } from '../timer.js'

// Her gün için seçili hareketin sırası.
const activeByDate = {}

// Kutuda gösterilecek sayı: 0 ise boş, ondalık ayırıcı virgül.
const field = (n) => (n ? String(n).replace('.', ',') : '')
const round2 = (v) => Math.round(v * 100) / 100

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

function summaryText(w) {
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

// Planlanan set sayısı: geçen seferki kadar (geçmiş yoksa 3; kardiyoda 1).
function planned(date, it) {
  const ex = exercise(it.exerciseId)
  return lastBefore(ex.id, date)?.sets.length || (ex.kind === 'cardio' ? 1 : 3)
}

// Hedef: planlanan set sayısı; yapılan aşılınca bir fazlası.
const target = (date, it) => Math.max(workSets(it.sets).length + 1, planned(date, it))
const finished = (date, it) => workSets(it.sets).length >= planned(date, it)

// Süperset grubu: birbirine bağlı ardışık hareketler.
function groupStart(items, i) {
  while (i > 0 && items[i - 1].linkNext) i--
  return i
}
function groupEnd(items, i) {
  while (i < items.length - 1 && items[i].linkNext) i++
  return i
}

function activeIndex(date, w) {
  const n = w.items.length
  let i = activeByDate[date]
  if (i == null || i >= n) {
    // Varsayılan: henüz seti olmayan ilk hareket, yoksa sonuncusu.
    i = w.items.findIndex((it) => !it.sets.length)
    if (i < 0) i = n - 1
  }
  return Math.max(0, i)
}

export function workoutView(arg) {
  const date = isValidDate(arg) ? arg : today()
  const w = workoutFor(date)
  const rel = relativeDay(date)
  const summary = summaryText(w)

  const header = h(
    'header',
    { class: 'flex items-center justify-between gap-3' },
    h(
      'button',
      { type: 'button', class: 'min-w-0 text-left', onclick: () => go(`#/takvim/${date.slice(0, 7)}`) },
      h('p', { class: 'text-[26px] font-extrabold leading-tight' }, rel || WEEKDAYS[parseDate(date).getDay()]),
      h('p', { id: 'day-summary', class: 'mt-0.5 truncate text-sm text-muted' }, summary || longDate(date)),
    ),
    h(
      'div',
      { class: 'flex gap-2' },
      roundBtn('left', () => go(`#/antrenman/${addDays(date, -1)}`, true), 'Önceki gün'),
      roundBtn('right', () => go(`#/antrenman/${addDays(date, 1)}`, true), 'Sonraki gün'),
    ),
  )

  const backToToday =
    date !== today() ? h('div', { class: 'mt-2 text-center' }, button('Bugüne dön', () => go(`#/antrenman/${today()}`, true), 'ghost', 'py-1 text-sm')) : null

  if (!w.items.length) return h('div', {}, header, backToToday, emptyDay(date, w))

  const i = activeIndex(date, w)
  return h(
    'div',
    {},
    header,
    backToToday,
    dayProgress(date, w),
    h('div', { class: 'mt-4', 'aria-label': 'Hareketler', role: 'list' }, w.items.map((it, k) => itemCard(date, k, k === i))),
    h(
      'button',
      {
        type: 'button',
        class: 'mt-3 flex h-14 w-full items-center justify-center gap-2 rounded-[22px] border-2 border-dashed border-zinc-700 font-bold text-muted active:bg-line',
        onclick: () => pickExercise((e) => addExercise(date, e.id), new Set(w.items.map((it) => it.exerciseId))),
      },
      icon('plus', 20),
      'Hareket ekle',
    ),
    dayFooter(date, w),
  )
}

// Günün ilerlemesi: planlanan setlerin ne kadarı yapıldı.
function dayProgress(date, w) {
  const all = w.items.reduce((n, it) => n + planned(date, it), 0)
  const done = w.items.reduce((n, it) => n + Math.min(workSets(it.sets).length, planned(date, it)), 0)
  const count = w.items.filter((it) => finished(date, it)).length
  return h(
    'div',
    { class: 'mt-4' },
    h('p', { class: 'mb-1.5 text-sm font-bold' }, count === w.items.length ? 'Bütün hareketler bitti' : `${w.items.length} hareketten ${count} tanesi bitti`),
    h('div', { class: 'h-2.5 overflow-hidden rounded-full bg-line', 'aria-hidden': 'true' }, h('div', { class: 'h-full rounded-full bg-coral', style: `width:${all ? (done / all) * 100 : 0}%` })),
  )
}

// Hareket açılınca ya da set eklenince açık kart görünür yere kayar.
function showActive() {
  document.getElementById('active-item')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}

function openItem(date, k) {
  activeByDate[date] = k
  render()
  showActive()
}

// Bugün için kurulmuş alarmın programı (varsa).
function alarmProgram(date) {
  if (date !== today()) return null
  const day = parseDate(date).getDay()
  const alarm = state.data.settings.alarms.find((a) => a.enabled && a.day === day && a.templateId)
  return alarm ? state.data.templates.find((t) => t.id === alarm.templateId) : null
}

function emptyDay(date, w) {
  const templates = state.data.templates.filter((t) => t.exerciseIds.length)
  const planned = alarmProgram(date)
  const names = (t) => t.exerciseIds.map((id) => exercise(id)?.name).filter(Boolean).join(', ')
  return h(
    'div',
    { class: 'mt-6' },
    planned
      ? h(
          'button',
          { type: 'button', class: 'mb-6 flex w-full items-center gap-3 rounded-[26px] bg-coral p-5 text-left text-white active:opacity-90', onclick: () => applyTemplate(date, planned) },
          h(
            'span',
            { class: 'min-w-0 flex-1' },
            h('span', { class: 'block text-sm font-bold' }, 'Bugünün programı'),
            h('span', { class: 'block truncate text-[28px] font-extrabold leading-tight' }, planned.name),
            h('span', { class: 'mt-1 block text-sm' }, names(planned)),
          ),
          icon('right', 24),
        )
      : null,
    h('h1', { class: 'px-1 text-[17px] font-extrabold' }, date === today() ? 'Ne çalışıyorsun?' : 'Bu gün için kayıt yok'),
    templates.length
      ? h(
          'div',
          { class: 'mt-3 space-y-2' },
          templates
            .filter((t) => t !== planned)
            .map((t) =>
              h(
                'button',
                { type: 'button', class: 'flex w-full items-center gap-3 rounded-[22px] bg-surface p-4 text-left active:bg-line', onclick: () => applyTemplate(date, t) },
                h('span', { class: 'min-w-0 flex-1' }, h('span', { class: 'block truncate font-extrabold' }, t.name), h('span', { class: 'block truncate text-sm text-muted' }, `${t.exerciseIds.length} hareket: ${names(t)}`)),
                icon('right', 18),
              ),
            ),
        )
      : null,
    h(
      'button',
      {
        type: 'button',
        class: 'mt-3 flex h-14 w-full items-center justify-center gap-2 rounded-[22px] border-2 border-dashed border-zinc-700 font-bold text-muted active:bg-line',
        onclick: () => pickExercise((e) => addExercise(date, e.id), new Set()),
      },
      icon('plus', 20),
      'Hareketleri tek tek seç',
    ),
    w.note ? dayFooter(date, w) : null,
  )
}

// Geri alınan setin değerleri: yanlışlıkla geri alınırsa aynı değerlerle yeniden girilebilsin.
let undone = null

// Hareket kartı. Kapalıyken özet; açıkken setler ve işlemler.
function itemCard(date, i, open) {
  const w = workoutFor(date)
  const it = w.items[i]
  const ex = exercise(it.exerciseId)
  const cardio = ex.kind === 'cardio'
  const last = lastBefore(ex.id, date)
  const done = workSets(it.sets).length
  const complete = finished(date, it)
  const linked = i > 0 && w.items[i - 1].linkNext

  const badge = complete
    ? h('span', { class: 'flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-coral text-white', role: 'img', 'aria-label': 'Bitti' }, icon('check', 20, 'currentColor', 2.6))
    : h('span', { class: `flex h-10 shrink-0 items-center justify-center rounded-[14px] px-2.5 text-sm font-extrabold ${open ? 'bg-surface' : 'bg-line'}` }, `${done}/${planned(date, it)}`)
  const detail = open || !it.sets.length ? (last ? `Geçen sefer ${setsSummary(last.sets, cardio)}` : 'İlk kez yapılıyor') : setsSummary(it.sets, cardio)

  return h(
    'section',
    { role: 'listitem', 'aria-label': ex.name, id: open ? 'active-item' : null, class: linked ? '' : 'mt-2.5' },
    linked ? h('p', { class: 'flex items-center justify-center gap-1.5 py-1 text-xs font-bold text-lav' }, icon('link', 14), 'Süperset, dinlenmeden devam') : null,
    h(
      'div',
      { class: `rounded-[22px] ${open ? 'bg-line p-3.5' : 'bg-surface'}` },
      h(
        'button',
        {
          type: 'button',
          'aria-expanded': open ? 'true' : 'false',
          class: `flex w-full items-center gap-3 rounded-[22px] text-left ${open ? '' : 'p-3.5 active:bg-line'}`,
          onclick: () => !open && openItem(date, i),
        },
        h('span', { class: 'min-w-0 flex-1' }, h('span', { class: `block font-extrabold leading-snug ${open ? 'text-xl' : 'truncate'}` }, ex.name), h('span', { class: `block text-sm text-muted ${open ? '' : 'truncate'}` }, detail)),
        badge,
      ),
      open ? [hints(date, it, ex), setRows(date, i), nextSet(date, i), itemActions(date, i)] : null,
    ),
  )
}

// Öneri ya da rekor, hareketin kalıcı notu.
function hints(date, it, ex) {
  const tip = suggestion(ex, date)
  const rec = records(ex.id, date)
  const text = tip && !workSets(it.sets).length ? tip.text : ex.kind !== 'cardio' && rec.weight ? `Rekor ${num(rec.weight)} kg, ${shortDate(rec.weightDate)}` : ''
  return [
    text ? h('p', { class: `mt-1 text-sm ${tip?.increase && !workSets(it.sets).length ? 'font-bold text-coral' : 'text-muted'}` }, text) : null,
    ex.note
      ? h('button', { type: 'button', class: 'mt-2 flex w-full items-start gap-2 rounded-[14px] bg-surface px-3 py-2 text-left text-sm text-lav', onclick: () => editExercise(ex) }, h('span', { class: 'mt-0.5 shrink-0' }, icon('note', 16)), h('span', { class: 'min-w-0 break-words' }, ex.note))
      : null,
  ]
}

// Sıradaki set: kilo ve tekrar düğmelerle ya da yazarak girilir.
function nextSet(date, i) {
  const it = workoutFor(date).items[i]
  const ex = exercise(it.exerciseId)
  const cardio = ex.kind === 'cardio'
  const last = lastBefore(ex.id, date)
  const tip = suggestion(ex, date)
  const work = workSets(it.sets)
  const rpeOn = !cardio && state.data.settings.showRpe
  const back = undone?.date === date && undone.exerciseId === ex.id ? undone.set : null

  // Kutular: geri alınan setle, bu hareketin son setiyle, öneriyle ya da geçen seferin ilk setiyle dolu gelir.
  const prev = back || (!work.length && tip ? { weight: tip.weight, reps: tip.reps } : it.sets[it.sets.length - 1]) || last?.sets[0] || {}
  let warmup = !!back?.warmup

  const A = cardio ? stepper(prev.minutes, 1, 'dk', 'Süre') : stepper(prev.weight, ex.increment || 2.5, 'kg', 'Kilo')
  const B = cardio ? stepper(prev.km, 0.5, 'km', 'Mesafe') : stepper(prev.reps, 1, 'tekrar', 'Tekrar', true)
  const R = rpeOn ? stepper(back?.rpe || 0, 0.5, 'RPE', 'Zorluk (RPE)') : null

  const doneText = h('span', {})
  const warmBtn = h(
    'button',
    {
      type: 'button',
      onclick: () => {
        warmup = !warmup
        refresh()
      },
    },
    'Isınma',
  )
  const refresh = () => {
    doneText.textContent = warmup ? 'Isınmayı tamamla' : `${work.length + 1}. seti tamamla`
    warmBtn.setAttribute('aria-pressed', warmup ? 'true' : 'false')
    warmBtn.className = `h-14 shrink-0 rounded-[18px] px-4 text-sm font-bold ${warmup ? 'bg-mint text-white' : 'bg-surface text-muted'}`
  }
  refresh()

  return h(
    'div',
    { class: 'mt-3' },
    h('div', { class: 'grid grid-cols-2 gap-2' }, A.el, B.el, R ? h('div', { class: 'col-span-2' }, R.el) : null),
    h(
      'div',
      { class: 'mt-2 flex gap-2' },
      cardio ? null : warmBtn,
      h(
        'button',
        {
          type: 'button',
          class: 'flex h-14 flex-1 items-center justify-center gap-2 rounded-[18px] bg-coral font-extrabold text-white active:opacity-85',
          onclick: () => {
            const set = cardio ? { minutes: A.get(), km: B.get() } : { weight: A.get(), reps: Math.round(B.get()) }
            if (warmup) set.warmup = true
            if (R?.get()) set.rpe = Math.min(10, Math.max(1, Math.round(R.get() * 2) / 2))
            addSet(date, i, set)
          },
        },
        icon('check', 20, 'currentColor', 2.6),
        doneText,
      ),
    ),
  )
}

// − değer + kutusu. Değer elle de yazılabilir.
function stepper(value, step, unitText, label, integer = false) {
  const inp = h('input', {
    inputmode: integer ? 'numeric' : 'decimal',
    value: field(value),
    placeholder: '0',
    'aria-label': label,
    class: 'w-full bg-transparent text-center text-[22px] font-extrabold leading-tight tabular-nums outline-none placeholder:text-zinc-600',
  })
  const get = () => parseNum(inp.value)
  const set = (v) => (inp.value = field(Math.max(0, integer ? Math.round(v) : round2(v))))
  inp.onchange = () => set(get())
  const btn = (text, d, aria) =>
    h('button', { type: 'button', 'aria-label': aria, class: 'h-14 w-11 shrink-0 rounded-[14px] text-2xl font-bold text-coral active:bg-line', onclick: () => set(get() + d) }, text)
  const el = h(
    'div',
    { class: 'flex items-center rounded-[18px] bg-surface focus-within:ring-2 focus-within:ring-coral' },
    btn('−', -step, `${label} azalt`),
    h('label', { class: 'flex min-w-0 flex-1 flex-col items-center py-1.5' }, inp, h('span', { class: 'text-xs leading-none text-muted' }, unitText)),
    btn('+', step, `${label} artır`),
  )
  return { el, get }
}

// Girilen setler: kutular doğrudan düzenlenebilir; numaraya dokununca ısınma seti olur ya
// da geri döner; tike dokununca set geri alınır.
function setRows(date, i) {
  const it = workoutFor(date).items[i]
  if (!it.sets.length) return null
  const ex = exercise(it.exerciseId)
  const cardio = ex.kind === 'cardio'
  const rec = records(ex.id, date)
  const rpeOn = !cardio && state.data.settings.showRpe
  const [keyA, keyB] = cardio ? ['minutes', 'km'] : ['weight', 'reps']

  // Önceki günlerin rekorunu geçen ilk set (ilk kez yapılan harekette rekor gösterilmez).
  let prIndex = -1
  if (!cardio && rec.sessions) {
    let best = rec.weight
    it.sets.forEach((s, j) => {
      if (!s.warmup && (s.weight || 0) > best) [best, prIndex] = [s.weight, j]
    })
  }

  const cols = rpeOn ? 'grid-cols-[2.5rem_1fr_1fr_3.25rem_2.5rem]' : 'grid-cols-[2.5rem_1fr_1fr_2.5rem]'
  let workNo = 0
  return h(
    'div',
    { class: 'mt-3 space-y-2', role: 'group', 'aria-label': 'Girilen setler' },
    it.sets.map((s, j) =>
      h(
        'div',
        { class: `grid items-center gap-2 ${cols}` },
        h(
          'button',
          {
            type: 'button',
            'aria-label': s.warmup ? 'Isınma seti, asıl sete çevir' : `${++workNo}. set, ısınmaya çevir`,
            class: `relative h-11 rounded-[14px] font-extrabold ${s.warmup ? 'bg-mint/15 text-mint' : 'active:bg-surface'}`,
            onclick: () => toggleWarmup(date, i, j),
          },
          s.warmup ? 'I' : workNo,
          j === prIndex ? h('span', { class: 'absolute -right-1 -top-1 rounded-md bg-sun px-1 text-[10px] font-extrabold text-white' }, 'PR') : null,
        ),
        cellInput(s[keyA], 'decimal', cardio ? 'dk' : 'kg', (v) => editSet(date, i, j, keyA, v)),
        cellInput(s[keyB], cardio ? 'decimal' : 'numeric', cardio ? 'km' : 'tekrar', (v) => editSet(date, i, j, keyB, v), !rpeOn),
        rpeOn ? cellInput(s.rpe, 'decimal', 'RPE', (v) => editSet(date, i, j, 'rpe', v), false) : null,
        h(
          'button',
          { type: 'button', 'aria-label': 'Seti geri al', class: 'flex h-11 items-center justify-center rounded-[14px] bg-coral text-white active:opacity-80', onclick: () => removeSet(date, i, j) },
          icon('check', 20, 'currentColor', 2.6),
        ),
      ),
    ),
  )
}

// Birim kutunun içinde yazar; değer ve birim birlikte ortalanır.
function cellInput(value, mode, label, onchange, unit = true) {
  const size = (v) => `width:${Math.max(2, v.length + 0.5)}ch`
  const inp = h('input', {
    inputmode: mode,
    value: field(value),
    'aria-label': label,
    placeholder: unit ? '0' : label,
    class: `bg-transparent py-2 text-base font-bold tabular-nums outline-none placeholder:text-zinc-600 ${unit ? 'text-right' : 'w-full text-center'}`,
    style: unit ? size(field(value)) : null,
    oninput: (ev) => unit && (ev.target.style = size(ev.target.value)),
    onchange: (ev) => onchange(ev.target.value),
  })
  return h('label', { class: 'flex h-11 min-w-0 items-center justify-center gap-1 rounded-[14px] bg-surface focus-within:ring-2 focus-within:ring-coral' }, inp, unit ? h('span', { class: 'text-sm text-muted' }, label) : null)
}

// Seçili hareket için: sıra, süperset, not, çıkar.
function itemActions(date, i) {
  const w = workoutFor(date)
  const it = w.items[i]
  const ex = exercise(it.exerciseId)
  const chip = (content, onclick, label, extra = '') =>
    h('button', { type: 'button', 'aria-label': label, class: `flex h-10 items-center gap-1.5 rounded-[14px] px-2.5 text-sm font-bold active:bg-surface ${extra || 'text-muted'}`, onclick }, content)
  return h(
    'div',
    { class: '-mx-1 mt-2 flex flex-wrap' },
    i > 0 ? chip(icon('up', 16), () => moveItem(date, i, -1), 'Yukarı taşı') : null,
    i < w.items.length - 1 ? chip(icon('down', 16), () => moveItem(date, i, 1), 'Aşağı taşı') : null,
    i < w.items.length - 1
      ? chip([icon('link', 16), it.linkNext ? 'Ayır' : 'Süperset'], () => toggleLink(date, i), 'Süperset', it.linkNext ? 'bg-lav/15 text-lav' : '')
      : null,
    chip([icon('note', 16), ex.note ? 'Not' : 'Not ekle'], () => editExercise(ex), 'Hareket notu'),
    chip([icon('trash', 16), 'Çıkar'], () => removeItem(date, i), 'Hareketi çıkar', 'text-[#a3202f]'),
  )
}

function dayFooter(date, w) {
  const note = h('textarea', {
    rows: 2,
    placeholder: 'Antrenman notu (isteğe bağlı)',
    class: 'w-full rounded-[22px] bg-surface px-4 py-3 text-sm text-text outline-none placeholder:text-zinc-500 focus:ring-2 focus:ring-coral',
    onchange: (ev) => {
      const cur = workoutFor(date)
      cur.note = ev.target.value.trim()
      saveWorkout(cur)
    },
  })
  note.value = w.note || ''
  return h(
    'div',
    { class: 'mt-5 space-y-3' },
    note,
    w.items.length
      ? h('div', { class: 'text-center' }, button('Bu antrenmanı program olarak kaydet', () => editTemplate(null, w.items.map((it) => it.exerciseId)), 'ghost', 'py-1 text-sm'))
      : null,
  )
}

// --- Değişiklikler ---

function addExercise(date, exId) {
  const w = workoutFor(date)
  let i = w.items.findIndex((it) => it.exerciseId === exId)
  if (i < 0) {
    w.items.push({ exerciseId: exId, sets: [] })
    i = w.items.length - 1
    saveWorkout(w)
  }
  openItem(date, i)
}

export function applyTemplate(date, t) {
  const w = workoutFor(date)
  for (const id of t.exerciseIds) {
    const ex = exercise(id)
    if (ex && !ex.archived && !w.items.some((it) => it.exerciseId === id)) w.items.push({ exerciseId: id, sets: [] })
  }
  activeByDate[date] = 0
  saveWorkout(w)
  render()
}

function addSet(date, i, set) {
  const w = workoutFor(date)
  const it = w.items[i]
  const ex = exercise(it.exerciseId)
  if (ex.kind === 'cardio' ? !set.minutes && !set.km : !set.reps) {
    return show(ex.kind === 'cardio' ? 'Süre ya da mesafe girin.' : 'Tekrar sayısını girin.', false)
  }
  const rec = records(ex.id, date)
  const bestToday = Math.max(0, ...workSets(it.sets).map((s) => s.weight || 0))
  it.sets.push(set)
  // Bugünün antrenmanında süre tutulur: ilk set başlangıç, son set bitiş.
  const isToday = date === today()
  if (isToday) {
    const now = new Date().toISOString()
    w.start ||= now
    w.end = now
  }
  saveWorkout(w)

  // Sıradaki hareket: süpersette gruptaki bir sonraki; grup bitince ya da tek harekette,
  // hedef set sayısına ulaşıldıysa sıradaki hareket, ulaşılmadıysa grubun başı.
  const items = w.items
  const end = groupEnd(items, i)
  const inSuperset = i < end
  let next = i
  if (inSuperset) next = i + 1
  else {
    const start = groupStart(items, i)
    if (!finished(date, items[start])) next = start
    else if (items[i + 1]) next = i + 1
  }
  undone = null
  openItem(date, set.warmup ? i : next)

  if (ex.kind === 'weight' && !set.warmup && rec.sessions && set.weight > rec.weight && set.weight > bestToday) {
    show(`Yeni rekor! ${ex.name}: ${num(set.weight)} kg`)
  }
  if (!isToday) return
  if (inSuperset) {
    show(`Süperset: sıradaki ${exercise(items[next].exerciseId).name}`)
    return
  }
  startRest(state.data.settings.restSeconds, restInfo(date, i, set, next))
}

// Dinlenme ekranında gösterilecek "sıradaki" bilgisi.
function restInfo(date, i, set, next) {
  const w = workoutFor(date)
  const done = w.items[i]
  const ex = exercise(done.exerciseId)
  const doneNo = set.warmup ? 'ısınma' : `set ${workSets(done.sets).length}`
  const nx = w.items[next]
  const nxEx = exercise(nx.exerciseId)
  const nxWork = workSets(nx.sets)
  const goal = target(date, nx)
  // Isınmadan sonra da asıl set gösterilir: bugünkü son asıl set, yoksa öneri, yoksa geçen sefer.
  const tip = suggestion(nxEx, date)
  const last = nxWork[nxWork.length - 1] || (tip ? { weight: tip.weight, reps: tip.reps } : lastBefore(nxEx.id, date)?.sets[0])
  const value = !last ? nxEx.name : nxEx.kind === 'cardio' ? setsSummary([last], true) : `${num(last.weight)} kg × ${last.reps}`
  const after = w.items[next + 1] && next === i ? `sonra ${exercise(w.items[next + 1].exerciseId).name}` : ''
  return {
    title: `${ex.name} · ${doneNo} tamam`,
    nextLabel: next === i ? `Sıradaki · set ${nxWork.length + 1} / ${goal}` : `Sıradaki · ${nxEx.name}`,
    nextValue: value,
    after,
  }
}

// Kutudaki değer değişince kaydeder; ekran yeniden çizilmez (klavye kapanmasın diye).
function editSet(date, i, j, key, raw) {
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

function toggleWarmup(date, i, j) {
  const w = workoutFor(date)
  const s = w.items[i]?.sets[j]
  if (!s) return
  if (s.warmup) delete s.warmup
  else s.warmup = true
  saveWorkout(w)
  render()
}

// Seti geri alır; değerleri sıradaki set kutularına döner.
function removeSet(date, i, j) {
  const w = workoutFor(date)
  const [set] = w.items[i].sets.splice(j, 1)
  undone = { date, exerciseId: w.items[i].exerciseId, set }
  saveWorkout(w)
  render()
}

function toggleLink(date, i) {
  const w = workoutFor(date)
  if (w.items[i].linkNext) delete w.items[i].linkNext
  else w.items[i].linkNext = true
  saveWorkout(w)
  render()
}

// Hareketin yerini değiştirir. Taşınan iki hareketin süperset bağları çözülür (bağlar
// sıraya göre tutulduğu için yer değişince anlamsızlaşır).
function moveItem(date, i, d) {
  const w = workoutFor(date)
  const j = i + d
  if (j < 0 || j >= w.items.length) return
  for (const k of [i - 1, i, j - 1, j]) if (w.items[k]) delete w.items[k].linkNext
  ;[w.items[i], w.items[j]] = [w.items[j], w.items[i]]
  activeByDate[date] = j
  saveWorkout(w)
  render()
}

async function removeItem(date, i) {
  const w = workoutFor(date)
  const it = w.items[i]
  if (it.sets.length && !(await ask(`"${exercise(it.exerciseId).name}" ve ${it.sets.length} seti bu antrenmandan çıkarılsın mı?`))) return
  // Önceki hareket bu harekete bağlıysa, bu hareketin kendi bağı yoksa bağ çözülür.
  const prevItem = w.items[i - 1]
  if (prevItem?.linkNext && !it.linkNext) delete prevItem.linkNext
  w.items.splice(i, 1)
  activeByDate[date] = Math.max(0, i - 1)
  saveWorkout(w)
  render()
}
