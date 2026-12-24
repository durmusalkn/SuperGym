// Setler arası dinlenme. Antrenman modunda ekranı kaplamayan bir şerittir; süreye dokununca
// tam ekran "nefes" görünümü açılır: halkalar nefes ritmini (4 sn al, 6 sn ver) gösterir.
// Başka ekranlarda menünün üstünde küçük bir baloncuk olur.
// Android'de süre ayrıca telefonun alarmına kurulur: uygulama arka plandayken ya da ekran
// kilitliyken kalan süre bildirimde görünür, bitince telefon titrer ve ses çıkarır.
import { h, svg, duration } from './util.js'
import { android, go, keepAwake } from './ui.js'

let end = 0
let total = 0
let tick = null
let doneTimeout = null
let audio = null
let askedPermission = false
let done = false // süre doldu, "bitti" yazısı duruyor
let info = {}
let view = null // tam ekran görünümün güncellenen parçaları
let breathStart = 0

const overlay = () => document.getElementById('rest')
const mini = () => document.getElementById('timer')
const native = () => (android()?.startRest ? android() : null)
const RING = 300
const R = (RING - 6) / 2
const C = 2 * Math.PI * R

// info: { title, nextLabel, nextValue } — tam ekranda gösterilir.
export function startRest(seconds, restInfo = {}) {
  if (!seconds) return stopRest()
  // Ses, kullanıcı bir düğmeye bastığı anda hazırlanmalı (tarayıcı kuralı).
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)()
    audio.resume?.()
  } catch {
    audio = null
  }
  total = seconds
  end = Date.now() + seconds * 1000
  info = restInfo
  done = false
  hideOverlay()
  if (native()) {
    if (!askedPermission) {
      askedPermission = true
      native().requestNotifications()
    }
    native().startRest(end)
  }
  clearTimeout(doneTimeout)
  clearInterval(tick)
  tick = setInterval(update, 250)
  keepAwake('dinlenme', true)
  refreshStrip()
  update()
}

export function stopRest() {
  native()?.cancelRest()
  clearInterval(tick)
  clearTimeout(doneTimeout)
  tick = null
  done = false
  keepAwake('dinlenme', false)
  hideOverlay()
  bubble = null
  mini().replaceChildren()
  refreshStrip()
}

function hideOverlay() {
  overlay().classList.add('hidden')
  overlay().replaceChildren()
  view = null
  // Tam ekran açılırken eklenen geçmiş adımı geri alınır.
  if (history.state?.rest) history.back()
}

function adjust(sec) {
  end += sec * 1000
  total = Math.max(total + sec, 1)
  if (end > Date.now()) native()?.startRest(end)
  update()
}

function setExpanded(on) {
  if (on) build()
  else hideOverlay()
  if (tick) update()
}

const pillBtn = (text, onclick, extra = '') =>
  h('button', { type: 'button', class: `h-16 w-20 rounded-[20px] font-sans text-base ${extra}`, onclick }, text)

