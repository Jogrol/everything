// Mag dit de deur uit? npm run controle -- muziek   (voor een installatiebestand: met --bestand)
import { pick, stop, unproven } from './gedeeld.mjs'

const args = process.argv.slice(2)
const reasons = pick(args.filter((a) => a !== '--bestand'))
  .map((app) => unproven(app, args.includes('--bestand')))
  .filter(Boolean)
if (reasons.length) stop(reasons.join('\n'))
console.log('Er is een geldig proefverslag. Dit mag de deur uit.')
