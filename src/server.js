import { createServer } from 'node:http';
import { loadDotEnv } from './env.js';
import { loadConfig } from './config.js';
import { createApp } from './app.js';

loadDotEnv();

let config;
try {
  config = loadConfig();
} catch (error) {
  if (error.code === 'ENV_MISSING') {
    console.error(`起動できません。不足している環境変数: ${error.missing.join(', ')}`);
  } else {
    console.error(`起動できません: ${error.message}`);
  }
  process.exitCode = 1;
}

if (config) {
  const server = createServer(createApp(config));
  server.listen(config.port, '127.0.0.1', () => {
    console.info(`Pinterest Sandbox 投稿補助アプリ: http://localhost:${config.port}`);
    console.info('現在の環境: SANDBOX（本番投稿は無効）');
  });
}

