// Tarayıcıdaki deneme sürümü (npm run build:deneme): Go çekirdeği sunucu yerine sayfanın
// içinde WebAssembly olarak çalışır, veriler tarayıcının deposunda durur.
// APK'ya ve normal derlemeye girmez.
import { h } from './util.js'
import { button } from './ui.js'

// --- Depo (core/disk_js.go kullanır) ---

const memory = new Map()
let persistent = true
try {
  localStorage.setItem('supergym-deneme', '1')
  localStorage.removeItem('supergym-deneme')
} catch {
  persistent = false // depo kapalı (örn. gizli pencere): yalnızca sayfa açıkken saklanır
}

window.superGymDepo = {
  oku: (name) => (persistent ? localStorage.getItem(name) : (memory.get(name) ?? null)),
  yaz(name, text) {
    try {
      if (persistent) localStorage.setItem(name, text)
      else memory.set(name, text)
      return true
    } catch {
      return false
    }
  },
  sil: (name) => (persistent ? localStorage.removeItem(name) : memory.delete(name)),
}

// --- Go çekirdeğini başlatma ---

function script(src) {
  return new Promise((resolve, reject) => {
    const el = h('script', { src })
    el.onload = resolve
    el.onerror = () => reject(new Error('Deneme sürümü yüklenemedi, sayfayı yenile.'))
    document.head.append(el)
  })
}

async function boot() {
  const view = document.getElementById('view')
  const progress = h('p', { class: 'pt-40 text-center text-muted' }, 'SuperGym yükleniyor…')
  view.replaceChildren(progress)

  await script('./wasm_exec.js')
  const res = await fetch('./supergym.wasm')
  if (!res.ok) throw new Error('Deneme sürümü yüklenemedi, sayfayı yenile.')
  const chunks = []
  let size = 0
  for (const reader = res.body.getReader(); ; ) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    size += value.length
    progress.textContent = `SuperGym yükleniyor… ${(size / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} MB`
  }
  const bytes = await new Blob(chunks).arrayBuffer()

  const go = new window.Go()
  const { instance } = await WebAssembly.instantiate(bytes, go.importObject)
  await new Promise((resolve, reject) => {
    window.superGymHazir = resolve
    go.run(instance).then(() => reject(new Error('Deneme sürümü durdu, sayfayı yenile.')), reject)
  })
}

let ready
const json = (status, body) => new Response(body, { status, headers: { 'Content-Type': 'application/json' } })

// fetch yerine geçer (state.js api).
export async function request(path, { method = 'GET', body = '' } = {}) {
  await (ready ||= boot())
  if (path === '/api/status' && !persistent) {
    return json(200, JSON.stringify({ warning: 'Tarayıcı kayıt yapmaya izin vermiyor: girdiklerin sayfa kapanınca silinir.' }))
  }
  if (path.startsWith('/api/ai/')) {
    return json(400, JSON.stringify({ error: 'Gemini API deneme sürümünde kapalı; telefondaki uygulamada çalışır.' }))
  }
  const [status, text] = window.superGymIstek(method, path, body)
  return json(status, text)
}

// --- Onay kutusu ve dosya kaydetme ---

export function ask(text) {
  return new Promise((resolve) => {
    const close = (ok) => {
      dialog.remove()
      resolve(ok)
    }
    const yes = button('Evet', () => close(true), 'danger', 'flex-1')
    const dialog = h(
      'dialog',
      { class: 'm-auto w-[calc(100%-2.5rem)] max-w-sm rounded-[28px] bg-surface p-5 text-text backdrop:bg-black/60' },
      h('p', { class: 'whitespace-pre-line' }, text),
      h('div', { class: 'mt-5 flex gap-2' }, button('Vazgeç', () => close(false), 'secondary', 'flex-1'), yes),
    )
    dialog.addEventListener('cancel', (ev) => {
      ev.preventDefault()
      close(false)
    })
    document.body.append(dialog)
    dialog.showModal()
  })
}

export async function saveFile(name, text) {
  const downloads = await window.claude?.use('downloads')
  if (downloads) {
    await downloads.save({ filename: name, data: text }).catch(() => {
      throw new Error('Yedek kaydedilmedi.')
    })
    return
  }
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
