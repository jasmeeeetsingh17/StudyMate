import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
    plugins: [react(), tailwindcss()],
    server: {
        port: 3000,
        strictPort: true,
        proxy: { '/api': `http://localhost:${process.env.PORT || 4000}` },
    },
    test: {
        projects: [
            { test: { name: 'api', environment: 'node', include: ['server/**/*.test.js'] } },
            {
                extends: true,
                test: { name: 'web', environment: 'jsdom', include: ['src/**/*.test.{js,jsx}'], setupFiles: ['src/test-setup.js'] },
            },
        ],
    },
});
