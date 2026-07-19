const REQUIRED_ENV = [
  'PINTEREST_APP_ID',
  'PINTEREST_APP_SECRET',
  'PINTEREST_REDIRECT_URI',
  'SESSION_SECRET'
];

export const API_BASES = Object.freeze({
  sandbox: 'https://api-sandbox.pinterest.com/v5',
  production: 'https://api.pinterest.com/v5'
});

export function missingEnvironmentVariables(env) {
  return REQUIRED_ENV.filter((name) => !env[name]?.trim());
}

export function apiBaseFor(environment) {
  const base = API_BASES[environment];
  if (!base) {
    throw new Error(`Unsupported Pinterest environment: ${environment}`);
  }
  return base;
}

export function loadConfig(env = process.env) {
  const missing = missingEnvironmentVariables(env);
  if (missing.length > 0) {
    const error = new Error(`Missing required environment variables: ${missing.join(', ')}`);
    error.code = 'ENV_MISSING';
    error.missing = missing;
    throw error;
  }

  const environment = (env.PINTEREST_ENVIRONMENT || 'sandbox').toLowerCase();
  if (environment === 'production') {
    const error = new Error('Production mode is disabled in Phase 1. Set PINTEREST_ENVIRONMENT=sandbox.');
    error.code = 'PRODUCTION_DISABLED';
    throw error;
  }
  if (environment !== 'sandbox') {
    const error = new Error('PINTEREST_ENVIRONMENT must be sandbox in Phase 1.');
    error.code = 'INVALID_ENVIRONMENT';
    throw error;
  }

  let redirectUri;
  try {
    redirectUri = new URL(env.PINTEREST_REDIRECT_URI);
  } catch {
    const error = new Error('PINTEREST_REDIRECT_URI must be a valid URL.');
    error.code = 'INVALID_REDIRECT_URI';
    throw error;
  }
  if (!['localhost', '127.0.0.1'].includes(redirectUri.hostname)) {
    const error = new Error('Phase 1 redirect URI must use localhost or 127.0.0.1.');
    error.code = 'INVALID_REDIRECT_URI';
    throw error;
  }
  if (env.SESSION_SECRET.length < 32) {
    const error = new Error('SESSION_SECRET must be at least 32 characters.');
    error.code = 'WEAK_SESSION_SECRET';
    throw error;
  }

  const port = Number.parseInt(env.PORT || '3000', 10);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    const error = new Error('PORT must be an integer between 1 and 65535.');
    error.code = 'INVALID_PORT';
    throw error;
  }

  return Object.freeze({
    appId: env.PINTEREST_APP_ID,
    appSecret: env.PINTEREST_APP_SECRET,
    redirectUri: redirectUri.toString(),
    environment,
    apiBase: apiBaseFor(environment),
    sessionSecret: env.SESSION_SECRET,
    port
  });
}

