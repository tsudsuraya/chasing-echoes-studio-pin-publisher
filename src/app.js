import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { AppError, publicMessageFor } from './errors.js';
import { SessionStore, beginSubmission, finishSubmission, maskSecret, randomToken, stateMatches } from './security.js';
import {
  authorizationUrl,
  createImagePin,
  exchangeAuthorizationCode,
  listBoards,
  loadTestImageBase64,
  pinSignature,
  usableToken
} from './pinterest.js';

const STATIC_FILES = Object.freeze({
  '/': ['public/index.html', 'text/html; charset=utf-8'],
  '/app.js': ['public/app.js', 'text/javascript; charset=utf-8'],
  '/styles.css': ['public/styles.css', 'text/css; charset=utf-8']
});

function sendJson(response, status, value, headers = {}) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  response.end(JSON.stringify(value));
}

function redirect(response, location, headers = {}) {
  response.writeHead(303, { Location: location, 'Cache-Control': 'no-store', ...headers });
  response.end();
}

async function parseJson(request) {
  if (!request.headers['content-type']?.startsWith('application/json')) {
    throw new AppError('INVALID_INPUT', 'Expected JSON request.', { status: 415 });
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 64 * 1024) throw new AppError('INVALID_INPUT', 'Request too large.', { status: 413 });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new AppError('INVALID_INPUT', 'Invalid JSON request.', { status: 400 });
  }
}

function validatePinInput(value) {
  const boardId = typeof value.boardId === 'string' ? value.boardId.trim() : '';
  const title = typeof value.title === 'string' ? value.title.trim() : '';
  const description = typeof value.description === 'string' ? value.description.trim() : '';
  const link = typeof value.link === 'string' ? value.link.trim() : '';
  if (!boardId || !title || title.length > 100 || description.length > 500 || link.length > 2048) {
    throw new AppError('INVALID_INPUT', 'Board and title are required.', { status: 400 });
  }
  if (link) {
    let url;
    try { url = new URL(link); } catch { throw new AppError('INVALID_INPUT', 'Link must be a URL.', { status: 400 }); }
    if (!['http:', 'https:'].includes(url.protocol)) throw new AppError('INVALID_INPUT', 'Link must use http or https.', { status: 400 });
  }
  return { boardId, title, description, link, confirmDuplicate: value.confirmDuplicate === true };
}

function requestLogger(request, status, detail = {}) {
  const safeDetail = Object.fromEntries(Object.entries(detail).filter(([key]) => !/token|secret|code|cookie|authorization/i.test(key)));
  console.info(JSON.stringify({ time: new Date().toISOString(), method: request.method, path: new URL(request.url, 'http://localhost').pathname, status, ...safeDetail }));
}

