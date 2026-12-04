import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
const fake = fileURLToPath(new URL('./firebase.mjs', import.meta.url));
const server = await createServer({
  configFile: false, root, plugins: [react(), tailwindcss()],
  resolve: { alias: [{ find: /^firebase\/firestore$/, replacement: fake }, { find: /^\.\/firebase$/, replacement: fake }] },
  optimizeDeps: { entries: ['scripts/arcade-tests/browser.html'] },
  server: { host: '127.0.0.1', port: 4174 },
});
await server.listen();
console.log('Isolated Arcade QA: http://127.0.0.1:4174/scripts/arcade-tests/browser.html');
