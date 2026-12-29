/** Puts values into a sentence: fill("Only {0} left", [3]). */
const fill = (s, values) => (values.length ? s.replace(/\{(\d)\}/g, (m, i) => values[i] ?? m) : s);

/**
 * The sentence in the chosen language. The words written in the code are the starting text; what the team saved under
 * Admin > Website words wins. `texts` is { "English from the code": { en, bn } }.
 */
export const say = ({ lang, texts }, en, bn, ...values) => {
  const own = texts[en]?.[lang];
  return fill(own || (lang === "bn" ? (bn ?? en) : en), values);
};

/** The plain words of a rich text, for search engines, search and the shop assistant. */
export const plain = (html = "") =>
  String(html)
    .replace(/<\/(p|h\d|li|blockquote)>|<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
