package core

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

func newTestStore(t *testing.T) (*Store, string) {
	t.Helper()
	dir := t.TempDir()
	s, err := OpenStore(dir)
	if err != nil {
		t.Fatal(err)
	}
	return s, dir
}

func exerciseID(t *testing.T, d Data, name string) string {
	t.Helper()
	for _, e := range d.Exercises {
		if e.Name == name {
			return e.ID
		}
	}
	t.Fatalf("%q hareketi yok", name)
	return ""
}

func TestFreshStoreHasDefaults(t *testing.T) {
	s, dir := newTestStore(t)
	d := s.Data()
	if len(d.Exercises) != len(catalog) {
		t.Fatalf("hazır hareket sayısı %d, %d olmalı", len(d.Exercises), len(catalog))
	}
	if d.Settings.RestSeconds != defaultRestSeconds {
		t.Fatalf("dinlenme süresi %d", d.Settings.RestSeconds)
	}
	// Yeniden açınca hareketler (ve ID'leri) aynı kalmalı.
	reopened, err := OpenStore(dir)
	if err != nil {
		t.Fatal(err)
	}
	if exerciseID(t, reopened.Data(), "Squat") != exerciseID(t, d, "Squat") {
		t.Fatal("yeniden açınca hareket ID'si değişti")
	}
}

func TestWorkoutPersists(t *testing.T) {
	s, dir := newTestStore(t)
	bench := exerciseID(t, s.Data(), "Bench Press")
	w := Workout{Date: "2026-10-14", Items: []Item{{ExerciseID: bench, Sets: []Set{
		{Reps: 10, Weight: 60}, {Reps: 8, Weight: 65}, {Reps: 6, Weight: 70},
	}}}}
	if _, err := s.PutWorkout(w); err != nil {
		t.Fatal(err)
	}
	reopened, err := OpenStore(dir)
	if err != nil {
		t.Fatal(err)
	}
	got := reopened.Data().Workouts
	if len(got) != 1 || len(got[0].Items[0].Sets) != 3 || got[0].Items[0].Sets[2].Weight != 70 {
		t.Fatalf("yeniden açınca antrenman farklı: %+v", got)
	}
	if _, err := os.Stat(filepath.Join(dir, "supergym.json.tmp")); !os.IsNotExist(err) {
		t.Fatal("geçici dosya arkada kaldı")
	}

	// Aynı güne tekrar yazmak değiştirir, yenisini eklemez.
	w.Items[0].Sets = w.Items[0].Sets[:1]
	d, _ := s.PutWorkout(w)
	if len(d.Workouts) != 1 || len(d.Workouts[0].Items[0].Sets) != 1 {
		t.Fatalf("antrenman değiştirilmedi: %+v", d.Workouts)
	}
	// Hareketi kalmayan gün silinir.
	d, _ = s.PutWorkout(Workout{Date: "2026-10-14"})
	if len(d.Workouts) != 0 {
		t.Fatalf("boş antrenman silinmedi: %+v", d.Workouts)
	}
}

func TestWorkoutsSortedByDate(t *testing.T) {
	s, _ := newTestStore(t)
	sq := exerciseID(t, s.Data(), "Squat")
	for _, date := range []string{"2026-10-14", "2026-10-01", "2026-10-07"} {
		s.PutWorkout(Workout{Date: date, Items: []Item{{ExerciseID: sq}}})
	}
	var dates []string
	for _, w := range s.Data().Workouts {
		dates = append(dates, w.Date)
	}
	if strings.Join(dates, ",") != "2026-10-01,2026-10-07,2026-10-14" {
		t.Fatalf("sıralı değil: %v", dates)
	}
}

