import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { jsonDb } from './server/jsonDb.ts'

/**
 * Configuração do Vite (https://vite.dev/config/).
 * O plugin `jsonDb` grava os dados da app diretamente em `public/data.json` durante `npm run dev`;
 * `server/data.original.json` guarda os dados de demonstração, para os repor.
 */
export default defineConfig({
  plugins: [react(), jsonDb({ file: 'public/data.json', original: 'server/data.original.json' })],
})
