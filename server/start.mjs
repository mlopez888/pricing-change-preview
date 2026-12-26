import { createHttpServer } from './http.mjs';
import { fileURLToPath } from 'node:url';
import { ReviewStore } from './reviews.mjs';
import { stripeConfig } from './stripeConfig.mjs';

const apiOnly = process.argv.includes('--api-only');
const port = Number(process.env.PORT ?? (apiOnly ? 3001 : 4173));
const store = new ReviewStore(process.env.REVIEW_DB_PATH ?? '.data/reviews.sqlite');
const server = createHttpServer({ staticDir: apiOnly ? null : fileURLToPath(new URL('../dist', import.meta.url)), store, stripe: stripeConfig() });
server.listen(port, '127.0.0.1', () => console.log(`Pricing review ${apiOnly ? 'API' : 'demo'}: http://127.0.0.1:${port}`));
server.on('close', () => store.close());