func TestValidationLeavesDataUnchanged(t *testing.T) {
	s, _ := newTestStore(t)
	sq := exerciseID(t, s.Data(), "Squat")
	before, _ := json.Marshal(s.Data())

	bad := []func() (Data, error){
		func() (Data, error) {
			return s.PutWorkout(Workout{Date: "14.10.2026", Items: []Item{{ExerciseID: sq}}})
		},
		func() (Data, error) {
			return s.PutWorkout(Workout{Date: "2026-10-14", Items: []Item{{ExerciseID: "yok"}}})
		},
		func() (Data, error) {
			return s.PutWorkout(Workout{Date: "2026-10-14", Items: []Item{{ExerciseID: sq, Sets: []Set{{Reps: -1}}}}})
		},
		func() (Data, error) {
			return s.PutWorkout(Workout{Date: "2026-10-14", Items: []Item{{ExerciseID: sq, Sets: []Set{{Weight: -5}}}}})
		},
		func() (Data, error) { return s.AddExercise(Exercise{Name: "  "}) },
		func() (Data, error) { return s.AddExercise(Exercise{Name: "squat"}) }, // aynı ad
		func() (Data, error) { return s.AddExercise(Exercise{Name: "X", Kind: "yüzme"}) },
		func() (Data, error) { return s.AddTemplate(Template{Name: "Push", ExerciseIDs: []string{"yok"}}) },
		func() (Data, error) { return s.AddTemplate(Template{Name: ""}) },
		func() (Data, error) { return s.PutBodyWeight(BodyWeight{Date: "2026-10-14", Kg: 0}) },
		func() (Data, error) { return s.PutSettings(Settings{RestSeconds: -1}) },
		func() (Data, error) { return s.UpdateExercise("yok", Exercise{Name: "A"}) },
		func() (Data, error) { return s.DeleteWorkout("2026-01-01") },
	}
	for i, fn := range bad {
		if _, err := fn(); err == nil {
			t.Errorf("%d. geçersiz istek kabul edildi", i+1)
		}
	}
	after, _ := json.Marshal(s.Data())
	if string(before) != string(after) {
		t.Fatal("reddedilen istekler verileri değiştirdi")
	}
}

func TestAddExerciseDefaults(t *testing.T) {
	s, _ := newTestStore(t)
	d, err := s.AddExercise(Exercise{Name: " Kendi Hareketim ", Group: "uydurma", ID: "elle", Muscle: "Kalça"})
	if err != nil {
		t.Fatal(err)
	}
	e := d.Exercises[len(d.Exercises)-1]
	if e.Name != "Kendi Hareketim" || e.Group != "Diğer" || e.Muscle != "" || e.Kind != KindWeight || e.ID == "elle" || e.ID == "" {
		t.Fatalf("beklenmeyen hareket: %+v", e)
	}
}

func TestDeleteExercise(t *testing.T) {
	s, _ := newTestStore(t)
	d := s.Data()
	sq, lp := exerciseID(t, d, "Squat"), exerciseID(t, d, "Leg Press")
	s.PutWorkout(Workout{Date: "2026-10-14", Items: []Item{{ExerciseID: sq, Sets: []Set{{Reps: 5, Weight: 100}}}}})
	s.AddTemplate(Template{Name: "Bacak", ExerciseIDs: []string{sq, lp}})
	mine := len(builtinPrograms) // kendi programları hazır programlardan sonra gelir

	// Kullanılmamış hareket tamamen silinir ve programdan çıkar.
	d, err := s.DeleteExercise(lp)
	if err != nil {
		t.Fatal(err)
	}
	for _, e := range d.Exercises {
		if e.ID == lp {
			t.Fatal("kullanılmamış hareket silinmedi")
		}
	}
	if ids := d.Templates[mine].ExerciseIDs; len(ids) != 1 || ids[0] != sq {
		t.Fatalf("program güncellenmedi: %v", ids)
	}

	// Kullanılmış hareket arşivlenir, antrenman bozulmaz.
	d, err = s.DeleteExercise(sq)
	if err != nil {
		t.Fatal(err)
	}
	found := false
	for _, e := range d.Exercises {
		if e.ID == sq {
			found = e.Archived
		}
	}
	if !found {
		t.Fatal("kullanılmış hareket arşivlenmedi")
	}
	if len(d.Workouts[0].Items) != 1 {
		t.Fatal("arşivleme antrenmanı bozdu")
	}
	if len(d.Templates[mine].ExerciseIDs) != 0 {
		t.Fatal("arşivlenen hareket programda kaldı")
	}

	// Arşivden geri alınabilir; kullanılmış hareketin türü değişmez.
	e := Exercise{Name: "Squat", Group: "Bacak", Kind: KindWeight}
	if d, err = s.UpdateExercise(sq, e); err != nil {
		t.Fatal(err)
	}
	e.Kind = KindCardio
	if _, err = s.UpdateExercise(sq, e); err == nil {
		t.Fatal("kullanılmış hareketin türü değişti")
	}
}

