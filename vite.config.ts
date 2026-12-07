import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, Plugin } from 'vite';
import { injectSeoIntoHtml } from './src/seo/seoConfig';

function devSeoHtmlPlugin(): Plugin {
  return {
    name: 'clean-architecture-seo-html',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const baseUrl = process.env.APP_URL || 'http://localhost:40001';
        return injectSeoIntoHtml(html, ctx.originalUrl || '/', baseUrl);
      },
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [devSeoHtmlPlugin(), react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      allowedHosts: ['.trycloudflare.com', 'localhost', '127.0.0.1'],
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('react-dom') || id.includes('/react/') || id.includes('/scheduler/')) {
              return 'vendor-react';
            }
            if (id.includes('motion') || id.includes('framer-motion') || id.includes('vaso')) {
              return 'vendor-motion';
            }
            if (id.includes('@radix-ui') || id.includes('radix-ui')) {
              return 'vendor-radix';
            }
            if (id.includes('lucide-react') || id.includes('@tabler/icons-react') || id.includes('react-icons')) {
              return 'vendor-icons';
            }
            if (id.includes('@tanstack')) {
              return 'vendor-tanstack';
            }
            if (id.includes('react-router')) {
              return 'vendor-router';
            }
            return undefined;
          },
        },
      },
    },
  };
});