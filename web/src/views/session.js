// Antrenman modu: her seferinde tek hareket. Kilo, tekrar ve "Tamamla" ekranın altında hep
// aynı yerde durur; dinlenme ekranı kaplamaz, üstlerinde bir şerit olarak görünür.
import { h, today, num, hoursMinutes, minutesText } from '../util.js'
import { exercise, workoutFor, saveWorkout, lastBefore, records, itemVolume, currentSets, isAssisted, workSets, workoutMinutes, weightStep, isBodyweight, currentDay, breakMinutes, RESUME_MS } from '../state.js'
import { go, render, button, icon, roundBtn } from '../ui.js'
import { pickExercise } from '../sheets.js'
import { startRest, stopRest, restStrip } from '../timer.js'
import { activeIndex, setActive, allFinished, finished, planned, addSet, addExercise, prefill, restFor, setsSummary, finishWorkout, clearDay, setTarget } from '../log.js'
import { setEntry, setRows, hints, itemMenu, starter, shortcuts } from '../sets.js'

// Açık antrenmanın günü ve özetinin açık olup olmadığı: { date, at, summary }. Gece yarısını
// geçince de aynı gün sürer; 4 saat dokunulmazsa bırakılır.
let pinned = null
const pin = (date, summary = false) => (pinned = { date, summary, at: Date.now() })
let summaryAt = 0 // özet açılırken gelen ikinci dokunuş onu kapatmasın
let justDone = null // son tamamlanan set: { date, exerciseId, set }

export function openSession(i) {
  const date = currentDay()
  const w = workoutFor(date)
  pin(date, i == null && (w.done || allFinished(date, w)))
  if (i != null) setActive(date, i)
  go('#/calis')
}

function openSummary(date) {
  pin(date, true)
  summaryAt = performance.now()
  justDone = null
  stopRest()
  render()
}

const toList = () => go('#/antrenman', true)
const sessionDay = () => (pinned && (pinned.date === today() || Date.now() - pinned.at < RESUME_MS) ? pinned.date : currentDay())
const select = (date, i) => {
  pin(date)
  setActive(date, i)
  render()
}

const shell = (...children) =>
  h('div', { class: 'fixed inset-0 z-20 overflow-y-auto bg-ink' }, h('div', { class: 'mx-auto flex h-full max-w-md flex-col px-4 pb-3 pt-3' }, children))

const addAnother = (date, w) =>
  pickExercise((e) => select(date, addExercise(date, e.id)), new Set(w.items.map((it) => it.exerciseId)), exercise(w.items[activeIndex(date, w)].exerciseId))

function headline(date, w) {
  const count = w.items.filter((it) => finished(date, it)).length
  const min = w.start ? Math.max(0, Math.round((Date.now() - new Date(w.start)) / 60000) - (w.pause || 0) - breakMinutes(w)) : 0
  return `${count}/${w.items.length} hareket${min ? ` · ${hoursMinutes(min)}` : ''}`
}
setInterval(() => {
  const el = document.getElementById('session-headline')
  if (el) el.textContent = headline(sessionDay(), workoutFor(sessionDay()))
}, 20000)

