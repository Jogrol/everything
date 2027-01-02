// Beheert de besloten map met installatiebestanden voor de pagina Apps installeren.
// Wie de uploadsleutel heeft kan alleen apps neerzetten en opruimen, en komt niet bij de gegevens van Thuis.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4'

/** sha256 van de uploadsleutel. De sleutel zelf staat in de projectbestanden, nooit in deze repo. */
const SLEUTEL = '8940ba32fbe75d5a701bef0984a10529e1634dcf39a222558182cdc9e06c2070'
const MAP = 'apps'
const TIEN_JAAR = 10 * 365 * 24 * 3600

const geheim = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Object.values(JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}'))[0]
const opslag = createClient(Deno.env.get('SUPABASE_URL')!, geheim as string, { auth: { persistSession: false } }).storage
const antwoord = (inhoud: unknown, status = 200) => Response.json(inhoud, { status })

async function klopt(sleutel: string) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sleutel)))
  return [...hash].map((b) => b.toString(16).padStart(2, '0')).join('') === SLEUTEL
}

function eis<T>({ data, error }: { data: T; error: { message: string } | null }) {
  if (error) throw new Error(error.message)
  return data as NonNullable<T>
}

Deno.serve(async (vraag) => {
  if (vraag.method !== 'POST' || !(await klopt(vraag.headers.get('x-uploadsleutel') ?? ''))) return antwoord({ fout: 'Geen toegang' }, 403)
  try {
    const { stap, app, versie } = await vraag.json()
    if (!/^[A-Z][A-Za-z]{1,30}$/.test(app) || !Number.isInteger(versie) || versie < 1) return antwoord({ fout: 'Ongeldige app of versie' }, 400)
    const naam = `${app}-${versie}.apk`
    const pad = `${app}/${naam}`

    if (stap === 'begin') {
      const { data } = await opslag.getBucket(MAP)
      if (!data) eis(await opslag.createBucket(MAP, { public: false, fileSizeLimit: 50 * 1024 * 1024 }))
      return antwoord({ url: eis(await opslag.from(MAP).createSignedUploadUrl(pad, { upsert: true })).signedUrl })
    }
    const bestanden = eis(await opslag.from(MAP).list(app))
    const hier = bestanden.find((b) => b.name === naam)
    if (!hier) return antwoord({ fout: 'Dit bestand staat er niet' }, 404)
    if (stap === 'klaar') {
      const { signedUrl } = eis(await opslag.from(MAP).createSignedUrl(pad, TIEN_JAAR, { download: naam }))
      return antwoord({ url: signedUrl, bytes: hier.metadata?.size, tot: new Date(Date.now() + TIEN_JAAR * 1000).toISOString() })
    }
    if (stap === 'opruimen') {
      const oud = bestanden.filter((b) => b.name !== naam).map((b) => `${app}/${b.name}`)
      if (oud.length) eis(await opslag.from(MAP).remove(oud))
      return antwoord({ weg: oud.length })
    }
    return antwoord({ fout: 'Onbekende stap' }, 400)
  } catch (e) {
    return antwoord({ fout: e instanceof Error ? e.message : String(e) }, 500)
  }
})
