import Link from "next/link";
import { LANGS } from "@/lib/view";

// "English | हिन्दी": two links, so the choice lives in the address like the rest of the page's state. English is
// the page without ?lang; a story with no translation yet reads in English whichever is chosen.
export default function LangSwitch({ lang, href }: { lang: string; href: (lang: string) => string }) {
  return (
    <p className="lang-switch" aria-label="Language">
      <Link href={href("")} aria-current={lang ? undefined : "true"} lang="en">
        English
      </Link>
      {Object.entries(LANGS).map(([code, l]) => (
        <Link key={code} href={href(code)} aria-current={lang === code ? "true" : undefined} lang={code} hrefLang={code}>
          {l.label}
        </Link>
      ))}
    </p>
  );
}
