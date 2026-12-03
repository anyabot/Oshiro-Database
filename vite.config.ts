import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Served on the custom domain https://oshiro.altterisk.cc/ (see public/CNAME).
// `npm run dev:local` (mode "local") serves the local data folder local/ in place of public/.
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: '/',
  publicDir: mode === 'local' ? 'local' : 'public',
}));
