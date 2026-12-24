// Gelişim: seçili hareketin rekoru, grafiği ve aylık hacmi; kas grubu dengesi ve vücut
// ağırlığı.
import { h, svg, today, addDays, shortDate, parseDate, num, parseNum, isValidDate, GROUPS, MONTHS, groupColor, minutesText } from '../util.js'
import { state, mutate, exercise, history as exHistory, records, oneRM, volume, workSets, isTimed, isAssisted } from '../state.js'
import { ask, go, render, show, card, button, input, select, sectionTitle, empty, icon } from '../ui.js'
import { setsSummary } from '../log.js'

// Grafikte gösterilebilecek ölçüler.
const METRICS = {
  weight: [
    ['1rm', 'Tahmini maksimum', (sets) => Math.max(...sets.map(oneRM)), 'kg'],
    ['max', 'En ağır set', (sets) => Math.max(...sets.map((s) => s.weight || 0)), 'kg'],
    ['volume', 'Hacim', (sets) => volume(sets), 'kg'],
    ['reps', 'Toplam tekrar', (sets) => sets.reduce((n, s) => n + (s.reps || 0), 0), ''],
  ],
  assisted: [
    ['least', 'En az yardım', (sets) => Math.min(...sets.map((s) => s.weight || 0)), 'kg'],
    ['reps', 'Toplam tekrar', (sets) => sets.reduce((n, s) => n + (s.reps || 0), 0), ''],
  ],
  timed: [
    ['sec', 'En uzun süre', (sets) => Math.round(Math.max(...sets.map((s) => (s.minutes || 0) * 60))), 'sn'],
    ['total', 'Toplam süre', (sets) => Math.round(sets.reduce((n, s) => n + (s.minutes || 0) * 60, 0)), 'sn'],
  ],
  cardio: [
    ['km', 'Mesafe', (sets) => sets.reduce((n, s) => n + (s.km || 0), 0), 'km'],
    ['minutes', 'Süre', (sets) => sets.reduce((n, s) => n + (s.minutes || 0), 0), 'dk'],
  ],
}

// Seçilmemişse: kiloda tahmini maksimum (tekrar artışını da gösterir), kilosuz harekette
// tekrar, mesafesiz kardiyoda süre.
const metric = { weight: null, cardio: null, timed: null, assisted: null }
let balanceDays = 7

const pillToggle = (on, text, onclick) =>
  h('button', { type: 'button', 'aria-pressed': on ? 'true' : 'false', class: `rounded-[14px] px-3 py-2 text-sm font-bold ${on ? 'bg-text text-ink' : 'bg-line text-muted'}`, onclick }, text)

export function progressView(arg) {
  const withHistory = state.data.exercises.filter((e) => exHistory(e.id).length)
  const selected = exercise(arg) && exHistory(arg).length ? exercise(arg) : null

  // Seçilmemişse en son yapılan hareketi göster (ısınma dışında seti olan).
  if (!selected && withHistory.length) {
    const hasWork = (it) => workSets(it.sets).length > 0
    const lastWorkout = [...state.data.workouts].reverse().find((w) => w.items.some(hasWork))
    const id = lastWorkout?.items.find(hasWork)?.exerciseId
    if (id && exHistory(id).length) {
      history.replaceState(history.state, '', `#/ilerleme/${id}`)
      return progressView(id)
    }
  }

  const options = GROUPS.flatMap((g) =>
    withHistory
      .filter((e) => e.group === g)
      .sort((a, b) => a.name.localeCompare(b.name, 'tr'))
      .map((e) => [e.id, `${e.name}${e.archived ? ' (arşiv)' : ''}`]),
  )

  return h(
    'div',
    {},
    h(
      'header',
      { class: 'flex items-center justify-between gap-3' },
      h('h1', { class: 'text-[26px] font-extrabold leading-tight' }, 'Gelişim'),
      selected
        ? select(
            { value: selected.id, 'aria-label': 'Hareket', class: '!w-auto max-w-[55%] !bg-surface !py-2.5 text-sm font-bold', onchange: (ev) => go(`#/ilerleme/${ev.target.value}`, true) },
            options,
          )
        : null,
    ),
    selected ? exerciseProgress(selected) : card({ class: 'mt-5' }, empty('Henüz kayıtlı set yok. Antrenman ekledikçe gelişimin burada görünecek.')),
    balance(),
    bodyWeight(),
  )
}