func TestMigrateV1(t *testing.T) {
	dir := t.TempDir()
	v1 := `{"app":"SuperGym","version":1,"entries":[
		{"id":"a","date":"2026-10-13","exercise":"Bench Press","sets":3,"reps":10,"weight":60},
		{"id":"b","date":"2026-10-13","exercise":"Kendi Hareketim","sets":0,"reps":12,"weight":20,"note":"iyi"},
		{"id":"c","date":"2026-10-14","exercise":"bench press","sets":2,"reps":8,"weight":65}]}`
	if err := os.WriteFile(filepath.Join(dir, "supergym.json"), []byte(v1), 0o600); err != nil {
		t.Fatal(err)
	}
	s, err := OpenStore(dir)
	if err != nil {
		t.Fatal(err)
	}
	d := s.Data()
	if d.Version != schemaVersion {
		t.Fatalf("sürüm %d", d.Version)
	}
	bench, mine := exerciseID(t, d, "Bench Press"), exerciseID(t, d, "Kendi Hareketim")
	if len(d.Exercises) != len(catalog)+1 {
		t.Fatalf("hareket sayısı %d", len(d.Exercises))
	}
	if len(d.Workouts) != 2 {
		t.Fatalf("antrenman sayısı %d, 2 olmalı", len(d.Workouts))
	}
	w := d.Workouts[0]
	if w.Date != "2026-10-13" || len(w.Items) != 2 {
		t.Fatalf("ilk gün: %+v", w)
	}
	if w.Items[0].ExerciseID != bench || len(w.Items[0].Sets) != 3 || w.Items[0].Sets[0] != (Set{Reps: 10, Weight: 60}) {
		t.Fatalf("3x10x60 üç sete dönüşmedi: %+v", w.Items[0])
	}
	if w.Items[1].ExerciseID != mine || len(w.Items[1].Sets) != 1 || w.Items[1].Note != "iyi" {
		t.Fatalf("set sayısı 0 olan kayıt: %+v", w.Items[1])
	}
	if d.Workouts[1].Items[0].ExerciseID != bench {
		t.Fatal("küçük/büyük harf farkı yeni hareket oluşturdu")
	}

	// Eski dosya saklanmış ve yeni dosya güncel sürümde olmalı.
	if b, err := os.ReadFile(filepath.Join(dir, "supergym.json.v1-yedek")); err != nil || string(b) != v1 {
		t.Fatalf("eski dosya saklanmadı: %v", err)
	}
	reopened, err := OpenStore(dir)
	if err != nil {
		t.Fatal(err)
	}
	if len(reopened.Data().Workouts) != 2 {
		t.Fatal("çevrilen veri kaydedilmedi")
	}
}

func TestExportImportRoundTrip(t *testing.T) {
	s, _ := newTestStore(t)
	sq := exerciseID(t, s.Data(), "Squat")
	s.PutWorkout(Workout{Date: "2026-10-14", Note: "zor", Items: []Item{{ExerciseID: sq, Sets: []Set{{Reps: 5, Weight: 102.5}}}}})
	s.AddTemplate(Template{Name: "Bacak", ExerciseIDs: []string{sq}})
	s.PutBodyWeight(BodyWeight{Date: "2026-10-14", Kg: 80.4})
	s.PutSettings(Settings{RestSeconds: 120})
	b, err := s.Export()
	if err != nil {
		t.Fatal(err)
	}

	other, _ := newTestStore(t)
	if _, err := other.Import(b); err != nil {
		t.Fatal(err)
	}
	want, _ := json.Marshal(s.Data())
	got, _ := json.Marshal(other.Data())
	if string(want) != string(got) {
		t.Fatalf("içe aktarılan veri farklı:\n%s\n%s", got, want)
	}
}

