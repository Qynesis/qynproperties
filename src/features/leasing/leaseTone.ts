import type { Tone } from '../design/data'

export const leaseTone = (s: string): Tone => s === 'Active' ? 'green' : s === 'Ended' ? 'neutral' : s === 'Ending' || s === 'Expiring' ? 'red' : s === 'Draft' ? 'blue' : 'amber'
