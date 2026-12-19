import { randomUUID } from 'node:crypto'
import { readFile, rename, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { accounts } from '../src/features/session/accounts.ts'
import { askConnectedModel, connectedModel } from './contextAi.mjs'

const people = accounts.filter((account) => account.area === 'workspace')
  .map(({ id, name, role }) => ({ id, name, role }))
const directory = new Map(people.map((person) => [person.id, person]))
const global = { id: 'global', kind: 'global', name: 'Global', description: 'Company-wide announcements and conversations.', visibility: 'workspace', members: [] }

class RequestError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function cleanText(value, max) {
  const clean = typeof value === 'string' ? value.trim() : ''
  if (!clean || clean.length > max) throw new RequestError(400, 'Enter text between 1 and ' + max + ' characters.')
  return clean
}

async function jsonBody(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')) throw new RequestError(415, 'Use application/json.')
  let raw = ''
  req.setEncoding('utf8')
  for await (const chunk of req) {
    raw += chunk
    if (raw.length > 16_384) throw new RequestError(413, 'Request is too large.')
  }
  try {
    const data = JSON.parse(raw)
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error()
    return data
  } catch {
    throw new RequestError(400, 'Invalid request body.')
  }
}

function openStore(path) {
  let writes = Promise.resolve()

  async function load() {
    try {
      return JSON.parse(await readFile(path, 'utf8'))
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
      return { sequence: 0, channels: [global], messages: [] }
    }
  }

  return {
    async read() {
      await writes
      return load()
    },
    mutate(change) {
      const operation = writes.then(async () => {
        const state = await load()
        const result = change(state)
        const temporary = path + '.' + process.pid + '.tmp.local'
        await writeFile(temporary, JSON.stringify(state), { mode: 0o600 })
        await rename(temporary, path)
        return result
      })
      writes = operation.catch(() => {})
      return operation
    },
  }
}

function isMember(channel, actor) {
  return channel.kind === 'global' || channel.members.includes(actor.id)
}

function mayDiscover(channel, actor) {
  return channel.visibility === 'workspace' || isMember(channel, actor)
}

function channelDto(channel, actor, state) {
  const joined = isMember(channel, actor)
  const peer = channel.kind === 'direct' ? directory.get(channel.members.find((id) => id !== actor.id)) : null
  const result = {
    id: channel.id, kind: channel.kind, name: peer?.name ?? channel.name, description: peer?.role ?? channel.description,
    visibility: channel.visibility, members: joined ? channel.members : [], joined,
    lastSequence: joined ? state.messages.findLast((message) => message.channel === channel.id)?.sequence ?? 0 : 0,
  }
  return result
}

function messageDto(message, state) {
  const target = message.replyTo && state.messages.find((row) => row.channel === message.channel && row.id === message.replyTo)
  return {
    id: message.id, sequence: message.sequence, body: message.body, sentAt: message.sentAt, sender: directory.get(message.sender),
    reply: target ? { id: target.id, sender: directory.get(target.sender).name, body: target.body } : null,
  }
}

function createChannel(data, actor, state) {
  if (data.kind === 'direct') {
    const peer = directory.get(data.recipient)
    if (!peer || peer.id === actor.id) throw new RequestError(400, 'Select another workspace member.')
    const members = [actor.id, peer.id].sort()
    const id = 'direct-' + members.join('--')
    const existing = state.channels.find((channel) => channel.id === id)
    if (existing) return channelDto(existing, actor, state)
    const channel = { id, kind: 'direct', name: '', description: '', visibility: 'invite', members }
    state.channels.push(channel)
    return channelDto(channel, actor, state)
  }
  if (data.kind !== 'room') throw new RequestError(400, 'Choose room or direct.')
  const name = cleanText(data.name, 64)
  const description = typeof data.description === 'string' ? data.description.trim().slice(0, 180) : ''
  if (!['workspace', 'invite'].includes(data.visibility)) throw new RequestError(400, 'Choose room visibility.')
  if (!Array.isArray(data.members) || data.members.some((id) => !directory.has(id))) throw new RequestError(400, 'Choose workspace members.')
  const members = [...new Set([actor.id, ...data.members])]
  const channel = { id: randomUUID(), kind: 'room', name, description, visibility: data.visibility, members }
  state.channels.push(channel)
  return channelDto(channel, actor, state)
}

function findChannel(state, id, actor) {
  const channel = state.channels.find((item) => item.id === id)
  if (!channel || !mayDiscover(channel, actor)) throw new RequestError(404, 'Conversation unavailable.')
  return channel
}

function requireMember(channel, actor) {
  if (!isMember(channel, actor)) throw new RequestError(403, 'Join this room to read or post messages.')
}

function sendMessage(data, actor, channel, state) {
  const body = cleanText(data.body, 4000)
  if (typeof data.clientId !== 'string' || !/^[\da-f-]{36}$/i.test(data.clientId)) throw new RequestError(400, 'A valid message request ID is required.')
  const existing = state.messages.find((row) => row.channel === channel.id && row.sender === actor.id && row.clientId === data.clientId)
  if (existing) {
    if (existing.body !== body || existing.replyTo !== (data.replyTo ?? null)) throw new RequestError(409, 'This send ID has already been used.')
    return messageDto(existing, state)
  }
  const replyTo = data.replyTo ?? null
  if (replyTo !== null && !state.messages.some((row) => row.channel === channel.id && row.id === replyTo)) throw new RequestError(400, 'Reply to a message in this conversation.')
  const message = { id: randomUUID(), clientId: data.clientId, channel: channel.id, sender: actor.id, body, sentAt: new Date().toISOString(), sequence: ++state.sequence, replyTo }
  state.messages.push(message)
  return messageDto(message, state)
}

export function workspaceChat() {
  let store

  async function request(req, url) {
    const actor = directory.get(req.headers['x-qynesis-demo-account'])
    if (!actor) throw new RequestError(403, 'Choose a workspace demo account.')
    if (req.method === 'POST' && req.headers['sec-fetch-site'] === 'cross-site') throw new RequestError(403, 'Open chat from the workspace.')
    const path = url.pathname
    if (path === '/api/assistant') {
      const model = connectedModel()
      if (req.method === 'GET') return { connected: Boolean(model) }
      if (req.method !== 'POST') throw new RequestError(405, 'Unsupported assistant operation.')
      if (!model) throw new RequestError(503, 'The connected model is unavailable.')
      const data = await jsonBody(req)
      const question = cleanText(data.question, 1500)
      const context = cleanText(data.context, 10_000)
      const history = typeof data.history === 'string' ? data.history.slice(0, 3000) : ''
      try {
        return { answer: await askConnectedModel({ model, question, context, history }) }
      } catch {
        throw new RequestError(502, 'The connected model could not answer. Local analysis is still available.')
      }
    }
    if (path === '/api/chat' && req.method === 'GET') {
      const state = await store.read()
      return { people, channels: state.channels.filter((channel) => mayDiscover(channel, actor)).map((channel) => channelDto(channel, actor, state)) }
    }
    if (path === '/api/chat/channels' && req.method === 'POST') {
      const data = await jsonBody(req)
      return store.mutate((state) => createChannel(data, actor, state))
    }
    const route = /^\/api\/chat\/channels\/([\w-]+)\/(messages|join)$/.exec(path)
    if (!route) throw new RequestError(404, 'Chat endpoint not found.')
    const [, id, action] = route
    if (req.method === 'POST' && action === 'join') return store.mutate((state) => {
      const channel = findChannel(state, id, actor)
      if (channel.kind !== 'room' || channel.visibility !== 'workspace') throw new RequestError(403, 'This room is invite-only.')
      if (!isMember(channel, actor)) channel.members.push(actor.id)
      return channelDto(channel, actor, state)
    })
    if (action === 'messages' && req.method === 'GET') {
      const state = await store.read()
      requireMember(findChannel(state, id, actor), actor)
      const before = Number(url.searchParams.get('before') ?? Number.MAX_SAFE_INTEGER)
      if (!Number.isSafeInteger(before) || before < 1) throw new RequestError(400, 'Invalid message cursor.')
      const rows = state.messages.filter((message) => message.channel === id && message.sequence < before)
      return { messages: rows.slice(-60).map((message) => messageDto(message, state)), hasOlder: rows.length > 60 }
    }
    if (action === 'messages' && req.method === 'POST') {
      const data = await jsonBody(req)
      return store.mutate((state) => {
        const channel = findChannel(state, id, actor)
        requireMember(channel, actor)
        return sendMessage(data, actor, channel, state)
      })
    }
    throw new RequestError(405, 'Unsupported chat operation.')
  }

  function attach(server) {
    server.middlewares.use((req, res, next) => {
      const url = new URL(req.url ?? '/', 'http://localhost')
      if (url.pathname !== '/api/assistant' && url.pathname !== '/api/chat' && !url.pathname.startsWith('/api/chat/')) return next()
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      request(req, url).then((data) => {
        res.statusCode = 200
        res.end(JSON.stringify(data))
      }).catch((error) => {
        res.statusCode = error instanceof RequestError ? error.status : 500
        if (res.statusCode === 500) server.config.logger.error(error.message)
        res.end(JSON.stringify({ error: res.statusCode === 500 ? 'Chat storage is temporarily unavailable.' : error.message }))
      })
    })
  }

  return {
    name: 'qynesis-workspace-chat',
    configResolved(config) {
      store = openStore(process.env.QYNESIS_CHAT_STORE || resolve(config.root, '.qynesis-chat.local'))
    },
    configureServer: attach,
    configurePreviewServer: attach,
  }
}
