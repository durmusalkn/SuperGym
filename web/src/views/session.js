// Antrenman modu: her seferinde tek hareket. Kilo, tekrar ve "Tamamla" ekranın altında hep
// aynı yerde durur; dinlenme ekranı kaplamaz, üstlerinde bir şerit olarak görünür.
import { h, today, num, hoursMinutes } from '../util.js'
import { state, exercise, workoutFor, saveWorkout, lastBefore, records, volume, workSets, workoutMinutes } from '../state.js'
import { go, render, button, icon, roundBtn } from '../ui.js'
import { pickExercise } from '../sheets.js'
import { startRest, stopRest, restStrip } from '../timer.js'
import { activeIndex, setActive, allFinished, finished, planned, addSet, addExercise, prefill, restFor, setsSummary } from '../log.js'
import { setEntry, setRows, hints, itemMenu } from '../sets.js'

let summaryDate = null // bu günün özeti açık
let justDone = null // son tamamlanan set: { date, exerciseId, set }

export function openSession(i) {
  const date = today()
  const w = workoutFor(date)
  summaryDate = i == null && allFinished(date, w) ? date : null
  if (i != null) setActive(date, i)
  go('#/calis')
}

function openSummary() {
  summaryDate = today()
  justDone = null
  stopRest()
  render()
}

const toList = () => go(`#/antrenman/${today()}`, true)
const select = (date, i) => {
  setActive(date, i)
  summaryDate = null
  render()
}

const shell = (...children) =>
  h('div', { class: 'fixed inset-0 z-20 overflow-y-auto bg-ink' }, h('div', { class: 'mx-auto flex h-full max-w-md flex-col px-4 pb-3 pt-3' }, children))

const addAnother = (date, w) =>
  pickExercise((e) => select(date, addExercise(date, e.id)), new Set(w.items.map((it) => it.exerciseId)))

function headline(date, w) {
  const count = w.items.filter((it) => finished(date, it)).length
  const min = w.start ? Math.max(0, Math.round((Date.now() - new Date(w.start)) / 60000)) : 0
  return `${count}/${w.items.length} hareket${min ? ` · ${hoursMinutes(min)}` : ''}`
}
setInterval(() => {
  const el = document.getElementById('session-headline')
  if (el) el.textContent = headline(today(), workoutFor(today()))
}, 20000)

export function sessionView() {
  const date = today()
  const w = workoutFor(date)
  if (!w.items.length) {
    queueMicrotask(toList)
    return h('div')
  }
  if (summaryDate === date) return summaryView(date, w)

  const i = activeIndex(date, w)
  const it = w.items[i]
  const ex = exercise(it.exerciseId)
  const last = lastBefore(ex.id, date)
  const n = w.items.length
  const linkedTo = it.linkNext ? w.items[i + 1] : i > 0 && w.items[i - 1].linkNext ? w.items[i - 1] : null

  return shell(
    h(
      'div',
      { class: 'flex shrink-0 items-center gap-3' },
      roundBtn('list', toList, 'Hareket listesi'),
      h(
        'div',
        { class: 'min-w-0 flex-1' },
        h('p', { id: 'session-headline', class: 'text-center text-sm font-bold' }, headline(date, w)),
        // Her hareket bir parça; dolu kısmı yapılan setler.
        h(
          'div',
          { class: 'mt-1.5 flex gap-1', 'aria-hidden': 'true' },
          w.items.map((x, k) =>
            h(
              'span',
              { class: `h-2 flex-1 overflow-hidden rounded-full bg-zinc-700 ${k === i ? 'ring-2 ring-text ring-offset-1 ring-offset-ink' : ''}` },
              h('span', { class: 'block h-full bg-coral', style: `width:${Math.min(1, workSets(x.sets).length / planned(date, x)) * 100}%` }),
            ),
          ),
        ),
      ),
      roundBtn(
        'more',
        () =>
          itemMenu(date, i, [
            ['plus', 'Başka hareket ekle', () => addAnother(date, w)],
            ['check', 'Antrenmanı bitir', openSummary],
          ]),
        'Diğer işlemler',
      ),
    ),
    h(
      'div',
      { id: 'active-item', 'aria-label': ex.name, class: 'min-h-20 flex-1 overflow-y-auto py-3' },
      h(
        'div',
        { class: 'flex items-center gap-1' },
        h('div', { class: 'min-w-0 flex-1' }, h('h1', { class: 'text-[26px] font-extrabold leading-tight' }, ex.name), h('p', { class: 'mt-0.5 text-sm text-muted' }, last ? `Geçen sefer ${setsSummary(last.sets, ex.kind === 'cardio')}` : 'İlk kez yapılıyor')),
        n > 1 ? roundBtn('left', () => select(date, (i + n - 1) % n), 'Önceki hareket') : null,
        n > 1 ? roundBtn('right', () => select(date, (i + 1) % n), 'Sonraki hareket') : null,
      ),
      linkedTo ? h('p', { class: 'mt-1 flex items-center gap-1.5 text-sm font-bold text-lav' }, icon('link', 14), `Süperset: ${exercise(linkedTo.exerciseId).name}`) : null,
      hints(date, it, ex),
      setRows(date, i),
      finished(date, it) ? nextButton(date, w, i) : null,
    ),
    h(
      'div',
      { class: 'shrink-0' },
      restPanel(date),
      setEntry(date, i, { big: true, onDone: (set) => complete(date, i, set) }),
    ),
  )
}

