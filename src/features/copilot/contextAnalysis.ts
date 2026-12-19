import type { Screen } from '../../app/navigation'
import { formatAmount, invoiceBalance, loadRecords, rowCurrency, rowStatus } from '../records/recordData'
import { workflows } from '../records/workspaceCatalog'
import type { Account } from '../session/accounts'
import type { SectionDetails } from './sectionContext'

export type Analysis = { summary: string; items: string[]; sources: string[]; recordIds: string[] }

const stopWords = new Set('what which who why how show list any the of are is do does this that from about with have has need needs to for and by me in on a an we our still should can be tell more them those please only quickly now next steps action actions first one item record records'.split(' '))

const words = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}-]+/gu)?.filter((word) => !stopWords.has(word)) ?? []
const blank = (summary: string): Analysis => ({ summary, items: [], sources: [], recordIds: [] })

function conversationAnalysis(question: string, snapshot: string, entries: NonNullable<SectionDetails['conversation']>): Analysis {
  if (!entries.length) return blank('There are no loaded messages in this conversation yet.')
  const actionQuery = /action|follow.up|next step|to.do|deadline/i.test(question)
  const tokens = words(question)
  const overview = /summar|overview|recent|discuss/i.test(question)
  const matches = entries.filter((entry) => {
    if (actionQuery) return /\b(please|need|must|will|due|assign|follow up|by tomorrow|action)\b/i.test(entry.body)
    if (overview) return true
    const text = (entry.sender + ' ' + entry.body).toLowerCase()
    return tokens.some((word) => text.includes(word))
  }).slice(-6)
  return {
    summary: actionQuery ? 'These recent messages may contain requests or commitments. Confirm owners and dates in the conversation.'
      : matches.length ? 'Recent messages in this conversation, grouped by the evidence available.' : 'No loaded messages match that question. Try a sender name or a keyword.',
    items: matches.map((entry) => entry.sender + ' · ' + entry.body.slice(0, 360) + (entry.body.length > 360 ? '…' : '')),
    sources: matches.length ? [snapshot, ...new Set(matches.map((entry) => entry.sender + ' · ' + entry.sentAt.slice(0, 10)))] : [],
    recordIds: [],
  }
}

