import { Box, Column, Image, Row, Spacer, Text } from '@expo/ui/jetpack-compose'
import { background, cornerRadius, fillMaxSize, height, openURL, padding, size } from '@expo/ui/jetpack-compose/modifiers'
import type { Vast } from './Lijst'

export interface BeeldStand {
  vast: Vast
  uit?: boolean
  grond?: string
  /** Plaatje over de hele widget, met wat een schermlezer erbij zegt. */
  beeld?: string
  uitleg?: string
  /** In plaats daarvan: een plaatje van 94 bij 142 in de hoek, met tekst ernaast. */
  hoek?: string
  kop?: string
  titel?: string
  inkt?: string
  /** Ander adres dan de app zelf, bijvoorbeeld van het recept in beeld. */
  open?: string
  /** Als er niets te tekenen valt. */
  leeg?: string
}

/** Een widget die een tekening is: zie `teken` in index.ts. */
export const Beeld = (p: BeeldStand) => {
  'widget'
  const { vast } = p
  const grond = p.uit ? '#FFFFFF' : (p.grond ?? '#FFFFFF')
  const open = openURL(p.open ?? vast?.open ?? '')
  if (!p.uit && p.titel)
    return (
      <Box modifiers={[fillMaxSize(), cornerRadius(28), background(grond), open]}>
        {p.hoek ? (
          <Box modifiers={[fillMaxSize()]} contentAlignment="topEnd">
            <Image source={{ uri: p.hoek }} modifiers={[size(94, 142)]} contentDescription={null} />
          </Box>
        ) : null}
        <Box modifiers={[fillMaxSize(), padding(16, 18, 16, 16)]} contentAlignment="topStart">
          <Text color={p.inkt ?? '#17191B'} maxLines={1} style={{ fontSize: 15, fontWeight: '500' }}>
            {p.kop ?? vast.naam}
          </Text>
        </Box>
        <Box modifiers={[fillMaxSize(), padding(16, 18, 16, 14)]} contentAlignment="bottomStart">
          <Text color="#17191B" maxLines={3} style={{ fontSize: 20 }}>
            {p.titel}
          </Text>
        </Box>
      </Box>
    )
  const klaar = !p.uit && p.beeld
  const zin = p.uit ? 'Log in' : (p.leeg ?? 'Open de app')
  if (!klaar && (!vast || vast.laag))
    return (
      <Box modifiers={[fillMaxSize(), cornerRadius(28), background(grond), open, padding(18, 6, 14, 6)]} contentAlignment="centerStart">
        <Row verticalAlignment="center">
          {vast ? <Image source={{ uri: vast.icoon }} modifiers={[size(46, 46), cornerRadius(15)]} contentDescription={null} /> : null}
          <Spacer modifiers={[size(14, 14)]} />
          <Text color="#17191B" maxLines={2} style={{ fontSize: 16 }}>
            {zin}
          </Text>
        </Row>
      </Box>
    )
  return (
    <Box
      modifiers={[fillMaxSize(), cornerRadius(28), background(grond), open, vast?.laag ? padding(18, 6, 18, 6) : padding(18, 16, 18, 16)]}
      contentAlignment="center"
    >
      {klaar ? (
        <Image source={{ uri: p.beeld! }} contentScale="fit" modifiers={[fillMaxSize()]} contentDescription={p.uitleg ?? vast.naam} />
      ) : (
        <Column modifiers={[fillMaxSize()]}>
          {vast ? <Image source={{ uri: vast.icoon }} modifiers={[size(46, 46), cornerRadius(15)]} contentDescription={null} /> : null}
          <Spacer modifiers={[height(14)]} />
          <Text color="#565C60" maxLines={1} style={{ fontSize: 15 }}>
            {vast?.naam ?? ''}
          </Text>
          <Text color="#17191B" style={{ fontSize: 20 }}>
            {zin}
          </Text>
        </Column>
      )}
    </Box>
  )
}
