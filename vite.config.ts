import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
// base relativa: funciona em qualquer endereço, inclusive usuario.github.io/repositorio/
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'es2022', assetsInlineLimit: 0 },
  test: { include: ['testes/**/*.test.ts'], testTimeout: 60000 },
});
