import { spawn } from 'node:child_process';
import { createHttpServer } from '../server/http.mjs';

const api = createHttpServer();
api.listen(3001, '127.0.0.1', () => {
  console.log('Pricing review API: http://127.0.0.1:3001');
  const vite = spawn('./node_modules/.bin/vite', ['--host', '127.0.0.1'], { stdio: 'inherit' });
  vite.on('exit', code => { api.close(); process.exitCode = code ?? 1; });
  const stop = () => { vite.kill('SIGTERM'); api.close(); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
});
