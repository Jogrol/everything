import { logText } from '@mini/shared/lib/log'
import { toast, toastUndo } from '@mini/shared/lib/toast'
import { Group, Option, Pill, Quiet } from '@mini/shared/ui/Buttons'
import { Sheet } from '@mini/shared/ui/Sheet'
import { Title, Txt } from '@mini/shared/ui/Text'
import { color } from '@mini/shared/ui/theme'
import { openApplication } from 'expo-intent-launcher'
import { useRouter } from 'expo-router'
import { Share, View } from 'react-native'
import { stand, useStand } from '../garmin/opslag'
import { ontkoppel, ververs } from '../garmin/sync'
import { klok, syncTekst } from '../reken/tekst'

export const FOUT = {
  sleutel: 'Je Garmin-sleutel werkt niet meer',
  offline: 'Garmin is niet bereikbaar',
  druk: 'Garmin vraagt om even te wachten',
  garmin: 'Ophalen bij Garmin lukte niet',
}

export function HorlogeBlad({ open, dicht }: { open: boolean; dicht: () => void }) {
  const s = useStand()
  const router = useRouter()

  async function nu() {
    await ververs(true)
    const { fout } = stand.get()
    if (fout) toast(`${FOUT[fout]}.`)
    else dicht()
  }
  function connect() {
    try {
      openApplication('com.garmin.android.apps.connectmobile')
    } catch {
      toast('Garmin Connect staat niet op dit toestel. Je horloge heeft die app nodig om gegevens door te geven.')
    }
  }
  async function los() {
    dicht()
    const terug = await ontkoppel()
    toastUndo('Garmin ontkoppeld, alles wordt van deze telefoon gewist', () => void terug())
  }

  return (
    <Sheet
      open={open}
      onClose={dicht}
      title={
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <View>
            <Txt weight={550} color={color.soft}>
              Je horloge
            </Txt>
            <Title size={56} style={{ marginTop: 10 }}>
              {syncTekst(s.horloge)}
            </Title>
          </View>
          <Txt color={color.soft} style={{ paddingBottom: 5 }}>
            {s.horloge ? 'Gaf gegevens door' : 'Nog niets ontvangen'}
          </Txt>
        </View>
      }
      footer={
        <>
          <Pill pale label={s.bezig ? 'Bezig…' : 'Ververs'} disabled={s.bezig} onPress={nu} fill={color.polsslagPale} />
          <Pill label="Open Connect" onPress={connect} />
        </>
      }
    >
      <Txt color={color.soft} style={{ paddingHorizontal: 4, lineHeight: 24 }}>
        Je horloge geeft af en toe door via Garmin Connect. Open Connect als je niet wilt wachten.
      </Txt>
      <Group>
        <Option
          label="Garmin-sleutel"
          sub={s.fout ? FOUT[s.fout] : s.laatst ? `Werkt, laatst gekeken om ${klok(s.laatst)}` : 'Nog niet gekeken'}
          height={72}
          right={
            <Txt size={15} weight={550} color={color.polsslag}>
              Vernieuw
            </Txt>
          }
          onPress={() => {
            dicht()
            router.push('/koppel')
          }}
        />
        <Option label="Geschiedenis" right={!s.oud ? 'Wacht' : s.oud.klaar ? `Vanaf ${s.oud.jaar}` : `${s.oud.jaar} komt binnen`} />
      </Group>
      <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
        <Quiet label="Deel logboek" icon="deel" ink={color.faint} onPress={() => void Share.share({ message: logText() })} />
        <Quiet label="Ontkoppel" ink={color.faint} onPress={los} />
      </View>
    </Sheet>
  )
}
