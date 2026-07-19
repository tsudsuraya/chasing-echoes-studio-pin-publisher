import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const ROOT = new URL('../', import.meta.url);
const HTML_FILES = ['public/index.html', 'public-site/index.html', 'public-site/privacy.html'];
const TEXT_FILES = [...HTML_FILES, 'public/app.js', 'src/errors.js', 'src/app.js', 'src/pinterest.js', 'README.md'];
const VOID_ELEMENTS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);

async function decodeUtf8(path) {
  const bytes = await readFile(new URL(path, ROOT));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

function assertBalancedHtml(source, path) {
  const stack = [];
  for (const match of source.matchAll(/<\/?([a-z][a-z0-9-]*)(?:\s[^<>]*?)?\s*\/?>/gi)) {
    const full = match[0];
    const name = match[1].toLowerCase();
    if (VOID_ELEMENTS.has(name) || full.endsWith('/>')) continue;
    if (full.startsWith('</')) {
      assert.equal(stack.pop(), name, `${path}: closing </${name}> does not match`);
    } else {
      stack.push(name);
    }
  }
  assert.deepEqual(stack, [], `${path}: unclosed HTML tags`);
}

test('ユーザー向けファイルは正しい UTF-8 で文字化けしていない', async () => {
  for (const path of TEXT_FILES) {
    const source = await decodeUtf8(path);
    assert.doesNotMatch(source, /\uFFFD|縺|繧|譁/, `${path}: mojibake marker found`);
  }
});

test('HTML は charset 宣言があり、開始・終了タグが対応する', async () => {
  for (const path of HTML_FILES) {
    const source = await decodeUtf8(path);
    assert.match(source, /<meta\s+charset="utf-8">/i, `${path}: UTF-8 meta missing`);
    assertBalancedHtml(source, path);
  }
});

test('ローカル操作画面に必須コントロールがそろっている', async () => {
  const source = await decodeUtf8('public/index.html');
  for (const id of ['connection-status', 'connect-button', 'disconnect-button', 'boards-button', 'board-select', 'title', 'description', 'link', 'submit-button', 'result']) {
    assert.match(source, new RegExp(`id="${id}"`), `missing #${id}`);
  }
});