// Son 5 ayın toplam hacmi (kardiyoda mesafe) ve en iyisi; en yeni ay en üstte.
function lastMonths(ex, hist) {
  const cardio = ex.kind === 'cardio'
  const now = parseDate(today())
  return Array.from({ length: 5 }, (_, k) => {
    const d = new Date(now.getFullYear(), now.getMonth() - k, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const sessions = hist.filter((x) => x.date.startsWith(key))
    const amount = sessions.reduce((n, x) => n + (cardio ? x.sets.reduce((m, s) => m + (s.km || 0), 0) : volume(x.sets)), 0)
    return { name: MONTHS[d.getMonth()], amount }
  })
}

// Etiket, çubuk ve değerden oluşan satırlar.
const bars = (rows) => {
  const max = Math.max(1, ...rows.map((r) => r.amount))
  return h(
    'ul',
    { class: 'space-y-2.5' },
    rows.map((r) =>
      h(
        'li',
        { class: 'grid grid-cols-[4.5rem_1fr_auto] items-center gap-2 text-sm' },
        h('span', { class: r.amount ? '' : 'text-muted' }, r.name),
        h('span', { class: 'h-4 overflow-hidden rounded-full bg-line', 'aria-hidden': 'true' }, h('span', { class: 'block h-full rounded-full', style: `width:${(r.amount / max) * 100}%;background:${r.color || 'var(--color-coral)'}` })),
        h('span', { class: `min-w-8 text-right font-extrabold tabular-nums ${r.amount ? '' : 'text-muted'}` }, r.text),
      ),
    ),
  )
}

function exerciseProgress(ex) {
  const timed = isTimed(ex)
  const assisted = isAssisted(ex)
  const kind = assisted ? 'assisted' : timed ? 'timed' : ex.kind === 'cardio' ? 'cardio' : 'weight'
  const cardio = ex.kind === 'cardio'
  const hist = exHistory(ex.id)
  const rec = records(ex.id)
  const months = lastMonths(ex, hist)
  const unitBest = timed ? 'sn' : cardio ? 'km' : 'kg'

  const firstBest = Math.max(...hist[0].sets.map((s) => (timed ? Math.round((s.minutes || 0) * 60) : cardio ? s.km || 0 : s.weight || 0)))
  const recordValue = timed ? Math.round(rec.minutes * 60) : cardio ? rec.km : rec.weight
  // Kilosuz hareketin rekoru tek sette en çok tekrardır.
  const bestReps = (sets) => Math.max(...sets.map((s) => s.reps || 0))
  const repRecord = !cardio && !assisted && !rec.weight ? Math.max(...hist.map((x) => bestReps(x.sets))) : 0
  const heavier = assisted ? 0 : recordValue - firstBest
  const eased = assisted ? Math.min(...hist[0].sets.map((s) => s.weight || 0)) - rec.weight : 0
  const stronger = assisted || cardio || !rec.weight ? 0 : Math.round((rec.oneRM - Math.max(...hist[0].sets.map(oneRM))) * 2) / 2
  const gainText = eased > 0
    ? `${num(eased)} kg daha az yardım`
    : assisted
      ? ''
      : repRecord
    ? repRecord > bestReps(hist[0].sets) && `+${repRecord - bestReps(hist[0].sets)} tekrar`
    : heavier > 0
      ? `+${num(heavier)} ${unitBest}`
      : stronger > 0 && `tahmini maksimum +${num(stronger)} kg`
  const active = metric[kind] || (assisted ? 'least' : timed ? 'sec' : cardio ? (rec.km ? 'km' : 'minutes') : rec.weight ? '1rm' : 'reps')
  const [, label, fn, unit] = METRICS[kind].find((m) => m[0] === active)
  const points = hist.map((x) => ({ date: x.date, value: fn(x.sets) }))

  return [
    h(
      'section',
      { class: 'mt-5 rounded-[22px] bg-line p-4', 'aria-label': 'Rekor ve grafik' },
      h(
        'div',
        { class: 'flex items-end justify-between gap-3' },
        h(
          'p',
          {},
          h('span', { class: 'block text-sm text-muted' }, timed ? 'En uzun süre' : cardio ? 'En uzun mesafe' : assisted ? 'En az yardım' : repRecord ? 'Bir sette en çok' : 'Rekor'),
          h('span', { class: 'text-[44px] font-extrabold leading-none' }, recordValue || repRecord ? num(recordValue || repRecord) : '—'),
          recordValue || repRecord ? h('span', { class: 'ml-1 font-bold' }, repRecord ? 'tekrar' : unitBest) : null,
        ),
        gainText ? h('p', { class: 'pb-1 text-right text-sm font-bold text-coral' }, `İlk kayıttan beri ${gainText}`) : null,
      ),
      h('div', { class: 'mt-3' }, chart(points, unit, undefined, active === '1rm')),
      h('p', { class: 'mb-3 mt-1 text-center text-xs text-muted' }, active === 'least' ? 'Kullandığın yardım (kg). Çizgi indikçe güçleniyorsun.' : active === '1rm' ? 'Tek tekrarda kaldırabileceğin tahmini kilo: o güne kadarki en iyin. Soluk noktalar, daha düşük kalan günler.' : `${label}${unit ? ` (${unit})` : ''}, antrenman başına`),
      h(
        'div',
        { class: 'flex flex-wrap gap-1.5' },
        METRICS[kind].map(([key, text]) =>
          h(
            'button',
            {
              type: 'button',
              'aria-pressed': active === key ? 'true' : 'false',
              class: `rounded-[14px] px-3 py-2 text-sm font-bold ${active === key ? 'bg-text text-ink' : 'bg-surface text-muted'}`,
              onclick: () => {
                metric[kind] = key
                render()
              },
            },
            text,
          ),
        ),
      ),
    ),
    h(
      'div',
      { class: 'mt-2.5 grid grid-cols-3 gap-2' },
      assisted
        ? [stat('En az yardım', `${num(rec.weight)} kg`), stat('Antrenman', rec.sessions), stat('İlk kayıt', shortDate(hist[0].date))]
        : cardio
        ? [stat('En uzun süre', rec.minutes ? minutesText(rec.minutes) : '—'), stat('Antrenman', rec.sessions), stat('İlk kayıt', shortDate(hist[0].date))]
        : [stat('Tahmini maks.', rec.oneRM ? `${num(Math.round(rec.oneRM * 2) / 2)} kg` : '—'), stat('Antrenman', rec.sessions), stat('İlk kayıt', shortDate(hist[0].date))],
    ),
    repRecord || timed || assisted ? null : card({ class: 'mt-2.5' }, h('h2', { class: 'mb-3 font-extrabold' }, cardio ? 'Aylık mesafe (km)' : 'Aylık hacim (kg)'), bars(months.map((m) => ({ ...m, text: m.amount ? num(Math.round(m.amount)) : '—' })))),
    h(
      'details',
      { class: 'mt-2.5 rounded-[22px] bg-surface' },
      h('summary', { class: 'cursor-pointer px-4 py-4 font-extrabold' }, `Geçmiş · ${hist.length} antrenman`),
      h(
        'div',
        { class: 'px-2 pb-2' },
        [...hist]
          .reverse()
          .slice(0, 30)
          .map((x) =>
            h(
              'button',
              { type: 'button', class: 'flex w-full gap-3 rounded-2xl px-3 py-2.5 text-left text-sm active:bg-line', onclick: () => go(`#/antrenman/${x.date}`) },
              h('span', { class: 'w-14 shrink-0 text-muted' }, shortDate(x.date)),
              h('span', { class: 'flex-1' }, setsSummary(x.sets, cardio)),
            ),
          ),
      ),
    ),
  ]
}

const stat = (label, value) =>
  h('div', { class: 'rounded-[22px] bg-surface px-2 py-3 text-center' }, h('p', { class: 'text-xs text-muted' }, label), h('p', { class: 'mt-0.5 font-extrabold' }, value))

// Kas grubu dengesi: son 7/30 günde grup başına set sayısı.
function balance() {
  const from = addDays(today(), -(balanceDays - 1))
  const counts = Object.fromEntries(GROUPS.map((g) => [g, 0]))
  for (const w of state.data.workouts) {
    if (w.date < from || w.date > today()) continue
    for (const it of w.items) {
      const g = exercise(it.exerciseId)?.group
      if (g) counts[g] += workSets(it.sets).length
    }
  }
  const groups = GROUPS.filter((g) => counts[g] || !['Kardiyo', 'Diğer'].includes(g))
  const total = groups.reduce((n, g) => n + counts[g], 0)
  const neglected = groups.filter((g) => !counts[g] && g !== 'Kardiyo' && g !== 'Diğer')

  return [
    sectionTitle(
      'Kas grubu dengesi',
      h('div', { class: 'flex gap-1.5' }, [7, 30].map((d) => pillToggle(balanceDays === d, `${d} gün`, () => { balanceDays = d; render() }))),
    ),
    card(
      { 'aria-label': `Kas grubu dengesi, son ${balanceDays} gün` },
      h('p', { class: 'mb-3 text-sm text-muted' }, total ? `Son ${balanceDays} günde yapılan set` : `Son ${balanceDays} günde set yok`),
      bars(groups.map((g) => ({ name: g, amount: counts[g], text: counts[g], color: groupColor(g).hex }))),
      total && neglected.length ? h('p', { class: 'mt-3 text-sm font-bold text-coral' }, `Hiç çalışılmadı: ${neglected.join(', ')}`) : null,
    ),
  ]
}

// Basit çizgi grafik: yatay eksen zaman, dikey eksen değer.
// best: çizgi o güne kadarki en iyiyi izler, o günün değeri soluk nokta olur. Kilo artınca
// tekrar doğal olarak düştüğü için tahmini maksimum böyle gösterilir.
export function chart(points, unit, color = '#c9451c', best = false) {
  if (points.length < 2) {
    return h('p', { class: 'py-8 text-center text-sm text-muted' }, points.length ? 'Grafik için en az iki kayıt gerekiyor.' : 'Kayıt yok.')
  }
  const W = 320
  const H = 160
  const P = { l: 36, r: 10, t: 10, b: 22 }
  const times = points.map((p) => parseDate(p.date).getTime())
  const values = points.map((p) => p.value)
  const [t0, t1] = [Math.min(...times), Math.max(...times)]
  let [v0, v1] = [Math.min(...values), Math.max(...values)]
  if (v0 === v1) [v0, v1] = [v0 - 1, v1 + 1]
  const pad = (v1 - v0) * 0.1
  v0 = Math.max(0, v0 - pad)
  v1 += pad
  const x = (t) => P.l + ((t - t0) / (t1 - t0 || 1)) * (W - P.l - P.r)
  const y = (v) => P.t + (1 - (v - v0) / (v1 - v0)) * (H - P.t - P.b)
  let top = -Infinity
  const line = points.map((p) => (best ? (top = Math.max(top, p.value)) : p.value))
  const coords = line.map((v, i) => [x(times[i]), y(v)])
  // Kayıt çoksa noktalar üst üste biner; yalnızca sonuncusu kalır.
  const many = points.length > 40

  const grid = [v0, (v0 + v1) / 2, v1].map((v) => [
    svg('line', { x1: P.l, x2: W - P.r, y1: y(v), y2: y(v), stroke: '#f3cdb6', 'stroke-width': 1 }),
    svg('text', { x: P.l - 4, y: y(v) + 3, 'text-anchor': 'end', 'font-size': 11, fill: '#83594c' }, num(Math.round(v * 10) / 10)),
  ])
  return svg(
    'svg',
    { viewBox: `0 0 ${W} ${H}`, class: 'w-full', role: 'img', 'aria-label': 'İlerleme grafiği' },
    grid,
    best && !many ? points.map((p, i) => (p.value < line[i] ? svg('circle', { cx: x(times[i]), cy: y(p.value), r: 3, fill: color, opacity: 0.35 }, svg('title', {}, `${shortDate(p.date)}: ${num(p.value)} ${unit}`)) : null)) : null,
    svg('polyline', { points: coords.map((c) => c.join(',')).join(' '), fill: 'none', stroke: color, 'stroke-width': 4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }),
    coords.map(([cx, cy], i) =>
      many && i < coords.length - 1 ? null : svg('circle', { cx, cy, r: i === coords.length - 1 ? 6 : 3.5, fill: i === coords.length - 1 ? color : '#ffffff', stroke: color, 'stroke-width': 2 }, svg('title', {}, `${shortDate(points[i].date)}: ${num(line[i])} ${unit}`)),
    ),
    svg('text', { x: P.l, y: H - 6, 'font-size': 11, fill: '#83594c' }, shortDate(points[0].date)),
    svg('text', { x: W - P.r, y: H - 6, 'text-anchor': 'end', 'font-size': 11, fill: '#83594c' }, shortDate(points[points.length - 1].date)),
  )
}

function bodyWeight() {
  const list = state.data.bodyWeights
  const last = list[list.length - 1]
  const kg = input({ inputmode: 'decimal', placeholder: 'kg', 'aria-label': 'Vücut ağırlığı (kg)', value: last ? String(last.kg).replace('.', ',') : '' })
  const date = input({ type: 'date', value: today(), max: today(), 'aria-label': 'Tarih', class: '!px-3 text-sm' })

  async function save() {
    const value = parseNum(kg.value)
    if (!value) return show('Kilonu gir.', false)
    if (!isValidDate(date.value)) return show('Tarihi seç.', false)
    try {
      await mutate('PUT', `/api/bodyweights/${date.value}`, { kg: value })
      show('Kaydedildi.')
      render()
    } catch {
      // mutate hatayı gösterdi
    }
  }
  async function remove(d) {
    if (!(await ask(`${shortDate(d)} kaydı silinsin mi?`))) return
    try {
      await mutate('DELETE', `/api/bodyweights/${d}`)
      render()
    } catch {
      // mutate hatayı gösterdi
    }
  }

  const diff = list.length >= 2 ? last.kg - list[0].kg : 0
  return [
    sectionTitle('Vücut ağırlığı'),
    card(
      {},
      h('div', { class: 'grid grid-cols-[4.75rem_minmax(0,1fr)_auto] gap-2' }, kg, date, button('Kaydet', save, 'primary', 'px-4')),
      list.length
        ? h(
            'p',
            { class: 'mt-3 text-sm text-muted' },
            `Son: ${num(last.kg)} kg (${shortDate(last.date)})`,
            list.length >= 2 ? ` · başlangıçtan ${diff > 0 ? '+' : ''}${num(Math.round(diff * 10) / 10)} kg` : '',
          )
        : null,
      list.length >= 2 ? h('div', { class: 'mt-3' }, chart(list.map((b) => ({ date: b.date, value: b.kg })), 'kg', '#1f7a6c')) : null,
      list.length
        ? h(
            'div',
            { class: 'mt-2' },
            [...list]
              .reverse()
              .slice(0, 6)
              .map((b) =>
                h(
                  'div',
                  { class: 'flex items-center justify-between py-1.5 text-sm' },
                  h('span', { class: 'text-muted' }, shortDate(b.date)),
                  h('span', { class: 'flex-1 px-4' }, `${num(b.kg)} kg`),
                  h('button', { type: 'button', 'aria-label': 'Sil', class: 'flex h-9 w-9 items-center justify-center rounded-full text-muted active:bg-line', onclick: () => remove(b.date) }, icon('x', 14)),
                ),
              ),
          )
        : null,
    ),
  ]
}
