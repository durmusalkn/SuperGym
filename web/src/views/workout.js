// Bugün / gün ekranı: günün hareketleri alt alta kartlar. Bugünün setleri Antrenman modunda
// (session.js) girilir; geçmiş günlerde kart açılır ve setler burada yazılır.
import { h, addDays, longDate, relativeDay, isValidDate, WEEKDAYS, parseDate, daysAgo } from '../util.js'
import { state, exercise, workoutFor, saveWorkout, lastBefore, workSets, programPlan, currentDay } from '../state.js'
import { go, render, button, icon, roundBtn, openSheet, closeSheet } from '../ui.js'
import { pickExercise, editTemplate } from '../sheets.js'
import { activeIndex, setActive, planned, finished, allFinished, setsSummary, summaryText, addSet, addExercise, addTemplate, clearDay } from '../log.js'
import { setEntry, setRows, hints, itemMenu, starter, shortcuts } from '../sets.js'
import { stopRest } from '../timer.js'
import { openSession } from './session.js'

export function workoutView(arg) {
  const date = isValidDate(arg) ? arg : currentDay()
  const w = workoutFor(date)
  const rel = date === currentDay() ? 'Bugün' : relativeDay(date)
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
    date !== currentDay() ? h('div', { class: 'mt-2 text-center' }, button('Bugüne dön', () => go('#/antrenman', true), 'ghost', 'py-1 text-sm')) : null

  if (!w.items.length) return h('div', {}, header, backToToday, emptyDay(date, w))

  // Bugünün listesi genel bakıştır, kart açılmaz.
  const isToday = date === currentDay()
  const i = isToday ? -1 : activeIndex(date, w)
  return h(
    'div',
    {},
    header,
    backToToday,
    dayProgress(date, w),
    isToday ? startButton(date, w) : null,
    isToday && w.done ? h('button', { type: 'button', class: 'mt-2 flex h-14 w-full items-center justify-center gap-2 rounded-[20px] border-2 border-coral font-extrabold text-coral active:bg-line', onclick: () => secondProgram(date, w) }, icon('plus', 20), 'Bir program daha yap') : null,
    h('div', { class: 'mt-4', 'aria-label': 'Hareketler', role: 'list' }, w.items.map((it, k) => itemCard(date, k, k === i))),
    h(
      'button',
      {
        type: 'button',
        class: 'mt-3 flex h-14 w-full items-center justify-center gap-2 rounded-[22px] border-2 border-dashed border-zinc-700 font-bold text-muted active:bg-line',
        onclick: () => pickExercise((e) => added(date, e.id), new Set(w.items.map((it) => it.exerciseId))),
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
    h('p', { class: 'mb-1.5 text-sm font-bold' }, w.done ? 'Antrenman bitti' : count === w.items.length ? 'Bütün hareketler bitti' : `${w.items.length} hareketten ${count} tanesi bitti`),
    h('div', { class: 'h-2.5 overflow-hidden rounded-full bg-line', 'aria-hidden': 'true' }, h('div', { class: 'h-full rounded-full bg-coral', style: `width:${all ? (done / all) * 100 : 0}%` })),
  )
}

// Hareket açılınca ya da set eklenince açık kart görünür yere kayar.
function showActive() {
  document.getElementById('active-item')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}

function openItem(date, k) {
  if (k != null) setActive(date, k)
  render()
  showActive()
}

function added(date, exId) {
  const i = addExercise(date, exId)
  if (date === currentDay()) render()
  else openItem(date, i)
}

// Aynı güne ikinci antrenman (örn. sabah kardiyo, akşam Push).
function secondProgram(date, w) {
  const all = state.data.templates.filter((t) => t.exerciseIds.length && t.id !== w.templateId)
  const list = [...all.filter((t) => !t.builtin), ...all.filter((t) => t.builtin)]
  openSheet(
    'Bir program daha',
    h(
      'div',
      { class: 'space-y-2' },
      h('p', { class: 'mb-3 text-sm text-muted' }, 'Bugünkü antrenmanına eklenir. Aradaki boşluk süreye sayılmaz.'),
      list.map((t) =>
        h(
          'button',
          { type: 'button', class: 'flex w-full items-center gap-3 rounded-[22px] bg-surface p-4 text-left active:bg-line', onclick: () => closeSheet(() => applyTemplate(date, t)) },
          h('span', { class: 'min-w-0 flex-1' }, h('span', { class: 'block truncate font-extrabold' }, t.name), h('span', { class: 'block truncate text-sm text-muted' }, groupsOf(t))),
          icon('right', 18),
        ),
      ),
    ),
  )
}

function startButton(date, w) {
  const started = w.items.some((it) => it.sets.length)
  const text = !started ? 'Antrenmana başla' : w.done || allFinished(date, w) ? 'Özeti gör' : 'Antrenmana devam et'
  return h('button', { type: 'button', class: 'mt-4 flex h-16 w-full items-center justify-center gap-2 rounded-[20px] bg-coral text-lg font-extrabold text-white active:opacity-85', onclick: () => openSession() }, text, icon('right', 22))
}

// Bugün için kurulmuş alarmın programı (varsa).
function alarmProgram(date) {
  if (date !== currentDay()) return null
  const day = parseDate(date).getDay()
  const alarm = state.data.settings.alarms.find((a) => a.enabled && a.day === day && a.templateId)
  return alarm ? state.data.templates.find((t) => t.id === alarm.templateId) : null
}

// Programın çalıştırdığı kas grupları, hareket sırasıyla: "Göğüs, Omuz, Kol".
const groupsOf = (t) => [...new Set(t.exerciseIds.map((id) => exercise(id)?.group).filter(Boolean))].join(', ')

// Boş gün: üstte tek bir öneri (alarmın programı, sıradaki program ya da ilk kez açana Full
// Body), altında diğer programlar.
function emptyDay(date, w) {
  const templates = state.data.templates.filter((t) => t.exerciseIds.length)
  const { next, lastDone } = programPlan(date)
  const alarm = alarmProgram(date)
  const own = templates.filter((t) => !t.builtin)
  const first = !own.length && !state.data.workouts.some((x) => x.items.length)
  const lead = date !== currentDay() ? null : alarm || next || (first ? templates.find((t) => t.builtin === 'fullbody') : null)
  const tag = alarm && lead === alarm ? 'Bugünün programı' : first ? 'İlk antrenmanın için' : 'Sırada'
  const when = (t) => (lastDone[t.id] ? `En son ${daysAgo(lastDone[t.id])}` : '')
  // Kullanıcının kendi programları önce gelir.
  const rest = [...own, ...templates.filter((t) => t.builtin)].filter((t) => t !== lead)
  return h(
    'div',
    { class: 'mt-6' },
    lead
      ? h(
          'button',
          { type: 'button', class: 'mb-6 flex w-full items-center gap-3 rounded-[26px] bg-coral p-5 text-left text-white active:opacity-90', onclick: () => applyTemplate(date, lead) },
          h(
            'span',
            { class: 'min-w-0 flex-1' },
            h('span', { class: 'block text-sm font-bold' }, tag),
            h('span', { class: 'block truncate text-[28px] font-extrabold leading-tight' }, lead.name),
            h('span', { class: 'mt-1 block text-sm' }, first ? 'Bütün vücudu tek günde çalıştırır; başlamak için en kolayı.' : [`${lead.exerciseIds.length} hareket: ${groupsOf(lead)}`, when(lead)].filter(Boolean).join('. ')),
          ),
          icon('right', 24),
        )
      : null,
    h('h1', { class: 'px-1 text-[17px] font-extrabold' }, date !== currentDay() ? 'Bu gün için kayıt yok' : lead ? 'Ya da başka bir program' : 'Ne çalışıyorsun?'),
    rest.length
      ? h(
          'div',
          { class: 'mt-3 space-y-2' },
          rest.map((t) =>
            h(
              'button',
              { type: 'button', class: 'flex w-full items-center gap-3 rounded-[22px] bg-surface p-4 text-left active:bg-line', onclick: () => applyTemplate(date, t) },
              h('span', { class: 'min-w-0 flex-1' }, h('span', { class: 'block truncate font-extrabold' }, t.name), h('span', { class: 'block truncate text-sm text-muted' }, [groupsOf(t), when(t)].filter(Boolean).join(' · '))),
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
        onclick: () => pickExercise((e) => added(date, e.id), new Set()),
      },
      icon('plus', 20),
      'Hareketleri tek tek seç',
    ),
    w.note ? dayFooter(date, w) : null,
  )
}

function openBody(date, i, it, ex) {
  const entry = setEntry(date, i, { onDone: (set) => addSet(date, i, set) && openItem(date) })
  return [hints(date, it, ex), shortcuts(date, i), starter(date, i, entry), setRows(date, i), entry.el]
}

// Hareket kartı. Bugün: dokununca Antrenman modu o harekette açılır. Geçmiş gün: kart
// açılır; setler burada girilir ve düzeltilir.
function itemCard(date, i, open) {
  const w = workoutFor(date)
  const it = w.items[i]
  const ex = exercise(it.exerciseId)
  const cardio = ex.kind === 'cardio'
  const last = lastBefore(ex.id, date)
  const linked = i > 0 && w.items[i - 1].linkNext

  const badge = finished(date, it)
    ? h('span', { class: 'flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-coral text-white', role: 'img', 'aria-label': 'Bitti' }, icon('check', 20, 'currentColor', 2.6))
    : h('span', { class: `flex h-10 shrink-0 items-center justify-center rounded-[14px] px-2.5 text-sm font-extrabold ${open ? 'bg-surface' : 'bg-line'}` }, `${workSets(it.sets).length}/${planned(date, it)}`)
  const detail = open || !it.sets.length ? (last ? `Geçen sefer ${setsSummary(last.sets, cardio)}` : 'İlk kez yapılıyor') : setsSummary(it.sets, cardio)

  return h(
    'section',
    { role: 'listitem', 'aria-label': ex.name, id: open ? 'active-item' : null, class: linked ? '' : 'mt-2.5' },
    linked ? h('p', { class: 'flex items-center justify-center gap-1.5 py-1 text-xs font-bold text-lav' }, icon('link', 14), 'Süperset, dinlenmeden devam') : null,
    h(
      'div',
      { class: `rounded-[22px] ${open ? 'bg-line p-3.5' : 'bg-surface'}` },
      h(
        'div',
        { class: 'flex items-center' },
        h(
          'button',
          {
            type: 'button',
            'aria-expanded': date === currentDay() ? null : open ? 'true' : 'false',
            class: `flex min-w-0 flex-1 items-center gap-3 rounded-[22px] text-left ${open ? '' : 'py-3.5 pl-3.5 active:bg-line'}`,
            onclick: () => (date === currentDay() ? openSession(i) : !open && openItem(date, i)),
          },
          h('span', { class: 'min-w-0 flex-1' }, h('span', { class: `block font-extrabold leading-snug ${open ? 'text-xl' : 'truncate'}` }, ex.name), h('span', { class: `block text-sm text-muted ${open ? '' : 'truncate'}` }, detail)),
          badge,
        ),
        h('button', { type: 'button', 'aria-label': `${ex.name}: diğer işlemler`, class: 'flex h-14 w-11 shrink-0 items-center justify-center rounded-[14px] text-muted active:bg-line', onclick: () => itemMenu(date, i) }, icon('more', 20)),
      ),
      open ? openBody(date, i, it, ex) : null,
    ),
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
      ? h(
          'div',
          { class: 'flex flex-col items-center gap-1' },
          button('Bu antrenmanı program olarak kaydet', () => editTemplate(null, w.items.map((it) => it.exerciseId), Object.fromEntries(w.items.map((it) => [it.exerciseId, planned(date, it)]))), 'ghost', 'min-h-11 py-1 text-sm'),
          h(
            'button',
            {
              type: 'button',
              class: 'min-h-11 px-5 text-sm font-bold text-[#a3202f] active:opacity-70',
              onclick: async () => {
                if (!(await clearDay(date))) return
                if (date === currentDay()) stopRest()
                render()
              },
            },
            w.items.some((it) => it.sets.length) ? 'Bu antrenmanı sil' : 'Programı kaldır, başka seç',
          ),
        )
      : null,
  )
}

// Programın hareketlerini ekler; bugünse Antrenman modu açılır.
export function applyTemplate(date, t) {
  addTemplate(date, t)
  if (date === currentDay()) openSession()
  else render()
}
