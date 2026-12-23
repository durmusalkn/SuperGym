//go:build !js

package core

import (
	"os"
	"path/filepath"
)

// Verilerin diske yazılması. Tarayıcıdaki deneme sürümünün karşılığı: disk_js.go.

func makeDir(dir string) error { return os.MkdirAll(dir, 0o700) }

func readFile(path string) ([]byte, error) { return os.ReadFile(path) }

func renameFile(from, to string) error { return os.Rename(from, to) }

// writeFileAtomic, yarım yazılmış dosya kalmaması için önce geçici dosyaya yazar,
// diske işlendiğinden emin olur (fsync) ve sonra asıl dosyanın yerine koyar.
func writeFileAtomic(path string, b []byte) error {
	tmp := path + ".tmp"
	f, err := os.OpenFile(tmp, os.O_WRONLY|os.O_CREATE|os.O_TRUNC, 0o600)
	if err != nil {
		return err
	}
	if _, err := f.Write(b); err != nil {
		f.Close()
		return err
	}
	if err := f.Sync(); err != nil {
		f.Close()
		return err
	}
	if err := f.Close(); err != nil {
		return err
	}
	if err := os.Rename(tmp, path); err != nil {
		return err
	}
	// Yeniden adlandırmanın da kalıcı olması için klasörü de diske işle.
	if d, err := os.Open(filepath.Dir(path)); err == nil {
		d.Sync()
		d.Close()
	}
	return nil
}
