package scheduler

import (
	"context"
	"fmt"
	"testing"
	"time"

	"github.com/wanderingtilldeath/news-aggregator/internal/store"
	"github.com/wanderingtilldeath/news-aggregator/internal/summarize"
)

// fakeTranslator translates every story and remembers the languages and how many stories it was asked about.
type fakeTranslator struct {
	langs   []string
	stories int
	err     error
}

func (f *fakeTranslator) TranslateBatch(_ context.Context, lang string, arts []summarize.TranslateArticle) ([]*store.Translation, error) {
	f.langs = append(f.langs, lang)
	if f.err != nil {
		return nil, f.err
	}
	out := make([]*store.Translation, len(arts))
	for i, a := range arts {
		f.stories++
		out[i] = &store.Translation{Why: "हि:" + a.Why}
	}

	return out, nil
}

func seedEnrichedStories(t *testing.T, st *store.Memory, n int) {
	t.Helper()
	ctx := context.Background()
	for i := 0; i < n; i++ {
		h := fmt.Sprintf("h%02d", i)
		_ = st.Save(ctx, store.Page{URLHash: h, URL: "http://a.test/" + h, Title: h, IsArticle: true, Content: longText, Published: time.Now().Add(-time.Hour)})
		_ = st.SetSummary(ctx, h, []string{"gist"})
		_ = st.SetEnrichment(ctx, h, store.Enrichment{Why: "It matters.", Importance: 1 + i%5})
	}
}

func TestTranslateStoriesHonoursTheLimitAndTheLanguages(t *testing.T) {
	st := store.NewMemory()
	seedEnrichedStories(t, st, 12)
	tr := &fakeTranslator{}
	s := newSched(t, Config{TranslateLangs: []string{"hi"}, TranslateLimit: 7}, Deps{Store: st, Translator: tr})

	s.translateStories(context.Background(), time.Now(), freeQuota())

	if tr.stories != 7 {
		t.Fatalf("translated %d stories, want the limit of 7", tr.stories)
	}
	// The top-importance stories (5 and 4) go first.
	left, _ := st.PendingTranslations(context.Background(), "hi", time.Now().Add(-time.Hour*24), 20)
	if len(left) != 5 {
		t.Fatalf("%d left, want 5", len(left))
	}
	for _, u := range left {
		if en, _, _ := st.Item(context.Background(), u.URLHash); en.Importance > 3 {
			t.Fatalf("story %s of importance %d left while lesser ones were translated", u.URLHash, en.Importance)
		}
	}
}

func TestTranslateStoriesIsOffWithoutLanguagesOrATranslator(t *testing.T) {
	st := store.NewMemory()
	seedEnrichedStories(t, st, 3)
	tr := &fakeTranslator{}

	newSched(t, Config{}, Deps{Store: st, Translator: tr}).translateStories(context.Background(), time.Now(), freeQuota())
	newSched(t, Config{TranslateLangs: []string{"hi"}}, Deps{Store: st}).translateStories(context.Background(), time.Now(), freeQuota())
	if len(tr.langs) != 0 {
		t.Fatalf("translator called for %v with the feature off", tr.langs)
	}
}

func TestTranslateStoriesSkipsASpentQuotaAndStrikesOnALimit(t *testing.T) {
	st := store.NewMemory()
	seedEnrichedStories(t, st, 3)
	tr := &fakeTranslator{}
	s := newSched(t, Config{TranslateLangs: []string{"hi"}}, Deps{Store: st, Translator: tr})

	spent := freeQuota()
	spent.strike()
	spent.strike()
	s.translateStories(context.Background(), time.Now(), spent)
	if len(tr.langs) != 0 {
		t.Fatal("a spent quota must skip the translation pass")
	}

	tr.err = summarize.ErrRateLimited
	q := freeQuota()
	s.translateStories(context.Background(), time.Now(), q)
	if q.allow(false) {
		t.Fatal("a rate limit must start the quota's pause")
	}
}

func TestNewRejectsAnUnknownTranslationLanguage(t *testing.T) {
	if _, err := New(Config{At: "06:00", Sources: []Source{{Seed: "http://a.test/"}}, TranslateLangs: []string{"xx"}}, Deps{}); err == nil {
		t.Fatal("unknown language accepted")
	}
}
