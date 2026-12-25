import { existsSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Optional local editing tools. They are not in the repository, and the site builds the same without them.
const tools = new URL('./admin/content.js', import.meta.url)

export default defineConfig(async () => ({
  plugins: [react(), existsSync(tools) && (await import(tools.href)).adminApi()],
}))
