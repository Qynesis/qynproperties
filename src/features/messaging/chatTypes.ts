export type ChatPerson = { id: string; name: string; role: string }
export type ChatChannel = {
  id: string
  kind: 'global' | 'room' | 'direct'
  name: string
  description: string
  visibility: 'workspace' | 'invite'
  members: string[]
  joined: boolean
  lastSequence: number
}

export type ChatMessage = {
  id: string
  sequence: number
  sender: ChatPerson
  body: string
  sentAt: string
  reply: { id: string; sender: string; body: string } | null
}

export type ChatDirectory = { people: ChatPerson[]; channels: ChatChannel[] }
export type MessagePage = { messages: ChatMessage[]; hasOlder: boolean }
