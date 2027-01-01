import { Pill } from '@mini/shared/ui/Buttons'
import { EmptyCard } from '@mini/shared/ui/Cards'
import { Icon } from '@mini/shared/ui/Icon'
import { Title, Txt } from '@mini/shared/ui/Text'
import { color, radius, shadow } from '@mini/shared/ui/theme'
import { Linking, StyleSheet, View } from 'react-native'
import { kijkWeer, vraagToegang } from '../agenda/stand'
import { GOOGLE, openApp } from '../blad'

/** De eerste keer: één keer toegang geven. `nooit`: Android vraagt het niet meer zelf. */
export function GeefToegang({ nooit }: { nooit: boolean }) {
  return (
    <View style={{ paddingTop: 46 }}>
      <View style={styles.icoon}>
        <Icon name="agenda" size={44} />
      </View>
      <Title size={42} style={{ marginTop: 36, marginBottom: 26, marginHorizontal: 4 }}>
        Agenda
      </Title>
      <View style={styles.kaart}>
        <Txt style={styles.tekst}>Je Google Agenda staat al op deze telefoon. Geef toegang, dan zie je hier dezelfde afspraken. Inloggen hoeft niet.</Txt>
        <Txt color={color.soft} style={styles.tekst}>
          {nooit ? 'Android vraagt dit niet meer vanzelf. Zet Agenda aan bij Rechten.' : 'Wat je hier verandert, verandert ook in Google Agenda, en andersom.'}
        </Txt>
        <Pill wide label={nooit ? 'Open instellingen' : 'Geef toegang'} onPress={() => void (nooit ? Linking.openSettings() : vraagToegang())} />
      </View>
    </View>
  )
}

/** Toegang is er, maar Google zet niets op de telefoon. */
export function GoogleDeeltNiets() {
  return (
    <EmptyCard title="Google deelt je agenda niet" text="Open Google Agenda en ga naar Instellingen, Algemeen. Zet daar het delen met andere apps aan. Je afspraken staan nog gewoon in Google.">
      <View style={{ gap: 10 }}>
        <Pill wide label="Open Google Agenda" onPress={() => openApp(GOOGLE, 'Google Agenda')} />
        <Pill wide pale label="Probeer opnieuw" onPress={kijkWeer} />
      </View>
    </EmptyCard>
  )
}

/** Android gaf de agenda niet. `oud`: wat je eerder zag staat er nog, maar klopt misschien niet meer. */
export function LezenMislukt({ oud }: { oud: boolean }) {
  return (
    <EmptyCard
      title={oud ? 'Bijwerken lukt niet' : 'Je agenda openen lukt niet'}
      text={oud ? 'Je ziet misschien niet je nieuwste afspraken.' : 'Je telefoon gaf geen antwoord. Je afspraken staan nog gewoon in Google Agenda en Outlook.'}
    >
      <Pill wide label="Probeer opnieuw" onPress={kijkWeer} />
    </EmptyCard>
  )
}

const styles = StyleSheet.create({
  icoon: { width: 98, height: 98, borderRadius: 49, backgroundColor: color.agenda, alignItems: 'center', justifyContent: 'center' },
  kaart: { paddingTop: 22, paddingHorizontal: 18, paddingBottom: 20, gap: 18, borderRadius: radius.card, backgroundColor: color.white, boxShadow: shadow.card },
  tekst: { lineHeight: 24, marginHorizontal: 4 },
})
