import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { jsonDb } from './server/jsonDb.ts'

/**
 * Configuração do Vite (https://vite.dev/config/).
 * O plugin `jsonDb` lê e grava os dados da app em `public/data.json` (a única base de dados) durante `npm run dev`.
 */
export default defineConfig({
  plugins: [react(), jsonDb({ file: 'public/data.json' })],
})
