package api

import (
	"context"
	"testing"
	"time"

	"github.com/wanderingtilldeath/news-aggregator/internal/store"
)

func seedTranslated(t *testing.T, f *fixture) {
	t.Helper()
	ctx := context.Background()
	now := time.Now()
	for _, h := range []string{"tr", "en"} {
		if err := f.store.Save(ctx, store.Page{URLHash: h, URL: "https://www.site.test/news/" + h, Title: "Title " + h, IsArticle: true, Published: now.Add(-time.Hour), Content: "body"}); err != nil {
			t.Fatal(err)
		}
		_ = f.store.SetSummary(ctx, h, []string{"English one " + h, "English two " + h})
		_ = f.store.SetEnrichment(ctx, h, store.Enrichment{Why: "English why " + h, Importance: 3, Long: "English long " + h,
			Extra: &store.Extra{Context: "English context", Next: &store.NextEvent{Text: "English next", Date: "2026-12-10"}}})
	}
	if err := f.store.SetTranslation(ctx, "tr", "hi", store.Translation{
		Summary: []string{"हिंदी एक", "हिंदी दो"}, Why: "हिंदी क्यों", Long: "हिंदी लंबा",
		Extra: &store.Extra{Context: "हिंदी संदर्भ", Next: &store.NextEvent{Text: "हिंदी अगला", Date: "2026-12-10"}},
	}); err != nil {
		t.Fatal(err)
	}
}

func itemsByID(body map[string]any) map[string]map[string]any {
	out := map[string]map[string]any{}
	for _, it := range body["items"].([]any) {
		m := it.(map[string]any)
		out[m["id"].(string)] = m
	}

	return out
}

func TestDigestOverlaysTheTranslationWhereThereIsOne(t *testing.T) {
	f := newFixture(t)
	seedTranslated(t, f)

	status, body, hdr := f.do(t, "GET", "/digest?detail=1&lang=hi", "")
	if status != 200 {
		t.Fatalf("status = %d", status)
	}
	items := itemsByID(body)
	tr, en := items["tr"], items["en"]
	if tr["why"] != "हिंदी क्यों" || tr["long"] != "हिंदी लंबा" || tr["summary"].([]any)[1] != "हिंदी दो" {
		t.Fatalf("translated item = %v, want the Hindi summary, why and long", tr)
	}
	if tr["title"] != "Title tr" || tr["importance"] != float64(3) {
		t.Fatalf("translated item = %v, want the rest of the item unchanged", tr)
	}
	if en["why"] != "English why en" || en["long"] != "English long en" || en["summary"].([]any)[0] != "English one en" {
		t.Fatalf("untranslated item = %v, want English", en)
	}
	if hdr.Get("Cache-Control") != "public, max-age=300" {
		t.Fatalf("Cache-Control = %q, want it unchanged", hdr.Get("Cache-Control"))
	}

	// Without ?detail the long summary stays out, translated or not.
	_, body, _ = f.do(t, "GET", "/digest?lang=hi", "")
	if long, ok := itemsByID(body)["tr"]["long"]; ok {
		t.Fatalf("long = %v without detail=1", long)
	}
}

func TestDigestIgnoresAnInvalidOrUnknownLanguage(t *testing.T) {
	f := newFixture(t)
	seedTranslated(t, f)

	for _, q := range []string{"", "&lang=en", "&lang=hindi", "&lang=HI", "&lang=h", "&lang=h1", "&lang=ta", "&lang=%27%3B--"} {
		status, body, _ := f.do(t, "GET", "/digest?detail=1"+q, "")
		if status != 200 || itemsByID(body)["tr"]["why"] != "English why tr" {
			t.Errorf("lang query %q: status %d, why %v, want English and no error", q, status, itemsByID(body)["tr"]["why"])
		}
	}
}

func TestStoryOverlaysTheTranslationIncludingExtras(t *testing.T) {
	f := newFixture(t)
	seedTranslated(t, f)

	status, body, _ := f.do(t, "GET", "/story/tr?lang=hi", "")
	if status != 200 || body["why"] != "हिंदी क्यों" || body["summary"].([]any)[0] != "हिंदी एक" {
		t.Fatalf("story = %d %v, want Hindi", status, body)
	}
	x := body["extra"].(map[string]any)
	next := x["next"].(map[string]any)
	if x["context"] != "हिंदी संदर्भ" || next["text"] != "हिंदी अगला" || next["date"] != "2026-12-10" {
		t.Fatalf("extra = %v, want the Hindi extras with the date kept", x)
	}

	_, body, _ = f.do(t, "GET", "/story/en?lang=hi", "")
	if body["why"] != "English why en" || body["extra"].(map[string]any)["context"] != "English context" {
		t.Fatalf("a story without a translation must stay English: %v", body)
	}
	_, body, _ = f.do(t, "GET", "/story/tr", "")
	if body["why"] != "English why tr" {
		t.Fatalf("no lang = %v, want English", body["why"])
	}
	if status, _, _ := f.do(t, "GET", "/story/missing?lang=hi", ""); status != 404 {
		t.Fatalf("missing story = %d, want 404", status)
	}
}
