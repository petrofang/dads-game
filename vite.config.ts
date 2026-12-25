import { defineConfig } from 'vite';

const isGitHubActions = process.env.GITHUB_ACTIONS === 'true';
const repoName = process.env.GITHUB_REPOSITORY?.split('/')[1] ?? '';

export default defineConfig({
  base: isGitHubActions && repoName ? `/${repoName}/` : '/',
  server: { port: 5173 }
});
