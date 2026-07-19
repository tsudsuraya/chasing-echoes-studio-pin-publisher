import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { AppError, apiError, fromUpstreamStatus } from './errors.js';

export const PINTEREST_SCOPES = Object.freeze(['boards:read', 'boards:write', 'pins:read', 'pins:write']);

export function authorizationUrl(config, state) {
  const url = new URL('https://www.pinterest.com/oauth/');
  url.searchParams.set('client_id', config.appId);
  url.searchParams.set('redirect_uri', config.redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', PINTEREST_SCOPES.join(','));
  url.searchParams.set('state', state);
  return url.toString();
}

function basicAuthorization(config) {
  return `Basic ${Buffer.from(`${config.appId}:${config.appSecret}`).toString('base64')}`;
}

async function jsonResponse(response, operation) {
  if (!response.ok) throw fromUpstreamStatus(response.status, operation);
  let body;
  try {
    body = await response.json();
  } catch (error) {
    throw new AppError('UNEXPECTED_RESPONSE', 'Pinterest response was not valid JSON.', { status: 502, cause: error });
  }
  if (!body || typeof body !== 'object') {
    throw new AppError('UNEXPECTED_RESPONSE', 'Pinterest response body was invalid.', { status: 502 });
  }
  return body;
}

export async function exchangeAuthorizationCode(config, code, fetchImpl = fetch) {
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: config.redirectUri,
    continuous_refresh: 'true'
  });
  try {
    const response = await fetchImpl(`${config.apiBase}/oauth/token`, {
      method: 'POST',
      headers: { Authorization: basicAuthorization(config), 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(15_000)
    });
    const token = await jsonResponse(response, 'token');
    if (!token.access_token || !token.expires_in) throw new AppError('UNEXPECTED_RESPONSE', 'Token response lacked required fields.', { status: 502 });
    return normalizeToken(token);
  } catch (error) {
    throw apiError(error, 'token');
  }
}

function normalizeToken(token) {
  const now = Date.now();
  return {
    accessToken: token.access_token,
    refreshToken: token.refresh_token || null,
    scope: token.scope || '',
    expiresAt: now + Number(token.expires_in) * 1000,
    refreshExpiresAt: token.refresh_token_expires_at ? Number(token.refresh_token_expires_at) * 1000 :
      token.refresh_token_expires_in ? now + Number(token.refresh_token_expires_in) * 1000 : null
  };
}

export async function refreshAccessToken(config, token, fetchImpl = fetch) {
  if (!token.refreshToken || (token.refreshExpiresAt && token.refreshExpiresAt <= Date.now())) {
    throw new AppError('TOKEN_EXPIRED', 'No usable refresh token.', { status: 401 });
  }
  const body = new URLSearchParams({ grant_type: 'refresh_token', refresh_token: token.refreshToken });
  try {
    const response = await fetchImpl(`${config.apiBase}/oauth/token`, {
      method: 'POST',
      headers: { Authorization: basicAuthorization(config), 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(15_000)
    });
    return normalizeToken(await jsonResponse(response, 'token'));
  } catch (error) {
    throw apiError(error, 'token');
  }
}

export async function usableToken(config, session, fetchImpl = fetch) {
  if (!session.token) throw new AppError('NOT_CONNECTED', 'No token in session.', { status: 401 });
  if (session.token.expiresAt - Date.now() > 60_000) return session.token;
  session.token = await refreshAccessToken(config, session.token, fetchImpl);
  return session.token;
}

async function bearerRequest(url, token, options, operation, fetchImpl) {
  try {
    const response = await fetchImpl(url, {
      ...options,
      headers: { Authorization: `Bearer ${token.accessToken}`, Accept: 'application/json', ...options.headers },
      signal: AbortSignal.timeout(15_000)
    });
    return await jsonResponse(response, operation);
  } catch (error) {
    throw apiError(error, operation);
  }
}

export async function listBoards(config, token, fetchImpl = fetch) {
  const boards = [];
  let bookmark;
  for (let page = 0; page < 20; page += 1) {
    const url = new URL(`${config.apiBase}/boards`);
    url.searchParams.set('page_size', '100');
    if (bookmark) url.searchParams.set('bookmark', bookmark);
    const body = await bearerRequest(url, token, { method: 'GET' }, 'boards', fetchImpl);
    if (!Array.isArray(body.items)) throw new AppError('UNEXPECTED_RESPONSE', 'Board response lacked items.', { status: 502 });
    boards.push(...body.items.map((board) => ({
      id: String(board.id),
      name: String(board.name || '(名前なし)'),
      privacy: board.privacy || null,
      collaboratorCount: Number(board.collaborator_count || 0),
      isGroup: Number(board.collaborator_count || 0) > 0
    })));
    bookmark = body.bookmark;
    if (!bookmark) break;
  }
  return boards;
}

export async function loadTestImageBase64(path) {
  try {
    const value = (await readFile(path, 'utf8')).replace(/\s+/g, '');
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value) || value.length % 4 !== 0) throw new Error('Invalid base64');
    return value;
  } catch (error) {
    throw new AppError('IMAGE_LOAD_FAILED', 'Could not load fixed test image.', { status: 500, cause: error });
  }
}

export function pinSignature(input) {
  return createHash('sha256').update(JSON.stringify({
    boardId: input.boardId,
    title: input.title,
    description: input.description,
    link: input.link
  })).digest('hex');
}

export async function createImagePin(config, token, input, imageBase64, fetchImpl = fetch) {
  const payload = {
    board_id: input.boardId,
    title: input.title,
    description: input.description,
    media_source: { source_type: 'image_base64', content_type: 'image/png', data: imageBase64 }
  };
  if (input.link) payload.link = input.link;
  const body = await bearerRequest(`${config.apiBase}/pins`, token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  }, 'pins', fetchImpl);
  if (!body.id) throw new AppError('UNEXPECTED_RESPONSE', 'Pin response lacked id.', { status: 502 });
  return { id: String(body.id), url: `https://www.pinterest.com/pin/${encodeURIComponent(body.id)}/` };
}
