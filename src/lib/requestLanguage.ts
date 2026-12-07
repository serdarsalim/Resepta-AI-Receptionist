import { isLanguage, type Language } from "./i18n";

// The language the server renders a page in, from the request's
// Accept-Language header. Until 2026-12-07 every page was rendered in Turkish
// and corrected in the browser, so anything that reads the HTML without
// running the page (Google's OAuth review read /privacy that way) saw only
// Turkish. The browser still applies a stored choice on top of this.
//
// Highest-weighted supported language wins. No header, or none we speak:
// English, the language a reviewer from anywhere can read. Real browsers
// always send the header, so a Turkish visitor still gets Turkish.
export function languageFromAcceptLanguage(header: string | null): Language {
  if (!header) return "en";
  const ranked = header
    .split(",")
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.find((p) => p.trim().startsWith("q="));
      const weight = q ? Number(q.trim().slice(2)) : 1;
      return {
        code: tag.trim().toLowerCase().split("-")[0],
        weight: Number.isFinite(weight) ? weight : 0,
        index,
      };
    })
    .filter((entry) => entry.weight > 0)
    .sort((a, b) => b.weight - a.weight || a.index - b.index);
  for (const entry of ranked) {
    if (isLanguage(entry.code)) return entry.code;
  }
  return "en";
}
