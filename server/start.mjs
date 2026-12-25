import { createHttpServer } from './http.mjs';
import { fileURLToPath } from 'node:url';

const apiOnly = process.argv.includes('--api-only');
const port = Number(process.env.PORT ?? (apiOnly ? 3001 : 4173));
const server = createHttpServer({ staticDir: apiOnly ? null : fileURLToPath(new URL('../dist', import.meta.url)) });
server.listen(port, '127.0.0.1', () => console.log(`Pricing review ${apiOnly ? 'API' : 'demo'}: http://127.0.0.1:${port}`));
