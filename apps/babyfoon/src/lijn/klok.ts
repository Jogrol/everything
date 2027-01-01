/**
 * Eigen klok voor alles wat met het scherm uit moet doorlopen. React Native zet gewone timers stil
 * zodra de app naar de achtergrond gaat; de dienst op de telefoon blijft wel tikken (zie toestel.ts).
 */
interface Taak {
  ms: number
  volgende: number
  doe: () => void
}
const taken = new Set<Taak>()

export function tik(nu = Date.now()) {
  for (const t of [...taken]) {
    if (nu < t.volgende || !taken.has(t)) continue
    t.volgende = nu + t.ms
    t.doe()
  }
}

/** Herhaalt `doe`; geeft terug hoe je het stopt. */
export function elke(ms: number, doe: () => void) {
  const taak = { ms, volgende: Date.now() + ms, doe }
  taken.add(taak)
  return () => void taken.delete(taak)
}

setInterval(tik, 250)
