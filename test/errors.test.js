import test from 'node:test';
import assert from 'node:assert/strict';
import { AppError, fromUpstreamStatus, publicMessageFor } from '../src/errors.js';

test('API エラーを画面用メッセージへ変換する', () => {
  assert.match(publicMessageFor(fromUpstreamStatus(401, 'boards')), /接続期限/);
  assert.match(publicMessageFor(fromUpstreamStatus(403, 'pins')), /権限/);
  assert.match(publicMessageFor(fromUpstreamStatus(429, 'pins')), /利用上限/);
  assert.match(publicMessageFor(new AppError('IMAGE_LOAD_FAILED', 'internal')), /画像/);
  assert.doesNotMatch(publicMessageFor(new Error('dummy-secret-token')), /dummy-secret-token/);
});
