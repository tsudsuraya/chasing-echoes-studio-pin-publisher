import test from 'node:test';
import assert from 'node:assert/strict';

const enabled = process.env.RUN_PINTEREST_LIVE_TESTS === '1';

test('Pinterest Sandbox 読み取り疎通（明示有効時のみ、Pin は作成しない）', { skip: !enabled }, async () => {
  const token = process.env.PINTEREST_SANDBOX_TEST_TOKEN;
  assert.ok(token, 'PINTEREST_SANDBOX_TEST_TOKEN is required for the opt-in live test');
  const response = await fetch('https://api-sandbox.pinterest.com/v5/boards?page_size=1', {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(15_000)
  });
  assert.equal(response.ok, true, `Pinterest returned HTTP ${response.status}`);
  const body = await response.json();
  assert.ok(Array.isArray(body.items));
});

