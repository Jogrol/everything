import { Box, Column, Image, Row, Spacer, Text } from '@expo/ui/jetpack-compose'
import { background, cornerRadius, fillMaxSize, openURL, padding, size } from '@expo/ui/jetpack-compose/modifiers'
import type { Vast } from './Lijst'

export interface StrookStand {
  vast: Vast
  uit?: boolean
  boven?: string
  onder?: string
  /** Adres achter de ronde knop, hoe een schermlezer die noemt, en een andere tekening dan de plus. */
  plus?: { open: string; label: string; beeld?: 'samen_speel' }
}

/** Eén regel van een app, met een plus om meteen iets toe te voegen. */
export const Strook = (p: StrookStand) => {
  'widget'
  const { vast } = p
  const plus = p.uit ? undefined : p.plus
  return (
    <Box modifiers={[fillMaxSize(), cornerRadius(28), background('#FFFFFF'), openURL(vast?.open ?? ''), padding(18, 6, 14, 6)]} contentAlignment="centerStart">
      <Row verticalAlignment="center">
        {vast ? <Image source={{ uri: vast.icoon }} modifiers={[size(46, 46), cornerRadius(15)]} contentDescription={null} /> : null}
        <Spacer modifiers={[size(14, 14)]} />
        <Column modifiers={[padding(0, 0, plus ? 66 : 0, 0)]}>
          <Text color="#17191B" maxLines={1} style={{ fontSize: 16 }}>
            {p.uit ? (vast?.naam ?? '') : (p.boven ?? vast?.naam ?? '')}
          </Text>
          <Text color="#565C60" maxLines={1} style={{ fontSize: 13 }}>
            {p.uit ? 'Log in' : (p.onder ?? 'Open de app')}
          </Text>
        </Column>
      </Row>
      {plus ? (
        <Box modifiers={[fillMaxSize()]} contentAlignment="centerEnd">
          <Box modifiers={[size(46, 46), cornerRadius(23), background('#F1F2F0'), openURL(plus.open)]} contentAlignment="center">
            <Image source={{ uri: plus.beeld ?? 'samen_plus' }} tint="#17191B" modifiers={[size(24, 24)]} contentDescription={plus.label} />
          </Box>
        </Box>
      ) : null}
    </Box>
  )
}
