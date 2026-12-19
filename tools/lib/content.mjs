/**
 * content.mjs — Loads the pages written as text files, one per language: src/pages/<page id>.<en|es>.md (boats, cruise
 * ports, Sosúa…) and src/blog/<guide>.<en|es>.md (the guides; a new pair of files is a new guide, with page id
 * "guide-<guide>"). Format: tools/lib/markdown.mjs. Markers: tools/lib/data-markers.mjs.
 *
 * Front matter of every file: title (for search results), description, h1, image (the photo of the title band).
 * Optional: focus, the part of the photo to keep in view when it is cropped, as "<across>% <down>%" (50% 50% = center).
 * A guide adds slug (the last part of its address, in that language), date and updated (YYYY-MM-DD).
 * Every mistake is collected with the name of its file: a missing translation or value, an impossible date, a price
 * typed by hand, a link that is not {{page:…}}, https: or mailto:, and anything visitors would see as raw marks.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseFrontMatter, splitFaq, renderMarkdown, plainText } from './markdown.mjs';
import { SITE } from '../site.config.mjs';

const LANGS = ['en', 'es'];
const REQUIRED = ['title', 'description', 'h1', 'image'];
const GUIDE_REQUIRED = ['slug', 'date', 'updated'];
/** Folders of text pages, and the prefix their file names take as page ids. */
const FOLDERS = [{ dir: 'src/pages', prefix: '', guide: false }, { dir: 'src/blog', prefix: 'guide-', guide: true }];
/** Where a guide lives in each language. */
const GUIDE_PATHS = { en: '/blog/', es: '/es/blog/' };

/**
 * Whether a text is a real calendar date written as YYYY-MM-DD.
 * @param {string} value - Candidate.
 * @returns {boolean} True for an existing date.
 */
