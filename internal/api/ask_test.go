package api

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/wanderingtilldeath/news-aggregator/internal/frontier"
	"github.com/wanderingtilldeath/news-aggregator/internal/store"
	"github.com/wanderingtilldeath/news-aggregator/internal/summarize"
)

type fakeAsker struct{ got []summarize.AskSource }

func (f *fakeAsker) Answer(_ context.Context, _ string, src []summarize.AskSource) (string, error) {
	f.got = src

	return "The budget raised the limit [1].", nil
}

func askFixture(t *testing.T) (*httptest.Server, *fakeAsker) {
	t.Helper()
	st := store.NewMemory()
	if _, _, err := st.ProExtend(t.Context(), "pay-1", "member@x.test", 30, "tok-active"); err != nil {
		t.Fatal(err)
	}
	if err := st.Save(t.Context(), store.Page{URLHash: "1", URL: "http://a.test/budget", Title: "Budget 2026", Snippet: "The budget raised the tax limit."}); err != nil {
		t.Fatal(err)
	}
	asker := &fakeAsker{}
	srv := httptest.NewServer(NewHandler(Deps{Frontier: frontier.NewMemory(nil), Store: st, Asker: asker}))
	t.Cleanup(srv.Close)

	return srv, asker
}

func TestAskIsProOnlyAndAnswersFromSearchedStories(t *testing.T) {
	srv, asker := askFixture(t)
	body := `{"question":"What did the budget do?"}`

	if code, _ := getJSONBody(t, notesReq("POST", srv.URL+"/ask", "", body)); code != http.StatusUnauthorized {
		t.Errorf("no token = %d, want 401", code)
	}
	code, out := getJSONBody(t, notesReq("POST", srv.URL+"/ask", "tok-active", body))
	if code != 200 || !strings.Contains(out["answer"].(string), "budget") {
		t.Fatalf("ask = %d %v", code, out)
	}
	if srcs := out["sources"].([]any); len(srcs) != 1 || srcs[0].(map[string]any)["url"] != "http://a.test/budget" {
		t.Errorf("sources = %v", out["sources"])
	}
	if len(asker.got) != 1 || asker.got[0].Title != "Budget 2026" {
		t.Errorf("the model got %v", asker.got)
	}
}

func TestAskWithNoStoryFoundSkipsTheModel(t *testing.T) {
	srv, asker := askFixture(t)
	code, out := getJSONBody(t, notesReq("POST", srv.URL+"/ask", "tok-active", `{"question":"zebra migration"}`))
	if code != 200 || len(out["sources"].([]any)) != 0 || asker.got != nil {
		t.Fatalf("ask = %d %v, model saw %v", code, out, asker.got)
	}
	for name, b := range map[string]string{"empty": `{"question":" "}`, "long": `{"question":"` + strings.Repeat("a", maxAskQuestion+1) + `"}`, "not json": `{`} {
		if code, _ := getJSONBody(t, notesReq("POST", srv.URL+"/ask", "tok-active", b)); code != http.StatusBadRequest {
			t.Errorf("%s = %d, want 400", name, code)
		}
	}
}

func TestAskQueryKeepsSubjectWords(t *testing.T) {
	if got := askQuery("What did the RBI say about the repo rate?"); got != "rbi or repo or rate" {
		t.Errorf("askQuery = %q", got)
	}
	if got := askQuery("what is the?"); got != "" {
		t.Errorf("only stop words = %q, want empty", got)
	}
}
