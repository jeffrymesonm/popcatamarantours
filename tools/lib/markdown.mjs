/**
 * markdown.mjs — A small Markdown reader for the pages written as text files (src/pages/, src/blog/).
 *
 * Each file starts with a front matter block ("key: value" lines between two "---" lines) and goes on in Markdown.
 * Supported: ## and ### headings, paragraphs, "-" and "1." lists, **bold**, *italic*, [text](url) and tables
 * with "|" ("\|" is a literal bar). Everything else is text: HTML is escaped, never passed through. {{markers}} are
 * left as they are, also inside link URLs: tools/lib/data-markers.mjs fills them afterwards.
 * A final "## Preguntas frecuentes" / "## Frequently asked questions" section holds "### question" + answer pairs.
 * Files saved on Windows (CRLF line breaks, a byte order mark) read the same as any other.
 */
import { decodeEntities } from './translate.mjs';

/** Title of the questions section, in each language. */
const FAQ_HEADING = /^##[ \t]+(?:Preguntas frecuentes|Frequently asked questions)[ \t]*$/im;
const LIST_ITEM = { ul: /^-[ \t]+(.*)$/, ol: /^\d+\.[ \t]+(.*)$/ };
const TABLE_RULE = /^\|?[ \t]*:?-{3,}:?[ \t]*(?:\|[ \t]*:?-{3,}:?[ \t]*)*\|?$/;

/**
 * Drops the byte order mark and reads CRLF as LF.
 * @param {string} source - File contents.
 * @returns {string} Clean text.
 */
function normalize(source) {
  return source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}

/**
 * Splits a file into its front matter and its body.
 * @param {string} source - File contents.
 * @returns {{meta: Record<string, string>, body: string}} The values by key, and the Markdown.
 * @throws {Error} When the block is missing, not closed, or holds a line that is not "key: value".
 */
export function parseFrontMatter(source) {
  const match = normalize(source).match(/^---\n([\s\S]*?)\n---(?:\n|$)([\s\S]*)$/);
  if (!match) throw new Error('missing front matter: the file must start with "key: value" lines between two "---" lines');
  const meta = {};
  for (const line of match[1].split('\n')) {
    if (!line.trim()) continue;
    const pair = line.match(/^([a-zA-Z][\w-]*):[ \t]*(.*)$/);
    if (!pair) throw new Error(`front matter line is not "key: value": ${line}`);
    meta[pair[1]] = pair[2].trim();
  }
  return { meta, body: match[2] };
}

/**
 * Takes the questions section out of a body.
 * @param {string} body - Markdown.
 * @returns {{body: string, faq: Array<{q: string, a: string}>}} The rest, and each question with its answer (Markdown).
 * @throws {Error} When the section holds anything but "### question" + answer pairs: the page would not show it.
 */
export function splitFaq(body) {
  const text = normalize(body);
  const heading = text.match(FAQ_HEADING);
  if (!heading) return { body: text, faq: [] };
  const [before, ...pieces] = text.slice(heading.index + heading[0].length).split(/^###[ \t]+/m);
  if (before.trim()) throw new Error(`the questions section may only hold "### question" + answer pairs, not "${before.trim().split('\n')[0]}"`);
  const faq = pieces.map((piece) => {
    const end = piece.indexOf('\n');
    return end < 0 ? { q: piece.trim(), a: '' } : { q: piece.slice(0, end).trim(), a: piece.slice(end + 1).trim() };
  });
  const unanswered = faq.find((item) => !item.a);
  if (unanswered) throw new Error(`question without an answer: ${unanswered.q}`);
  return { body: text.slice(0, heading.index), faq };
}

/**
 * Escapes text for HTML (quotes too when it goes into an attribute).
 * @param {string} text - Plain text.
 * @param {boolean} [attribute=false] - Whether it is an attribute value.
 * @returns {string} Escaped text.
 */
function escape(text, attribute = false) {
  const html = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return attribute ? html.replace(/"/g, '&quot;') : html;
}

/**
 * Renders the marks inside a line: bold, italic and links.
 * @param {string} text - One paragraph, item, heading or cell.
 * @returns {string} HTML.
 */
function inline(text) {
  const mark = text.match(/\*\*(?=\S)([\s\S]*?\S)\*\*|\*(?=[^\s*])([^*]*[^\s*])\*|\[([^\]]+)\]\(([^()\s]+)\)/);
  if (!mark) return escape(text);
  const before = escape(text.slice(0, mark.index));
  const after = inline(text.slice(mark.index + mark[0].length));
  if (mark[1] !== undefined) return `${before}<strong>${inline(mark[1])}</strong>${after}`;
  if (mark[2] !== undefined) return `${before}<em>${inline(mark[2])}</em>${after}`;
  return `${before}<a href="${escape(mark[4], true)}">${inline(mark[3])}</a>${after}`;
}

/**
 * Cells of a table line ("\|" is a literal bar).
 * @param {string} line - "| a | b |".
 * @returns {string[]} Cell texts.
 */
function tableCells(line) {
  return line.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '').split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, '|'));
}

