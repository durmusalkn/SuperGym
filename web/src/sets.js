// Set girme ve düzeltme parçaları: Antrenman modu ile geçmiş günlerin listesi ortak kullanır.
import { h, num, shortDate, parseNum } from './util.js'
import { state, exercise, workoutFor, records, workSets, suggestion, lastBefore, history, isBodyweight, activeExercises } from './state.js'
import { ask, openSheet, closeSheet, render, icon } from './ui.js'
import { editExercise, pickExercise } from './sheets.js'
import { howto } from './howto.js'
import { setsSummary, editSet, toggleWarmup, removeSet, toggleLink, moveItem, removeItem, prefill, oddSet, swapItem } from './log.js'

// Kutuda gösterilecek sayı: 0 ise boş, ondalık ayırıcı virgül.
const field = (n) => (n ? String(n).replace('.', ',') : '')
const round2 = (v) => Math.round(v * 100) / 100

// − değer + kutusu; değer elle de yazılabilir. big: Antrenman modundaki tam genişlik hali.
function stepper(value, step, unit, label, { integer = false, big = false, onchange = () => {} } = {}) {
  const inp = h('input', {
    inputmode: integer ? 'numeric' : 'decimal',
    value: field(value),
    placeholder: '0',
    'aria-label': label,
    class: `w-full bg-transparent text-center font-extrabold leading-tight tabular-nums outline-none placeholder:text-zinc-600 ${big ? 'text-[32px] [@media(max-height:700px)]:text-[24px]' : 'text-[22px]'}`,
    oninput: () => {
      paintUnit()
      onchange()
    },
  })
  const unitEl = h('span', { class: `leading-none text-muted ${big ? 'text-sm' : 'text-xs'}` })
  const get = () => parseNum(inp.value)
  const paintUnit = () => (unitEl.textContent = typeof unit === 'function' ? unit(get()) : unit)
  paintUnit()
  const set = (v) => {
    inp.value = field(Math.max(0, integer ? Math.round(v) : round2(v)))
    paintUnit()
    onchange()
  }
  inp.onchange = () => set(get())
  const btn = (text, d, aria) =>
    h(
      'button',
      { type: 'button', 'aria-label': aria, ...holdable(() => set(get() + d)), class: `shrink-0 touch-manipulation select-none rounded-[16px] font-bold text-coral ${big ? 'h-16 w-20 bg-line text-3xl active:bg-zinc-700 [@media(max-height:700px)]:h-12' : 'h-14 w-11 text-2xl active:bg-line'}` },
      text,
    )
  const el = h(
    'div',
    { class: `flex items-center rounded-[20px] bg-surface focus-within:ring-2 focus-within:ring-coral ${big ? 'p-1' : ''}` },
    btn('−', -step, `${label} azalt`),
    h('label', { class: 'flex min-w-0 flex-1 flex-col items-center py-1' }, inp, unitEl),
    btn('+', step, `${label} artır`),
  )
  return { el, get, set }
}

// Basılı tutunca hızla tekrarlayan düğme. Tutma bitince gelen tıklama ayrıca sayılmaz.
function holdable(step) {
  let timer = null
  let repeated = false
  const stop = () => {
    clearInterval(timer)
    clearTimeout(timer)
    timer = null
  }
  return {
    onpointerdown: (ev) => {
      stop()
      repeated = false
      const btn = ev.currentTarget
      timer = setTimeout(() => {
        repeated = true
        timer = setInterval(() => (btn.isConnected ? step() : stop()), 90)
      }, 400)
    },
    onpointerup: stop,
    onpointerleave: stop,
    onpointercancel: stop,
    oncontextmenu: (ev) => ev.preventDefault(),
    onclick: () => {
      stop()
      if (!repeated) step()
      repeated = false
    },
  }
}

// Vücut ağırlığıyla yapılan harekette kilo kutusu ek ağırlıktır.
const weightUnit = (ex) => (isBodyweight(ex) ? (v) => (v ? 'kg ek ağırlık' : 'vücut ağırlığı') : 'kg')

// Yazılıp henüz tamamlanmayan değerler: ekran yeniden çizilse de kaybolmaz.
let draft = null

