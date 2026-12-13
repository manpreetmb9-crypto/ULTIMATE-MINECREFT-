import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

function inlineSingleFilePlugin() {
  return {
    name: 'inline-single-file',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options: unknown, bundle: Record<string, any>) {
      const htmlAsset = bundle['index.html'];
      if (!htmlAsset || typeof htmlAsset.source !== 'string') return;
      let html: string = htmlAsset.source;

      for (const [fileName, item] of Object.entries(bundle)) {
        if (item.type === 'asset' && fileName.endsWith('.css')) {
          const css = typeof item.source === 'string' ? item.source : String(item.source);
          const escName = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const re = new RegExp(`<link[^>]*href=["']\\.?/?${escName}["'][^>]*>`, 'i');
          if (re.test(html)) {
            html = html.replace(re, () => `<style>\n${css}\n</style>`);
            delete bundle[fileName];
          }
        } else if (item.type === 'chunk' && item.isEntry) {
          const escName = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const re = new RegExp(`<script[^>]*type=["']module["'][^>]*src=["']\\.?/?${escName}["'][^>]*><\\/script>`, 'i');
          if (re.test(html)) {
            const safeCode = item.code.replace(/<\/script>/gi, '<\\/script>');
            html = html.replace(re, () => `<script type="module">\n${safeCode}\n</script>`);
            delete bundle[fileName];
          }
        }
      }
      htmlAsset.source = html;
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      inlineSingleFilePlugin(),
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
