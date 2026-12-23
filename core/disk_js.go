package core

import (
	"errors"
	"os"
	"syscall/js"
)

// Tarayıcıdaki deneme sürümünde (cmd/deneme) dosyaların yerini tarayıcının deposu tutar.
// superGymDepo nesnesini web/src/deneme.js tanımlar: oku(ad) → metin | null,
// yaz(ad, metin) → oldu mu, sil(ad).

func depo() js.Value { return js.Global().Get("superGymDepo") }

func makeDir(string) error { return nil }

func readFile(path string) ([]byte, error) {
	v := depo().Call("oku", path)
	if v.IsNull() {
		return nil, os.ErrNotExist
	}
	return []byte(v.String()), nil
}

func writeFileAtomic(path string, b []byte) error {
	if !depo().Call("yaz", path, string(b)).Bool() {
		return errors.New("tarayıcının deposuna kaydedilemedi (dolu olabilir)")
	}
	return nil
}

func renameFile(from, to string) error {
	b, err := readFile(from)
	if err != nil {
		return err
	}
	if err := writeFileAtomic(to, b); err != nil {
		return err
	}
	depo().Call("sil", from)
	return nil
}
