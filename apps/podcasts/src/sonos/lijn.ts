import * as Network from 'expo-network'
import { sonos } from '../opslag'
import { vraag } from '../net'
import { alsTijd, brief, DIENST, kaartje, leesGroepen, vanTijd, veld, type Dienst, type Groep, type Kamer } from './taal'

/** Praat rechtstreeks met de Sonos-speakers op het eigen wifi. Werkt alleen als in de Sonos-app UPnP aan staat. */

async function zeg(adres: string, dienst: Dienst, doe: string, velden: Record<string, string | number> = {}, wacht = 6000) {
  const r = await vraag(`http://${adres}${DIENST[dienst]}`, {
    method: 'POST',
    wacht,
    kop: { 'Content-Type': 'text/xml; charset="utf-8"', SOAPACTION: `"urn:schemas-upnp-org:service:${dienst}:1#${doe}"` },
    body: brief(dienst, doe, velden),
  })
  if (r.status !== 200) throw new Error(`sonos ${doe} gaf ${r.status} ${veld(r.tekst, 'errorCode')}`.trim())
  return r.tekst
}
const speler = (adres: string, doe: string, velden: Record<string, string | number> = {}) => zeg(adres, 'AVTransport', doe, { InstanceID: 0, ...velden })

const groepenVan = async (adres: string, wacht?: number) => leesGroepen(await zeg(adres, 'ZoneGroupTopology', 'GetZoneGroupState', {}, wacht))

/** Vraagt elk adres op het eigen netwerk of daar een Sonos staat. */
async function zoekRond(): Promise<Groep[]> {
  const ik = await Network.getIpAddressAsync()
  const deel = ik.split('.')
  if (!/^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(ik)) return []
  const over = Array.from({ length: 254 }, (_, i) => `${deel.slice(0, 3).join('.')}.${i + 1}:1400`).filter((a) => a !== `${ik}:1400`)
  return new Promise((klaar) => {
    let bezig = 0
    let gevonden = false
    const meer = () => {
      if (gevonden) return
      if (!over.length && !bezig) return klaar([])
      while (bezig < 40 && over.length) {
        const adres = over.shift()!
        bezig++
        groepenVan(adres, 1500)
          .then((g) => {
            if (gevonden || !g.length) return
            gevonden = true
            sonos.set((n) => ({ ...n, adres }))
            klaar(g)
          })
          .catch(() => {})
          .finally(() => {
            bezig--
            meer()
          })
      }
    }
    meer()
  })
}

/** De speakers in huis. Eerst het adres van de vorige keer, anders het hele netwerk langs. */
export async function zoekGroepen(): Promise<Groep[]> {
  const bekend = sonos.get().adres
  if (bekend) {
    const g = await groepenVan(bekend, 2500).catch(() => [])
    if (g.length) return g
  }
  return zoekRond()
}

export interface Stuk {
  url: string
  titel: string
  podcast: string
  hoes: string
}
export const sonosSpeler = {
  async zet(baas: string, a: Stuk, plek: number, speel: boolean) {
    await speler(baas, 'SetAVTransportURI', { CurrentURI: a.url, CurrentURIMetaData: kaartje(a) })
    if (speel) await speler(baas, 'Play', { Speed: 1 })
    if (plek > 1) {
      // Spoelen lukt pas als de speaker het bestand heeft geopend
      for (let i = 0; ; i++) {
        try {
          await speler(baas, 'Seek', { Unit: 'REL_TIME', Target: alsTijd(plek) })
          break
        } catch (e) {
          if (i === 5) throw e
          await new Promise((r) => setTimeout(r, 500))
        }
      }
    }
  },
  hierna: (baas: string, a: Stuk | null) => speler(baas, 'SetNextAVTransportURI', { NextURI: a?.url ?? '', NextURIMetaData: a ? kaartje(a) : '' }),
  speel: (baas: string) => speler(baas, 'Play', { Speed: 1 }),
  pauze: (baas: string) => speler(baas, 'Pause'),
  ga: (baas: string, plek: number) => speler(baas, 'Seek', { Unit: 'REL_TIME', Target: alsTijd(plek) }),
  slaap: (baas: string, na: number) => speler(baas, 'ConfigureSleepTimer', { NewSleepTimerDuration: na > 0 ? alsTijd(na) : '' }),
  async stand(baas: string) {
    const [p, t] = await Promise.all([speler(baas, 'GetPositionInfo'), speler(baas, 'GetTransportInfo')])
    const staat = veld(t, 'CurrentTransportState')
    return { url: veld(p, 'TrackURI'), plek: vanTijd(veld(p, 'RelTime')), duur: vanTijd(veld(p, 'TrackDuration')), speelt: staat === 'PLAYING' || staat === 'TRANSITIONING', laadt: staat === 'TRANSITIONING', stil: staat === 'STOPPED' || staat === 'NO_MEDIA_PRESENT' }
  },
  /** Haalt deze kamer uit de groep. */
  alleen: (kamer: Kamer) => speler(kamer.adres, 'BecomeCoordinatorOfStandaloneGroup'),
  /** Laat deze kamer meespelen met de baas. */
  mee: (kamer: Kamer, baas: Kamer) => speler(kamer.adres, 'SetAVTransportURI', { CurrentURI: `x-rincon:${baas.id}`, CurrentURIMetaData: '' }),
  async volume(baas: string) {
    return Number(veld(await zeg(baas, 'GroupRenderingControl', 'GetGroupVolume', { InstanceID: 0 }), 'CurrentVolume')) || 0
  },
  zetVolume: (baas: string, v: number) => zeg(baas, 'GroupRenderingControl', 'SetGroupVolume', { InstanceID: 0, DesiredVolume: Math.round(v) }),
}
