import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative URLs let the build run from any sub-path (GitHub Pages, S3, ...).
  base: './',
  plugins: [react(), tailwindcss()],
  server: { port: 3000 },
  test: {
    include: ['src/**/*.test.ts'],
    // The default pool loads Vitest twice when a Windows terminal reports the drive as "d:" instead of "D:".
    pool: 'vmThreads',
  },
});
