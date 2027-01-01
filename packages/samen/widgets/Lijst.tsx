import { Box, Column, Image, Row, Spacer, Text } from '@expo/ui/jetpack-compose'
import { background, clickable, cornerRadius, fillMaxSize, fillMaxWidth, height, openURL, padding, size } from '@expo/ui/jetpack-compose/modifiers'

/** Wat hetzelfde blijft, ook na uitloggen. */
export interface Vast {
  naam: string
  /** Adres van het icoon van de app. */
  icoon: string
  /** Adres dat de app opent. */
  open: string
  kleur: string
  inkt: string
  /** De app gebruikt de login van Thuis niet: bij uitloggen blijft deze widget staan. */
  eigen?: boolean
  /** De widget is één regel hoog. */
  laag?: boolean
}
export interface Vinkje {
  id: string
  af: boolean
}
export interface LijstStand {
  vast: Vast
  uit?: boolean
  titel?: string
  /** Hoeveel er nog open staat, ook wat niet in beeld is. */
  aantal?: number
  /** Tijd van de gegevens, als ze niet vers zijn. */
  van?: string
  leeg?: string
  rijen?: { id: string; t: string; s?: string; kleur?: string; af: boolean }[]
  /** Aangetikt, nog niet bewaard. */
  wacht?: Vinkje[]
}

/** Drie regels die je afvinkt zonder de app te openen. Mag niets van buiten de functie gebruiken: Android draait hem los. */
export const Lijst = (p: LijstStand) => {
  'widget'
  const { vast, rijen = [], aantal = 0 } = p
  if (p.uit || !p.titel)
    return (
      <Box modifiers={[fillMaxSize(), cornerRadius(28), background('#FFFFFF'), openURL(vast?.open ?? ''), padding(18, 18, 18, 18)]}>
        <Column verticalArrangement="top" modifiers={[fillMaxSize()]}>
          {vast ? <Image source={{ uri: vast.icoon }} modifiers={[size(46, 46), cornerRadius(15)]} contentDescription={null} /> : null}
          <Spacer modifiers={[height(14)]} />
          <Text color="#565C60" style={{ fontSize: 15 }}>
            {vast?.naam ?? ''}
          </Text>
          <Text color="#17191B" style={{ fontSize: 20 }}>
            {p.uit ? 'Log in' : 'Open de app'}
          </Text>
        </Column>
      </Box>
    )
  const tik = (id: string, af: boolean) => ({
    rijen: rijen.map((r) => (r.id === id ? { ...r, af: !af } : r)),
    aantal: aantal + (af ? 1 : -1),
    wacht: [...(p.wacht ?? []).filter((w) => w.id !== id), { id, af: !af }],
  })
  return (
    <Box modifiers={[fillMaxSize(), cornerRadius(28), background('#FFFFFF'), padding(16, 10, 10, 4)]}>
      <Column modifiers={[fillMaxSize()]}>
        <Box modifiers={[fillMaxWidth(), height(36), openURL(vast.open)]} contentAlignment="centerStart">
          <Column>
            <Text color="#17191B" maxLines={1} style={{ fontSize: 15, fontWeight: '500' }}>
              {p.titel}
            </Text>
            {p.van ? (
              <Text color="#565C60" maxLines={1} style={{ fontSize: 12 }}>
                {`van ${p.van}`}
              </Text>
            ) : null}
          </Column>
          {rijen.length ? (
            <Box modifiers={[fillMaxWidth(), height(36)]} contentAlignment="centerEnd">
              <Box modifiers={[size(aantal > 99 ? 42 : 32, 32), cornerRadius(16), background(vast.kleur)]} contentAlignment="center">
                <Text color={vast.inkt} maxLines={1} style={{ fontSize: 15, fontWeight: '500' }}>
                  {String(aantal)}
                </Text>
              </Box>
            </Box>
          ) : null}
        </Box>
        {rijen.length ? null : (
          <Box modifiers={[fillMaxSize(), openURL(vast.open), padding(0, 0, 0, 10)]} contentAlignment="bottomStart">
            <Text color="#17191B" style={{ fontSize: 20 }}>
              {p.leeg ?? ''}
            </Text>
          </Box>
        )}
        {rijen.map((r) => (
          <Row key={r.id} verticalAlignment="center" modifiers={[fillMaxWidth(), height(42), clickable(() => tik(r.id, r.af) as unknown as void)]}>
            <Image source={{ uri: r.af ? 'samen_af' : 'samen_open' }} tint={r.af ? vast.kleur : '#7A8086'} modifiers={[size(24, 24)]} contentDescription={r.af ? 'Afgevinkt' : 'Nog open'} />
            <Spacer modifiers={[size(9, 9)]} />
            <Column>
              <Text color={r.af ? '#565C60' : '#17191B'} maxLines={1} style={{ fontSize: 14, textDecoration: r.af ? 'lineThrough' : 'none' }}>
                {r.t}
              </Text>
              {r.s ? (
                <Text color={r.kleur ?? '#565C60'} maxLines={1} style={{ fontSize: 12 }}>
                  {r.s}
                </Text>
              ) : null}
            </Column>
          </Row>
        ))}
      </Column>
    </Box>
  )
}
