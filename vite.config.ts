import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { languageInitScript } from '@altterisk/game-hub';
import { LANG_CONFIG } from './src/i18n';

// before the first paint: a reader who chose Japanese, or whose browser prefers it, moves to /ja/ (never crawlers)
const languageInit = () => ({
  name: 'language-init',
  transformIndexHtml: () => [{ tag: 'script', children: languageInitScript(LANG_CONFIG), injectTo: 'head' as const }],
});

// Served on the custom domain https://oshiro.altterisk.cc/ (see public/CNAME).
// `npm run dev:local` (mode "local") serves the local data folder local/ in place of public/.
export default defineConfig(({ mode }) => ({
  plugins: [react(), languageInit()],
  base: '/',
  publicDir: mode === 'local' ? 'local' : 'public',
}));
