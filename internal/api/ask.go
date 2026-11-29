package api

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"
	"unicode"

	"github.com/wanderingtilldeath/news-aggregator/internal/summarize"
)

const (
	maxAskBody     = 2 << 10
	maxAskQuestion = 300
	askSources     = 6
)

// askStop are the words a question carries that say nothing about its subject. The search index matches whole
// words, so a whole question would match nothing: only the subject words are searched, any one of them.
var askStop = map[string]bool{
	"what": true, "when": true, "where": true, "which": true, "who": true, "whom": true, "why": true, "how": true,
	"the": true, "and": true, "for": true, "are": true, "was": true, "were": true, "has": true, "have": true,
	"had": true, "did": true, "does": true, "this": true, "that": true, "with": true, "from": true, "about": true,
	"into": true, "over": true, "will": true, "can": true, "tell": true, "say": true, "said": true, "news": true,
}

// askQuery turns a question into a search query of its subject words joined with "or" (at most eight).
func askQuery(question string) string {
	var words []string
	seen := map[string]bool{}
	for _, w := range strings.FieldsFunc(strings.ToLower(question), func(r rune) bool { return !unicode.IsLetter(r) && !unicode.IsDigit(r) }) {
		if len(w) < 3 || askStop[w] || seen[w] {
			continue
		}
		seen[w] = true
		if words = append(words, w); len(words) == 8 {
			break
		}
	}

	return strings.Join(words, " or ")
}

type askSourceJSON struct {
	Title string `json:"title"`
	URL   string `json:"url"`
}

// ask answers a Pro member's question from the stories the search finds for it, and says which stories it read.
// It is Pro only and limited per minute, because every call is a model request on the shared free quota.
func (s *server) ask(w http.ResponseWriter, r *http.Request) {
	if _, ok := s.proMember(w, r, true); !ok {
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, maxAskBody)
	var req struct {
		Question string `json:"question"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON body")
		return
	}
	question := strings.TrimSpace(req.Question)
	if question == "" || len([]rune(question)) > maxAskQuestion {
		writeError(w, http.StatusBadRequest, "ask a question of up to 300 characters")
		return
	}
	if !s.asks.allow(time.Now()) {
		w.Header().Set("Retry-After", "60")
		writeError(w, http.StatusTooManyRequests, "too many questions right now, try again in a minute")
		return
	}

	none := map[string]any{"answer": "No recent story covers that. Try other words.", "sources": []askSourceJSON{}}
	q := askQuery(question)
	if q == "" {
		writeJSON(w, http.StatusOK, none)
		return
	}
	hits, _, err := s.Store.Search(r.Context(), q, askSources, 0)
	if err != nil {
		s.Logger.Error("ask: search", "err", err)
		writeError(w, http.StatusInternalServerError, "could not search the news")
		return
	}
	if len(hits) == 0 {
		writeJSON(w, http.StatusOK, none)
		return
	}

	sources := make([]summarize.AskSource, len(hits))
	shown := make([]askSourceJSON, len(hits))
	for i, h := range hits {
		text := h.Snippet
		if text == "" {
			text = h.Description
		}
		sources[i] = summarize.AskSource{Title: h.Title, Text: text}
		shown[i] = askSourceJSON{Title: h.Title, URL: h.URL}
	}
	answer, err := s.Asker.Answer(r.Context(), question, sources)
	if err != nil {
		s.Logger.Error("ask: model", "err", err)
		writeError(w, http.StatusBadGateway, "could not answer right now, try again later")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"answer": answer, "sources": shown})
}
