import assert from 'node:assert/strict';
import { test } from 'node:test';
import { codeRef, markdown } from './markdown.ts';

test('markdown escapes HTML in text, inline code, code blocks and image labels', () => {
  const html = markdown('<img src=x onerror=alert(1)> `<b>` \n```\n<script>\n```', 'tok');
  assert.doesNotMatch(html, /<img src=x|<b>|<script>/);
  assert.match(html, /&lt;img src=x/);
  assert.match(markdown('![`<b>`" onload="x](attachments/0123456789abcdef.png)', 'tok'), /alt="&lt;b&gt;&quot; onload=&quot;x"/);
});

test('markdown shows images only from attachments and links only to http and https', () => {
  const html = markdown('![a](attachments/0123456789abcdef.png) ![b](http://x/y.png) [ok](https://e.com) [no](javascript:alert(1))', 'a b');
  assert.match(html, /<img class="md-img" alt="a" src="\/api\/attachments\/0123456789abcdef\.png\?t=a%20b">/);
  assert.doesNotMatch(html, /src="http:\/\/x/);
  assert.match(html, /<a href="https:\/\/e\.com"/);
  assert.doesNotMatch(html, /href="javascript/);
});

const link = (url: string, label = url) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;

test('markdown links a bare http or https address, without the text around it', () => {
  const rows: [string, string][] = [
    ['Posted: https://e.com/pull/3#r_49 (as above).', `Posted: ${link('https://e.com/pull/3#r_49')} (as above).`],
    ['http://localhost:4000, then', `${link('http://localhost:4000')}, then`],
    ['(see https://e.com/a).', `(see ${link('https://e.com/a')}).`],
    ['https://e.com/a_(b)', link('https://e.com/a_(b)')],
    ['[https://e.com/?a[]=1]', `[${link('https://e.com/?a[]=1')}]`],
    ['<https://e.com/?a=1&b=2>', `&lt;${link('https://e.com/?a=1&amp;b=2')}&gt;`],
    ['{https://e.com/{id}}', `{${link('https://e.com/{id}')}}`],
    ['(https://e.com/a)/(https://e.com/b)', `(${link('https://e.com/a')})/(${link('https://e.com/b')})`],
    ['“https://e.com/a” https://e.com/é…', `“${link('https://e.com/a')}” ${link('https://e.com/é')}…`],
    ['**https://e.com/a**b ~~https://e.com/a~~b', `<strong>${link('https://e.com/a')}</strong>b <del>${link('https://e.com/a')}</del>b`],
    ['[https://e.com/a](notes.md)', `[${link('https://e.com/a')}](notes.md)`],
    ['https://... xhttps://e.com ftp://e.com', 'https://... xhttps://e.com ftp://e.com'],
  ];
  for (const [src, html] of rows) assert.equal(markdown(src, 't'), `<p>${html}</p>`);
});

test('markdown adds no link to an address in code or in the label of a link', () => {
  assert.equal(markdown('`https://e.com`', 't'), '<p><code>https://e.com</code></p>');
  assert.doesNotMatch(markdown('```\nhttps://e.com\n```', 't'), /<a /);
  assert.equal(markdown('[https://e.com](https://e.com/b)', 't'), `<p>${link('https://e.com/b', 'https://e.com')}</p>`);
});

test('markdown keeps the characters of an address that look like formatting or HTML', () => {
  const url = 'https://e.com/__init__.py?q=*a*/';
  assert.equal(markdown(`${url} [**a**](${url}~~b~~)`, 't'), `<p>${link(url)} ${link(url + '~~b~~', '<strong>a</strong>')}</p>`);
  assert.equal(markdown('[a](https://e.com/"x=<b>)', 't'), `<p>${link('https://e.com/&quot;x=&lt;b&gt;', 'a')}</p>`);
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