function isDate(value) {
  const date = new Date(`${value}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** An amount of money typed in a text: "US$", "$900", "USD 900", "900 USD", "900 dollars", "900 dólares". */
const TYPED_PRICE = /US\s?\$(?:\s?\d[\d.,]*)?|\$\s?\d[\d.,]*|\bUSD\s?\d[\d.,]*|\d[\d.,]*\s?(?:USD|dollars?|d[oó]lares)(?![\p{L}\d])/iu;
/** Lines the Markdown reader does not know and would show as they are. */
const UNKNOWN_LINE = /^(?:[ \t]*[*+][ \t]|[ \t]+(?:-|\d+\.)[ \t]|[ \t]*#{4,}|[ \t]*>|[ \t]*```|[ \t]*!\[).*$/m;

/**
 * Marks a text would show to visitors as they are: a kind of line the reader does not know, a link or bold text that
 * was not closed, a marker with one brace or with spaces.
 * @param {string} markdown - A body or an answer.
 * @returns {string[]} Problems.
 */
function rawMarks(markdown) {
  const line = markdown.replace(/\r\n?/g, '\n').match(UNKNOWN_LINE);
  if (line) return [`"${line[0].trim()}" is not supported here: use ## and ### headings, "- " or "1. " lists without levels, and paragraphs`];
  const text = plainText(renderMarkdown(markdown));
  const marker = text.match(/(?<!\{)\{[^{}]*\}(?!\})|\{\{(?:\s[^{}]*|[^{}]*\s)\}\}/);
  if (marker) return [`"${marker[0]}" would be shown as it is: markers are written {{price:fp43}}, with two braces and no spaces`];
  const mark = text.match(/.{0,30}(?:\]\(|\*\*).{0,30}/);
  return mark ? [`"${mark[0]}" would be shown as it is: check the link ([text](address), without spaces, quotes or parentheses in the address) or the bold text`] : [];
}

/**
 * What is wrong with one file, besides its format.
 * @param {string} source - File contents.
 * @param {Record<string, string>} meta - Its front matter.
 * @param {boolean} guide - Whether it is a guide.
 * @returns {string[]} Problems.
 */
function problemsOf(source, meta, guide) {
  const problems = [...REQUIRED, ...(guide ? GUIDE_REQUIRED : [])].filter((key) => !meta[key]).map((key) => `missing ${key}`);
  if (guide) {
    for (const key of ['date', 'updated']) if (meta[key] && !isDate(meta[key])) problems.push(`${key} is not a real YYYY-MM-DD date: ${meta[key]}`);
    if (isDate(meta.date || '') && isDate(meta.updated || '') && meta.updated < meta.date) problems.push('updated is before date');
    if (meta.slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(meta.slug)) problems.push(`slug may only hold a-z, 0-9 and hyphens: ${meta.slug}`);
  }
  if (meta.focus && !/^\d{1,3}% \d{1,3}%$/.test(meta.focus)) problems.push(`focus must be two percentages, such as 50% 20%: ${meta.focus}`);
  if (source.includes('\uFFFD')) problems.push('some letters are damaged: save the file as UTF-8');
  const typed = source.match(TYPED_PRICE);
  if (typed) problems.push(`price typed by hand, "${typed[0].trim()}": use {{price:<boat>}} (or another marker) so it follows fleet.html`);
  for (const [, url] of source.matchAll(/\]\(([^()\s]+)\)/g)) {
    if (!/^(?:\{\{page:[\w-]+\}\}$|https:\/\/|mailto:)/.test(url) || url.startsWith(SITE.origin)) problems.push(`link "${url}": use {{page:<page id>}} for this site, or https: / mailto:`);
  }
  return problems;
}

/**
 * Loads every text page.
 * @param {string} root - Repository root.
 * @returns {{entries: Map<string, {meta: Record<string, string>, body: string, faq: Array<{q: string, a: string}>, file: string}>,
 *   guides: object[], errors: string[]}} entries by "<page id>:<lang>"; guides as PageDefs, the newest first; errors.
 */
export function loadContent(root) {
  const entries = new Map();
  const guides = [];
  const errors = [];
  for (const { dir, prefix, guide } of FOLDERS) {
    const folder = path.join(root, dir);
    const names = fs.existsSync(folder) ? fs.readdirSync(folder).filter((name) => name.endsWith('.md')).sort() : [];
    const ids = new Set();
    for (const name of names) {
      const file = `${dir}/${name}`;
      const match = name.match(/^([a-z0-9-]+)\.(en|es)\.md$/);
      if (!match) {
        errors.push(`${file}: the name must be <id>.en.md or <id>.es.md`);
        continue;
      }
      ids.add(match[1]);
      try {
        const source = fs.readFileSync(path.join(folder, name), 'utf8');
        const { meta, body } = parseFrontMatter(source);
        const split = splitFaq(body);
        const raw = [split.body, ...split.faq.flatMap((item) => [item.q, item.a])].flatMap(rawMarks);
        errors.push(...[...problemsOf(source, meta, guide), ...raw].map((problem) => `${file}: ${problem}`));
        entries.set(`${prefix}${match[1]}:${match[2]}`, { meta, ...split, file });
      } catch (error) {
        errors.push(`${file}: ${error.message}`);
      }
    }
    for (const id of ids) {
      const missing = LANGS.filter((lang) => !names.includes(`${id}.${lang}.md`));
      errors.push(...missing.map((lang) => `${dir}/${id}.${lang}.md: missing, every page is written in English and Spanish`));
      const metas = LANGS.map((lang) => entries.get(`${prefix}${id}:${lang}`)?.meta);
      if (!guide || metas.some((meta) => !meta)) continue;
      for (const key of ['date', 'updated']) {
        if (metas[0][key] !== metas[1][key]) errors.push(`${dir}/${id}.es.md: ${key} is ${metas[1][key]}, in ${id}.en.md it is ${metas[0][key]}: use the same one`);
      }
      guides.push({
        id: `${prefix}${id}`, kind: 'guide', template: 'src/guide.html', date: metas[0].date, updated: metas[0].updated,
        versions: Object.fromEntries(LANGS.map((lang, index) => [lang, `${GUIDE_PATHS[lang]}${metas[index].slug}/`]))
      });
    }
  }
  for (const lang of LANGS) {
    const seen = new Map();
    for (const page of guides) {
      const url = page.versions[lang];
      if (seen.has(url)) errors.push(`src/blog: "${seen.get(url)}" and "${page.id}" share the ${lang} slug ${url}`);
      seen.set(url, page.id);
    }
  }
  guides.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  return { entries, guides, errors };
}
