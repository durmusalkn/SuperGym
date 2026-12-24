// Set girme ve düzeltme parçaları: Antrenman modu ile geçmiş günlerin listesi ortak kullanır.
import { h, num, shortDate, parseNum } from './util.js'
import { state, exercise, workoutFor, records, workSets, suggestion, lastBefore, history, isBodyweight, isTimed, isAssisted, weightStep, activeExercises } from './state.js'
import { ask, openSheet, closeSheet, render, icon } from './ui.js'
import { editExercise, pickExercise } from './sheets.js'
import { howto } from './howto.js'
import { setsSummary, editSet, toggleWarmup, removeSet, toggleLink, moveItem, removeItem, prefill, planned, goalReps, setTarget, oddSet, swapItem } from './log.js'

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
  const by = (sign) => sign * (typeof step === 'function' ? step(sign < 0 ? get() - 0.01 : get()) : step)
  // Enter: yazma bitti, klavye kapanır (tekrar kutusunda set de kaydolur, bkz. repRow).
  inp.setAttribute('enterkeyhint', 'done')
  inp.onkeydown = (ev) => ev.key === 'Enter' && inp.blur()
  const btn = (text, sign, aria) =>
    h(
      'button',
      { type: 'button', 'aria-label': aria, ...holdable(() => set(get() + by(sign))), class: `shrink-0 touch-manipulation select-none rounded-[16px] font-bold text-coral ${big ? 'h-16 w-20 bg-line text-3xl active:bg-zinc-700 [@media(max-height:700px)]:h-12' : 'h-14 w-11 text-2xl active:bg-line'}` },
      text,
    )
  const el = h(
    'div',
    { class: `flex items-center rounded-[20px] bg-surface focus-within:ring-2 focus-within:ring-coral ${big ? 'p-1' : ''}` },
    btn('−', -1, `${label} azalt`),
    h('label', { class: 'flex min-w-0 flex-1 flex-col items-center py-1' }, inp, unitEl),
    btn('+', 1, `${label} artır`),
  )
  return { el, get, set }
}