// Biten harekete dönülünce: kalan harekete ya da özete geçiş.
function nextButton(date, w, i) {
  const n = w.items.length
  const next = w.items.map((_, k) => (i + 1 + k) % n).find((k) => !finished(date, w.items[k]))
  return h(
    'button',
    { type: 'button', class: 'mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-[18px] border-2 border-coral px-4 py-2 font-extrabold text-coral active:bg-line', onclick: () => (next == null ? openSummary() : select(date, next)) },
    next == null ? 'Antrenmanı bitir' : `Sıradaki: ${exercise(w.items[next].exerciseId).name}`,
    icon('right', 18),
  )
}

function complete(date, i, set) {
  const result = addSet(date, i, set)
  if (!result) return
  const { next, superset } = result
  const { exerciseId } = workoutFor(date).items[i]
  if (next < 0) return openSummary()
  justDone = { date, exerciseId, set }
  if (superset) stopRest()
  else startRest(restFor(exercise(exerciseId), set.warmup), restInfo(date, i, set, next))
  render()
  document.getElementById('active-item')?.scrollTo(0, next === i ? 1e6 : 0)
}

// Nefes ekranında gösterilecek "sıradaki" bilgisi.
function restInfo(date, i, set, next) {
  const { items } = workoutFor(date)
  const nx = items[next]
  const nxEx = exercise(nx.exerciseId)
  const p = prefill(date, nx)
  const done = workSets(nx.sets).length
  const value = nxEx.kind === 'cardio' ? setsSummary([p], true) : p.reps ? setsSummary([p]) : ''
  return {
    title: `${exercise(items[i].exerciseId).name} · ${set.warmup ? 'ısınma' : `set ${workSets(items[i].sets).length}`} tamam`,
    nextLabel: next === i ? `Sıradaki · set ${done + 1} / ${Math.max(done + 1, planned(date, nx))}` : `Sıradaki · ${nxEx.name}`,
    nextValue: value || nxEx.name,
  }
}

// Dinlenme şeridi ve az önceki setin tekrarını düzeltme.
function restPanel(date) {
  const fix = justDone?.date === date ? fixLast(date) : null
  return h('div', { class: 'mb-1 overflow-hidden rounded-[20px] bg-[#dcefe9]' }, restStrip(), fix)
}

function fixLast(date) {
  // Kayıt cevabı geldiğinde veri yenilenir; set bu yüzden sırasıyla değil yeniden bulunur.
  const item = () => workoutFor(date).items.find((it) => it.exerciseId === justDone.exerciseId)
  const last = () => item()?.sets.at(-1)
  const ex = exercise(justDone.exerciseId)
  if (!last() || !ex || ex.kind === 'cardio') return null
  const change = (d) => {
    const s = last()
    if (!s || s.reps + d < 1) return
    s.reps += d
    saveWorkout(workoutFor(date))
    render()
  }
  const btn = (text, d, label) =>
    h('button', { type: 'button', 'aria-label': label, class: 'h-12 w-14 shrink-0 rounded-[14px] bg-white text-2xl font-bold text-mint active:opacity-70', onclick: () => change(d) }, text)
  return h(
    'div',
    { class: 'flex items-center gap-2 px-2 pb-2 pt-1' },
    h('p', { class: 'min-w-0 flex-1 pl-2 leading-tight' }, h('span', { class: 'block truncate text-xs text-[#3f6a61]' }, `Az önce: ${ex.name}`), h('span', { class: 'block truncate font-extrabold tabular-nums' }, `${setsSummary([last()])} tekrar`)),
    btn('−', -1, 'Son setin tekrarını azalt'),
    btn('+', 1, 'Son setin tekrarını artır'),
  )
}

// --- Bitiş özeti ---

