// Takvim: ayın günleri haftalara dizili; gidilen günler dolu. Altında seri ve ayın
// antrenmanları.
import { h, today, ymd, parseDate, addDays, weekStart, WEEKDAYS, WEEKDAYS_SHORT, MONTHS, num, hoursMinutes } from '../util.js'
import { state, exercise, attendedDates, hasSets, itemVolume, workoutMinutes } from '../state.js'
import { go, roundBtn, empty, sectionTitle } from '../ui.js'

// Bir antrenmanda çalışılan kas grupları (sırayla, tekrarsız).
function groupsOf(w) {
  const out = []
  for (const it of w.items) {
    const g = exercise(it.exerciseId)?.group
    if (it.sets.length && g && !out.includes(g)) out.push(g)
  }
  return out
}

export function stats() {
  const days = attendedDates()
  const t = today()
  const thisWeek = weekStart(t)
  const count = (from, to) => [...days].filter((d) => d >= from && d <= to).length

  // Seri: art arda en az bir gün gidilen hafta sayısı. İçinde bulunulan hafta henüz
  // bitmediği için boşsa seriyi bozmaz.
  let streak = 0
  let week = count(thisWeek, addDays(thisWeek, 6)) ? thisWeek : addDays(thisWeek, -7)
  while (count(week, addDays(week, 6))) {
    streak++
    week = addDays(week, -7)
  }
  return { week: count(thisWeek, addDays(thisWeek, 6)), streak, total: days.size }
}

export function calendarView(arg) {
  const month = /^\d{4}-\d{2}$/.test(arg) ? arg : today().slice(0, 7)
  const first = parseDate(`${month}-01`)
  const prevMonth = ymd(new Date(first.getFullYear(), first.getMonth() - 1, 1)).slice(0, 7)
  const nextMonth = ymd(new Date(first.getFullYear(), first.getMonth() + 1, 1)).slice(0, 7)
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const t = today()
  const s = stats()

  const byDate = new Map(state.data.workouts.filter(hasSets).map((w) => [w.date, w]))
  const monthWorkouts = [...byDate.values()].filter((w) => w.date.startsWith(month))
  const monthCount = monthWorkouts.length

  // Pazartesiden başlayan ay tablosu.
  const lead = (first.getDay() + 6) % 7
  const cells = Array.from({ length: daysInMonth }, (_, k) => {
    const d = k + 1
    const date = `${month}-${String(d).padStart(2, '0')}`
    const on = byDate.has(date)
    const look = on ? 'bg-coral font-extrabold text-white' : date > t ? 'text-muted' : 'bg-line/60'
    return h(
      'button',
      {
        type: 'button',
        'aria-label': `${d} ${MONTHS[first.getMonth()]}${on ? ', antrenman var' : ''}`,
        'aria-current': date === t ? 'date' : null,
        class: `flex aspect-square items-center justify-center rounded-[14px] text-[15px] font-bold active:opacity-80 ${look} ${date === t ? 'ring-2 ring-text' : ''}`,
        onclick: () => go(`#/antrenman/${date}`),
      },
      d,
    )
  })
  const grid = h(
    'section',
    { class: 'mt-5 grid grid-cols-7 gap-1.5 rounded-[22px] bg-surface p-3.5', 'aria-label': `${MONTHS[first.getMonth()]}: ${monthCount} antrenman` },
    [1, 2, 3, 4, 5, 6, 0].map((d) => h('span', { class: 'pb-1 text-center text-xs text-muted', 'aria-hidden': 'true' }, WEEKDAYS_SHORT[d])),
    lead ? h('span', { style: `grid-column: span ${lead}`, 'aria-hidden': 'true' }) : null,
    cells,
  )

  const stat = (value, label) =>
    h('div', { class: 'rounded-[22px] bg-surface p-3.5' }, h('p', { class: 'text-[32px] font-extrabold leading-none' }, value), h('p', { class: 'mt-1 text-sm text-muted' }, label))
  const totals = h('section', { class: 'mt-2.5 grid grid-cols-3 gap-2.5' }, stat(s.streak, 'hafta seri'), stat(s.week, 'bu hafta'), stat(s.total, 'antrenman'))

  const list = [...monthWorkouts].reverse()
  return h(
    'div',
    {},
    h(
      'header',
      { class: 'flex items-center justify-between' },
      roundBtn('left', () => go(`#/takvim/${prevMonth}`, true), 'Önceki ay'),
      h('h1', { class: 'text-[22px] font-extrabold' }, `${MONTHS[first.getMonth()]} ${first.getFullYear()}`),
      roundBtn('right', () => go(`#/takvim/${nextMonth}`, true), 'Sonraki ay'),
    ),
    grid,
    month !== t.slice(0, 7) ? h('div', { class: 'text-center' }, h('button', { type: 'button', class: 'mt-2 py-2 text-sm font-bold text-coral', onclick: () => go(`#/takvim/${t.slice(0, 7)}`, true) }, 'Bu aya dön')) : null,
    totals,
    sectionTitle(month === t.slice(0, 7) ? 'Bu ayın antrenmanları' : `${MONTHS[first.getMonth()]} antrenmanları`),
    list.length
      ? h(
          'section',
          { class: 'space-y-2', 'aria-label': 'Bu ayın antrenmanları' },
          list.map((w) => {
            const groups = groupsOf(w)
            const vol = w.items.reduce((n, it) => n + itemVolume(it), 0)
            const min = workoutMinutes(w)
            const d = parseDate(w.date)
            return h(
              'button',
              { type: 'button', class: 'flex w-full items-center gap-3 rounded-[22px] bg-surface px-4 py-3 text-left active:bg-line', onclick: () => go(`#/antrenman/${w.date}`) },
              h(
                'span',
                { class: 'min-w-0 flex-1' },
                h('span', { class: 'block font-extrabold' }, w.date === t ? 'Bugün' : `${d.getDate()} ${WEEKDAYS[d.getDay()]}`),
                h('span', { class: 'block text-sm text-muted' }, groups.join(', ')),
              ),
              h('span', { class: 'shrink-0 text-right text-sm' }, vol ? h('span', { class: 'block font-bold' }, `${num(Math.round(vol))} kg`) : null, min ? h('span', { class: 'block text-muted' }, hoursMinutes(min)) : null),
            )
          }),
        )
      : empty('Bu ay henüz antrenman yok.'),
  )
}
