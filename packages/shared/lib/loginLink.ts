export type LoginInput =
  | { kind: 'code'; token: string }
  | { kind: 'link'; tokenHash: string; type: LinkType }
  | { kind: 'session'; accessToken: string; refreshToken: string }
  | { kind: 'expired' }

const LINK_TYPES = ['magiclink', 'email', 'signup'] as const
type LinkType = (typeof LINK_TYPES)[number]

const param = (text: string, name: string) => text.match(new RegExp(`[?&#]${name}=([^&#\\s"<>]+)`))?.[1]

/** Wat iemand uit de inlogmail plakt: de link zelf (ook via een omweg van de mail-app) of een code. */
export function readPasted(input: string): LoginInput | null {
  const text = input.trim()
  if (/^\d[\d ]{4,12}\d$/.test(text)) return { kind: 'code', token: text.replaceAll(' ', '') }
  for (const form of [text.replaceAll('&amp;', '&'), unwrap(text)]) {
    const tokenHash = param(form, 'token') ?? param(form, 'token_hash')
    const type = LINK_TYPES.find((t) => t === param(form, 'type'))
    if (tokenHash && type) return { kind: 'link', tokenHash, type }
  }
  return null
}

function unwrap(text: string) {
  try {
    return decodeURIComponent(text)
  } catch {
    return ''
  }
}

/** Het adres waarmee de inloglink deze app opent: boodschappen://login#access_token=… */
export function readOpened(url: string): LoginInput | null {
  if (!/^[a-z]+:\/\/\/?login\b/.test(url)) return null
  const accessToken = param(url, 'access_token')
  const refreshToken = param(url, 'refresh_token')
  if (accessToken && refreshToken) return { kind: 'session', accessToken, refreshToken }
  return param(url, 'error') || param(url, 'error_code') ? { kind: 'expired' } : null
}
