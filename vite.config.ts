import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => {
  const isPortable = mode === 'portable';

  return {
    base: process.env.GITHUB_ACTIONS ? '/simulador-so-memoria-cpu/' : './',
    plugins: [
      react(),
      tailwindcss(),
      ...(isPortable ? [viteSingleFile()] : []),
    ],
    build: {
      target: 'esnext',
      outDir: isPortable ? 'dist-portable' : 'dist',
      emptyOutDir: true,
      ...(isPortable
        ? {
            assetsInlineLimit: 100_000_000,
            cssCodeSplit: false,
            rollupOptions: {
              output: {
                inlineDynamicImports: true,
              },
            },
          }
        : {}),
    },
  };
});
