const statusText = document.querySelector('#connection-status');
const tokenHint = document.querySelector('#token-hint');
const connectButton = document.querySelector('#connect-button');
const disconnectButton = document.querySelector('#disconnect-button');
const boardsButton = document.querySelector('#boards-button');
const boardSelect = document.querySelector('#board-select');
const boardDetails = document.querySelector('#board-details');
const pinForm = document.querySelector('#pin-form');
const submitButton = document.querySelector('#submit-button');
const result = document.querySelector('#result');
let connected = false;
let boards = [];
let submitting = false;

function showResult(message, type = '') {
  result.className = type;
  result.replaceChildren(document.createTextNode(message));
}

async function api(path, options = {}) {
  const response = await fetch(path, { ...options, headers: { 'Content-Type': 'application/json', ...options.headers } });
  const body = await response.json();
  if (!response.ok) {
    const error = new Error(body.error?.message || '操作に失敗しました。');
    error.code = body.error?.code;
    throw error;
  }
  return body;
}

async function refreshStatus() {
  try {
    const status = await api('/api/status');
    connected = status.connected;
    statusText.textContent = connected ? '接続済み' : '未接続';
    statusText.className = connected ? 'success' : '';
    tokenHint.textContent = connected ? `保存トークン：${status.tokenHint}（セッション内のみ）` : 'トークンは保存されていません。';
    connectButton.hidden = connected;
    disconnectButton.disabled = !connected;
    boardsButton.disabled = !connected;
    submitButton.disabled = !connected || !boardSelect.value;
  } catch {
    statusText.textContent = '接続状態を確認できませんでした。';
    statusText.className = 'error';
  }
}

function handleNotice() {
  const notice = new URLSearchParams(location.search).get('notice');
  const notices = {
    connected: ['Pinterest との接続が完了しました。', 'success'],
    oauth_denied: ['OAuth 認可が拒否されました。必要であれば、もう一度接続してください。', 'error'],
    state_mismatch: ['安全確認（state の照合）に失敗したため、接続を中断しました。', 'error'],
    oauth_exchange_failed: ['認可コードをアクセストークンへ交換できませんでした。開発ログを確認してください。', 'error']
  };
  if (notices[notice]) {
    showResult(...notices[notice]);
    history.replaceState({}, '', '/');
  }
}

disconnectButton.addEventListener('click', async () => {
  if (!confirm('セッション内の Pinterest トークンを削除しますか？')) return;
  try {
    await api('/api/disconnect', { method: 'POST', body: '{}' });
    boards = [];
    boardSelect.replaceChildren(new Option('一覧を取得してください', ''));
    boardSelect.disabled = true;
    showResult('保存トークンを削除しました。再接続できます。', 'success');
    await refreshStatus();
  } catch (error) { showResult(error.message, 'error'); }
});

boardsButton.addEventListener('click', async () => {
  boardsButton.disabled = true;
  showResult('ボード一覧を取得しています…');
  try {
    ({ boards } = await api('/api/boards', { method: 'POST', body: '{}' }));
    boardSelect.replaceChildren(new Option('ボードを選択してください', ''));
    for (const board of boards) {
      const label = `${board.name} — ID: ${board.id}${board.privacy ? ` / ${board.privacy}` : ''}${board.isGroup ? ' / グループ（投稿不可）' : ''}`;
      const option = new Option(label, board.id);
      option.disabled = board.isGroup;
      boardSelect.add(option);
    }
    boardSelect.disabled = false;
    showResult(`${boards.length} 件のボードを取得しました。`, 'success');
  } catch (error) { showResult(error.message, 'error'); }
  finally { boardsButton.disabled = !connected; }
});

boardSelect.addEventListener('change', () => {
  const board = boards.find((entry) => entry.id === boardSelect.value);
  boardDetails.textContent = board ? `ボード名: ${board.name} / ID: ${board.id} / 公開状態: ${board.privacy || '取得できませんでした'}` : '';
  submitButton.disabled = !connected || !board;
});

async function submitPin(confirmDuplicate = false) {
  if (submitting) return;
  submitting = true;
  submitButton.disabled = true;
  submitButton.textContent = 'Sandboxへ送信中…';
  showResult('Sandbox へテスト Pin を作成しています…');
  const body = {
    boardId: boardSelect.value,
    title: document.querySelector('#title').value,
    description: document.querySelector('#description').value,
    link: document.querySelector('#link').value,
    confirmDuplicate
  };
  try {
    const { pin } = await api('/api/pins', { method: 'POST', body: JSON.stringify(body) });
    result.className = 'success';
    result.replaceChildren(document.createTextNode(`Sandbox 投稿に成功しました。Pin ID: ${pin.id} `));
    const link = document.createElement('a');
    link.href = pin.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Pinterest で作成結果を確認';
    result.append(link);
  } catch (error) {
    if (error.code === 'DUPLICATE_CONFIRMATION_REQUIRED' && confirm('同じ内容の Pin はすでに投稿済みです。それでも再投稿しますか？')) {
      submitting = false;
      await submitPin(true);
      return;
    }
    showResult(error.message, 'error');
  } finally {
    submitting = false;
    submitButton.disabled = !connected || !boardSelect.value;
    submitButton.textContent = 'Sandbox へテスト Pin を投稿';
  }
}

pinForm.addEventListener('submit', (event) => { event.preventDefault(); submitPin(false); });

handleNotice();
refreshStatus();
