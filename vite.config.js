import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

// Yayınlanan site sadece at anatomisi (at.html). Dönen küp (index.html) yerelde
// `npm run dev` ile açılabilir ama yayına dahil edilmez.
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        at: fileURLToPath(new URL('./at.html', import.meta.url)),
      },
    },
  },
})
