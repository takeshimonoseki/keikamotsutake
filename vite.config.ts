import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { campaignBuildExpired, cleanupExpiredCampaignHtml } from './src/lib/campaignExpiryBuild';

// Test override is only for verifying built output at the fixed expiry boundary.
const buildTime = process.env.CAMPAIGN_TEST_BUILD_AT ? Date.parse(process.env.CAMPAIGN_TEST_BUILD_AT) : Date.now();
if (!Number.isFinite(buildTime)) throw new Error('Invalid CAMPAIGN_TEST_BUILD_AT');
const expired = campaignBuildExpired(buildTime);
const output = fileURLToPath(new URL('./dist', import.meta.url));
const expiredHtmlFiles = ['index.html','request/index.html','driver/index.html','simulator/index.html','delivery/index.html','driver-entry/index.html','faq/index.html','sct/index.html'];

export default defineConfig({
  plugins: [react(), tailwindcss(), {
    name: 'year-end-expiry-static-cleanup',
    apply: 'build',
    closeBundle() {
      if (!expired) return;
      for (const file of expiredHtmlFiles) {
        const path = resolve(output, file);
        writeFileSync(path, cleanupExpiredCampaignHtml(readFileSync(path, 'utf8')));
      }
    }
  }],
  define: { 'import.meta.env.VITE_CAMPAIGN_BUILD_EXPIRED': JSON.stringify(expired ? '1' : '0') },
  appType: 'mpa',
  base: '/keikamotsutake/',
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        request: fileURLToPath(new URL('./request/index.html', import.meta.url)),
        driver: fileURLToPath(new URL('./driver/index.html', import.meta.url)),
        simulator: fileURLToPath(new URL('./simulator/index.html', import.meta.url)),
      },
    },
  },
});