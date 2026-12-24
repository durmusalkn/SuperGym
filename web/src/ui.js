// Ortak arayüz parçaları: mesaj kutusu, alttan açılan paneller, sayfa geçişleri.
import { h, groupColor, svg } from './util.js'

// --- Mesaj ---

let messageTimer
export function show(text, ok = true, sticky = false) {
  const el = document.getElementById('message')
  el.replaceChildren(
    h(
      'div',
      {
        class: `pointer-events-auto mx-auto max-w-md rounded-3xl px-5 py-3 text-sm font-medium shadow-lg shadow-text/15 ${ok ? 'bg-text text-ink' : 'bg-[#5c1f2a] text-[#ffd9de]'}`,
        onclick: () => el.replaceChildren(),
      },
      text,
    ),
  )
  clearTimeout(messageTimer)
  if (!sticky) messageTimer = setTimeout(() => el.replaceChildren(), ok ? 2500 : 5000)
}

// --- Sayfalar: #/sekme/değer ---

export function route() {
  const [tab, arg = ''] = location.hash.replace(/^#\/?/, '').split('/')
  return { tab: tab || 'antrenman', arg: decodeURIComponent(arg) }
}

let renderFn = () => {}
export const setRender = (fn) => (renderFn = fn)
export const render = () => renderFn()

// replace: geri tuşuyla dönülecek bir adım eklemeden (örn. gün değiştirirken).
export function go(hash, replace = false) {
  if (replace) {
    history.replaceState(history.state, '', hash)
    render()
  } else if (location.hash === hash) {
    render()
  } else {
    location.hash = hash
  }
}

// --- Alttan açılan panel ---
// Panel açılınca geçmişe bir adım eklenir; telefonun geri tuşu paneli kapatır.

let afterClose = null
let onSheetClose = null
// onClose: panel nasıl kapanırsa kapansın (X, geri tuşu) sonra çalışır.
export function openSheet(title, body, onClose = null) {
  onSheetClose = onClose
  const el = document.getElementById('sheet')
  el.replaceChildren(
    h(
      'div',
      { class: 'mx-auto flex h-full max-w-md flex-col' },
      h(
        'div',
        { class: 'flex items-center justify-between px-5 pb-2 pt-4' },
        h('h2', { class: 'text-2xl font-extrabold' }, title),
        h(
          'button',
          { type: 'button', class: 'flex h-11 w-11 items-center justify-center rounded-2xl bg-line', onclick: () => closeSheet(), 'aria-label': 'Kapat' },
          icon('x', 18),
        ),
      ),
      h('div', { class: 'flex-1 overflow-y-auto px-5 pb-8 pt-2' }, body),
    ),
  )
  el.classList.remove('hidden')
  document.body.classList.add('overflow-hidden')
  if (!history.state?.sheet) history.pushState({ sheet: true }, '')
}

// then: panel kapandıktan sonra yapılacak iş (örn. başka sayfaya geçmek).
export function closeSheet(then) {
  afterClose = then || null
  if (history.state?.sheet) history.back()
  else hideSheet()
}

function hideSheet() {
  document.getElementById('sheet').classList.add('hidden')
  document.getElementById('sheet').replaceChildren()
  document.body.classList.remove('overflow-hidden')
  const fn = afterClose || onSheetClose
  afterClose = null
  onSheetClose = null
  if (fn) fn()
}

window.addEventListener('popstate', () => {
  if (!document.getElementById('sheet').classList.contains('hidden')) hideSheet()
})

// --- Onay ve dosya kaydetme ---
// Tarayıcıdaki deneme sürümü başka bir sayfanın içinde açılabildiği için confirm() ve
// doğrudan indirme orada çalışmaz; ikisinin karşılığı deneme.js'tedir.

export const DENEME = import.meta.env.MODE === 'deneme'

export async function ask(text) {
  return DENEME ? (await import('./deneme.js')).ask(text) : confirm(text)
}

export async function saveFile(name, text) {
  if (DENEME) return (await import('./deneme.js')).saveFile(name, text)
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

// --- Küçük parçalar ---

export const groupChip = (group) => {
  const c = groupColor(group).hex
  return h('span', { class: 'inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium', style: `background:${c}26;color:${c}` }, group)
}

export const groupDot = (group, size = 8) =>
  h('span', { class: 'inline-block shrink-0 rounded-full', style: `width:${size}px;height:${size}px;background:${groupColor(group).hex}` })

export const card = (props, ...children) =>
  h('section', { ...props, class: `rounded-[22px] bg-surface p-4 ${props?.class || ''}` }, ...children)

export const button = (text, onclick, kind = 'primary', extra = '') => {
  const styles = {
    primary: 'bg-coral text-ink font-semibold active:opacity-80',
    secondary: 'bg-line text-text active:opacity-80',
    outline: 'border-2 border-line text-text active:bg-surface',
    danger: 'bg-[#ffe0dc] text-[#a3202f] active:opacity-80',
    ghost: 'text-muted active:text-text',
  }
  return h('button', { type: 'button', class: `rounded-2xl px-5 py-3 ${styles[kind]} ${extra}`, onclick }, text)
}

export const input = (props) =>
  h('input', {
    ...props,
    class: `w-full rounded-2xl bg-line/60 px-4 py-3 text-text outline-none placeholder:text-zinc-500 focus:ring-2 focus:ring-coral ${props.class || ''}`,
  })

export const select = (props, options) =>
  h(
    'select',
    {
      ...props,
      class: `w-full rounded-2xl bg-line/60 px-4 py-3 text-text outline-none focus:ring-2 focus:ring-coral disabled:opacity-50 ${props.class || ''}`,
    },
    options.map(([value, label]) => h('option', { value, selected: String(value) === String(props.value) }, label)),
  )

export const sectionTitle = (text, extra) =>
  h('div', { class: 'mb-3 mt-8 flex items-center justify-between px-1' }, h('h2', { class: 'text-[17px] font-extrabold' }, text), extra)

export const empty = (text) => h('p', { class: 'py-6 text-center text-sm text-muted' }, text)

export const android = () => window.SuperGymAndroid

// --- Ekranı açık tutma ---
// Nedenlerden (antrenman modu, dinlenme) biri sürdükçe ekran kararmaz. Telefon unutulursa
// pil bitmesin diye antrenman modu 15 dakika dokunulmayınca ekranı bırakır.
const awake = new Set()
let idle = null
let lock = null // tarayıcıdaki karşılığı
let screenOn = false

function applyAwake() {
  const on = awake.has('dinlenme') || (awake.has('antrenman') && idle !== null)
  if (on !== screenOn) android()?.keepScreenOn?.(on)
  screenOn = on
  if (android()) return
  if (!on) {
    lock?.release?.().catch(() => {})
    lock = null
  } else if (!lock && !document.hidden) {
    lock = {}
    navigator.wakeLock
      ?.request('screen')
      .then((l) => {
        if (!screenOn) return l.release()
        lock = l
        l.addEventListener('release', () => lock === l && (lock = null))
      })
      .catch(() => (lock = null))
  }
}

function touched() {
  if (!awake.has('antrenman')) return
  clearTimeout(idle)
  idle = setTimeout(() => {
    idle = null
    applyAwake()
  }, 15 * 60 * 1000)
  applyAwake()
}
document.addEventListener('pointerdown', touched)
document.addEventListener('visibilitychange', () => !document.hidden && applyAwake())

export function keepAwake(reason, on) {
  if (on === awake.has(reason)) return
  if (on) awake.add(reason)
  else awake.delete(reason)
  if (on && reason === 'antrenman') touched()
  else applyAwake()
}

// Çizgi simgeler (24×24).
const ICONS = {
  x: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  link: 'M9 15l6-6M10.5 6.5l1-1a4 4 0 015.7 5.7l-1 1M13.5 17.5l-1 1a4 4 0 01-5.7-5.7l1-1',
  trash: 'M5 7h14M10 11v6M14 11v6M7 7l1 12h8l1-12M9 7V4h6v3',
  note: 'M6 4h9l3 3v13H6zM9 10h6M9 14h6',
  copy: 'M9 9h10v10H9zM5 15V5h10',
  list: 'M4 6.5l1.5 1.5L8 5M4 16.5l1.5 1.5L8 15M12 7h8M12 17h8',
  calendar: 'M7 5h10a3 3 0 013 3v9a3 3 0 01-3 3H7a3 3 0 01-3-3V8a3 3 0 013-3zM4 10.5h16M8.5 3v4M15.5 3v4',
  trend: 'M4 18l5-6 4 3 7-9M15 6h5v5',
  dumbbell: 'M3 12h18M6.5 7v10M17.5 7v10',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  info: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v5.5M12 7.5h.01',
  swap: 'M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4',
  bell: 'M6 16V11a6 6 0 0112 0v5l1.5 2h-15zM10 20.5a2 2 0 004 0',
}
export const icon = (name, size = 20, color = 'currentColor', width = 2) =>
  svg(
    'svg',
    { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: color, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
    svg('path', { d: ICONS[name], 'stroke-width': name === 'more' ? 3.5 : null }),
  )

// Yuvarlak simge düğmesi.
export const roundBtn = (name, onclick, label, extra = '') =>
  h(
    'button',
    { type: 'button', class: `flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-line text-text active:opacity-80 ${extra}`, onclick, 'aria-label': label },
    icon(name, 18),
  )

// 5 yıldızlı puan. onchange verilirse dokunulabilir (aynı yıldıza tekrar dokunmak puanı
// siler); verilmezse yalnızca gösterir.
const STAR = 'M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z'
export function stars(value, onchange, size = 22) {
  const wrap = h('span', { class: 'inline-flex shrink-0 items-center', role: onchange ? 'radiogroup' : 'img', 'aria-label': `${value || 0} / 5 puan` })
  const paint = (v) =>
    wrap.replaceChildren(
      ...[1, 2, 3, 4, 5].map((n) => {
        const star = svg(
          'svg',
          { width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': 'true' },
          svg('path', { d: STAR, fill: n <= v ? '#e39a1b' : 'none', stroke: n <= v ? '#e39a1b' : '#c9a595', 'stroke-width': 1.6, 'stroke-linejoin': 'round' }),
        )
        if (!onchange) return star
        return h(
          'button',
          {
            type: 'button',
            role: 'radio',
            'aria-checked': n === v ? 'true' : 'false',
            'aria-label': `${n} puan`,
            class: 'flex items-center justify-center p-1 active:scale-90',
            onclick: (ev) => {
              ev.stopPropagation()
              v = n === v ? 0 : n
              paint(v)
              onchange(v)
            },
          },
          star,
        )
      }),
    )
  paint(value || 0)
  return wrap
}