export function sessionView() {
  const date = sessionDay()
  if (pinned?.date !== date) pinned = null
  const w = workoutFor(date)
  if (!w.items.length) {
    queueMicrotask(toList)
    return h('div')
  }
  // Bitirilmiş antrenmana yeniden girilince (örn. uygulama kapanıp açılınca) özet gelir.
  if (pinned ? pinned.summary : w.done) return summaryView(date, w)

  const i = activeIndex(date, w)
  const it = w.items[i]
  const ex = exercise(it.exerciseId)
  const last = lastBefore(ex.id, date)
  const n = w.items.length
  const entry = setEntry(date, i, { big: true, onDone: (set) => complete(date, i, set) })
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
            w.items.some((x) => x.sets.length)
              ? ['check', 'Antrenmanı bitir', () => openSummary(date)]
              : ['x', 'Programı kaldır, başka seç', async () => (await clearDay(date)) && render()],
          ]),
        'Diğer işlemler',
      ),
    ),
    h(
      'div',
      { id: 'active-item', 'aria-label': ex.name, class: 'min-h-20 flex-1 overflow-y-auto py-3 [@media(max-height:520px)]:min-h-0' },
      h(
        'div',
        { class: 'flex items-center gap-1' },
        h('div', { class: 'min-w-0 flex-1' }, h('h1', { class: 'text-[26px] font-extrabold leading-tight' }, ex.name), h('p', { class: 'mt-0.5 text-sm text-muted' }, last ? `Geçen sefer ${setsSummary(last.sets, ex.kind === 'cardio')}` : 'İlk kez yapılıyor')),
        n > 1 ? roundBtn('left', () => select(date, (i + n - 1) % n), 'Önceki hareket') : null,
        n > 1 ? roundBtn('right', () => select(date, (i + 1) % n), 'Sonraki hareket') : null,
      ),
      linkedTo ? h('p', { class: 'mt-1 flex items-center gap-1.5 text-sm font-bold text-lav' }, icon('link', 14), `Süperset: ${exercise(linkedTo.exerciseId).name}`) : null,
      hints(date, it, ex),
      shortcuts(date, i),
      starter(date, i, entry),
      setRows(date, i),
      finished(date, it) ? nextButton(date, w, i) : null,
    ),
    h(
      'div',
      { class: 'shrink-0' },
      restPanel(date),
      entry.el,
    ),
  )
}

// Biten harekete dönülünce: kalan harekete ya da özete geçiş.
function nextButton(date, w, i) {
  const n = w.items.length
  const next = w.items.map((_, k) => (i + 1 + k) % n).find((k) => !finished(date, w.items[k]))
  return h(
    'button',
    { type: 'button', class: 'mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-[18px] border-2 border-coral px-4 py-2 font-extrabold text-coral active:bg-line', onclick: () => (next == null ? openSummary(date) : select(date, next)) },
    next == null ? 'Antrenmanı bitir' : `Sıradaki: ${exercise(w.items[next].exerciseId).name}`,
    icon('right', 18),
  )
}