function summaryView(date, w) {
  const done = w.items.filter((it) => it.sets.length)
  const missing = w.items.map((it, k) => [it, k]).filter(([it]) => !finished(date, it))
  const sets = w.items.reduce((n, it) => n + workSets(it.sets).length, 0)
  const vol = Math.round(w.items.reduce((n, it) => n + volume(it.sets), 0))
  const stat = (value, label) => h('div', { class: 'rounded-[20px] bg-surface p-3 text-center' }, h('p', { class: 'text-xl font-extrabold tabular-nums' }, value), h('p', { class: 'text-xs text-muted' }, label))
  const note = h('textarea', {
    rows: 2,
    placeholder: 'Nasıl geçti? (isteğe bağlı)',
    'aria-label': 'Antrenman notu',
    class: 'mt-4 w-full rounded-[20px] bg-surface px-4 py-3 text-sm outline-none placeholder:text-zinc-500 focus:ring-2 focus:ring-coral',
    onchange: (ev) => {
      const cur = workoutFor(date)
      cur.note = ev.target.value.trim()
      saveWorkout(cur)
    },
  })
  note.value = w.note || ''

  return shell(
    h(
      'div',
      { class: 'min-h-0 flex-1 overflow-y-auto pb-4 pt-4' },
      h('h1', { class: 'text-[30px] font-extrabold leading-tight' }, !sets ? 'Henüz set girmedin' : missing.length ? 'Bitirmeden önce' : 'Antrenman bitti'),
      missing.length
        ? h(
            'section',
            { class: 'mt-3' },
            h('p', { class: 'text-sm text-muted' }, 'Bunlar eksik kaldı. Yapacaksan dokun, yoksa bitirebilirsin.'),
            h(
              'div',
              { class: 'mt-2 space-y-2' },
              missing.map(([it, k]) =>
                h(
                  'button',
                  { type: 'button', class: 'flex min-h-14 w-full items-center gap-3 rounded-[18px] bg-line px-4 py-2 text-left font-extrabold active:opacity-80', onclick: () => select(date, k) },
                  h('span', { class: 'min-w-0 flex-1' }, exercise(it.exerciseId).name),
                  h('span', { class: 'text-sm' }, `${workSets(it.sets).length}/${planned(date, it)} set`),
                  icon('right', 18),
                ),
              ),
            ),
          )
        : null,
      sets ? h('div', { class: 'mt-4 grid grid-cols-3 gap-2' }, stat(workoutMinutes(w) ? hoursMinutes(workoutMinutes(w)) : '—', 'süre'), stat(num(sets), 'set'), stat(num(vol), 'toplam kg')) : null,
      done.length ? h('h2', { class: 'mt-6 px-1 text-[17px] font-extrabold' }, 'Geçen sefere göre') : null,
      h('div', { class: 'mt-2 space-y-2' }, done.map((it) => resultRow(date, it, w.items.indexOf(it)))),
      note,
    ),
    h(
      'div',
      { class: 'flex shrink-0 gap-2 pt-2' },
      button('Hareket ekle', () => addAnother(date, w), 'secondary', 'h-16 font-bold'),
      button(
        sets ? 'Bitir' : 'Listeye dön',
        () => {
          summaryDate = null
          toList()
        },
        'primary',
        'h-16 flex-1 text-lg',
      ),
    ),
  )
}

// Hareketin bugünkü sonucu: rekor, yoksa geçen seferle toplam kilo (kilosuzsa tekrar) farkı.
function resultRow(date, it, k) {
  const ex = exercise(it.exerciseId)
  const cardio = ex.kind === 'cardio'
  const work = workSets(it.sets)
  const last = lastBefore(ex.id, date)
  const rec = records(ex.id, date)
  const top = Math.max(0, ...work.map((s) => s.weight || 0))
  const total = (sets, key) => sets.reduce((n, s) => n + (s[key] || 0), 0)
  let text = 'ilk kez'
  let good = false
  if (last && work.length) {
    const [now, before, unit] = cardio
      ? [total(work, 'minutes'), total(last.sets, 'minutes'), 'dk']
      : volume(work) || volume(last.sets)
        ? [volume(work), volume(last.sets), 'kg']
        : [total(work, 'reps'), total(last.sets, 'reps'), 'tekrar']
    const diff = Math.round((now - before) * 10) / 10
    good = diff > 0
    text = diff ? `${diff > 0 ? '+' : '−'}${num(Math.abs(diff))} ${unit}` : 'aynı'
    if (!cardio && top > rec.weight) [text, good] = [`Rekor ${num(top)} kg`, true]
  }
  return h(
    'button',
    { type: 'button', class: 'flex w-full items-center gap-3 rounded-[18px] bg-surface px-4 py-3 text-left active:bg-line', onclick: () => select(date, k) },
    h('span', { class: 'min-w-0 flex-1' }, h('span', { class: 'block truncate font-extrabold' }, ex.name), h('span', { class: 'block truncate text-sm text-muted' }, setsSummary(work, cardio) || 'yalnızca ısınma')),
    h('span', { class: `shrink-0 text-sm font-extrabold ${good ? 'text-mint' : 'text-muted'}` }, work.length ? text : ''),
  )
}
