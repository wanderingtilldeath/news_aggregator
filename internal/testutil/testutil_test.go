package testutil

import "testing"

func TestIsLocalURLReadsTheHost(t *testing.T) {
	for url, want := range map[string]bool{
		"postgres://u:p@localhost:5432/x?sslmode=disable":            true,
		"postgres://u:p@127.0.0.1/x":                                 true,
		"postgres://u:p@postgres:5432/x":                             true,
		"host=localhost user=u dbname=x":                             true,
		"postgres://u:p@ep-cool-name.aws.neon.tech/neondb":           false,
		"postgres://u:localhost@db.example.com/x":                    false,
		"postgres://u:p@postgres.example.com/x":                      false,
		"postgres://u:p@db.example.com/x?application_name=127.0.0.1": false,
	} {
		if got := IsLocalURL(url); got != want {
			t.Errorf("IsLocalURL(%q) = %v, want %v", url, got, want)
		}
	}
}
