package store_test

import (
	"context"
	"reflect"
	"testing"
	"time"

	"github.com/wanderingtilldeath/news-aggregator/internal/store"
	"github.com/wanderingtilldeath/news-aggregator/internal/testutil"
)

// translationsContract runs the same checks on every Store: what is pending, what is stored and what is read back.
func translationsContract(t *testing.T, s store.Store) {
	ctx := context.Background()
	now := time.Now()
	extra := &store.Extra{Context: "ctx", Impact: "who", Next: &store.NextEvent{Text: "vote", Date: "2026-12-10"}}

	type story struct {
		hash, cat string
		imp       int
		age       time.Duration
		article   bool
		enrich    bool
	}
	for _, st := range []story{
		{"a", "world", 3, 1 * time.Hour, true, true},
		{"b", "", 5, 2 * time.Hour, true, true},
		{"c", "world", 3, 30 * time.Minute, true, true},
		{"old", "world", 5, 10 * 24 * time.Hour, true, true},
		{"raw", "world", 5, time.Hour, true, false},
		{"list", "world", 5, time.Hour, false, true},
	} {
		p := store.Page{URLHash: st.hash, URL: "https://x.test/" + st.hash, Title: "T " + st.hash, IsArticle: st.article, Category: st.cat, Published: now.Add(-st.age), Content: "body", ContentHash: st.hash}
		if err := s.Save(ctx, p); err != nil {
			t.Fatal(err)
		}
		if err := s.SetSummary(ctx, st.hash, []string{"one " + st.hash, "two " + st.hash}); err != nil {
			t.Fatal(err)
		}
		if st.enrich {
			e := store.Enrichment{Why: "why " + st.hash, Importance: st.imp, Long: "long " + st.hash}
			if st.hash == "a" {
				e.Extra = extra
			}
			if err := s.SetEnrichment(ctx, st.hash, e); err != nil {
				t.Fatal(err)
			}
		}
	}
	since := now.Add(-24 * time.Hour)

	// Most important first, newest first among equals; not-yet-enriched, non-article and out-of-window pages stay out.
	got, err := s.PendingTranslations(ctx, "hi", since, 10)
	if err != nil || len(got) != 3 || got[0].URLHash != "b" || got[1].URLHash != "c" || got[2].URLHash != "a" {
		t.Fatalf("PendingTranslations = %+v, %v; want b (5), then c and a (3, newest first)", got, err)
	}
	if got[0].Category != "other" || got[0].Why != "why b" || got[0].Long != "long b" || got[0].Title != "T b" || !reflect.DeepEqual(got[0].Summary, []string{"one b", "two b"}) {
		t.Fatalf("pending story = %+v, want the English text and the category shown as other", got[0])
	}
	if !reflect.DeepEqual(got[2].Extra, extra) || got[0].Extra != nil {
		t.Fatalf("pending extras = %+v / %+v", got[2].Extra, got[0].Extra)
	}
	if few, _ := s.PendingTranslations(ctx, "hi", since, 2); len(few) != 2 {
		t.Fatalf("limit ignored: %d stories", len(few))
	}

	hi := store.Translation{Summary: []string{"एक", "दो"}, Why: "क्यों", Long: "लंबा", Extra: &store.Extra{Context: "संदर्भ", Next: &store.NextEvent{Text: "मतदान", Date: "2026-12-10"}}}
	if err := s.SetTranslation(ctx, "a", "hi", hi); err != nil {
		t.Fatal(err)
	}
	if err := s.SetTranslation(ctx, "b", "hi", store.Translation{Why: "क्यों b"}); err != nil {
		t.Fatal(err)
	}
	// A page that is not there (pruned since the pass read it) is ignored, not an error.
	if err := s.SetTranslation(ctx, "gone", "hi", hi); err != nil {
		t.Fatalf("translation of a missing page: %v", err)
	}

	left, _ := s.PendingTranslations(ctx, "hi", since, 10)
	if len(left) != 1 || left[0].URLHash != "c" {
		t.Fatalf("pending after storing a and b = %+v, want only c", left)
	}
	// Another language is tracked on its own.
	if other, _ := s.PendingTranslations(ctx, "ta", since, 10); len(other) != 3 {
		t.Fatalf("pending in another language = %d, want all 3", len(other))
	}

	tr, err := s.Translations(ctx, "hi", []string{"a", "b", "c", "gone"})
	if err != nil || len(tr) != 2 {
		t.Fatalf("Translations = %+v, %v, want a and b only", tr, err)
	}
	if !reflect.DeepEqual(tr["a"], hi) {
		t.Fatalf("translation a = %+v, want %+v", tr["a"], hi)
	}
	if b := tr["b"]; b.Why != "क्यों b" || len(b.Summary) != 0 || b.Long != "" || b.Extra != nil {
		t.Fatalf("translation b = %+v, want only the why line", b)
	}
	if none, err := s.Translations(ctx, "ta", []string{"a"}); err != nil || len(none) != 0 {
		t.Fatalf("Translations in another language = %+v, %v", none, err)
	}
	if none, err := s.Translations(ctx, "hi", nil); err != nil || len(none) != 0 {
		t.Fatalf("Translations of no ids = %+v, %v", none, err)
	}

	// A second write replaces the first.
	if err := s.SetTranslation(ctx, "a", "hi", store.Translation{Summary: []string{"नया"}, Why: "नया क्यों"}); err != nil {
		t.Fatal(err)
	}
	tr, _ = s.Translations(ctx, "hi", []string{"a"})
	if a := tr["a"]; a.Why != "नया क्यों" || len(a.Summary) != 1 || a.Extra != nil || a.Long != "" {
		t.Fatalf("replaced translation = %+v", a)
	}
}

func TestMemoryTranslations(t *testing.T) { translationsContract(t, store.NewMemory()) }

func TestPostgresTranslations(t *testing.T) {
	s := store.NewPostgres(testutil.Postgres(t))
	defer s.Close()
	translationsContract(t, s)
}
