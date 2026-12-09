import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { jsonDb } from './server/jsonDb.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), jsonDb({ file: 'server/db.json', seed: 'public/data.json' })],
})