// Tekrar satırı. Ortadaki sayı beklenen tekrardır ve yazılabilir; yanlarındaki sayılara
// dokunmak seti o tekrarla hemen kaydeder: yaptığın tekrar ne olursa olsun tek dokunuş.
function repRow(value, big, { goal, onchange, onPick }) {
  const inp = h('input', {
    inputmode: 'numeric',
    value: field(value),
    placeholder: '?',
    'aria-label': 'Tekrar',
    class: `w-full bg-transparent text-center font-extrabold leading-tight tabular-nums outline-none placeholder:text-zinc-600 ${big ? 'text-[32px] [@media(max-height:700px)]:text-[24px]' : 'text-[22px]'}`,
    oninput: () => {
      onchange()
      paint()
    },
    enterkeyhint: 'done',
    onchange: () => (inp.value = field(get())),
    onkeydown: (ev) => {
      if (ev.key !== 'Enter') return
      const n = get()
      inp.blur()
      if (n) onPick(n)
    },
  })
  const get = () => Math.round(parseNum(inp.value))
  // Basılan sayı, parmak değdiği andaki sayıdır: kutudan çıkınca ya da ekran yenilenince
  // düğmelerdeki sayılar değişse de o kaydolur.
  let pressed = 0
  const quick = [0, 1, 2, 3].map(() =>
    h('button', {
      type: 'button',
      class: `min-w-0 flex-1 touch-manipulation select-none rounded-[16px] border-2 text-xl font-bold leading-none tabular-nums text-coral active:bg-zinc-700 disabled:opacity-0 ${big ? 'h-16 bg-line [@media(max-height:700px)]:h-12' : 'h-14 bg-ink'}`,
      onpointerdown: (ev) => (pressed = Number(ev.currentTarget.dataset.n)),
      onclick: (ev) => {
        const n = pressed || Number(ev.currentTarget.dataset.n)
        pressed = 0
        onPick(n)
      },
    }),
  )
  const paint = () => {
    const n = get()
    const values = n ? [n - 2, n - 1, n + 1, n + 2] : [8, 10, 12, 15]
    quick.forEach((b, k) => {
      b.dataset.n = values[k]
      const isGoal = values[k] === goal
      b.replaceChildren(String(values[k]), isGoal ? h('span', { class: 'mt-1 block text-[11px]' }, 'hedef') : '')
      b.style.borderColor = isGoal ? 'var(--color-coral)' : 'transparent'
      b.disabled = values[k] < 1
      b.setAttribute('aria-label', `${values[k]} tekrarla kaydet`)
    })
  }
  paint()
  const el = h(
    'div',
    { class: 'flex items-center gap-1 rounded-[20px] bg-surface p-1 focus-within:ring-2 focus-within:ring-coral', role: 'group', 'aria-label': 'Kaç tekrar yaptın?' },
    quick[0],
    quick[1],
    h('label', { class: 'flex w-[4.5rem] shrink-0 flex-col items-center' }, inp, h('span', { class: `leading-none text-muted ${big ? 'text-sm' : 'text-xs'}` }, 'tekrar')),
    quick[2],
    quick[3],
  )
  return { el, get }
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
const weightUnit = (ex) => (isAssisted(ex) ? 'kg yardım' : isBodyweight(ex) ? (v) => (v ? 'kg ek ağırlık' : 'vücut ağırlığı') : 'kg')

// Aynı dokunuş iki kez algılanırsa (çift dokunma) ikinci set yazılmasın.
let savedAt = -1e9

// Yazılıp henüz tamamlanmayan değerler: ekran yeniden çizilse de kaybolmaz.
let draft = null

// Sıradaki setin girişi. onDone(set): "Tamamla"ya basılınca. Yükseklik hep aynıdır; Antrenman
// modunda düğmeler ekranın altında kıpırdamadan durur.
export function setEntry(date, i, { big = false, onDone }) {
  const it = workoutFor(date).items[i]
  const ex = exercise(it.exerciseId)
  const cardio = ex.kind === 'cardio'
  const timed = isTimed(ex)
  const rpeOn = !cardio && state.data.settings.showRpe
  const key = `${date}/${ex.id}/${it.sets.length}`
  const start = draft?.key === key ? draft : { ...prefill(date, it), rpe: 0, warmup: false }
  let warmup = start.warmup

  const keep = () => (draft = { key, warmup, ...(cardio ? { minutes: timed ? A.get() / 60 : A.get(), km: B?.get() || 0 } : { weight: A.get(), reps: B.get() }), rpe: R?.get() || 0 })
  const opt = { big, onchange: keep }
  const A = timed
    ? stepper(Math.round((start.minutes || 0) * 60), 5, 'saniye', 'Süre', { ...opt, integer: true })
    : cardio
      ? stepper(start.minutes, 1, 'dk', 'Süre', opt) : stepper(start.weight, (v) => weightStep(ex, v), weightUnit(ex), 'Kilo', opt)
  const B = timed ? null : cardio ? stepper(start.km, 0.5, 'km', 'Mesafe', opt) : repRow(start.reps, big, { goal: goalReps(date, it), onchange: keep, onPick: (n) => finish(n) })
  const R = rpeOn ? stepper(start.rpe, 0.5, 'RPE', 'Zorluk (RPE)', { onchange: keep }) : null

  const setNo = workSets(it.sets).length + 1
  const title = h('p', { class: 'truncate text-[17px] font-extrabold' })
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

  // reps: yandaki sayıya dokunulduysa o; "Tamamla"da kutudaki.
  let busy = false
  async function finish(reps) {
    if (busy || performance.now() - savedAt < (big ? 700 : 350)) return
    busy = true
    try {
      const set = timed ? { minutes: A.get() / 60 } : cardio ? { minutes: A.get(), km: B.get() } : { weight: A.get(), reps: reps || B.get() }
      if (warmup) set.warmup = true
      if (R?.get()) set.rpe = Math.min(10, Math.max(1, Math.round(R.get() * 2) / 2))
      const odd = oddSet(date, ex, set, it.sets)
      if (odd && !(await ask(odd))) return
      savedAt = performance.now()
      onDone(set)
    } finally {
      busy = false
    }
  }

  const el = h(
    'div',
    { class: big ? '' : 'mt-3' },
    h('div', { class: 'flex h-11 items-center gap-2 px-1' }, h('div', { class: 'min-w-0 flex-1 leading-tight' }, title, cardio ? null : h('p', { class: 'truncate text-xs text-muted' }, 'Yaptığın tekrara dokun, kaydolur')), cardio ? null : warmBtn),
    h('div', { class: 'mt-2 grid gap-2' }, A.el, B?.el, R?.el),
    h(
      'button',
      {
        type: 'button',
        class: `mt-2 flex w-full items-center justify-center gap-2 rounded-[20px] bg-coral font-extrabold text-white active:opacity-85 ${big ? 'h-[72px] text-xl [@media(max-height:700px)]:h-14' : 'h-14'}`,
        'aria-label': 'Tamamla',
        onclick: () => finish(),
      },
      icon('check', big ? 26 : 20, 'currentColor', 2.6),
      'Tamamla',
    ),
  )
  return { el, setWeight: A.set }
}

// İlk kez yapılan harekette başlangıç kiloları.
function startWeights(ex) {
  if (isAssisted(ex)) return [50, 40, 30, 20, 10]
  if (ex.group === 'Omuz' || /goblet|bulgarian|lunge|kettlebell/i.test(ex.name)) return [5, 10, 15, 20, 30]
  if (/dumbbell/i.test(ex.name)) return [5, 7.5, 10, 12.5, 15]
  if (!ex.compound) return [2.5, 5, 10, 15, 20]
  // Boş bar 20 kg'dır.
  if (/barbell|bench|squat|deadlift|rack pull|hip thrust|good morning/i.test(ex.name)) return [20, 30, 40, 50, 60]
  return [10, 20, 30, 40, 50]
}

// İlk kez yapılan harekette boş kutular yerine: nasıl başlanacağı ve sık kullanılan değerler.
export function starter(date, i, entry) {
  const it = workoutFor(date).items[i]
  const ex = exercise(it.exerciseId)
  if (workSets(it.sets).length || lastBefore(ex.id, date)) return null
  const cardio = ex.kind === 'cardio'
  const body = isBodyweight(ex)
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
    h('p', { class: 'text-sm' }, isTimed(ex) ? 'Ne kadar durabildiğini seç, sonra Tamamla.' : cardio ? 'Süreyi seç, istersen mesafeyi de yaz.' : body ? 'Bitirince aşağıda yaptığın tekrara dokun, set kaydolur.' : isAssisted(ex) ? 'Bu makinede kilo yardımdır: çoksa kolay. Emin değilsen en çok yardımla başla.' : 'Kiloyu seç, seti yap, sonra aşağıda yaptığın tekrara dokun. Emin değilsen en hafifiyle başla.'),
    isTimed(ex) ? chips('Sık kullanılan süreler', [20, 30, 45, 60, 90], 'sn', entry.setWeight) : cardio ? chips('Sık kullanılan süreler', [5, 10, 15, 20, 30], 'dk', entry.setWeight) : body ? null : chips('Sık kullanılan kilolar', startWeights(ex), 'kg', entry.setWeight),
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

// Hareketin altındaki kısayollar: anlatım ve (set girilmemişken) değiştirme.
export function shortcuts(date, i) {
  const it = workoutFor(date).items[i]
  const ex = exercise(it.exerciseId)
  const link = (name, text, onclick) => h('button', { type: 'button', class: 'flex h-11 items-center gap-1.5 text-sm font-bold text-coral active:opacity-70', onclick }, icon(name, 18), text)
  return h(
    'div',
    { class: 'mt-1 flex flex-wrap items-center gap-x-3.5' },
    howto(ex) ? link('info', 'Nasıl yapılır?', () => showHowto(ex)) : null,
    it.sets.length ? null : link('swap', 'Değiştir', () => swapSheet(date, i)),
    targetControl(date, i),
  )
}

// Bugün kaç set: − / + ile değişir.
function targetControl(date, i) {
  const it = workoutFor(date).items[i]
  const n = planned(date, it)
  const btn = (text, d, label) =>
    h('button', { type: 'button', 'aria-label': label, disabled: d < 0 && n <= Math.max(1, workSets(it.sets).length), class: 'h-11 w-10 rounded-[14px] text-xl font-bold text-coral active:bg-line disabled:opacity-30', onclick: () => {
      setTarget(date, i, n + d)
      render()
    } }, text)
  return h('div', { class: 'flex items-center text-sm font-bold', role: 'group', 'aria-label': 'Planlanan set sayısı' }, btn('−', -1, 'Bir set azalt'), h('span', { class: 'min-w-10 text-center tabular-nums' }, `${n} set`), btn('+', 1, 'Bir set artır'))
}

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
      row('Başka bir hareket seç', '', () => closeSheet(() => pickExercise(swap, inDay, ex))),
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
    const assisted = isAssisted(ex)
    it.sets.forEach((s, j) => {
      const kg = s.weight || 0
      if (!s.warmup && (assisted ? kg < best : kg > best)) [best, prIndex] = [kg, j]
    })
  }

  const timed = isTimed(ex)
  const cols = timed ? 'grid-cols-[2.75rem_1fr_2.75rem]' : rpeOn ? 'grid-cols-[2.75rem_1fr_1fr_3.25rem_2.75rem]' : 'grid-cols-[2.75rem_1fr_1fr_2.75rem]'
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
        timed
          ? cellInput(Math.round((s.minutes || 0) * 60), 'numeric', 'sn', box, (v) => editSet(date, i, j, 'minutes', String(parseNum(v) / 60)))
          : cellInput(s[keyA], 'decimal', cardio ? 'dk' : body ? 'ek kg' : 'kg', box, edit(j, keyA)),
        timed ? null : cellInput(s[keyB], cardio ? 'decimal' : 'numeric', cardio ? 'km' : 'tekrar', box, edit(j, keyB), !rpeOn),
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
  const text = tip && !workSets(it.sets).length ? tip.text : ex.kind !== 'cardio' && rec.weight ? `${isAssisted(ex) ? 'En az yardım' : 'Rekor'} ${num(rec.weight)} kg, ${shortDate(rec.weightDate)}` : ''
  return [
    text ? h('p', { class: `mt-1 text-sm ${tip?.lighter && !workSets(it.sets).length ? 'font-bold text-mint' : tip?.increase && !workSets(it.sets).length ? 'font-bold text-coral' : 'text-muted'}` }, text) : null,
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
