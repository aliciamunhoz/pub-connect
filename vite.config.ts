import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { jsonDb } from './server/jsonDb.ts'

/**
 * Configuração do Vite (https://vite.dev/config/).
 * O plugin `jsonDb` grava os dados da app em `server/db.json` durante `npm run dev`, a partir do seed `public/data.json`.
 */
export default defineConfig({
  plugins: [react(), jsonDb({ file: 'server/db.json', seed: 'public/data.json' })],
})
