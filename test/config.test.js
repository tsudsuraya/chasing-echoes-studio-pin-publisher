import test from 'node:test';
import assert from 'node:assert/strict';
import { API_BASES, apiBaseFor, loadConfig, missingEnvironmentVariables } from '../src/config.js';

const VALID = Object.freeze({
  PINTEREST_APP_ID: 'app-id-for-test',
  PINTEREST_APP_SECRET: 'app-secret-for-test',
  PINTEREST_REDIRECT_URI: 'http://localhost:3000/oauth/callback',
  PINTEREST_ENVIRONMENT: 'sandbox',
  SESSION_SECRET: 'test-session-secret-at-least-32-characters',
  PORT: '3000'
});

test('必須環境変数の不足名だけを返す', () => {
  assert.deepEqual(missingEnvironmentVariables({ PINTEREST_APP_ID: 'id' }), [
    'PINTEREST_APP_SECRET', 'PINTEREST_REDIRECT_URI', 'SESSION_SECRET'
  ]);
  assert.throws(() => loadConfig({}), (error) => {
    assert.equal(error.code, 'ENV_MISSING');
    assert.deepEqual(error.missing, ['PINTEREST_APP_ID', 'PINTEREST_APP_SECRET', 'PINTEREST_REDIRECT_URI', 'SESSION_SECRET']);
    assert.doesNotMatch(error.message, /secret-for-test/);
    return true;
  });
});

test('Sandbox／本番接続先を正しく切り替える', () => {
  assert.equal(apiBaseFor('sandbox'), API_BASES.sandbox);
  assert.equal(apiBaseFor('production'), API_BASES.production);
});

test('Phase 1 のアプリ起動では本番を拒否する', () => {
  assert.throws(() => loadConfig({ ...VALID, PINTEREST_ENVIRONMENT: 'production' }), { code: 'PRODUCTION_DISABLED' });
  assert.equal(loadConfig(VALID).apiBase, API_BASES.sandbox);
});

