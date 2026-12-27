import { describe, expect, it } from 'vitest';
import { linkify, type MessageSegment } from './linkify';

const text = (value: string): MessageSegment => ({ kind: 'text', text: value });
const link = (value: string): MessageSegment => ({ kind: 'link', text: value, href: value });

function joined(segments: readonly MessageSegment[]): string {
  return segments.map((segment) => segment.text).join('');
}

describe('linkify', () => {
  it.each<[name: string, body: string, expected: MessageSegment[]]>([
    ['empty body', '', []],
    ['plain text', 'See you on Monday.', [text('See you on Monday.')]],
    ['only a URL', 'https://example.test/a', [link('https://example.test/a')]],
    ['http URL', 'http://example.test', [link('http://example.test')]],
    ['URL at the start', 'https://example.test is up', [link('https://example.test'), text(' is up')]],
    ['URL at the end', 'go to https://example.test', [text('go to '), link('https://example.test')]],
    [
      'many URLs',
      'a https://one.test b http://two.test/x c',
      [text('a '), link('https://one.test'), text(' b '), link('http://two.test/x'), text(' c')],
    ],
    [
      'URLs on separate lines',
      'https://one.test\nhttps://two.test',
      [link('https://one.test'), text('\n'), link('https://two.test')],
    ],
    ['uppercase scheme', 'HTTPS://Example.test/A', [link('HTTPS://Example.test/A')]],
    [
      'query and fragment',
      'https://example.test/?a=1&b=2#top',
      [link('https://example.test/?a=1&b=2#top')],
    ],
    [
      'punctuation inside the URL',
      'https://example.test/a.b,c;d:e!f?g',
      [link('https://example.test/a.b,c;d:e!f?g')],
    ],
    [
      'quotes around the URL',
      '"https://example.test"',
      [text('"'), link('https://example.test'), text('"')],
    ],
    [
      'angle brackets around the URL',
      '<https://example.test>',
      [text('<'), link('https://example.test'), text('>')],
    ],
    [
      'comma directly before the next word',
      'https://example.test, then call',
      [link('https://example.test'), text(','), text(' then call')],
    ],
  ])('splits %s', (_name, body, expected) => {
    expect(linkify(body)).toEqual(expected);
  });

  it.each(['.', ',', ';', ':', '!', '?', '...', '?!'])('leaves trailing "%s" out of the link', (mark) => {
    expect(linkify(`https://example.test/a${mark}`)).toEqual([link('https://example.test/a'), text(mark)]);
  });

  it.each([
    'https://example.test/a_(b)',
    'https://example.test/a_(b_(c))',
    'https://example.test/a[1]',
  ])('keeps the balanced closing bracket in %s', (url) => {
    expect(linkify(url)).toEqual([link(url)]);
  });

  it.each<[body: string, url: string, before: string, after: string]>([
    ['(https://example.test/a)', 'https://example.test/a', '(', ')'],
    ['[https://example.test/a]', 'https://example.test/a', '[', ']'],
    ['(https://example.test/a_(b))', 'https://example.test/a_(b)', '(', ')'],
    ['(https://example.test/a).', 'https://example.test/a', '(', ').'],
    ['([https://example.test/a.])', 'https://example.test/a', '([', '.])'],
  ])('leaves the unbalanced closing bracket out of %s', (body, url, before, after) => {
    expect(linkify(body)).toEqual([text(before), link(url), text(after)]);
  });

  it.each([
    'javascript:alert(1)',
    'JavaScript://example.test/%0Aalert(1)',
    'data:text/html,<b>x</b>',
    'vbscript:msgbox(1)',
    'mailto:person@example.test',
    'ftp://example.test/file',
    'xhttps://example.test',
    'example.test/no-scheme',
  ])('never links %s', (body) => {
    expect(linkify(body)).toEqual([text(body)]);
  });

  it('links only the http(s) part when it follows an unsafe scheme', () => {
    expect(linkify('javascript:https://example.test')).toEqual([
      text('javascript:'),
      link('https://example.test'),
    ]);
  });

  it.each(['https://', 'http://...', '(https://)', 'https://?', 'type https:// first'])(
    'does not link a scheme with no host: %s',
    (body) => {
      const segments = linkify(body);
      expect(segments.every((segment) => segment.kind === 'text')).toBe(true);
      expect(joined(segments)).toBe(body);
    },
  );

  it('round-trips generated bodies and only ever emits http(s) hrefs', () => {
    // mulberry32: small, seeded, so a failure reproduces on every machine.
    let state = 0x428;
    const random = (): number => {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
    };
    const tokens = [
      'http://', 'https://', 'HTTPS://', 'hTTp://', 'javascript:', 'data:', 'vbscript:', 'mailto:',
      'example.test', 'a', 'Z', '9', '/', '//', '_', '-', '%20', '#', '&', '=', '@',
      '.', ',', ';', ':', '!', '?', '(', ')', '[', ']', '<', '>', '"', "'",
      ' ', '\n', '\t', 'é', '漢', '👩‍⚕️', '\u200b',
    ];

    let links = 0;
    for (let run = 0; run < 4_000; run += 1) {
      const length = Math.floor(random() * 16);
      const body = Array.from({ length }, () => tokens[Math.floor(random() * tokens.length)]).join('');
      const segments = linkify(body);

      // JSON in the message keeps control characters visible on failure.
      const label = JSON.stringify(body);
      if (joined(segments) !== body) expect.fail(`segments do not join back to ${label}`);
      for (const segment of segments) {
        if (segment.text === '') expect.fail(`empty segment for ${label}`);
        if (segment.kind === 'text') continue;
        links += 1;
        if (!/^https?:\/\//i.test(segment.href)) expect.fail(`unsafe href for ${label}`);
        if (segment.href !== segment.text) expect.fail(`href differs from its text for ${label}`);
        if (!URL.canParse(segment.href)) expect.fail(`broken href for ${label}`);
      }
    }
    // Guards against a generator that stops producing URLs.
    expect(links).toBeGreaterThan(500);
  });
});