// Tam ekran görünüm bir kez kurulur; her saniye yalnızca metin ve halka güncellenir
// (yeniden kurulursa nefes animasyonu baştan başlar).
function build() {
  breathStart = Date.now()
  const time = h('span', { class: 'text-7xl font-extrabold tracking-tight tabular-nums' })
  const breath = h('p', { class: 'text-3xl font-bold' }, 'Nefes al')
  const arc = svg('circle', { cx: RING / 2, cy: RING / 2, r: R, fill: 'none', stroke: '#1f7a6c', 'stroke-width': 4, 'stroke-linecap': 'round' })
  const circle = (size, opacity) =>
    h('div', { class: 'nefes absolute rounded-full bg-mint', style: `width:${size}px;height:${size}px;opacity:${opacity}` })

  view = { time, breath, arc }
  overlay().replaceChildren(
    h(
      'div',
      { class: 'mx-auto flex h-full max-w-md flex-col items-center bg-[#dcefe9] px-5 pb-6 pt-4' },
      h(
        'div',
        { class: 'flex w-full items-center justify-between' },
        h('p', { class: 'text-sm text-[#3f6a61]' }, info.title || 'Dinlenme'),
        h(
          'button',
          { type: 'button', class: 'h-10 rounded-2xl border border-[#a9d0c6] px-4 text-sm', onclick: () => setExpanded(false) },
          'Küçült',
        ),
      ),
      h('div', { class: 'mt-8 text-center' }, breath, h('p', { class: 'mt-1 text-sm text-[#3f6a61]' }, '4 saniye al · 6 saniye ver')),
      h(
        'div',
        { class: 'relative mt-6 flex items-center justify-center', style: `width:${RING}px;height:${RING}px` },
        circle(300, 0.08),
        circle(232, 0.12),
        circle(172, 0.18),
        svg(
          'svg',
          { width: RING, height: RING, viewBox: `0 0 ${RING} ${RING}`, class: 'absolute inset-0', style: 'transform: rotate(-90deg)', 'aria-hidden': 'true' },
          svg('circle', { cx: RING / 2, cy: RING / 2, r: R, fill: 'none', stroke: '#bcdcd4', 'stroke-width': 4 }),
          arc,
        ),
        h('div', { class: 'relative flex flex-col items-center', role: 'timer', 'aria-live': 'off' }, time, h('span', { class: 'mt-1 text-sm text-[#3f6a61]' }, 'dinlenme')),
      ),
      h(
        'div',
        { class: 'mt-8 flex gap-3.5' },
        pillBtn('−15', () => adjust(-15), 'border border-[#a9d0c6]'),
        pillBtn('+15', () => adjust(15), 'border border-[#a9d0c6]'),
        pillBtn('Atla', stopRest, 'bg-mint font-semibold text-white'),
      ),
      h('div', { class: 'flex-1' }),
      info.nextValue
        ? h(
            'div',
            { class: 'flex w-full items-center gap-3.5 rounded-[22px] bg-[#ffffff] px-5 py-4' },
            h('div', { class: 'flex-1' }, h('p', { class: 'text-sm text-[#3f6a61]' }, info.nextLabel), h('p', { class: 'mt-0.5 text-xl font-semibold' }, info.nextValue)),
          )
        : null,
    ),
  )
  overlay().classList.remove('hidden')
  // Telefonun geri tuşu tam ekranı küçültsün diye geçmişe bir adım eklenir.
  if (!history.state?.rest) history.pushState({ rest: true }, '')
}

function update() {
  const left = Math.ceil((end - Date.now()) / 1000)
  if (left <= 0) return finish()
  const ratio = Math.min(1, Math.max(0, left / total))
  if (view) {
    view.time.textContent = duration(left)
    view.arc.setAttribute('stroke-dasharray', `${ratio * C} ${C}`)
    const t = ((Date.now() - breathStart) / 1000) % 10
    view.breath.textContent = t < 4 ? 'Nefes al' : 'Nefes ver'
  }
  paintStrip(left)
  paintMini(left)
}

function paintStrip(left) {
  if (!strip?.time) return
  strip.time.textContent = duration(Math.max(0, left))
  strip.fill.style.width = `${Math.min(1, Math.max(0, left / total)) * 100}%`
}

// --- Antrenman modundaki şerit ---
// Bir kez kurulur, sonra yalnızca süre ve dolgu güncellenir: düğmeler her saniye yeniden
// kurulursa tam o anda yapılan dokunuş kaybolur.
let strip = null

