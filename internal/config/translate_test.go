package config

import (
	"io"
	"strings"
	"testing"
)

func TestLoadTranslateLangs(t *testing.T) {
	cfg, err := Load(nil, env(map[string]string{"DATABASE_URL": "postgres://x"}), io.Discard)
	if err != nil || len(cfg.TranslateLangs) != 0 || cfg.TranslateLimit != 40 {
		t.Fatalf("default = %v, %d, %v, want off with a limit of 40", cfg.TranslateLangs, cfg.TranslateLimit, err)
	}
	cfg, err = Load(nil, env(map[string]string{"DATABASE_URL": "postgres://x", "TRANSLATE_LANGS": " HI, ta ,", "TRANSLATE_LIMIT": "10"}), io.Discard)
	if err != nil || strings.Join(cfg.TranslateLangs, ",") != "hi,ta" || cfg.TranslateLimit != 10 {
		t.Fatalf("got %v, %d, %v, want hi,ta and 10", cfg.TranslateLangs, cfg.TranslateLimit, err)
	}
	for name, e := range map[string]map[string]string{
		"bad code":  {"DATABASE_URL": "postgres://x", "TRANSLATE_LANGS": "hindi"},
		"bad limit": {"DATABASE_URL": "postgres://x", "TRANSLATE_LIMIT": "0"},
	} {
		if _, err := Load(nil, env(e), io.Discard); err == nil {
			t.Fatalf("%s accepted", name)
		}
	}
}
