import { readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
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

export default defineConfig({
  base: basePath(),
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
    exclude: ['tests/rules/**'],
    setupFiles: ['tests/setup.ts'],
  },
});