/**
 * Renders Markdown as HTML.
 * @param {string} source - Markdown (see the file header for what it may hold).
 * @returns {string} HTML, one block per line group.
 * @throws {Error} On a "# heading": the page title comes from the front matter.
 */
export function renderMarkdown(source) {
  const lines = normalize(source).split('\n');
  const blocks = [];
  const listKind = (line) => Object.keys(LIST_ITEM).find((kind) => LIST_ITEM[kind].test(line));
  const isTable = (at) => /\|/.test(lines[at]) && at + 1 < lines.length && /\|/.test(lines[at + 1]) && TABLE_RULE.test(lines[at + 1].trim());
  const startsBlock = (at) => !lines[at].trim() || /^#{1,3}[ \t]/.test(lines[at]) || Boolean(listKind(lines[at])) || isTable(at);
  let at = 0;
  while (at < lines.length) {
    const line = lines[at];
    const heading = line.match(/^(#{1,3})[ \t]+(.*)$/);
    const kind = listKind(line);
    if (!line.trim()) {
      at += 1;
    } else if (heading) {
      if (heading[1].length === 1) throw new Error(`use ## for headings, the page title comes from the front matter: ${line}`);
      blocks.push(`<h${heading[1].length}>${inline(heading[2].trim())}</h${heading[1].length}>`);
      at += 1;
    } else if (kind) {
      const items = [];
      for (; at < lines.length && lines[at].trim(); at += 1) {
        const item = lines[at].match(LIST_ITEM[kind]);
        if (item) items.push(item[1].trim());
        else if (/^[ \t]+\S/.test(lines[at])) items[items.length - 1] += ` ${lines[at].trim()}`;
        else break;
      }
      blocks.push(`<${kind}>\n${items.map((item) => `<li>${inline(item)}</li>`).join('\n')}\n</${kind}>`);
    } else if (isTable(at)) {
      const head = tableCells(line).map((cell) => `<th scope="col">${inline(cell)}</th>`).join('');
      const rows = [];
      for (at += 2; at < lines.length && /\|/.test(lines[at]); at += 1) {
        rows.push(`<tr>${tableCells(lines[at]).map((cell) => `<td>${inline(cell)}</td>`).join('')}</tr>`);
      }
      blocks.push(`<div class="table-scroll"><table>\n<thead><tr>${head}</tr></thead>\n<tbody>\n${rows.join('\n')}\n</tbody>\n</table></div>`);
    } else {
      const paragraph = [line.trim()];
      for (at += 1; at < lines.length && !startsBlock(at); at += 1) paragraph.push(lines[at].trim());
      blocks.push(`<p>${inline(paragraph.join(' '))}</p>`);
    }
  }
  return blocks.join('\n');
}

/**
 * Text of some HTML, for the JSON-LD and llms.txt.
 * @param {string} html - HTML.
 * @returns {string} Text without tags, entities decoded, spaces collapsed.
 */
export function plainText(html) {
  return decodeEntities(html.replace(/<\/(?:p|li|h[2-6]|td|th|tr)>/g, ' ').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
}
