import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const pacote = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')) as {
  version: string;
};

// Informações do build, mostradas na página Sobre para conferir se a publicação atualizou.
const commit = (process.env.GITHUB_SHA ?? '').slice(0, 7) || 'local';

export default defineConfig({
  // O site é publicado em https://<usuario>.github.io/giip-slim/
  base: '/giip-slim/',
  plugins: [react()],
  define: {
    __VERSAO_APP__: JSON.stringify(pacote.version),
    __DATA_BUILD__: JSON.stringify(new Date().toISOString()),
    __COMMIT_BUILD__: JSON.stringify(commit),
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
