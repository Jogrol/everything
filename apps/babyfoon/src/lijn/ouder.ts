import { createStore } from '@mini/shared/lib/store'
import { toast } from '@mini/shared/lib/toast'
import { RITME, type Hart, type Seintje, type Wens } from './afspraak'
import { duur, maakLuisteraar, uitslag } from './geluid'
import { berichtSleutel, kamerVan, nieuwId, open, sluit } from './geheim'
import { keuzes } from './keuzes'
import { elke } from './klok'
import { ijsServers, openPost } from './post'
import { RTCPeerConnection, speler, stroomVan } from './rtc'
import { toestel, vraagToegang } from './toestel'

export interface OuderStand {
  /** `zoekt` = nog nooit contact gehad sinds het aanzetten. */
  fase: 'zoekt' | 'aan' | 'weg'
  /** Sinds wanneer het zo is: contact kwijt, geluid of rust. */
  sinds: number
  begonnen: number
  geluid: boolean
  /** 0 tot 1 */
  niveau: number
  keren: number
  laatst: number | null
  /** Hardste niveau per minuut sinds het begin; 0 is stil. */
  minuten: number[]
  accu: number
  laadt: boolean
  lux: number | null
  mic: boolean
  camera: boolean
  lampAan: boolean
  gedempt: boolean
  alarmStil: boolean
  /** De babyfoon is bij de baby met de hand uitgezet. */
  uitgezet: boolean
  kijk: boolean
  lamp: boolean
  beeld: MediaStream | null
  /** De camera draait en stuurt beeld. */
  beeldLoopt: boolean
}

const begin = (): OuderStand => ({
  fase: 'zoekt', sinds: Date.now(), begonnen: Date.now(), geluid: false, niveau: 0, keren: 0, laatst: null, minuten: [0],
  accu: 100, laadt: true, lux: null, mic: true, camera: true, lampAan: false, gedempt: false, alarmStil: false, uitgezet: false,
  kijk: false, lamp: false, beeld: null, beeldLoopt: false,
})
export const ouderStand = createStore<OuderStand>(begin())
const zet = (deel: Partial<OuderStand>) => ouderStand.set((nu) => ({ ...nu, ...deel }))

/** Na zoveel stilte proberen we een nieuwe verbinding, en na zoveel gaat het alarm af. */
const HERSTEL = 5000
const RONDE = 10_000
const KWIJT = 15_000

let actief: ReturnType<typeof maakOuder> | null = null

export async function startOuder(geheim: string) {
  stopOuder()
  await vraagToegang('ouder', false)
  const { kamer, horen } = keuzes.get()
  toestel.start('ouder', kamer, 'Verbinding maken', false)
  toestel.accuVrij()
  if (horen !== 'uit' && toestel.volume(0.4) < 0.1) toast('Het volume van je telefoon staat bijna uit.')
  stopOuder()
  actief = maakOuder(geheim)
}
export function stopOuder() {
  actief?.stop()
  actief = null
}
export const kijk = (aan: boolean) => (zet({ kijk: aan, lamp: false, lampAan: false }), actief?.wens())
export const lamp = (aan: boolean) => (zet({ lamp: aan }), actief?.lampGevraagd(aan))
export const demp = (aan: boolean) => (zet({ gedempt: aan }), actief?.regelVolume())
export const alarmStil = () => (zet({ alarmStil: true }), toestel.alarm(false, '', ''))

