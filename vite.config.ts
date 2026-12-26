import { readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

/** GitHub Pages serves a project from /repository-name/, and user.github.io repositories from /. */
function basePath(): string {
  const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? '').split('/');
  if (owner && repo) {
    return repo.toLowerCase() === `${owner.toLowerCase()}.github.io` ? '/' : `/${repo}/`;
  }
  const { name } = JSON.parse(readFileSync('package.json', 'utf8')) as { name: string };
  return `/${name}/`;
}

const base = basePath();

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // Ask before updating, so that nothing reloads while someone is typing.
      registerType: 'prompt',
      manifest: {
        id: base,
        start_url: base,
        scope: base,
        name: 'Daily Question',
        short_name: 'Daily Question',
        description: 'One question a day, for two people.',
        lang: 'en-GB',
        display: 'standalone',
        background_color: '#f9eef0',
        theme_color: '#f9eef0',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{html,js,css,svg,png}'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    // Most of this is Firebase. It is downloaded once and then kept on the device.
    chunkSizeWarningLimit: 1200,
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
    exclude: ['tests/rules/**'],
    setupFiles: ['tests/setup.ts'],
  },
});
