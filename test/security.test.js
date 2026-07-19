import test from 'node:test';
import assert from 'node:assert/strict';
import {
  beginSubmission,
  finishSubmission,
  maskSecret,
  randomToken,
  signSessionId,
  stateMatches,
  verifySignedSessionId
} from '../src/security.js';

test('state をランダム生成して照合できる', () => {
  const first = randomToken();
  const second = randomToken();
  assert.notEqual(first, second);
  assert.ok(first.length >= 43);
  assert.equal(stateMatches(first, first), true);
});

test('state 不一致を拒否する', () => {
  assert.equal(stateMatches('expected-state', 'changed-state'), false);
  assert.equal(stateMatches('expected-state', null), false);
});

test('秘密値は末尾4文字だけ残してマスクする', () => {
  const masked = maskSecret('dummy-access-token-value-1234');
  assert.match(masked, /^\*+1234$/);
  assert.doesNotMatch(masked, /abcdefghijkl/);
  assert.equal(maskSecret(''), '未保存');
});

test('署名付きセッション ID は改変を拒否する', () => {
  const secret = 'test-session-secret-at-least-32-characters';
  const signed = signSessionId('session-id', secret);
  assert.equal(verifySignedSessionId(signed, secret), 'session-id');
  assert.equal(verifySignedSessionId(`${signed}x`, secret), null);
});

test('重複送信中を拒否し、成功済み再送に確認を要求する', () => {
  const session = { inFlightSignatures: new Set(), postedSignatures: new Set() };
  assert.equal(beginSubmission(session, 'same-pin'), 'started');
  assert.equal(beginSubmission(session, 'same-pin'), 'in-flight');
  finishSubmission(session, 'same-pin', true);
  assert.equal(beginSubmission(session, 'same-pin'), 'confirmation-required');
  assert.equal(beginSubmission(session, 'same-pin', true), 'started');
  finishSubmission(session, 'same-pin', false);
});