// Sıradaki setin girişi. onDone(set): "Tamamla"ya basılınca. Yükseklik hep aynıdır; Antrenman
// modunda düğmeler ekranın altında kıpırdamadan durur.
export function setEntry(date, i, { big = false, onDone }) {
  const it = workoutFor(date).items[i]
  const ex = exercise(it.exerciseId)
  const cardio = ex.kind === 'cardio'
  const rpeOn = !cardio && state.data.settings.showRpe
  const key = `${date}/${ex.id}/${it.sets.length}`
  const start = draft?.key === key ? draft : { ...prefill(date, it), rpe: 0, warmup: false }
  let warmup = start.warmup

  const keep = () => (draft = { key, warmup, ...(cardio ? { minutes: A.get(), km: B.get() } : { weight: A.get(), reps: B.get() }), rpe: R?.get() || 0 })
  const opt = { big, onchange: keep }
  const A = cardio ? stepper(start.minutes, 1, 'dk', 'Süre', opt) : stepper(start.weight, ex.increment || 2.5, weightUnit(ex), 'Kilo', opt)
  const B = cardio ? stepper(start.km, 0.5, 'km', 'Mesafe', opt) : stepper(start.reps, 1, 'tekrar', 'Tekrar', { ...opt, integer: true })
  const R = rpeOn ? stepper(start.rpe, 0.5, 'RPE', 'Zorluk (RPE)', { onchange: keep }) : null

  const setNo = workSets(it.sets).length + 1
  const title = h('span', { class: 'min-w-0 flex-1 truncate text-[17px] font-extrabold' })
  const warmBtn = h(
    'button',
    {
      type: 'button',
      onclick: () => {
        warmup = !warmup
        keep()
        paint()
      },
    },
    'Isınma',
  )
  const paint = () => {
    title.textContent = warmup ? 'Isınma seti' : `${setNo}. set`
    warmBtn.setAttribute('aria-pressed', warmup ? 'true' : 'false')
    warmBtn.className = `h-11 shrink-0 rounded-[16px] px-4 text-sm font-bold ${warmup ? 'bg-mint text-white' : big ? 'bg-line text-muted' : 'bg-surface text-muted'}`
  }
  paint()

  const el = h(
    'div',
    { class: big ? '' : 'mt-3' },
    h('div', { class: 'flex h-11 items-center gap-2 px-1' }, title, cardio ? null : warmBtn),
    h('div', { class: `mt-2 grid gap-2 ${big ? '' : 'grid-cols-2'}` }, A.el, B.el, R ? h('div', { class: big ? '' : 'col-span-2' }, R.el) : null),
    h(
      'button',
      {
        type: 'button',
        class: `mt-2 flex w-full items-center justify-center gap-2 rounded-[20px] bg-coral font-extrabold text-white active:opacity-85 ${big ? 'h-[72px] text-xl [@media(max-height:700px)]:h-14' : 'h-14'}`,
        onclick: async () => {
          const set = cardio ? { minutes: A.get(), km: B.get() } : { weight: A.get(), reps: Math.round(B.get()) }
          if (warmup) set.warmup = true
          if (R?.get()) set.rpe = Math.min(10, Math.max(1, Math.round(R.get() * 2) / 2))
          const odd = oddSet(date, ex, set, it.sets)
          if (odd && !(await ask(odd))) return
          onDone(set)
        },
      },
      icon('check', big ? 26 : 20, 'currentColor', 2.6),
      'Tamamla',
    ),
  )
  return { el, setWeight: A.set, setReps: B.set }
}

// İlk kez yapılan harekette boş kutular yerine: nasıl başlanacağı ve sık kullanılan değerler.
export function starter(date, i, entry) {
  const it = workoutFor(date).items[i]
  const ex = exercise(it.exerciseId)
  if (ex.kind === 'cardio' || it.sets.length || lastBefore(ex.id, date)) return null
  const body = isBodyweight(ex)
  const weights = /dumbbell/i.test(ex.name) ? [5, 7.5, 10, 12.5, 15] : ex.compound ? [20, 30, 40, 50, 60] : [5, 10, 15, 20, 25]
  const chips = (label, values, unit, set) =>
    h(
      'div',
      { class: 'mt-2 flex items-center gap-1.5', role: 'group', 'aria-label': label },
      values.map((v) =>
        h('button', { type: 'button', 'aria-label': `${field(v)} ${unit}`, class: 'h-11 min-w-0 flex-1 rounded-[14px] bg-surface font-bold tabular-nums active:bg-zinc-700', onclick: () => set(v) }, field(v)),
      ),
      h('span', { class: 'w-11 text-sm text-muted' }, unit),
    )
  return h(
    'div',
    { class: 'mt-3 rounded-[20px] bg-line p-3' },
    h('p', { class: 'text-sm' }, body ? 'İlk seferinde rahat yapabildiğin tekrarı yaz.' : `Son tekrarları zorlanarak ama düzgün yapabildiğin bir kilo seç. Emin değilsen en hafifiyle başla.`),
    body ? null : chips('Sık kullanılan kilolar', weights, 'kg', entry.setWeight),
    chips('Sık kullanılan tekrarlar', [6, 8, 10, 12, 15], 'tekrar', entry.setReps),
  )
}

