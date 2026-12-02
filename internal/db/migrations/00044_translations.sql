-- +goose Up
-- A story's text in another language (Hindi first): the gist bullets, the why-it-matters line, the long summary and
-- the extras, written by the translation pass. The English text stays in pages; a row here only overlays it.
-- Rows go with their page when the page is pruned.
CREATE TABLE page_translations (
    url_hash     TEXT        NOT NULL REFERENCES pages (url_hash) ON DELETE CASCADE,
    lang         TEXT        NOT NULL,
    summary      TEXT[]      NOT NULL DEFAULT '{}',
    why          TEXT        NOT NULL DEFAULT '',
    long_summary TEXT        NOT NULL DEFAULT '',
    extra        JSONB,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (url_hash, lang)
);

-- +goose Down
DROP TABLE page_translations;
