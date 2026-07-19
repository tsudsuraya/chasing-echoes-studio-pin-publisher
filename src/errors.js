export class AppError extends Error {
  constructor(code, message, options = {}) {
    super(message, options);
    this.name = 'AppError';
    this.code = code;
    this.status = options.status || 500;
    this.upstreamStatus = options.upstreamStatus;
  }
}

const MESSAGES = Object.freeze({
  ENV_MISSING: '起動に必要な環境変数が不足しています。README の設定手順を確認してください。',
  OAUTH_DENIED: 'Pinterest との接続が許可されませんでした。必要であれば、もう一度接続してください。',
  STATE_MISMATCH: '安全確認に失敗したため、OAuth 処理を中断しました。最初から接続し直してください。',
  TOKEN_EXCHANGE_FAILED: 'Pinterest の認可コードをアクセストークンへ交換できませんでした。',
  TOKEN_EXPIRED: 'Pinterest の接続期限が切れています。接続解除後、もう一度接続してください。',
  SCOPE_INSUFFICIENT: '必要な Pinterest 権限が不足しています。接続し直して権限を許可してください。',
  BOARD_LIST_FAILED: 'Pinterest のボード一覧を取得できませんでした。',
  PIN_CREATE_FAILED: 'Pinterest へテスト Pin を作成できませんでした。',
  IMAGE_LOAD_FAILED: 'テスト画像を読み込めませんでした。固定画像ファイルを確認してください。',
  RATE_LIMITED: 'Pinterest API の利用上限に達しました。しばらく待ってから再試行してください。',
  NETWORK_ERROR: 'Pinterest との通信に失敗しました。ネットワーク接続を確認してください。',
  UNEXPECTED_RESPONSE: 'Pinterest から想定外の応答が返されました。開発ログを確認してください。',
  NOT_CONNECTED: 'Pinterest に接続されていません。先に「Pinterestに接続」を押してください。',
  GROUP_BOARD: 'Sandbox ではグループボードへの投稿を避けてください。本人所有のボードを選択してください。',
  DUPLICATE_CONFIRMATION_REQUIRED: '同じ内容の Pin はすでに投稿済みです。再投稿する場合は確認してください。',
  DUPLICATE_IN_FLIGHT: '同じ内容の Pin を送信中です。完了までお待ちください。',
  INVALID_INPUT: '入力内容を確認してください。',
  PRODUCTION_DISABLED: '第1段階では本番投稿を無効にしています。'
});

export function publicMessageFor(error) {
  if (error?.code && MESSAGES[error.code]) return MESSAGES[error.code];
  return '予期しないエラーが発生しました。開発ログを確認してください。';
}

export function apiError(error, operation) {
  if (error instanceof AppError) return error;
  if (error?.name === 'AbortError' || error instanceof TypeError) {
    return new AppError('NETWORK_ERROR', publicMessageFor({ code: 'NETWORK_ERROR' }), { status: 502, cause: error });
  }
  const code = operation === 'boards' ? 'BOARD_LIST_FAILED' : operation === 'token' ? 'TOKEN_EXCHANGE_FAILED' : 'PIN_CREATE_FAILED';
  return new AppError(code, 'Pinterest API request failed.', { status: 502, cause: error });
}

export function fromUpstreamStatus(status, operation) {
  if (status === 401) return new AppError('TOKEN_EXPIRED', 'Pinterest token is expired or invalid.', { status: 401, upstreamStatus: status });
  if (status === 403) return new AppError('SCOPE_INSUFFICIENT', 'Pinterest rejected the requested scope.', { status: 403, upstreamStatus: status });
  if (status === 429) return new AppError('RATE_LIMITED', 'Pinterest rate limit reached.', { status: 429, upstreamStatus: status });
  const code = operation === 'boards' ? 'BOARD_LIST_FAILED' : operation === 'token' ? 'TOKEN_EXCHANGE_FAILED' : 'PIN_CREATE_FAILED';
  return new AppError(code, `Pinterest returned HTTP ${status}.`, { status: 502, upstreamStatus: status });
}