// Hareketin kısa anlatımı (yalnızca hazır hareketlerde).
export function showHowto(ex) {
  const x = howto(ex)
  if (!x) return
  openSheet(
    ex.name,
    h(
      'div',
      { class: 'space-y-3' },
      h('p', { class: 'text-sm font-bold text-muted' }, ex.muscle && ex.muscle !== ex.group ? `${ex.group}: ${ex.muscle}` : ex.group),
      h('div', { class: 'rounded-[20px] bg-surface p-4' }, h('h3', { class: 'font-extrabold' }, 'Nasıl yapılır?'), h('p', { class: 'mt-1 leading-relaxed' }, x.text)),
      h('div', { class: 'rounded-[20px] bg-line p-4' }, h('h3', { class: 'font-extrabold' }, 'Dikkat'), h('p', { class: 'mt-1 leading-relaxed' }, x.tip)),
      h('p', { class: 'px-1 text-sm text-muted' }, 'Emin değilsen ilk seferinde salondaki eğitmene göster. Ağrı olursa bırak.'),
    ),
  )
}

export const howtoButton = (ex) =>
  howto(ex)
    ? h('button', { type: 'button', class: 'mt-1 flex h-10 items-center gap-1.5 text-sm font-bold text-coral active:opacity-70', onclick: () => showHowto(ex) }, icon('info', 18), 'Nasıl yapılır?')
    : null

// Alet doluysa: aynı kası çalıştıran, bugünün listesinde olmayan hareketler. Önce daha önce
// yapılanlar, sonra puanı yüksek olanlar.
export function swapSheet(date, i) {
  const w = workoutFor(date)
  const ex = exercise(w.items[i].exerciseId)
  const inDay = new Set(w.items.map((it) => it.exerciseId))
  const times = (e) => history(e.id).length
  const list = activeExercises()
    .filter((e) => !inDay.has(e.id) && e.kind === ex.kind && e.group === ex.group && e.muscle === ex.muscle && e.rating !== 1)
    .sort((a, b) => Math.sign(times(b)) - Math.sign(times(a)) || (b.rating || 3) - (a.rating || 3) || (b.compound === ex.compound) - (a.compound === ex.compound))
    .slice(0, 8)
  const swap = (e) => {
    swapItem(date, i, e.id)
    render()
  }
  const row = (title, sub, fn) =>
    h('button', { type: 'button', class: 'flex min-h-14 w-full items-center gap-3 rounded-[18px] bg-surface px-4 py-2 text-left active:bg-line', onclick: fn }, h('span', { class: 'min-w-0 flex-1' }, h('span', { class: 'block font-extrabold' }, title), sub ? h('span', { class: 'block text-sm text-muted' }, sub) : null), icon('right', 18))
  openSheet(
    'Yerine ne yapacaksın?',
    h(
      'div',
      { class: 'space-y-2' },
      h('p', { class: 'mb-3 text-sm text-muted' }, `${ex.name} yerine${ex.muscle ? `, aynı kas: ${ex.muscle}` : ''}. Yalnızca bu antrenman değişir, programın aynı kalır.`),
      list.map((e) => {
        const last = lastBefore(e.id, date)
        return row(e.name, last ? `Geçen sefer ${setsSummary(last.sets, e.kind === 'cardio')}` : 'İlk kez', () => closeSheet(() => swap(e)))
      }),
      row('Başka bir hareket seç', '', () => closeSheet(() => pickExercise(swap, inDay))),
    ),
  )
}

