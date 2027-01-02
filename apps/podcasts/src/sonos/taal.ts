/** De taal van een Sonos-speaker: korte berichten in XML over het eigen netwerk. Zonder netwerk, zodat het te testen is. */

export const veilig = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
export const open = (s: string) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&')

export const DIENST = {
  AVTransport: '/MediaRenderer/AVTransport/Control',
  ZoneGroupTopology: '/ZoneGroupTopology/Control',
  GroupRenderingControl: '/MediaRenderer/GroupRenderingControl/Control',
} as const
export type Dienst = keyof typeof DIENST

export const brief = (dienst: Dienst, doe: string, velden: Record<string, string | number>) =>
  `<?xml version="1.0" encoding="utf-8"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body><u:${doe} xmlns:u="urn:schemas-upnp-org:service:${dienst}:1">${Object.entries(velden)
    .map(([k, v]) => `<${k}>${veilig(String(v))}</${k}>`)
    .join('')}</u:${doe}></s:Body></s:Envelope>`

export function veld(xml: string, naam: string) {
  const m = xml.match(new RegExp(`<${naam}(?:\\s[^>]*)?>([\\s\\S]*?)</${naam}>`))
  return m ? open(m[1]!) : ''
}

/** Titel en hoes, zodat de Sonos-app ook laat zien wat er speelt. */
export const kaartje = (a: { url: string; titel: string; podcast: string; hoes: string }) =>
  `<DIDL-Lite xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:upnp="urn:schemas-upnp-org:metadata-1-0/upnp/" xmlns="urn:schemas-upnp-org:metadata-1-0/DIDL-Lite/"><item id="-1" parentID="-1" restricted="true"><res protocolInfo="http-get:*:audio/mpeg:*">${veilig(a.url)}</res><dc:title>${veilig(a.titel)}</dc:title><dc:creator>${veilig(a.podcast)}</dc:creator>${a.hoes ? `<upnp:albumArtURI>${veilig(a.hoes)}</upnp:albumArtURI>` : ''}<upnp:class>object.item.audioItem.musicTrack</upnp:class></item></DIDL-Lite>`

export interface Kamer {
  id: string
  naam: string
  adres: string
}
export interface Groep {
  /** De speaker die de groep leidt; daar gaat alles heen. */
  baas: Kamer
  kamers: Kamer[]
}

/** Leest welke speakers er zijn en welke samen spelen. */
export function leesGroepen(antwoord: string): Groep[] {
  const xml = veld(antwoord, 'ZoneGroupState') || antwoord
  const uit: Groep[] = []
  for (const g of xml.match(/<ZoneGroup\s[\s\S]*?<\/ZoneGroup>/g) ?? []) {
    const baasId = g.match(/Coordinator="([^"]+)"/)?.[1]
    const kamers: (Kamer & { weg: boolean })[] = []
    for (const m of g.match(/<ZoneGroupMember\s[^>]*>/g) ?? []) {
      const k = (naam: string) => open(m.match(new RegExp(`\\s${naam}="([^"]*)"`))?.[1] ?? '')
      const adres = k('Location').match(/^http:\/\/([^/]+)/)?.[1]
      // Een subwoofer of de tweede helft van een stereopaar is onzichtbaar
      if (adres) kamers.push({ id: k('UUID'), naam: k('ZoneName'), adres, weg: k('Invisible') === '1' })
    }
    const baas = kamers.find((k) => k.id === baasId)
    const zichtbaar = kamers.filter((k) => !k.weg)
    if (!baas || !zichtbaar.length) continue
    const kaal = ({ id, naam, adres }: Kamer) => ({ id, naam, adres })
    uit.push({ baas: kaal(baas), kamers: zichtbaar.map(kaal).sort((a, b) => Number(b.id === baasId) - Number(a.id === baasId) || a.naam.localeCompare(b.naam)) })
  }
  return uit.sort((a, b) => a.baas.naam.localeCompare(b.baas.naam))
}

const en = (namen: string[]) => (namen.length > 1 ? `${namen.slice(0, -1).join(', ')} en ${namen.at(-1)}` : (namen[0] ?? ''))
export const naamVan = (g: Groep) => en([...new Set(g.kamers.map((k) => k.naam))])

export const alsTijd = (sec: number) => {
  const s = Math.max(0, Math.round(sec))
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n, i) => (i ? String(n).padStart(2, '0') : String(n))).join(':')
}
export const vanTijd = (t: string) => (/^\d+:\d\d:\d\d/.test(t) ? t.split(':').reduce((som, d) => som * 60 + Number(d), 0) : 0)
