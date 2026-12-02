package summarize

import (
	"context"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/wanderingtilldeath/news-aggregator/internal/store"
)

func TestParseTranslationKeepsDevanagariAndCopiesTheDate(t *testing.T) {
	arts := []TranslateArticle{{
		Summary: []string{"One.", "Two."}, Why: "Matters.", Long: "Long text.",
		Extra: &store.Extra{Context: "c", Impact: "i", Next: &store.NextEvent{Text: "vote", Date: "2026-12-10"}},
	}}
	text := `[{"id":1,"summary":["एक।","दो।","तीन।"],"why":"  यह  मायने रखता है। ","long":"लंबा पाठ।","context":"संदर्भ","impact":"असर","next":"मतदान","date":"1999-01-01"}]`
	out, err := parseTranslation(text, Languages["hi"], arts)
	if err != nil || out[0] == nil {
		t.Fatalf("parseTranslation = %v, %v", out, err)
	}
	got := out[0]
	if len(got.Summary) != 2 || got.Summary[0] != "एक।" {
		t.Fatalf("summary = %v, want the bullet count capped at the original 2", got.Summary)
	}
	if got.Why != "यह मायने रखता है।" || got.Long != "लंबा पाठ।" {
		t.Fatalf("why/long = %q / %q, want Devanagari kept and whitespace collapsed", got.Why, got.Long)
	}
	if x := got.Extra; x == nil || x.Context != "संदर्भ" || x.Impact != "असर" || x.Next == nil || x.Next.Text != "मतदान" || x.Next.Date != "2026-12-10" {
		t.Fatalf("extra = %+v, want translated text and the original date", got.Extra)
	}
}

func TestParseTranslationDropsUnusableAnswers(t *testing.T) {
	arts := []TranslateArticle{{Summary: []string{"One."}, Why: "w"}, {Summary: []string{"One."}, Why: "w"}, {Summary: []string{"One."}, Why: "w"}, {Why: "w", Long: "l"}}
	text := `[
	 {"id":1,"summary":["एक।"],"why":"This is still English."},
	 {"id":2,"summary":[],"why":"क्यों"},
	 {"id":3,"summary":["एक।"],"why":"   "},
	 {"id":4,"summary":[],"why":"क्यों","long":"लंबा","context":"extra the original did not have"},
	 {"id":9,"why":"क्यों"}
	]`
	out, err := parseTranslation(text, Languages["hi"], arts)
	if err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 3; i++ {
		if out[i] != nil {
			t.Fatalf("answer %d kept (%+v), want nil so the story stays pending", i+1, out[i])
		}
	}
	if out[3] == nil || out[3].Long != "लंबा" || out[3].Extra != nil {
		t.Fatalf("story without bullets or extras = %+v, want long kept and no extra invented", out[3])
	}
	if _, err := parseTranslation("not json", Languages["hi"], arts); err == nil {
		t.Fatal("garbage accepted")
	}
}

func TestTranslateBatchRejectsUnsupportedLanguage(t *testing.T) {
	g := &Gemini{}
	if _, err := g.TranslateBatch(context.Background(), "xx", []TranslateArticle{{Why: "w"}}); err == nil {
		t.Fatal("unsupported language accepted")
	}
	if !ValidLanguage("hi") || ValidLanguage("en") {
		t.Fatal("ValidLanguage must know hi and not en")
	}
}

func TestTranslateRequestNamesTheLanguageAndSendsTheStories(t *testing.T) {
	var got string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		raw, _ := io.ReadAll(r.Body)
		got = string(raw)
		_, _ = w.Write([]byte(`{"candidates":[{"content":{"parts":[{"text":"[{\"id\":1,\"why\":\"क्यों\"}]"}]}}]}`))
	}))
	defer srv.Close()
	g := &Gemini{APIKey: "k", Model: "m", BaseURL: srv.URL, HTTP: srv.Client()}

	out, err := g.TranslateBatch(context.Background(), "hi", []TranslateArticle{{Title: "Budget", Why: "Why it matters"}})
	if err != nil || out[0] == nil || out[0].Why != "क्यों" {
		t.Fatalf("TranslateBatch = %+v, %v", out, err)
	}
	for _, want := range []string{"Hindi", "Devanagari", "Why it matters", "do not add", "responseSchema"} {
		if !strings.Contains(strings.ToLower(got), strings.ToLower(want)) {
			t.Fatalf("request lacks %q: %s", want, got)
		}
	}
}