// Girilen setler: kutular doğrudan düzenlenebilir; numaraya dokununca ısınma seti olur ya
// da geri döner; çöp kutusu seti sorarak siler.
export function setRows(date, i, box = 'bg-surface') {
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

  const cols = rpeOn ? 'grid-cols-[2.75rem_1fr_1fr_3.25rem_2.75rem]' : 'grid-cols-[2.75rem_1fr_1fr_2.75rem]'
  let workNo = 0
  const body = !cardio && isBodyweight(ex)
  // Alışılmadık değer sorulur; onaylanmazsa kutu eski haline döner.
  const edit = (j, key) => async (v, inp) => {
    const others = it.sets.filter((_, k) => k !== j)
    const odd = key === 'weight' || key === 'reps' ? oddSet(date, ex, { [key]: parseNum(v) }, others) : ''
    if (odd && !(await ask(odd))) return void (inp.value = field(it.sets[j][key]))
    editSet(date, i, j, key, v)
  }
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
            class: `relative h-11 rounded-[14px] font-extrabold active:opacity-80 ${s.warmup ? 'bg-mint/15 text-mint' : 'bg-coral text-white'}`,
            onclick: () => toggleWarmup(date, i, j),
          },
          s.warmup ? 'I' : workNo,
          j === prIndex ? h('span', { class: 'absolute -right-1 -top-1 rounded-md bg-sun px-1 text-[10px] font-extrabold text-white' }, 'PR') : null,
        ),
        cellInput(s[keyA], 'decimal', cardio ? 'dk' : body ? 'ek kg' : 'kg', box, edit(j, keyA)),
        cellInput(s[keyB], cardio ? 'decimal' : 'numeric', cardio ? 'km' : 'tekrar', box, edit(j, keyB), !rpeOn),
        rpeOn ? cellInput(s.rpe, 'decimal', 'RPE', box, edit(j, 'rpe'), false) : null,
        h(
          'button',
          { type: 'button', 'aria-label': 'Seti sil', class: 'flex h-11 items-center justify-center rounded-[14px] text-muted active:bg-line', onclick: () => removeSet(date, i, j) },
          icon('trash', 18),
        ),
      ),
    ),
  )
}

// Birim kutunun içinde yazar; değer ve birim birlikte ortalanır.
function cellInput(value, mode, label, box, onchange, unit = true) {
  const size = (v) => `width:${Math.max(2, v.length + 0.5)}ch`
  const inp = h('input', {
    inputmode: mode,
    value: field(value),
    'aria-label': label,
    placeholder: unit ? '0' : label,
    class: `bg-transparent py-2 text-base font-bold tabular-nums outline-none placeholder:text-zinc-600 ${unit ? 'text-right' : 'w-full text-center'}`,
    style: unit ? size(field(value)) : null,
    oninput: (ev) => unit && (ev.target.style = size(ev.target.value)),
    onchange: (ev) => onchange(ev.target.value, ev.target),
  })
  return h('label', { class: `flex h-11 min-w-0 items-center justify-center gap-1 rounded-[14px] focus-within:ring-2 focus-within:ring-coral ${box}` }, inp, unit ? h('span', { class: 'text-sm text-muted' }, label) : null)
}

// Öneri ya da rekor, hareketin kalıcı notu.
export function hints(date, it, ex) {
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

// "⋯" menüsü: seyrek kullanılan işlemler. extra: [simge, ad, işlem] listesi.
export function itemMenu(date, i, extra = []) {
  const w = workoutFor(date)
  const it = w.items[i]
  const ex = exercise(it.exerciseId)
  const more = i < w.items.length - 1
  const row = (name, label, fn, cls = '') =>
    h('button', { type: 'button', class: `flex h-14 w-full items-center gap-3 rounded-[18px] bg-surface px-4 text-left font-bold active:bg-line ${cls}`, onclick: () => closeSheet(fn) }, icon(name, 20), label)
  openSheet(
    ex.name,
    h(
      'div',
      { class: 'space-y-2' },
      howto(ex) ? row('info', 'Nasıl yapılır?', () => showHowto(ex)) : null,
      row('swap', 'Başka hareketle değiştir', () => swapSheet(date, i)),
      more ? row('link', it.linkNext ? 'Süperseti ayır' : `Süperset yap: ${exercise(w.items[i + 1].exerciseId).name} ile`, () => toggleLink(date, i), 'text-lav') : null,
      row('note', 'Not, dinlenme süresi ve hareket ayarları', () => editExercise(ex)),
      i > 0 ? row('up', 'Yukarı taşı', () => moveItem(date, i, -1)) : null,
      more ? row('down', 'Aşağı taşı', () => moveItem(date, i, 1)) : null,
      extra.map(([name, label, fn]) => row(name, label, fn)),
      row('trash', 'Hareketi bu antrenmandan çıkar', () => removeItem(date, i), 'text-[#a3202f]'),
    ),
  )
}
