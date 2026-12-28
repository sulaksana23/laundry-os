import inertia from '@inertiajs/vite';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import { defineConfig, lazyPlugins } from 'vite-plus';

export default defineConfig({
    plugins: lazyPlugins(() => [
        laravel({
            input: 'resources/js/app.tsx',
            refresh: ['resources/views/**'],
            detectTls: false,
        }),
        inertia(),
        react(),
        tailwindcss(),
    ]),
    fmt: {
        tabWidth: 4,
        singleQuote: true,
        printWidth: 120,
        ignorePatterns: ['*.md', '*.json', '*.yml', 'docs/**', 'resources/views/**'],
    },
    server: {
        host: 'localhost',
        port: 5172,
        strictPort: true,
        watch: { ignored: ['**/storage/**', '**/target/**'] },
    },
});
