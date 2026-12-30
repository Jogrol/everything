import { describe, expect, it } from 'vitest'
import { readOpened, readPasted } from '../packages/shared/lib/loginLink'

const link = 'https://abc.supabase.co/auth/v1/verify?token=1f2e3d&type=magiclink&redirect_to=recepten://login'
const parsed = { kind: 'link', tokenHash: '1f2e3d', type: 'magiclink' }

describe('inloggen met de mail', () => {
  it('leest de link, ook zoals mail-apps hem doorgeven', () => {
    expect(readPasted(` ${link}\n`)).toEqual(parsed)
    expect(readPasted(link.replaceAll('&', '&amp;'))).toEqual(parsed)
    expect(readPasted(`https://www.google.com/url?q=${encodeURIComponent(link)}&source=gmail`)).toEqual(parsed)
  })
  it('leest een code', () => {
    expect(readPasted('123 456')).toEqual({ kind: 'code', token: '123456' })
  })
  it('weigert al het andere', () => {
    expect(readPasted('melk')).toBeNull()
    expect(readPasted('https://voorbeeld.nl/?token=x&type=recovery')).toBeNull()
    expect(readPasted('100%')).toBeNull()
  })
  it('leest het adres waarmee de link de app opent', () => {
    expect(readOpened('recepten://login#access_token=a.b.c&expires_in=3600&refresh_token=r&type=magiclink')).toEqual({ kind: 'session', accessToken: 'a.b.c', refreshToken: 'r' })
    expect(readOpened('recepten://login#error=access_denied&error_code=otp_expired')).toEqual({ kind: 'expired' })
    expect(readOpened('recepten:///alle?zoek=1')).toBeNull()
  })
})
