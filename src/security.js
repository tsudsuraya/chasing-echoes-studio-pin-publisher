import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString('base64url');
}

export function maskSecret(value) {
  if (!value) return '未保存';
  const suffix = value.slice(-4);
  return `${'*'.repeat(Math.max(8, Math.min(16, value.length - suffix.length)))}${suffix}`;
}

export function stateMatches(expected, received) {
  if (typeof expected !== 'string' || typeof received !== 'string') return false;
  const expectedBuffer = Buffer.from(expected);
  const receivedBuffer = Buffer.from(received);
  if (expectedBuffer.length !== receivedBuffer.length) return false;
  return timingSafeEqual(expectedBuffer, receivedBuffer);
}

function signature(value, secret) {
  return createHmac('sha256', secret).update(value).digest('base64url');
}

export function signSessionId(sessionId, secret) {
  return `${sessionId}.${signature(sessionId, secret)}`;
}

export function verifySignedSessionId(signedValue, secret) {
  if (typeof signedValue !== 'string') return null;
  const separator = signedValue.lastIndexOf('.');
  if (separator <= 0) return null;
  const sessionId = signedValue.slice(0, separator);
  const received = signedValue.slice(separator + 1);
  const expected = signature(sessionId, secret);
  if (!stateMatches(expected, received)) return null;
  return sessionId;
}

export function parseCookies(header = '') {
  return Object.fromEntries(header.split(';').flatMap((part) => {
    const separator = part.indexOf('=');
    if (separator < 1) return [];
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    try {
      return [[key, decodeURIComponent(value)]];
    } catch {
      return [];
    }
  }));
}

export class SessionStore {
  constructor(secret) {
    this.secret = secret;
    this.sessions = new Map();
  }

  getOrCreate(cookieHeader) {
    const cookies = parseCookies(cookieHeader);
    const sessionId = verifySignedSessionId(cookies.pinterest_session, this.secret);
    if (sessionId && this.sessions.has(sessionId)) {
      return { sessionId, session: this.sessions.get(sessionId), isNew: false };
    }
    const newId = randomToken();
    const session = { createdAt: Date.now(), postedSignatures: new Set(), inFlightSignatures: new Set() };
    this.sessions.set(newId, session);
    return { sessionId: newId, session, isNew: true };
  }

  cookie(sessionId) {
    return `pinterest_session=${encodeURIComponent(signSessionId(sessionId, this.secret))}; Path=/; HttpOnly; SameSite=Lax`;
  }

  destroy(sessionId) {
    this.sessions.delete(sessionId);
  }
}

export function beginSubmission(session, signature, confirmDuplicate = false) {
  if (session.inFlightSignatures.has(signature)) return 'in-flight';
  if (session.postedSignatures.has(signature) && !confirmDuplicate) return 'confirmation-required';
  session.inFlightSignatures.add(signature);
  return 'started';
}

export function finishSubmission(session, signature, succeeded) {
  session.inFlightSignatures.delete(signature);
  if (succeeded) session.postedSignatures.add(signature);
}