func TestImportRejects(t *testing.T) {
	cases := map[string]string{
		"JSON değil":         `merhaba`,
		"başka uygulama":     `{"app":"BaşkaUygulama","version":2}`,
		"yeni sürüm":         `{"app":"SuperGym","version":99}`,
		"v1 geçersiz kayıt":  `{"app":"SuperGym","version":1,"entries":[{"date":"2026-10-14","exercise":""}]}`,
		"v1 geçersiz tarih":  `{"app":"SuperGym","version":1,"entries":[{"date":"dün","exercise":"Squat"}]}`,
		"bilinmeyen hareket": `{"app":"SuperGym","version":2,"exercises":[],"workouts":[{"date":"2026-10-14","items":[{"exerciseId":"x"}]}]}`,
		"tekrarlanan ID": `{"app":"SuperGym","version":2,"exercises":[
			{"id":"x","name":"A","kind":"weight"},{"id":"x","name":"B","kind":"weight"}]}`,
	}
	for name, in := range cases {
		t.Run(name, func(t *testing.T) {
			s, _ := newTestStore(t)
			s.AddExercise(Exercise{Name: "Kalmalı"})
			before, _ := json.Marshal(s.Data())
			if _, err := s.Import([]byte(in)); err == nil {
				t.Fatal("hatalı yedek kabul edildi")
			}
			after, _ := json.Marshal(s.Data())
			if string(before) != string(after) {
				t.Fatal("reddedilen yedek mevcut verileri değiştirdi")
			}
		})
	}
}

func TestCorruptFileIsSetAside(t *testing.T) {
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "supergym.json"), []byte(`{"app":"Sup`), 0o600); err != nil {
		t.Fatal(err)
	}
	s, err := OpenStore(dir)
	if err != nil {
		t.Fatalf("bozuk dosya yüzünden açılamadı: %v", err)
	}
	if len(s.Data().Workouts) != 0 {
		t.Fatal("bozuk dosyadan sonra boş başlamalı")
	}
	if !strings.Contains(s.Warning(), "kenara alındı") {
		t.Fatalf("uyarı yok: %q", s.Warning())
	}
	matches, _ := filepath.Glob(filepath.Join(dir, "supergym.json.bozuk-*"))
	if len(matches) != 1 {
		t.Fatalf("bozuk dosya kenara alınmadı: %v", matches)
	}

	// İçe aktarma sonrası uyarı kalkar.
	if _, err := s.Import([]byte(`{"app":"SuperGym","version":1,"entries":[]}`)); err != nil {
		t.Fatal(err)
	}
	if s.Warning() != "" {
		t.Fatal("içe aktarmadan sonra uyarı kalkmadı")
	}
}

func TestUpgradeV2(t *testing.T) {
	dir := t.TempDir()
	v2 := `{"app":"SuperGym","version":2,"exercises":[{"id":"x","name":"Squat","group":"Bacak","kind":"weight"},
		{"id":"k","name":"Koşu","group":"Kardiyo","kind":"cardio"}],
		"workouts":[{"date":"2026-10-14","items":[{"exerciseId":"x","sets":[{"reps":5,"weight":100}]}]}],
		"templates":[],"bodyWeights":[],"settings":{"restSeconds":120}}`
	if err := os.WriteFile(filepath.Join(dir, "supergym.json"), []byte(v2), 0o600); err != nil {
		t.Fatal(err)
	}
	s, err := OpenStore(dir)
	if err != nil {
		t.Fatal(err)
	}
	d := s.Data()
	st := d.Settings
	if d.Version != schemaVersion || st.RestSeconds != 120 || st.BackupDays != defaultBackupDays || st.ReminderTime != defaultReminderTime || st.ReminderDays == nil {
		t.Fatalf("ayarlar yükseltilmedi: %+v", st)
	}
	sq, run := d.Exercises[0], d.Exercises[1]
	if sq.RepMin != 8 || sq.RepMax != 12 || sq.Increment != 2.5 {
		t.Fatalf("ağırlık hareketine varsayılan hedef verilmedi: %+v", sq)
	}
	if run.RepMax != 0 || run.Increment != 0 {
		t.Fatalf("kardiyoya hedef verilmemeli: %+v", run)
	}
	if _, err := os.Stat(filepath.Join(dir, "supergym.json.v2-yedek")); err != nil {
		t.Fatal("2. sürüm dosyası saklanmadı")
	}
}

