// A small Markdown renderer for comments. The text is escaped first, so a comment can never inject HTML.
// Images render only from the session attachments. Links open only http and https addresses.
import { esc } from './html.ts';

/**
 * A reference to lines of a file: inline code such as `src/app.go:10` or `src/app.go:10-12`. The numbers are
 * new-side line numbers.
 */
export interface CodeRef {
  file: string;
  lo: number;
  hi: number;
}

/** inDiff says whether all lines of a reference are in the diff. The viewer links only such references. */
export type InDiff = (ref: CodeRef) => boolean;

const REF = /^([^\s:`]+):(\d+)(?:-(\d+))?$/;

/** codeRef reads a reference from the text of inline code, or returns null. */
export function codeRef(code: string): CodeRef | null {
  const m = code.match(REF);
  if (!m) return null;
  const lo = Number(m[2]);
  const hi = m[3] ? Number(m[3]) : lo;
  return lo > 0 && hi >= lo ? { file: m[1]!, lo, hi } : null;
}

function codeHtml(code: string, inDiff?: InDiff): string {
  const ref = inDiff ? codeRef(code) : null;
  if (!ref || !inDiff!(ref)) return `<code>${esc(code)}</code>`;
  return `<a class="code-ref" href="#" data-file="${esc(ref.file)}" data-lo="${ref.lo}" data-hi="${ref.hi}"><code>${esc(code)}</code></a>`;
}

function inline(text: string, token: string, inDiff?: InDiff): string {
  const codes: string[] = [];
  let t = text.replace(/`([^`\n]+)`/g, (_m, c: string) => {
    codes.push(c);
    return `\u0000${codes.length - 1}\u0000`;
  });
  t = esc(t);
  const q = encodeURIComponent(token);
  t = t.replace(
    /!\[([^\]]*)\]\((attachments\/[0-9a-f]{16}\.(?:png|jpg|gif|webp))\)/g,
    (_m, alt: string, src: string) =>
      `<a href="/api/${src}?t=${q}" target="_blank" rel="noopener"><img class="md-img" alt="${alt}" src="/api/${src}?t=${q}"></a>`,
  );
  t = t.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  t = t.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_\n]+)__/g, '<strong>$1</strong>');
  t = t.replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>').replace(/(^|[^_\w])_([^_\n]+)_(?!\w)/g, '$1<em>$2</em>');
  t = t.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
  return t.replace(/\u0000(\d+)\u0000/g, (_m, i: string) => codeHtml(codes[Number(i)]!, inDiff));
}

const LIST_ITEM = /^\s*([-*+]|\d+[.)])\s+(.*)$/;

/**
 * markdown returns the HTML of a comment. token is the session token, for the image addresses. Inline code that
 * is a reference to lines in the diff (see inDiff) becomes a link with the class code-ref.
 */
export function markdown(src: string, token: string, inDiff?: InDiff): string {
  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push(`<p>${para.map((l) => inline(l, token, inDiff)).join('<br>')}</p>`);
    para = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;

    const fence = line.match(/^\s*```\s*([\w+-]*)\s*$/);
    if (fence) {
      flush();
      const code: string[] = [];
      for (i++; i < lines.length && !/^\s*```\s*$/.test(lines[i]!); i++) code.push(lines[i]!);
      const body = esc(code.join('\n'));
      out.push(
        fence[1] === 'suggestion'
          ? `<div class="suggestion"><div class="suggestion-head">Suggested change</div><pre><code>${body || ' '}</code></pre></div>`
          : `<pre class="md-code"><code>${body}</code></pre>`,
      );
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      flush();
      out.push(`<p class="md-h md-h${heading[1]!.length}">${inline(heading[2]!, token, inDiff)}</p>`);
      continue;
    }

    if (/^\s*>/.test(line)) {
      flush();
      const quote: string[] = [];
      for (; i < lines.length && /^\s*>/.test(lines[i]!); i++) quote.push(lines[i]!.replace(/^\s*>\s?/, ''));
      i--;
      out.push(`<blockquote>${markdown(quote.join('\n'), token, inDiff)}</blockquote>`);
      continue;
    }

    const first = line.match(LIST_ITEM);
    if (first) {
      flush();
      const ordered = /\d/.test(first[1]!);
      const items: string[] = [];
      for (; i < lines.length; i++) {
        const m = lines[i]!.match(LIST_ITEM);
        if (!m || /\d/.test(m[1]!) !== ordered) break;
        const task = m[2]!.match(/^\[([ xX])\]\s+(.*)$/);
        items.push(
          task
            ? `<li class="md-task"><input type="checkbox" disabled ${task[1] === ' ' ? '' : 'checked'}> ${inline(task[2]!, token, inDiff)}</li>`
            : `<li>${inline(m[2]!, token, inDiff)}</li>`,
        );
      }
      i--;
      const tag = ordered ? 'ol' : 'ul';
      out.push(`<${tag}>${items.join('')}</${tag}>`);
      continue;
    }

    if (!line.trim()) {
      flush();
      continue;
    }
    para.push(line);
  }
  flush();
  return out.join('');
}