function maakOuder(geheim: string) {
  const sleutel = berichtSleutel(geheim)
  const ik = nieuwId()
  const luister = maakLuisteraar()
  let ronde = ''
  let rondeOp = 0
  let pc: RTCPeerConnection | null = null
  let kanaal: RTCDataChannel | null = null
  let wachtrij: RTCIceCandidateInit[] = []
  let klaar = false
  let geluidUit: ReturnType<typeof speler> | null = null
  let hartOp = 0
  let gestopt = false
  let uitgezetOp = 0
  let accuGemeld = false
  let micGemeld = false
  let lampOp = 0
  let regel = ''
  ouderStand.set(begin())

  const stuur = (s: Seintje) => post.stuur(sluit(sleutel, 'ouder', s))
  function hallo() {
    ruimOp()
    ronde = nieuwId()
    rondeOp = Date.now()
    stuur({ t: 'hallo', ouder: ik, ronde })
  }
  function ruimOp() {
    geluidUit?.stop()
    geluidUit = null
    pc?.close()
    pc = null
    kanaal = null
    wachtrij = []
    klaar = false
    if (ouderStand.get().beeld) zet({ beeld: null })
  }
  function regelVolume() {
    const { gedempt, geluid } = ouderStand.get()
    const { horen } = keuzes.get()
    geluidUit?.volume(!gedempt && horen !== 'uit' && (horen === 'altijd' || geluid) ? 1 : 0)
  }
  function wens() {
    if (kanaal?.readyState !== 'open') return
    const { kijk, lamp } = ouderStand.get()
    const { camera } = keuzes.get()
    kanaal.send(JSON.stringify({ t: 'wens', kijk: kijk && camera !== 'uit', lamp: lamp && kijk && camera === 'voor', kant: camera === 'achter' ? 'achter' : 'voor' } satisfies Wens))
  }

  async function ontvang(tekst: string) {
    const s = open(sleutel, 'baby', tekst) as Seintje | null
    if (!s || gestopt) return
    if (s.t === 'gestopt') {
      // Een oud bericht dat later nog eens langskomt, telt niet
      if (s.op <= uitgezetOp) return
      uitgezetOp = s.op
      if (hartOp && ouderStand.get().fase === 'aan') kwijt(true)
      return
    }
    if (s.t === 'er') {
      const nu = Date.now()
      if (nu - hartOp > HERSTEL && (!pc || nu - rondeOp > HERSTEL)) hallo()
      return
    }
    if (s.t === 'hallo' || s.t === 'antwoord' || s.ouder !== ik || s.ronde !== ronde) return
    if (s.t === 'aanbod') {
      if (pc) return
      const servers = await ijsServers()
      if (gestopt || s.ronde !== ronde || pc) return
      const nieuw = (pc = new RTCPeerConnection({ iceServers: servers }))
      nieuw.onicecandidate = (e) => e.candidate && stuur({ t: 'pad', ouder: ik, ronde: s.ronde, naar: 'baby', pad: e.candidate.toJSON() })
      nieuw.ondatachannel = (e) => {
        if (pc !== nieuw) return
        const k = (kanaal = e.channel)
        k.onopen = wens
        k.onmessage = (m) => {
          if (kanaal !== k) return
          try {
            const h = JSON.parse(String(m.data)) as Hart
            if (h.t === 'hart') hart(h)
          } catch {
            /* onleesbaar: overslaan */
          }
        }
        wens()
      }
      nieuw.ontrack = (e) => {
        if (pc !== nieuw) return
        if (e.track.kind === 'audio') {
          geluidUit?.stop()
          geluidUit = speler(e.streams[0] ?? stroomVan(e.track))
          regelVolume()
        } else zet({ beeld: e.streams[0] ?? stroomVan(e.track) })
      }
      await nieuw.setRemoteDescription({ type: 'offer', sdp: s.sdp })
      await nieuw.setLocalDescription(await nieuw.createAnswer())
      stuur({ t: 'antwoord', ouder: ik, ronde: s.ronde, sdp: nieuw.localDescription!.sdp })
      if (pc !== nieuw) return
      klaar = true
      for (const pad of wachtrij.splice(0)) await nieuw.addIceCandidate(pad)
    } else if (s.t === 'pad' && s.naar === 'ouder') {
      if (klaar) await pc?.addIceCandidate(s.pad)
      else wachtrij.push(s.pad)
    }
  }

  function hart(h: Hart) {
    const nu = Date.now()
    hartOp = nu
    toestel.levend()
    const vorige = ouderStand.get()
    const { vanaf, kamer } = keuzes.get()
    const geluid = luister(h.db, nu, vanaf)
    const terug = vorige.fase !== 'aan'
    const om = geluid !== vorige.geluid
    if (terug && vorige.fase === 'weg') {
      toestel.alarm(false, '', '')
      // Doet de microfoon het nog steeds niet, dan moet dat alarm opnieuw klinken
      micGemeld = false
      toast('Er is weer contact.')
    }

    const m = Math.floor((nu - vorige.begonnen) / 60_000)
    const niveau = uitslag(h.db)
    let minuten = vorige.minuten
    if (m >= minuten.length || (geluid && niveau > (minuten[m] ?? 0))) {
      minuten = [...minuten, ...Array<number>(Math.max(0, m + 1 - minuten.length)).fill(0)]
      if (geluid) minuten[m] = Math.max(minuten[m]!, niveau)
    }
    zet({
      fase: 'aan',
      sinds: terug || om ? nu : vorige.sinds,
      geluid,
      niveau,
      minuten,
      keren: vorige.keren + (geluid && !vorige.geluid ? 1 : 0),
      laatst: geluid ? nu : vorige.laatst,
      accu: h.accu,
      laadt: h.laadt,
      lux: h.lux,
      mic: h.mic,
      camera: h.camera,
      beeldLoopt: h.beeld,
      lampAan: h.lamp,
      // Blijft staan zolang de microfoon stuk is, anders komt de knop om het stil te zetten meteen terug
      alarmStil: !h.mic && !terug && vorige.alarmStil,
      uitgezet: false,
    })
    if (om || terug) regelVolume()
    if (om) toestel.melding(geluid ? `Geluid: ${kamer}` : null, 'Tik om te luisteren')

    const laag = h.accu < 20 && !h.laadt
    if (laag && !accuGemeld) toestel.melding('Accu bijna leeg', `De telefoon bij de baby heeft nog ${h.accu}%`)
    accuGemeld = laag
    if (!h.mic && !micGemeld) toestel.alarm(true, 'Ga even kijken', 'De microfoon bij de baby geeft niets door')
    if (h.mic && micGemeld) toestel.alarm(false, '', '')
    micGemeld = !h.mic
    if (h.lamp) lampOp = 0
    if (lampOp && nu - lampOp > 5000) {
      lampOp = 0
      toast('Het lampje gaat niet aan. Staat Babyfoon daar nog op het scherm?', undefined, 6000)
    }
  }

  function kwijt(uitgezet: boolean) {
    zet({ fase: 'weg', sinds: uitgezet ? Date.now() : hartOp, geluid: false, niveau: 0, uitgezet, beeld: null, alarmStil: false })
    toestel.melding(null, '')
    toestel.alarm(true, uitgezet ? 'De babyfoon is uitgezet' : 'Geen contact', uitgezet ? 'Op de telefoon bij de baby' : 'Je hoort de baby nu niet')
  }

  const stopKlok = elke(RITME, () => {
    const nu = Date.now()
    const { fase, sinds, geluid, mic } = ouderStand.get()
    wens()
    if (nu - hartOp > HERSTEL && nu - rondeOp > RONDE) hallo()
    if (fase === 'aan' && nu - hartOp > KWIJT) kwijt(false)
    // De vaste melding loopt per minuut mee
    const tekst = fase === 'zoekt' ? 'Verbinding maken' : fase === 'weg' ? 'Geen contact' : !mic ? 'Geen geluid, de microfoon werkt niet' : geluid ? 'Geluid' : nu - sinds < 60_000 ? 'Rustig' : `Rustig, ${duur(nu - sinds)}`
    if (tekst !== regel) toestel.werkBij(keuzes.get().kamer, (regel = tekst))
  })
  const stopKeuzes = keuzes.subscribe(() => {
    regelVolume()
    wens()
  })
  const stopActie = toestel.opActie((actie) => {
    if (actie === 'demp') demp(true)
    if (actie === 'stil') alarmStil()
  })
  const post = openPost(kamerVan(geheim), (tekst) => void ontvang(tekst).catch(() => {}), () => {
    if (Date.now() - hartOp > HERSTEL) hallo()
  })

  return {
    wens,
    regelVolume,
    lampGevraagd(aan: boolean) {
      lampOp = aan ? Date.now() : 0
      wens()
    },
    stop() {
      if (gestopt) return
      gestopt = true
      zet({ kijk: false, lamp: false })
      wens()
      stopKlok()
      stopKeuzes()
      stopActie()
      ruimOp()
      post.sluit()
      toestel.stop()
    },
  }
}
