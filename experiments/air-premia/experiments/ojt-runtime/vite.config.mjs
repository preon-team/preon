import { defineConfig } from 'vite';

export default defineConfig({
  root: 'public',
  base: './',
  publicDir: false,
  oxc: { jsx: { runtime: 'automatic' } },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rolldownOptions: {
      preserveEntrySignatures: 'exports-only',
      output: {
        entryFileNames: chunk => chunk.name === 'preonEmbed' ? 'assets/preon-embed.js' : 'assets/[name]-[hash].js',
      },
      input: {
        admin: 'public/index.html',
        mentor: 'public/mentor.html',
        authoring: 'public/authoring.html',
        learner: 'public/learner.html',
        preonEmbed: 'public/preon-embed.js',
      },
    },
  },
});
