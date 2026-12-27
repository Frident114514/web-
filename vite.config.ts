import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { localCommunity } from './scripts/local'
export default defineConfig({
  plugins: [
    vue(),
    {
      name: 'community-emulator',
      configureServer: localCommunity,
      configurePreviewServer: localCommunity,
    },
  ],
  base: './',
})
