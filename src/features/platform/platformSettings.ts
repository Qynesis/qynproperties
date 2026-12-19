import { readLocal } from '../../shared/lib/storage'

export type OwnerSettings = { name: string; email: string; signups: boolean; publicListings: boolean; workspaceAi: boolean; updated: string }
const defaults: OwnerSettings = { name: 'Alex Morgan', email: 'app-owner@demo.qynesis.test', signups: true, publicListings: true, workspaceAi: true, updated: '' }
export const controls = [
  { key: 'signups', title: 'Organization signups', description: 'Allow creation of customer organizations in the platform demo.' },
  { key: 'publicListings', title: 'Public marketplace', description: 'Show the demo listings and public viewing flows.' },
  { key: 'workspaceAi', title: 'Workspace AI', description: 'Enable scripted answers in AI Workspace and Copilot.' },
] as const

function isOwnerSettings(value: unknown): value is OwnerSettings {
  if (!value || typeof value !== 'object') return false
  const settings = value as Record<string, unknown>
  return typeof settings.name === 'string' && settings.name.trim().length > 0 && typeof settings.email === 'string' &&
    typeof settings.updated === 'string' && (!settings.updated || Number.isFinite(Date.parse(settings.updated))) &&
    controls.every(({ key }) => typeof settings[key] === 'boolean')
}

export function readPlatformSettings() {
  return readLocal('platform-owner', defaults, isOwnerSettings)
}