type fakeTranslator struct {
	calls   int
	langs   []string
	sizes   []int
	err     error
	skipFor map[string]bool // titles the fake leaves out
}

func (f *fakeTranslator) TranslateBatch(_ context.Context, lang string, arts []TranslateArticle) ([]*store.Translation, error) {
	f.calls++
	f.langs = append(f.langs, lang)
	f.sizes = append(f.sizes, len(arts))
	if f.err != nil {
		return nil, f.err
	}
	out := make([]*store.Translation, len(arts))
	for i, a := range arts {
		if f.skipFor[a.Title] {
			continue
		}
		out[i] = &store.Translation{Summary: []string{"हि:" + a.Title}, Why: "हि:" + a.Why}
	}

	return out, nil
}

func seedEnriched(t *testing.T, m *store.Memory, n int) {
	t.Helper()
	seedSummarised(t, m, n)
	for i := 0; i < n; i++ {
		_ = m.SetEnrichment(context.Background(), string(rune('a'+i)), store.Enrichment{Why: "why", Importance: 1 + i%5})
	}
}

func TestTranslatePassTranslatesTheMostImportantFirstInBatches(t *testing.T) {
	m := store.NewMemory()
	ctx := context.Background()
	seedEnriched(t, m, 7) // importances a=1 b=2 c=3 d=4 e=5 f=1 g=2
	since := time.Now().Add(-time.Hour)
	f := &fakeTranslator{skipFor: map[string]bool{"Title a": true}}

	n, err := TranslatePass(ctx, m, f, "hi", since, TranslateOptions{Limit: 6}, quietLog)
	if err != nil || n != 5 {
		t.Fatalf("TranslatePass = %d, %v, want 5 stored of 6 taken (one skipped)", n, err)
	}
	if len(f.sizes) != 2 || f.sizes[0] != 5 || f.sizes[1] != 1 {
		t.Fatalf("batch sizes = %v, want 5 stories then 1", f.sizes)
	}
	tr, _ := m.Translations(ctx, "hi", []string{"a", "b", "c", "d", "e", "f", "g"})
	if _, hasA := tr["a"]; len(tr) != 5 || hasA || tr["f"].Why != "" {
		t.Fatal("a (skipped by the model) and f (over the limit) must stay without a translation")
	}
	if tr["e"].Why != "हि:why" {
		t.Fatalf("translations = %+v", tr)
	}
	// The next pass takes the skipped story and the one over the limit, and nothing already done.
	f.skipFor = nil
	if n, _ := TranslatePass(ctx, m, f, "hi", since, TranslateOptions{Limit: 10}, quietLog); n != 2 {
		t.Fatalf("second pass stored %d, want the 2 still pending", n)
	}
	if left, _ := m.PendingTranslations(ctx, "hi", since, 10); len(left) != 0 {
		t.Fatalf("left pending = %+v", left)
	}
}

func TestTranslatePassStopsWhenRateLimited(t *testing.T) {
	m := store.NewMemory()
	seedEnriched(t, m, 6)
	f := &fakeTranslator{err: ErrRateLimited}

	n, err := TranslatePass(context.Background(), m, f, "hi", time.Now().Add(-time.Hour), TranslateOptions{Limit: 10}, quietLog)
	if !errors.Is(err, ErrRateLimited) || n != 0 || f.calls != 1 {
		t.Fatalf("TranslatePass = %d, %v after %d calls, want to stop at the first limit", n, err, f.calls)
	}

	f = &fakeTranslator{err: errors.New("boom")}
	if n, err := TranslatePass(context.Background(), m, f, "hi", time.Now().Add(-time.Hour), TranslateOptions{Limit: 10}, quietLog); err != nil || n != 0 || f.calls != 2 {
		t.Fatalf("a failed batch must not stop the rest: %d, %v after %d calls", n, err, f.calls)
	}
}
