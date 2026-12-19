import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { workspaceChat } from './server/chatPlugin.mjs'

export default defineConfig({ plugins: [react(), workspaceChat()] })
