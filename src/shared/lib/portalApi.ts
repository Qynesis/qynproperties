// The marketplace and investor portal share a session, independent of ERP roles.
export const sessionKey = 'invest.session'

export async function portalRequest(body: Record<string, unknown>): Promise<Response> {
  const token = sessionStorage.getItem(sessionKey) ?? ''
  const response = await fetch('/api/investments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    const details = await response.json().catch(() => null)
    throw new Error(details?.error || 'Portal request failed (' + response.status + ')')
  }
  return response
}
