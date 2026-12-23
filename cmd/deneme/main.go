//go:build js

// Tarayıcıdaki deneme sürümü: aynı API, sunucu yerine sayfanın içinde (WebAssembly)
// çalışır. Derleme: cd web && npm run build:deneme
package main

import (
	"bytes"
	"log"
	"net/http"
	"strings"
	"syscall/js"

	"github.com/durmusalkn/supergym/core"
)

// response, Handler'ın cevabını bellekte toplar.
type response struct {
	header http.Header
	status int
	body   bytes.Buffer
}

func (r *response) Header() http.Header         { return r.header }
func (r *response) WriteHeader(status int)      { r.status = status }
func (r *response) Write(b []byte) (int, error) { return r.body.Write(b) }

func main() {
	store, err := core.OpenStore("supergym")
	if err != nil {
		log.Fatal(err)
	}
	// Anahtar yalnızca ağdan gelen isteklere karşıdır; burada ağ yok.
	h := core.Handler(store, core.OpenCoach("supergym"), "")

	// superGymIstek(yöntem, yol, gövde) → [durum, gövde]
	js.Global().Set("superGymIstek", js.FuncOf(func(_ js.Value, args []js.Value) any {
		req, err := http.NewRequest(args[0].String(), args[1].String(), strings.NewReader(args[2].String()))
		if err != nil {
			return []any{http.StatusBadRequest, `{"error":"geçersiz istek"}`}
		}
		res := &response{header: http.Header{}, status: http.StatusOK}
		h.ServeHTTP(res, req)
		return []any{res.status, res.body.String()}
	}))
	js.Global().Call("superGymHazir")
	select {}
}
