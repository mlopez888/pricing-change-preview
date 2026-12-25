import { spawn } from 'node:child_process';
import { createHttpServer } from '../server/http.mjs';
import { ReviewStore } from '../server/reviews.mjs';
import { stripeConfig } from '../server/stripeConfig.mjs';

const store = new ReviewStore(process.env.REVIEW_DB_PATH ?? '.data/reviews.sqlite');
const api = createHttpServer({ store, stripe: stripeConfig() });
api.on('close', () => store.close());
api.listen(3001, '127.0.0.1', () => {
  console.log('Pricing review API: http://127.0.0.1:3001');
  const vite = spawn('./node_modules/.bin/vite', ['--host', '127.0.0.1'], { stdio: 'inherit' });
  vite.on('exit', code => { api.close(); process.exitCode = code ?? 1; });
  const stop = () => { vite.kill('SIGTERM'); api.close(); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
});