export function createApp(config, dependencies = {}) {
  const fetchImpl = dependencies.fetchImpl || fetch;
  const root = dependencies.root || process.cwd();
  const sessions = dependencies.sessionStore || new SessionStore(config.sessionSecret);

  return async function app(request, response) {
    const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
    const context = sessions.getOrCreate(request.headers.cookie);
    const cookieHeader = context.isNew ? { 'Set-Cookie': sessions.cookie(context.sessionId) } : {};
    const { session } = context;

    try {
      if (request.method === 'GET' && STATIC_FILES[url.pathname]) {
        const [path, contentType] = STATIC_FILES[url.pathname];
        const body = await readFile(resolve(root, path));
        response.writeHead(200, { 'Content-Type': contentType, 'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; base-uri 'none'; frame-ancestors 'none'", ...cookieHeader });
        response.end(body);
        return;
      }

      if (request.method === 'GET' && url.pathname === '/test-pin.png') {
        const base64 = await loadTestImageBase64(resolve(root, 'assets/test-pin.png.base64'));
        response.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=3600', ...cookieHeader });
        response.end(Buffer.from(base64, 'base64'));
        return;
      }

      if (request.method === 'GET' && url.pathname === '/api/status') {
        sendJson(response, 200, {
          environment: 'SANDBOX',
          productionDisabled: true,
          connected: Boolean(session.token),
          tokenHint: session.token ? maskSecret(session.token.accessToken) : null,
          tokenExpiresAt: session.token?.expiresAt || null,
          scopes: session.token?.scope || null
        }, cookieHeader);
        return;
      }

      if (request.method === 'GET' && url.pathname === '/oauth/start') {
        session.oauthState = randomToken();
        session.oauthStateCreatedAt = Date.now();
        redirect(response, authorizationUrl(config, session.oauthState), cookieHeader);
        return;
      }

      if (request.method === 'GET' && url.pathname === '/oauth/callback') {
        if (url.searchParams.has('error')) {
          delete session.oauthState;
          delete session.oauthStateCreatedAt;
          requestLogger(request, 400, { errorType: 'OAUTH_DENIED' });
          redirect(response, '/?notice=oauth_denied', cookieHeader);
          return;
        }
        const receivedState = url.searchParams.get('state');
        const code = url.searchParams.get('code');
        const stateFresh = session.oauthStateCreatedAt && Date.now() - session.oauthStateCreatedAt < 10 * 60_000;
        if (!stateFresh || !stateMatches(session.oauthState, receivedState)) {
          delete session.oauthState;
          delete session.oauthStateCreatedAt;
          requestLogger(request, 400, { errorType: 'STATE_MISMATCH' });
          redirect(response, '/?notice=state_mismatch', cookieHeader);
          return;
        }
        delete session.oauthState;
        delete session.oauthStateCreatedAt;
        if (!code) {
          redirect(response, '/?notice=oauth_exchange_failed', cookieHeader);
          return;
        }
        try {
          session.token = await exchangeAuthorizationCode(config, code, fetchImpl);
          redirect(response, '/?notice=connected', cookieHeader);
        } catch (error) {
          requestLogger(request, error.status || 502, { errorType: error.code || 'TOKEN_EXCHANGE_FAILED', upstreamStatus: error.upstreamStatus });
          redirect(response, '/?notice=oauth_exchange_failed', cookieHeader);
        }
        return;
      }

      if (request.method === 'POST' && url.pathname.startsWith('/api/')) {
        const allowedOrigin = `${url.protocol}//${request.headers.host}`;
        if (request.headers.origin && request.headers.origin !== allowedOrigin) {
          throw new AppError('INVALID_INPUT', 'Cross-origin request rejected.', { status: 403 });
        }
      }

      if (request.method === 'POST' && url.pathname === '/api/disconnect') {
        sessions.destroy(context.sessionId);
        sendJson(response, 200, { ok: true }, { 'Set-Cookie': 'pinterest_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' });
        return;
      }

      if (request.method === 'POST' && url.pathname === '/api/boards') {
        const token = await usableToken(config, session, fetchImpl);
        const boards = await listBoards(config, token, fetchImpl);
        session.boards = boards;
        sendJson(response, 200, { boards }, cookieHeader);
        return;
      }

      if (request.method === 'POST' && url.pathname === '/api/pins') {
        const input = validatePinInput(await parseJson(request));
        const knownBoard = session.boards?.find((board) => board.id === input.boardId);
        if (!knownBoard) throw new AppError('INVALID_INPUT', 'Choose a board from the retrieved list.', { status: 400 });
        if (knownBoard.isGroup) throw new AppError('GROUP_BOARD', 'Group board rejected.', { status: 400 });
        const signature = pinSignature(input);
        const submission = beginSubmission(session, signature, input.confirmDuplicate);
        if (submission === 'in-flight') throw new AppError('DUPLICATE_IN_FLIGHT', 'Duplicate request in flight.', { status: 409 });
        if (submission === 'confirmation-required') throw new AppError('DUPLICATE_CONFIRMATION_REQUIRED', 'Duplicate confirmation required.', { status: 409 });
        let succeeded = false;
        try {
          const token = await usableToken(config, session, fetchImpl);
          const imageBase64 = await loadTestImageBase64(resolve(root, 'assets/test-pin.png.base64'));
          const pin = await createImagePin(config, token, input, imageBase64, fetchImpl);
          succeeded = true;
          sendJson(response, 201, { pin }, cookieHeader);
        } finally {
          finishSubmission(session, signature, succeeded);
        }
        return;
      }

      sendJson(response, 404, { error: { code: 'NOT_FOUND', message: 'ページが見つかりません。' } }, cookieHeader);
    } catch (error) {
      const status = error.status || 500;
      requestLogger(request, status, { errorType: error.code || 'UNEXPECTED', upstreamStatus: error.upstreamStatus });
      sendJson(response, status, { error: { code: error.code || 'UNEXPECTED', message: publicMessageFor(error) } }, cookieHeader);
    }
  };
}
