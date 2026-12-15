// Dependency-free HTML to text, good enough for saved web pages.
// It never builds a DOM and never executes anything from the input.

const BLOCK_TAGS =
  'address|article|aside|blockquote|br|button|caption|dd|details|div|dl|dt|figcaption|figure|footer|form|h[1-6]|header|hr|label|legend|li|main|nav|ol|option|p|pre|section|summary|table|tbody|td|tfoot|th|thead|title|tr|ul';

const NAMED_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', shy: '',
  laquo: '«', raquo: '»', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”',
  hellip: '…', ndash: '–', mdash: '—', middot: '·', bull: '•',
  copy: '©', reg: '®', trade: '™', deg: '°', euro: '€', cent: '¢', pound: '£',
  agrave: 'à', aacute: 'á', acirc: 'â', auml: 'ä', ccedil: 'ç',
  egrave: 'è', eacute: 'é', ecirc: 'ê', euml: 'ë',
  igrave: 'ì', iacute: 'í', icirc: 'î', iuml: 'ï',
  ograve: 'ò', oacute: 'ó', ocirc: 'ô', ouml: 'ö', oelig: 'œ',
  ugrave: 'ù', uacute: 'ú', ucirc: 'û', uuml: 'ü', yuml: 'ÿ', ntilde: 'ñ',
  Agrave: 'À', Aacute: 'Á', Acirc: 'Â', Ccedil: 'Ç', Egrave: 'È', Eacute: 'É',
  Ecirc: 'Ê', Euml: 'Ë', Icirc: 'Î', Iuml: 'Ï', Ocirc: 'Ô', OElig: 'Œ',
  Ugrave: 'Ù', Ucirc: 'Û', Uuml: 'Ü', Ntilde: 'Ñ',
};

export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, body) => {
    if (body[0] === '#') {
      const code = body[1] === 'x' || body[1] === 'X'
        ? parseInt(body.slice(2), 16)
        : parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : m;
    }
    return Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, body)
      ? NAMED_ENTITIES[body]
      : m;
  });
}

function attr(tag, name) {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return m ? decodeEntities(m[2] ?? m[3] ?? m[4] ?? '') : null;
}

const FRENCH_LINK_TEXT = /^(fr|fra|français|francais|version française|version francaise|en français|en francais)$/i;
const SWITCHER_LINK_TEXT = /^(fr|en|fra|eng|français|francais|english|anglais|version française|version francaise|english version|en français|en francais|in english)$/i;

/** True if a string looks like an HTML document or fragment. */
export function looksLikeHtml(s) {
  return /<(html|body|head|div|p|span|a|section|article|h[1-6]|ul|li|table|meta|link)\b[^>]*>/i.test(s);
}

/**
 * Extract visible text and French-version signals from HTML.
 * @returns {{ text: string, pageLang: string|null, frenchAlternates: string[] }}
 */
export function htmlToText(html) {
  let s = String(html);

  const htmlTag = s.match(/<html\b[^>]*>/i);
  const pageLang = htmlTag ? attr(htmlTag[0], 'lang') : null;

  const frenchAlternates = [];
  for (const m of s.matchAll(/<link\b[^>]*>/gi)) {
    const tag = m[0];
    const rel = (attr(tag, 'rel') || '').toLowerCase();
    const hreflang = (attr(tag, 'hreflang') || '').toLowerCase();
    if (rel.split(/\s+/).includes('alternate') && hreflang.startsWith('fr')) {
      frenchAlternates.push(`hreflang ${hreflang}: ${attr(tag, 'href') || '(no href)'}`);
    }
  }
  for (const m of s.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const open = `<a ${m[1]}>`;
    const linkText = decodeEntities(m[2].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    const hreflang = (attr(open, 'hreflang') || attr(open, 'lang') || '').toLowerCase();
    if (hreflang.startsWith('fr') || FRENCH_LINK_TEXT.test(linkText)) {
      frenchAlternates.push(`link "${linkText || hreflang}": ${attr(open, 'href') || '(no href)'}`);
    }
  }

  // Language-switcher links ("Français", "EN") say a version exists; they are
  // not content, so they must not count as French or English text.
  s = s.replace(/<a\b[^>]*>([\s\S]*?)<\/a>/gi, (whole, inner) => {
    const linkText = decodeEntities(inner.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    return SWITCHER_LINK_TEXT.test(linkText) ? ' ' : whole;
  });

  s = s
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|template|svg|head)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(new RegExp(`<\\/?(?:${BLOCK_TAGS})\\b[^>]*>`, 'gi'), '\n')
    .replace(/<img\b[^>]*>/gi, (tag) => {
      const alt = attr(tag, 'alt');
      return alt ? `\n${alt}\n` : ' ';
    })
    .replace(/<[^>]+>/g, ' ');

  const text = decodeEntities(s)
    .split('\n')
    .map((line) => line.replace(/[ \t\f\v ]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');

  return { text, pageLang, frenchAlternates: [...new Set(frenchAlternates)] };
}