func TestUpgradeV4(t *testing.T) {
	dir := t.TempDir()
	v4 := `{"app":"SuperGym","version":4,"exercises":[{"id":"x","name":"Squat","group":"Bacak","kind":"weight","repMin":5,"repMax":8}],
		"workouts":[{"date":"2026-10-14","items":[{"exerciseId":"x","sets":[{"reps":5,"weight":100}]}]}],
		"templates":[],"bodyWeights":[],"settings":{"restSeconds":120,"reminderTime":"18:00","snoozeMinutes":10}}`
	if err := os.WriteFile(filepath.Join(dir, "supergym.json"), []byte(v4), 0o600); err != nil {
		t.Fatal(err)
	}
	s, err := OpenStore(dir)
	if err != nil {
		t.Fatal(err)
	}
	d := s.Data()
	if d.Version != schemaVersion || len(d.Exercises) != 1 || d.Exercises[0].RestSeconds != 0 || d.Exercises[0].RepMin != 5 || len(d.Workouts) != 1 {
		t.Fatalf("4. sürüm yükseltilmedi: %+v", d)
	}
	if _, err := os.Stat(filepath.Join(dir, "supergym.json.v4-yedek")); err != nil {
		t.Fatal("4. sürüm dosyası saklanmadı")
	}
	e := d.Exercises[0]
	e.RestSeconds = 180
	if d, err = s.UpdateExercise("x", e); err != nil || d.Exercises[0].RestSeconds != 180 {
		t.Fatalf("dinlenme süresi kaydedilmedi: %v", err)
	}
}

func TestUpgradeV5(t *testing.T) {
	dir := t.TempDir()
	v5 := `{"app":"SuperGym","version":5,"exercises":[{"id":"x","name":"Squat","group":"Bacak","kind":"weight","restSeconds":180}],
		"workouts":[{"date":"2026-10-14","items":[{"exerciseId":"x","sets":[{"reps":5,"weight":100}]}]}],
		"templates":[],"bodyWeights":[],"settings":{"restSeconds":120,"reminderTime":"18:00","snoozeMinutes":10}}`
	if err := os.WriteFile(filepath.Join(dir, "supergym.json"), []byte(v5), 0o600); err != nil {
		t.Fatal(err)
	}
	s, err := OpenStore(dir)
	if err != nil {
		t.Fatal(err)
	}
	d := s.Data()
	w := d.Workouts[0]
	if d.Version != schemaVersion || d.Exercises[0].RestSeconds != 180 || w.Done || w.TemplateID != "" || w.Items[0].Closed {
		t.Fatalf("5. sürüm yükseltilmedi: %+v", d)
	}
	w.Done, w.TemplateID, w.Items[0].Closed = true, "p1", true
	if d, err = s.PutWorkout(w); err != nil {
		t.Fatal(err)
	}
	if w = d.Workouts[0]; !w.Done || w.TemplateID != "p1" || !w.Items[0].Closed {
		t.Fatalf("yeni alanlar kaydedilmedi: %+v", w)
	}
}

