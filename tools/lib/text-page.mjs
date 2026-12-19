/**
 * text-page.mjs — Turns a page written as a text file (tools/lib/content.mjs) into the pieces its template places:
 * {{content:title}}, description, h1, lead (the first paragraph, shown in the title band), body (the rest) and faq
 * (the questions as an accordion, the markup faq.js drives). A page that shows boats also gives their heading,
 * {{content:boats}}, from the "boats" line of its front matter.
 */
import { renderMarkdown, plainText } from './markdown.mjs';
import { fillDataMarkers } from './data-markers.mjs';
import { escapeAttr, escapeHtml } from './translate.mjs';

/**
 * Accordion items, closed until faq.js opens them (the head script opens them all when it never runs).
 * @param {Array<{q: string, html: string}>} items - Each question (HTML text) and its answer (HTML).
 * @returns {string} One .faq__item per question.
 */
function accordion(items) {
  return items.map(({ q, html }, index) => {
    const number = index + 1;
    return `<div class="faq__item" data-faq-item>
            <h3 class="faq__question">
              <button class="faq__trigger" type="button" id="faq-q${number}" aria-expanded="false" aria-controls="faq-a${number}" data-faq-trigger>
                <span>${q}</span>
                <span class="faq__icon" aria-hidden="true"><svg><use href="#icon-plus"></use></svg></span>
              </button>
            </h3>
            <div class="faq__panel" id="faq-a${number}" role="region" aria-labelledby="faq-q${number}">
              <div class="faq__panel-inner"><div class="faq__answer">${html}</div></div>
            </div>
          </div>`;
  }).join('\n          ');
}

/**
 * Pieces of a text page in one language.
 * @param {{meta: Record<string, string>, body: string, faq: Array<{q: string, a: string}>}} entry - From loadContent.
 * @param {(name: string, arg: string|null) => string|undefined} resolve - Data markers (markerResolver).
 * @returns {{fields: Record<string, string>, faq: Array<{q: string, a: string}>, unknown: string[]}} fields by
 *   {{content:…}} name, the questions as plain text (JSON-LD, llms.txt), and the markers nobody knows.
 * @throws {Error} When the text does not start with a paragraph.
 */
export function renderTextPage(entry, resolve) {
  const unknown = new Set();
  const fill = (html) => {
    const filled = fillDataMarkers(html, resolve);
    filled.unknown.forEach((marker) => unknown.add(marker));
    return filled.html;
  };
  const text = fill(renderMarkdown(entry.body));
  const lead = text.match(/^\s*<p>([\s\S]*?)<\/p>/);
  if (!lead) throw new Error('the text must start with a paragraph: it is the lead of the title band');
  const questions = entry.faq.map((item) => ({ q: fill(escapeHtml(item.q)), html: fill(renderMarkdown(item.a)) }));
  return {
    fields: {
      title: fill(escapeAttr(entry.meta.title)),
      description: fill(escapeAttr(entry.meta.description)),
      h1: fill(escapeAttr(entry.meta.h1)),
      ...(entry.meta.boats ? { boats: fill(escapeAttr(entry.meta.boats)) } : {}),
      lead: lead[1],
      body: text.slice(lead[0].length).trim(),
      faq: accordion(questions)
    },
    faq: questions.map(({ q, html }) => ({ q: plainText(q), a: plainText(html) })),
    unknown: [...unknown].sort()
  };
}

/**
 * Fills the {{content:…}} markers of a template.
 * @param {string} html - Translated template.
 * @param {Record<string, string>} fields - Values by name.
 * @returns {string} Filled markup (a name without a value stays, and the build reports it as an unknown marker).
 */
export function fillContent(html, fields) {
  return html.replace(/\{\{content:([\w-]+)\}\}/g, (marker, name) =>
    Object.prototype.hasOwnProperty.call(fields, name) ? fields[name] : marker);
}
