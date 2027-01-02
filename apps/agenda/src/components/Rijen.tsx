import { Icon } from '@mini/shared/ui/Icon'
import { Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { Pressable, StyleSheet, View } from 'react-native'
import { dagBegin, dagVan, duur, uur, wanneer, type Regel, type Stuk } from '../agenda/dag'
import { isoDate, longDate } from '@mini/shared/todos/dates'

/** Waar het staat, als het niet je eigen agenda is. */
const bron = (s: Stuk) => (s.a.agenda.hoofd ? '' : s.a.agenda.naam)

function tijden({ a, van, tot, heel }: Stuk) {
  if (heel) return ['Hele', 'dag']
  const doorTot = tot === 1440 && a.eind > dagBegin(isoDate(new Date(a.eind)))
  return [van === 0 && a.begin < dagBegin(isoDate(new Date(a.eind))) ? 'Tot' : uur(van), doorTot ? 'morgen' : uur(tot)]
}

/** Loopt iets dagen door, dan staat het maar één keer in de lijst van een week of maand. */
const totEnMet = ({ a }: Stuk) => {
  const laatste = isoDate(new Date(a.eind - 1))
  return a.heel && laatste !== dagVan(a) ? `Tot en met ${longDate(laatste)}` : ''
}

/** Een afspraak in de lijst. `eenKeer`: hij staat niet ook nog op de andere dagen dat hij duurt. */
export function Rij({ stuk, voorbij, eenKeer, onOpen }: { stuk: Stuk; voorbij?: boolean; eenKeer?: boolean; onOpen: () => void }) {
  const { a } = stuk
  const [van, tot] = tijden(stuk)
  const sub = [eenKeer && totEnMet(stuk), a.gesprek ? 'Online' : a.plek].filter(Boolean).join(', ')
  const ink = voorbij ? color.soft : color.ink
  const vraag = a.uitnodiging && !a.antwoord
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={[a.titel, wanneer(a), sub, bron(stuk)].filter(Boolean).join(', ')} onPress={onOpen} style={({ pressed }) => [styles.rij, pressed && { backgroundColor: color.paper }]}>
      <View style={styles.tijd}>
        <Txt weight={550} color={ink}>
          {van}
        </Txt>
        <Txt size={15} color={color.soft}>
          {tot}
        </Txt>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt weight={550} color={ink} numberOfLines={2}>
          {a.titel}
        </Txt>
        {!!sub && (
          <Txt size={15} color={color.soft} numberOfLines={1}>
            {sub}
          </Txt>
        )}
      </View>
      {vraag ? (
        <View style={styles.vraag}>
          <Txt size={15} weight={550}>
            Kom je?
          </Txt>
        </View>
      ) : (
        !!bron(stuk) && (
          <Txt size={15} color={color.soft} numberOfLines={1} style={{ maxWidth: 110 }}>
            {bron(stuk)}
          </Txt>
        )
      )}
    </Pressable>
  )
}

/** Vrije tijd tussen twee afspraken; een tik zet er iets in. */
function Gat({ gat, om, onVul }: { gat: number; om: number; onVul: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${duur(gat)} vrij, toevoegen om ${uur(om)}`} onPress={onVul} style={({ pressed }) => [styles.gat, pressed && { backgroundColor: color.agendaPale }]}>
      <Txt size={15} color={color.agendaInkt}>
        {duur(gat)} vrij
      </Txt>
      <Icon name="plus" size={18} color={color.agendaInkt} />
    </Pressable>
  )
}

/** De inhoud van een kaart; de kaart eromheen trekt de lijnen. */
export const rijen = (lijst: Regel[], open: (s: Stuk) => void, vul: (om: number) => void) =>
  lijst.map((r) => ('stuk' in r ? <Rij key={r.stuk.a.sleutel} stuk={r.stuk} onOpen={() => open(r.stuk)} /> : <Gat key={`gat-${r.om}`} {...r} onVul={() => vul(r.om)} />))

const styles = StyleSheet.create({
  rij: { minHeight: 68, paddingVertical: 10, paddingLeft: 16, paddingRight: 18, flexDirection: 'row', alignItems: 'center', gap: 14 },
  tijd: { width: 54 },
  vraag: { height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: color.agenda, justifyContent: 'center' },
  gat: { height: 48, paddingLeft: 84, paddingRight: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: color.agendaGrond },
})