func TestTemplateSets(t *testing.T) {
	dir := t.TempDir()
	v6 := `{"app":"SuperGym","version":6,"exercises":[{"id":"x","name":"Squat","group":"Bacak","kind":"weight"}],
		"workouts":[{"date":"2026-10-14","items":[{"exerciseId":"x","sets":[]}]}],
		"templates":[{"id":"p","name":"5x5","exerciseIds":["x"]}],"bodyWeights":[],"settings":{"restSeconds":120,"reminderTime":"18:00","snoozeMinutes":10}}`
	if err := os.WriteFile(filepath.Join(dir, "supergym.json"), []byte(v6), 0o600); err != nil {
		t.Fatal(err)
	}
	s, err := OpenStore(dir)
	if err != nil {
		t.Fatal(err)
	}
	find := func(d Data, id string) Template {
		return d.Templates[slices.IndexFunc(d.Templates, func(x Template) bool { return x.ID == id })]
	}
	if p := find(s.Data(), "p"); s.Data().Version != schemaVersion || len(p.Sets) != 0 {
		t.Fatalf("6. sürüm yükseltilmedi: %+v", p)
	}
	// Programda olmayan hareketin set sayısı atılır.
	d, err := s.UpdateTemplate("p", Template{Name: "5x5", ExerciseIDs: []string{"x"}, Sets: map[string]int{"x": 5, "yok": 3}})
	if err != nil || len(find(d, "p").Sets) != 1 || find(d, "p").Sets["x"] != 5 {
		t.Fatalf("set sayısı kaydedilmedi: %v", err)
	}
	if d, err = s.ForkTemplate("p"); err != nil || d.Templates[len(d.Templates)-1].Sets["x"] != 5 {
		t.Fatalf("kopyada set sayısı yok: %v", err)
	}
	if _, err = s.UpdateTemplate("p", Template{Name: "5x5", ExerciseIDs: []string{"x"}, Sets: map[string]int{"x": 21}}); err == nil {
		t.Fatal("21 set kabul edildi")
	}
	if _, err = s.PutWorkout(Workout{Date: "2026-10-15", Items: []Item{{ExerciseID: "x", Target: 21}}}); err == nil {
		t.Fatal("21 setlik plan kabul edildi")
	}
	if d, err = s.PutWorkout(Workout{Date: "2026-10-15", Items: []Item{{ExerciseID: "x", Target: 5}}}); err != nil || d.Workouts[1].Items[0].Target != 5 {
		t.Fatalf("planlanan set kaydedilmedi: %v", err)
	}
}

func TestWorkoutPause(t *testing.T) {
	dir := t.TempDir()
	v7 := `{"app":"SuperGym","version":7,"exercises":[{"id":"x","name":"Squat","group":"Bacak","kind":"weight"}],
		"workouts":[{"date":"2026-10-14","items":[{"exerciseId":"x","sets":[{"reps":5,"weight":60}],"target":5}],"done":true}],
		"templates":[],"bodyWeights":[],"settings":{"restSeconds":120,"reminderTime":"18:00","snoozeMinutes":10}}`
	if err := os.WriteFile(filepath.Join(dir, "supergym.json"), []byte(v7), 0o600); err != nil {
		t.Fatal(err)
	}
	s, err := OpenStore(dir)
	if err != nil {
		t.Fatal(err)
	}
	w := s.Data().Workouts[0]
	if s.Data().Version != schemaVersion || w.Pause != 0 || !w.Done || w.Items[0].Target != 5 {
		t.Fatalf("7. sürüm yükseltilmedi: %+v", w)
	}
	w.Pause = 540
	if d, err := s.PutWorkout(w); err != nil || d.Workouts[0].Pause != 540 {
		t.Fatalf("ara kaydedilmedi: %v", err)
	}
	w.Pause = -1
	if _, err := s.PutWorkout(w); err == nil {
		t.Fatal("eksi ara kabul edildi")
	}
}

