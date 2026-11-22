import { useMemo } from 'preact/hooks';
import { token } from '../api.ts';
import { markdown } from '../lib/markdown.ts';
import { gotoLines, inDiff, session } from '../store.ts';

interface Props {
  source: string;
  class?: string;
  /** The text to show when the source renders to nothing. */
  empty?: string;
}

/** onClick follows a code reference link to its lines in the diff. */
function onClick(e: MouseEvent): void {
  const a = (e.target as Element).closest<HTMLElement>('a.code-ref');
  if (!a) return;
  e.preventDefault();
  gotoLines({ file: a.dataset.file!, lo: Number(a.dataset.lo), hi: Number(a.dataset.hi) });
}

/**
 * Markdown shows a comment. markdown() escapes all text, so the HTML is safe to insert. A code reference to lines
 * in the diff, such as `src/app.go:10-12`, becomes a link. The HTML renders again when the diff changes.
 */
export function Markdown({ source, class: cls = '', empty }: Props) {
  const rev = session.value?.rev;
  const html = useMemo(() => markdown(source, token, inDiff), [source, rev]);
  if (!html && empty) {
    return (
      <div class={`md ${cls}`}>
        <p class="muted">{empty}</p>
      </div>
    );
  }
  return <div class={`md ${cls}`} onClick={onClick} dangerouslySetInnerHTML={{ __html: html }} />;
}
