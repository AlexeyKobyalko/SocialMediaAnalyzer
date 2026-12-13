import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/setupTests.js',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'html'],
      include: [
        'src/utils/**/*.js',
        'src/components/ui/**/*.jsx',
        'src/components/features/**/*.jsx',
        'src/components/layout/**/*.jsx',
      ],
      exclude: ['src/**/*.test.{js,jsx}'],
    },
  },
});
