import { invoiceReview } from './server/invoiceReview.mjs'
import { listings } from './src/features/marketplace/catalog'
import { investmentPortal } from './server/investments.mjs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { workspaceChat } from './server/chatPlugin.mjs'

export default defineConfig({ plugins: [react(), invoiceReview(), investmentPortal(listings), workspaceChat()] })
