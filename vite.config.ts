// Settings for the dev server, the build, and the tests.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths so the built game works from a subfolder, including GitHub Pages.
  base: './',
  build: {
    target: 'es2022',
    sourcemap: true,
  },
  worker: {
    format: 'es',
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.ts'],
    // Node 24 on this machine kills worker processes with an access violation.
    // One thread, in the main test process, avoids that pool.
    pool: 'threads',
    fileParallelism: false,
    poolOptions: {
      threads: {
        singleThread: true,
        isolate: false,
      },
    },
  },
});