func TestSecondSession(t *testing.T) {
	dir := t.TempDir()
	v8 := `{"app":"SuperGym","version":8,"exercises":[{"id":"x","name":"Squat","group":"Bacak","kind":"weight"}],
		"workouts":[{"date":"2026-10-14","pause":300,"items":[{"exerciseId":"x","sets":[{"reps":5,"weight":60},{"reps":4,"weight":60}]}]}],
		"templates":[],"bodyWeights":[],"settings":{"restSeconds":120,"reminderTime":"18:00","snoozeMinutes":10}}`
	if err := os.WriteFile(filepath.Join(dir, "supergym.json"), []byte(v8), 0o600); err != nil {
		t.Fatal(err)
	}
	s, err := OpenStore(dir)
	if err != nil {
		t.Fatal(err)
	}
	w := s.Data().Workouts[0]
	if s.Data().Version != schemaVersion || w.Pause != 300 || w.EarlierIDs != nil || w.Items[0].Splits != nil {
		t.Fatalf("8. sürüm yükseltilmedi: %+v", w)
	}
	put := func(ids []string, splits []int) error {
		x := w
		x.EarlierIDs = ids
		x.Items = []Item{{ExerciseID: "x", Sets: w.Items[0].Sets, Splits: splits}}
		_, err := s.PutWorkout(x)
		return err
	}
	if err := put([]string{"a"}, []int{1}); err != nil {
		t.Fatal(err)
	}
	if got := s.Data().Workouts[0]; got.EarlierIDs[0] != "a" || got.Items[0].Splits[0] != 1 {
		t.Fatalf("kaydedilmedi: %+v", got)
	}
	for i, err := range []error{put([]string{""}, nil), put(nil, []int{3}), put(nil, []int{2, 1}), put(nil, []int{-1})} {
		if err == nil {
			t.Errorf("%d. geçersiz kayıt kabul edildi", i+1)
		}
	}
}

func TestNewFieldsValidation(t *testing.T) {
	s, _ := newTestStore(t)
	sq := exerciseID(t, s.Data(), "Squat")
	ok := Workout{Date: "2026-10-14", Start: "2026-10-14T18:00:00+03:00", End: "2026-10-14T19:10:00+03:00",
		Items: []Item{{ExerciseID: sq, LinkNext: true, Sets: []Set{{Reps: 10, Weight: 40, Warmup: true}, {Reps: 5, Weight: 100, RPE: 8.5}}}}}
	if _, err := s.PutWorkout(ok); err != nil {
		t.Fatal(err)
	}
	before, _ := json.Marshal(s.Data())
	st := s.Data().Settings
	bad := []func() (Data, error){
		func() (Data, error) {
			return s.PutWorkout(Workout{Date: "2026-10-15", Start: "dün akşam", Items: []Item{{ExerciseID: sq}}})
		},
		func() (Data, error) {
			return s.PutWorkout(Workout{Date: "2026-10-15", Items: []Item{{ExerciseID: sq, Sets: []Set{{Reps: 5, RPE: 11}}}}})
		},
		func() (Data, error) {
			return s.PutWorkout(Workout{Date: "2026-10-15", TemplateID: strings.Repeat("x", 65), Items: []Item{{ExerciseID: sq}}})
		},
		func() (Data, error) { return s.AddExercise(Exercise{Name: "A", RepMin: 12, RepMax: 8}) },
		func() (Data, error) { return s.AddExercise(Exercise{Name: "B", Increment: -1}) },
		func() (Data, error) { return s.AddExercise(Exercise{Name: "C", RestSeconds: -1}) },
		func() (Data, error) { x := st; x.ReminderDays = []int{7}; return s.PutSettings(x) },
		func() (Data, error) { x := st; x.ReminderTime = "25:00"; return s.PutSettings(x) },
		func() (Data, error) { x := st; x.InactiveDays = -1; return s.PutSettings(x) },
		func() (Data, error) { x := st; x.LastBackup = "dün"; return s.PutSettings(x) },
	}
	for i, fn := range bad {
		if _, err := fn(); err == nil {
			t.Errorf("%d. geçersiz istek kabul edildi", i+1)
		}
	}
	after, _ := json.Marshal(s.Data())
	if string(before) != string(after) {
		t.Fatal("reddedilen istekler verileri değiştirdi")
	}

	x := st
	x.ReminderDays = []int{5, 1, 3, 1}
	d, err := s.PutSettings(x)
	if err != nil {
		t.Fatal(err)
	}
	if fmt.Sprint(d.Settings.ReminderDays) != "[1 3 5]" {
		t.Fatalf("günler sıralanmadı: %v", d.Settings.ReminderDays)
	}
}
