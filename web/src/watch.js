// Saat kumandası: bugünün antrenmanı saatte (Gadgetbridge ile) "çalan şarkı" gibi görünür,
// saatin müzik düğmeleri kiloyu değiştirir ve seti tamamlar. Android tarafı: WatchRemote.java;
// kurulum: docs/saat.md.
//
// Arayüz yalnızca ne gösterileceğini gönderir (hareket, set, değer, dinlenme bitişi); saatin
// ekranındaki metni Android hazırlar (dinlenme uygulama kapalıyken de bitebilir).
import { state } from './state.js'
import { android } from './ui.js'
import { watchInfo, watchCommand } from './views/workout.js'
import { restState, stopRest, onRestChange } from './timer.js'

const native = () => (android()?.watchUpdate ? android() : null)

let enabled = !!native()?.watchEnabled()
let last = null

export const watchSupported = () => !!native()
export const watchEnabled = () => enabled

export function setWatchEnabled(on) {
  enabled = on
  native()?.setWatchEnabled(on)
  if (on) native()?.requestNotifications()
  syncWatch()
}

// Her çizimde ve dinlenme değişince çağrılır; yalnızca değişince Android'e gönderilir.
// Bugünün antrenmanı boşsa ya da kumanda kapalıysa boş gönderilir (bildirim kalkar).
export function syncWatch() {
  const a = native()
  if (!a || !state.data) return
  const info = enabled ? watchInfo() : null
  const rest = info && restState()
  const json = info ? JSON.stringify({ ...info, restEnd: rest ? rest.end : 0, restTotal: rest ? rest.total * 1000 : 0 }) : ''
  if (json === last) return
  last = json
  a.watchUpdate(json)
}

// Android saatten (ya da bildirimdeki düğmelerden) gelen komutu iletir:
// 'main' → dinlenme sürüyorsa bitir, sürmüyorsa seti tamamla; 'plus' / 'minus' → kilo.
window.onWatch = (cmd) => {
  if (!state.data || !enabled) return
  if (cmd === 'main') {
    if (restState()) stopRest()
    else watchCommand('done')
  } else {
    watchCommand(cmd)
  }
  syncWatch()
}

onRestChange(() => syncWatch())
// Telefonda kutudaki kilo/tekrar değişince (ekran yeniden çizilmeden) saat de güncellensin.
for (const ev of ['input', 'change', 'click']) document.addEventListener(ev, () => syncWatch())