export function analyzeContext(screen: Screen, account: Account, question: string, snapshot: string, details?: SectionDetails, previous?: { question: string; recordIds: string[] }): Analysis {
  if (details?.conversation) return conversationAnalysis(question, snapshot, details.conversation)
  if (snapshot && ((screen.key === 'reports' && /current report|preview|view/i.test(question)) || (screen.key === 'messages' && /outbox|handoff|whatsapp|sms/i.test(question)))) return { ...blank(snapshot), sources: [screen.title + ' · Current view'] }
  const flow = workflows[screen.key]
  if (!flow) return snapshot ? { ...blank(snapshot), sources: [screen.title + ' · Current view'] } : blank('Open a section with records or a conversation to analyze its current context.')
  const visible = details?.recordIds ? new Set(details.recordIds) : null
  const rows = loadRecords(screen.key).filter((row) => (!visible || visible.has(row.id)) && (account.id !== 'technician' || screen.key !== 'maintenance' || row.value === account.name))
  const today = new Date().toLocaleDateString('sv-SE')
  const context = rows.map((row) => ({ row, state: rowStatus(screen.key, row, today), fields: row.fields ?? {} }))
  const scope = visible ? ' in the current filtered view' : ' in ' + screen.title
  if (!context.length) return blank('There are no matching records' + scope + '.')
  const followUp = /\b(it|they|them|those|these|that one|first|second|third)\b|^and\b|^how many\??$/i.test(question)
  const itemIndex = /\bfirst\b/i.test(question) ? 0 : /\bsecond\b/i.test(question) ? 1 : /\bthird\b/i.test(question) ? 2 : null
  const target = followUp && previous?.recordIds.length ? new Set(itemIndex === null ? previous.recordIds : previous.recordIds.slice(itemIndex, itemIndex + 1)) : null
  const candidates = target ? context.filter(({ row }) => target.has(row.id)) : context
  if (!candidates.length) return blank('The records from the previous answer are outside the current view.')

  const attention = /analy[sz]|risk|needs? attention|follow.up|gaps|missing|next step|reconcil|awaiting delivery|what (can|should).*do/i.test(question)
  const totals = /outstanding|\bamounts?\b|balances?|\btotal\b/i.test(question)
  const overview = /summar|overview|pipeline|library|by status|inventory/i.test(question)
  const count = /how many|\bcount\b/i.test(question)
  const tokens = words(question)
  let phrase = ' ' + question.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' '
  const statuses = [...new Set(candidates.map((entry) => entry.state))].sort((a, b) => b.length - a.length).filter((state) => {
    const match = ' ' + state.toLowerCase() + ' '
    if (!phrase.includes(match)) return false
    phrase = phrase.replaceAll(match, ' ')
    return true
  })
  const explicit = candidates.filter(({ row }) => [row.name, row.name.split(' · ')[0] ?? '', row.detail].some((term) => term.length > 2 && question.toLowerCase().includes(term.toLowerCase())))
  const ranked = candidates.map((entry) => ({ ...entry, score: tokens.filter((word) => [entry.row.name, entry.row.detail, entry.state, ...Object.values(entry.fields)].join(' ').toLowerCase().includes(word)).length }))
  const rankedMatches = ranked.filter((entry) => entry.score > 0).sort((a, b) => b.score - a.score)
  let selected = candidates
  if (explicit.length) selected = explicit
  if (statuses.length) selected = selected.filter(({ state, row }) => statuses.includes(state) || statuses.includes(row.status))
  else if (/urgent|emergency|high priority/i.test(question)) selected = selected.filter(({ fields, state }) => ['High', 'Emergency', 'Critical'].includes(fields.priority ?? '') && state !== 'Completed')
  else if (/unpaid/i.test(question)) selected = selected.filter(({ state }) => ['Due', 'Overdue', 'Partially paid', 'Approved', 'Pending approval'].includes(state))
  else if (/upcoming/i.test(question)) selected = selected.filter(({ fields, state }) => ['Scheduled', 'Confirmed'].includes(state) && (!fields.date || fields.date >= today))
  else if (attention && !target && !explicit.length) selected = selected.filter(({ state }) => flow.attention.includes(state))
  else if (!target && !overview && !totals && !count && !explicit.length) selected = rankedMatches

  if (totals && screen.key === 'invoicing') {
    const outstanding = selected.filter(({ row }) => ['Due', 'Overdue', 'Partially paid'].includes(row.status))
    const amounts = new Map<string, number>()
    let unknown = 0
    outstanding.forEach(({ row }) => {
      const amount = invoiceBalance(row)
      if (amount === null) unknown++
      else {
        const currency = rowCurrency(row)
        amounts.set(currency, (amounts.get(currency) ?? 0) + amount)
      }
    })
    return {
      summary: outstanding.length + ' outstanding issued invoices' + scope + '. Partial payments are included in the balance calculation.',
      items: [...[...amounts].map(([currency, amount]) => formatAmount(amount, currency)), ...(unknown ? [unknown + ' invoice(s) had no usable amount.'] : [])],
      sources: outstanding.slice(0, 8).map(({ row }) => row.name), recordIds: outstanding.map(({ row }) => row.id),
    }
  }
  if (!selected.length) return blank('No records match that request' + scope + '. Try a record reference, status, or one of the suggested questions.')
  const counts = [...new Set(selected.map(({ state }) => state))].map((state) => state + ' ' + selected.filter((entry) => entry.state === state).length)
  if ((overview || count) && !attention) return {
    summary: selected.length + ' record(s)' + scope + '.', items: counts, sources: selected.slice(0, 8).map(({ row }) => row.name), recordIds: selected.map(({ row }) => row.id),
  }
  if (attention && !target && !explicit.length) selected = [...selected].sort((a, b) => {
    const priority = (value?: string) => ['Emergency', 'Critical'].includes(value ?? '') ? 0 : value === 'High' ? 1 : 2
    return priority(a.fields.priority) - priority(b.fields.priority) || (a.fields.dueDate || '9999').localeCompare(b.fields.dueDate || '9999')
  })
  const displayed = selected.slice(0, 8)
  return {
    summary: selected.length + (attention ? ' record(s) to review' : ' matching record(s)') + scope + '.',
    items: displayed.map(({ row, state, fields }) => {
      const next = flow.moves[state]?.[0]
      const missing = next ? flow.fields.filter((field) => next.requires?.includes(field.key) && !fields[field.key]).map((field) => field.label) : []
      return [row.name, state, row.detail, row.value, fields.priority, fields.dueDate && 'Due ' + fields.dueDate,
        (attention || target) && next ? next.label + (missing.length ? ' after adding ' + missing.join(', ') : '') : '',
      ].filter(Boolean).join(' · ')
    }),
    sources: displayed.map(({ row }) => row.name),
    recordIds: displayed.map(({ row }) => row.id),
  }
}
