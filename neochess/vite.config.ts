import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: process.env.BASE_PATH ?? '/',   // absoluto, para /puzzles/... achar os arquivos; no GitHub Pages é "/repo/"
  plugins: [react()],
  worker: { format: 'es' },
});