function complete(date, i, set) {
  const result = addSet(date, i, set)
  if (!result) return
  const { next, superset } = result
  const { exerciseId } = workoutFor(date).items[i]
  if (next < 0) {
    // Son planlanan set: antrenman kendiliğinden bitmiş sayılır, ayrıca dokunmak gerekmez.
    finishWorkout(date)
    return openSummary(date)
  }
  pin(date)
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

// Planlanan setler bitip sıradaki harekete geçildiyse: tek dokunuşla geri dönüp bir set daha.
function moreSet(date) {
  const { items } = workoutFor(date)
  const k = items.findIndex((it) => it.exerciseId === justDone.exerciseId)
  if (justDone.set.warmup || k < 0 || k === activeIndex(date, workoutFor(date)) || !finished(date, items[k])) return null
  return h(
    'button',
    {
      type: 'button',
      class: 'h-10 shrink-0 rounded-[14px] px-3 text-sm font-bold text-mint active:bg-white',
      onclick: () => {
        setTarget(date, k, workSets(items[k].sets).length + 1)
        select(date, k)
      },
    },
    '+ Bir set daha',
  )
}

function fixLast(date) {
  // Kayıt cevabı geldiğinde veri yenilenir; set bu yüzden her seferinde yeniden bulunur.
  const last = () => workoutFor(date).items.find((it) => it.exerciseId === justDone.exerciseId)?.sets.at(-1)
  const ex = exercise(justDone.exerciseId)
  const s = last()
  if (!s || !ex || ex.kind === 'cardio') return null
  const change = (key, d, min) => {
    const cur = last()
    const v = Math.round(((cur?.[key] || 0) + d) * 100) / 100
    if (!cur || v < min) return
    cur[key] = v
    saveWorkout(workoutFor(date))
    render()
  }
  const part = (key, down, up, min, unit, label) => {
    const btn = (text, d, verb) =>
      h('button', { type: 'button', 'aria-label': `Son setin ${label} ${verb}`, class: 'h-12 w-11 shrink-0 touch-manipulation rounded-[14px] bg-white text-2xl font-bold text-mint active:opacity-70', onclick: () => change(key, d, min) }, text)
    return h(
      'div',
      { class: 'flex min-w-0 flex-1 items-center' },
      btn('−', -down, 'azalt'),
      h('span', { class: 'min-w-0 flex-1 text-center leading-none' }, h('span', { class: 'block font-extrabold tabular-nums' }, num(s[key])), h('span', { class: 'text-[11px] text-[#3f6a61]' }, unit)),
      btn('+', up, 'artır'),
    )
  }
  return h(
    'div',
    // Klavye açıkken yer kalmaz: yalnızca süre görünür, "Tamamla" ekranda kalır.
    { class: 'px-2 pb-2 pt-1 [@media(max-height:520px)]:hidden' },
    h(
      'div',
      { class: 'flex items-center gap-2' },
      h('p', { class: 'min-w-0 flex-1 truncate px-1 pb-0.5 text-xs text-[#3f6a61]' }, `Az önce: ${ex.name}${s.warmup ? ', ısınma' : ''}`),
      moreSet(date),
    ),
    h('div', { class: 'flex gap-3' }, isBodyweight(ex) && !s.weight ? null : part('weight', weightStep(ex, (s.weight || 0) - 0.01), weightStep(ex, s.weight), 0, isAssisted(ex) ? 'kg yardım' : 'kg', 'kilosunu'), part('reps', 1, 1, 1, 'tekrar', 'tekrarını')),
  )
}

// --- Bitiş özeti ---

function summaryView(date, w) {
  const done = w.items.filter((it) => it.sets.length)
  const missing = w.items.map((it, k) => [it, k]).filter(([it]) => !finished(date, it))
  const sets = w.items.reduce((n, it) => n + workSets(it.sets).length, 0)
  const vol = Math.round(w.items.reduce((n, it) => n + itemVolume(it), 0))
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

  const left = missing.length && !w.done
  const compared = done.some((it) => lastBefore(it.exerciseId, date))
  const title = !sets ? 'Henüz set girmedin' : left ? 'Bitiriyor musun?' : 'Antrenman bitti'
  const sub = !sets ? '' : left ? `Şu ana kadar ${sets} set yaptın, ${missing.length} hareket duruyor.` : 'Eline sağlık.'

  return shell(
    h(
      'div',
      { class: 'min-h-0 flex-1 overflow-y-auto pb-4 pt-4' },
      h('h1', { class: 'text-[30px] font-extrabold leading-tight' }, title),
      sub ? h('p', { class: 'mt-1 text-muted' }, sub) : null,
      sets ? h('div', { class: 'mt-4 grid grid-cols-3 gap-2' }, stat(workoutMinutes(w) ? hoursMinutes(workoutMinutes(w)) : '—', 'süre'), stat(num(sets), 'set'), totalStat(w, vol, stat)) : null,
      done.length ? h('h2', { class: 'mt-6 px-1 text-[17px] font-extrabold' }, compared ? 'Geçen sefere göre' : 'Bugün yaptıkların') : null,
      done.length && !compared ? h('p', { class: 'px-1 text-sm text-muted' }, 'Bir dahaki sefere ne kadar geliştiğini burada göreceksin.') : null,
      h('div', { class: 'mt-2 space-y-2' }, done.map((it) => resultRow(date, it, w.items.indexOf(it), compared))),
      sets ? note : null,
      missing.length
        ? h(
            'section',
            { class: 'mt-6' },
            h('h2', { class: 'px-1 text-[17px] font-extrabold' }, 'Yapılmayanlar'),
            h(
              'div',
              { class: 'mt-2 divide-y divide-line overflow-hidden rounded-[18px] bg-surface' },
              missing.map(([it, k]) =>
                h(
                  'button',
                  { type: 'button', class: 'flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left active:bg-line', onclick: () => select(date, k) },
                  h('span', { class: 'min-w-0 flex-1' }, exercise(it.exerciseId).name),
                  h('span', { class: 'text-sm text-muted' }, `${workSets(it.sets).length}/${planned(date, it)} set`),
                  icon('right', 18),
                ),
              ),
            ),
          )
        : null,
      h('button', { type: 'button', class: 'mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-[20px] border-2 border-dashed border-zinc-700 font-bold text-muted active:bg-line', onclick: () => addAnother(date, w) }, icon('plus', 20), 'Hareket ekle'),
    ),
    h(
      'div',
      { class: 'flex shrink-0 gap-2 pt-2' },
      missing.length ? button('Devam et', () => select(date, missing[0][1]), 'secondary', 'h-16 font-bold') : null,
      button(
        !sets ? 'Listeye dön' : w.done ? 'Kapat' : 'Bitir',
        () => {
          if (performance.now() - summaryAt < 700) return
          finishWorkout(date)
          pinned = null
          toList()
        },
        'primary',
        'h-16 flex-1 text-lg',
      ),
    ),
  )
}

// Kilosuz antrenmanda "0 kg" yerine toplam tekrar, yalnız kardiyoda süre.
function totalStat(w, vol, stat) {
  if (vol) return stat(num(vol), 'toplam kg')
  const total = (key) => w.items.reduce((n, it) => n + workSets(it.sets).reduce((m, s) => m + (s[key] || 0), 0), 0)
  return total('reps') ? stat(num(total('reps')), 'toplam tekrar') : stat(minutesText(total('minutes')), 'çalışma')
}

// Hareketin bugünkü sonucu, geçen seferle karşılaştırarak: önce rekor, sonra en ağır
// kilodaki fark, kilo aynıysa toplam tekrar farkı.
function compareText(ex, work, last, rec) {
  if (!last) return ['ilk kez', false]
  const total = (sets, key) => sets.reduce((n, s) => n + (s[key] || 0), 0)
  const top = (sets) => Math.max(0, ...sets.map((s) => s.weight || 0))
  const signed = (d, unit) => `${d > 0 ? '+' : '−'}${num(Math.abs(d))} ${unit}`
  if (ex.kind === 'cardio') {
    for (const [key, unit] of [['km', 'km'], ['minutes', 'dk']]) {
      const d = total(work, key) - total(last.sets, key)
      if (Math.abs(d) >= 0.01) return [key === 'minutes' ? `${d > 0 ? '+' : '−'}${minutesText(Math.abs(d))}` : signed(d, unit), d > 0]
    }
    return ['aynı', false]
  }
  if (isAssisted(ex)) {
    const least = (sets) => Math.min(...sets.map((s) => s.weight || 0))
    const kg = least(work) - least(last.sets)
    if (least(work) < rec.weight) return [least(work) ? `Rekor: ${num(least(work))} kg yardım` : 'Rekor: yardımsız', true]
    if (kg) return [`${num(Math.abs(kg))} kg ${kg < 0 ? 'daha az' : 'daha çok'} yardım`, kg < 0]
  } else if (top(work) > rec.weight) return [`Rekor ${num(top(work))} kg`, true]
  const kg = top(work) - top(last.sets)
  if (kg) return [`${num(Math.abs(kg))} kg ${kg > 0 ? 'daha ağır' : 'daha hafif'}`, kg > 0]
  const reps = total(work, 'reps') - total(last.sets, 'reps')
  return reps ? [signed(reps, 'tekrar'), reps > 0] : ['aynı', false]
}

function resultRow(date, it, k, compared) {
  const ex = exercise(it.exerciseId)
  const work = workSets(it.sets)
  // Aynı gün ikinci kez yapıldıysa karşılaştırma son antrenmanla yapılır.
  const latest = workSets(currentSets(it))
  const [text, good] = compared && work.length ? compareText(ex, latest.length ? latest : work, lastBefore(ex.id, date), records(ex.id, date)) : ['', false]
  return h(
    'button',
    { type: 'button', class: 'flex w-full items-center gap-3 rounded-[18px] bg-surface px-4 py-3 text-left active:bg-line', onclick: () => select(date, k) },
    h('span', { class: 'min-w-0 flex-1' }, h('span', { class: 'block truncate font-extrabold' }, ex.name), h('span', { class: 'block truncate text-sm text-muted' }, setsSummary(work, ex.kind === 'cardio') || 'yalnızca ısınma')),
    text ? h('span', { class: `shrink-0 text-sm font-extrabold ${good ? 'text-mint' : 'text-muted'}` }, text) : null,
  )
}
