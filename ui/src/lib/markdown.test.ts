import assert from 'node:assert/strict';
import { test } from 'node:test';
import { codeRef, markdown } from './markdown.ts';

test('markdown escapes HTML in text, inline code and code blocks', () => {
  const html = markdown('<img src=x onerror=alert(1)> `<b>` \n```\n<script>\n```', 'tok');
  assert.doesNotMatch(html, /<img src=x|<b>|<script>/);
  assert.match(html, /&lt;img src=x/);
});

test('markdown shows images only from attachments and links only to http and https', () => {
  const html = markdown('![a](attachments/0123456789abcdef.png) ![b](http://x/y.png) [ok](https://e.com) [no](javascript:alert(1))', 'a b');
  assert.match(html, /<img class="md-img" alt="a" src="\/api\/attachments\/0123456789abcdef\.png\?t=a%20b">/);
  assert.doesNotMatch(html, /src="http:\/\/x/);
  assert.match(html, /<a href="https:\/\/e\.com"/);
  assert.doesNotMatch(html, /href="javascript/);
});

test('markdown links inline code that is a reference to lines in the diff, and only that code', () => {
  const inDiff = (r: { file: string; lo: number; hi: number }) => r.file === 'src/app.go' && r.hi <= 40;
  const html = markdown('See `src/app.go:10-12`, `src/app.go:50`, `other.go:3`, `src/app.go` and `a:b:1`.\n```\nsrc/app.go:10\n```', 't', inDiff);
  assert.match(html, /<a class="code-ref" href="#" data-file="src\/app\.go" data-lo="10" data-hi="12"><code>src\/app\.go:10-12<\/code><\/a>/);
  assert.equal(html.match(/class="code-ref"/g)?.length, 1);
  assert.match(html, /<code>src\/app\.go:50<\/code>/);
  assert.match(html, /<code>other\.go:3<\/code>/);
  assert.equal(codeRef('x.go:12-10'), null);
});
