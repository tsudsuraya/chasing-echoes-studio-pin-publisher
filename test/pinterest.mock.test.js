import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PINTEREST_SCOPES,
  authorizationUrl,
  createImagePin,
  exchangeAuthorizationCode,
  listBoards,
  loadTestImageBase64,
  refreshAccessToken
} from '../src/pinterest.js';

const config = Object.freeze({
  appId: 'test-app-id',
  appSecret: 'test-app-secret',
  redirectUri: 'http://localhost:3000/oauth/callback',
  apiBase: 'https://api-sandbox.pinterest.com/v5'
});

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

test('OAuth URL は必要 scope、redirect URI、state を含む', () => {
  const url = new URL(authorizationUrl(config, 'random-state'));
  assert.equal(url.origin + url.pathname, 'https://www.pinterest.com/oauth/');
  assert.equal(url.searchParams.get('state'), 'random-state');
  assert.equal(url.searchParams.get('redirect_uri'), config.redirectUri);
  assert.deepEqual(url.searchParams.get('scope').split(','), PINTEREST_SCOPES);
});

test('認可コード交換は Sandbox token endpoint と Basic 認証を使う（モック）', async () => {
  let captured;
  const token = await exchangeAuthorizationCode(config, 'authorization-code-not-a-secret', async (url, options) => {
    captured = { url, options };
    return jsonResponse({ access_token: 'dummy-access-token-1234', refresh_token: 'dummy-refresh-token-5678', expires_in: 2592000, refresh_token_expires_in: 5184000, scope: PINTEREST_SCOPES.join(' ') });
  });
  assert.equal(captured.url, `${config.apiBase}/oauth/token`);
  assert.match(captured.options.headers.Authorization, /^Basic /);
  assert.equal(captured.options.body.get('grant_type'), 'authorization_code');
  assert.equal(captured.options.body.get('continuous_refresh'), 'true');
  assert.equal(token.accessToken, 'dummy-access-token-1234');
  assert.ok(token.expiresAt > Date.now());
});

test('refresh token の交換土台があり、返された token をローテーションする（モック）', async () => {
  const old = { refreshToken: 'dummy-old-refresh-token', refreshExpiresAt: Date.now() + 60_000 };
  const refreshed = await refreshAccessToken(config, old, async (_url, options) => {
    assert.equal(options.body.get('grant_type'), 'refresh_token');
    return jsonResponse({ access_token: 'dummy-new-access-token', refresh_token: 'dummy-new-refresh-token', expires_in: 2592000, refresh_token_expires_in: 5184000, scope: PINTEREST_SCOPES.join(' ') });
  });
  assert.equal(refreshed.accessToken, 'dummy-new-access-token');
  assert.equal(refreshed.refreshToken, 'dummy-new-refresh-token');
});

test('ボード一覧をページングし、グループボードを識別する（モック）', async () => {
  let calls = 0;
  const boards = await listBoards(config, { accessToken: 'dummy-access-token' }, async (url) => {
    calls += 1;
    if (calls === 1) {
      assert.equal(new URL(url).hostname, 'api-sandbox.pinterest.com');
      return jsonResponse({ items: [{ id: '1', name: 'Owned', privacy: 'PUBLIC', collaborator_count: 0 }], bookmark: 'next' });
    }
    assert.equal(new URL(url).searchParams.get('bookmark'), 'next');
    return jsonResponse({ items: [{ id: '2', name: 'Group', privacy: 'PUBLIC', collaborator_count: 2 }], bookmark: null });
  });
  assert.equal(calls, 2);
  assert.deepEqual(boards.map((board) => board.isGroup), [false, true]);
});

test('画像 Pin 作成は Sandbox POST /pins を使い Pin ID を返す（モック）', async () => {
  const result = await createImagePin(config, { accessToken: 'dummy-access-token' }, {
    boardId: '123', title: 'Test', description: 'Description', link: 'https://example.com/'
  }, 'iVBORw0KGgo=', async (url, options) => {
    assert.equal(url, `${config.apiBase}/pins`);
    assert.equal(options.method, 'POST');
    const payload = JSON.parse(options.body);
    assert.equal(payload.board_id, '123');
    assert.equal(payload.media_source.source_type, 'image_base64');
    return jsonResponse({ id: '999' }, 201);
  });
  assert.deepEqual(result, { id: '999', url: 'https://www.pinterest.com/pin/999/' });
});

test('リポジトリ内の固定テスト画像は有効な PNG として読める', async () => {
  const image = await loadTestImageBase64(new URL('../assets/test-pin.png.base64', import.meta.url));
  assert.equal(Buffer.from(image, 'base64').subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
});