export function restStrip() {
  const el = h('div', {})
  strip = null
  bubble = null
  mini().replaceChildren()
  if (tick) {
    const time = h('span', { class: 'text-[28px] font-extrabold leading-none tabular-nums' })
    const fill = h('div', { class: 'absolute inset-y-0 left-0 bg-mint/20' })
    const btn = (text, onclick, extra, label) => h('button', { type: 'button', 'aria-label': label, class: `relative h-12 shrink-0 rounded-[14px] font-bold active:opacity-70 ${extra}`, onclick }, text)
    el.append(
      h(
        'div',
        { class: 'relative flex items-center gap-1.5 p-2' },
        fill,
        h('button', { type: 'button', 'aria-label': 'Nefes ekranını aç', class: 'relative flex h-12 min-w-0 flex-1 flex-col items-start justify-center pl-2 text-left', onclick: () => setExpanded(true) }, h('span', { role: 'timer', 'aria-live': 'off' }, time), h('span', { class: 'text-xs text-[#3f6a61]' }, 'dinlenme')),
        btn('−15', () => adjust(-15), 'w-12 bg-white', '15 saniye azalt'),
        btn('+15', () => adjust(15), 'w-12 bg-white', '15 saniye artır'),
        btn('Atla', stopRest, 'w-16 bg-mint text-white', 'Dinlenmeyi atla'),
      ),
    )
    strip = { el, time, fill }
    paintStrip(Math.ceil((end - Date.now()) / 1000))
  } else if (done) {
    el.append(h('button', { type: 'button', class: 'flex h-14 w-full items-center justify-center bg-mint font-extrabold text-white active:opacity-85', onclick: stopRest }, 'Dinlenme bitti, sıradaki sete'))
    strip = { el }
  } else {
    strip = { el }
  }
  return el
}

// Durum değişince (bitti, atlandı) şerit yerinde yenilenir.
function refreshStrip() {
  const old = strip?.el
  if (old?.isConnected) old.replaceWith(restStrip())
}

// Başka ekranlardayken menünün üstünde küçük baloncuk; dokununca antrenmana dönülür.
let bubble = null
function paintMini(left) {
  if (view || strip?.el.isConnected) {
    if (bubble) mini().replaceChildren()
    bubble = null
    return
  }
  if (!bubble?.el.isConnected) {
    const time = h('span', { class: 'text-lg font-extrabold tabular-nums' })
    const el = h(
      'button',
      { type: 'button', class: 'flex h-12 items-center gap-2.5 rounded-full bg-[#dcefe9] px-5 shadow-lg shadow-text/15', onclick: () => go('#/calis'), 'aria-label': 'Antrenmana dön' },
      time,
      h('span', { class: 'text-sm text-[#3f6a61]' }, 'dinlenme'),
    )
    bubble = { el, time }
    mini().replaceChildren(el)
  }
  bubble.time.textContent = duration(left)
}

function finish() {
  clearInterval(tick)
  tick = null
  done = true
  keepAwake('dinlenme', false)
  // Android'de titreşimi alarm yapar (iki kez titremesin diye burada yapılmaz).
  if (!native()) {
    navigator.vibrate?.([300, 100, 300])
    beep()
  }
  hideOverlay()
  bubble = null
  const inSession = strip?.el.isConnected
  if (inSession) {
    mini().replaceChildren()
    refreshStrip()
  } else {
    mini().replaceChildren(
      h(
        'button',
        {
          type: 'button',
          class: 'rounded-full bg-mint px-6 py-3.5 font-semibold text-white shadow-lg shadow-text/15',
          onclick: () => {
            stopRest()
            go('#/calis')
          },
        },
        'Dinlenme bitti · sıradaki sete',
      ),
    )
  }
  doneTimeout = setTimeout(stopRest, inSession ? 60000 : 6000)
}

function beep() {
  if (!audio) return
  try {
    for (const at of [0, 0.25, 0.5]) {
      const osc = audio.createOscillator()
      const gain = audio.createGain()
      osc.frequency.value = 880
      gain.gain.setValueAtTime(0.2, audio.currentTime + at)
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + at + 0.2)
      osc.connect(gain).connect(audio.destination)
      osc.start(audio.currentTime + at)
      osc.stop(audio.currentTime + at + 0.2)
    }
  } catch {
    // Ses çalınamazsa titreşim yeter.
  }
}

// Uygulama arka plandan dönünce sayaç kaldığı yerden doğru süreyle devam eder
// (süre, bitiş zamanından hesaplanır). Bildirimden "Bitir"e basıldıysa sayaç kapanır.
function resume() {
  if (!tick) return
  if (native() && end > Date.now() && !native().restEndsAt()) {
    stopRest()
    return
  }
  update()
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) resume()
})
window.onAppResume = resume

// Geri tuşu: tam ekran dinlenme açıksa küçültülür.
window.addEventListener('popstate', () => {
  if (!view) return
  overlay().classList.add('hidden')
  overlay().replaceChildren()
  view = null
  if (tick) update()
})
