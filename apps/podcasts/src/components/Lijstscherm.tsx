import { Title } from '@mini/shared/ui/Text'
import { aboveBar, color, EDGE } from '@mini/shared/ui/theme'
import { Screen } from '@mini/shared/ui/Screen'
import { Arrive, PullScroll, type useOpening } from '@mini/shared/ui/Opening'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNu } from '../speler'
import { Terug } from './Basis'

/** Een scherm dat je vanaf het begin opent: terug, een titel en wat eronder staat. */
export function Lijstscherm({ titel, rechts, voet, sheets, opening, children }: { /** Als het uit een tegel openklapt. */ opening?: ReturnType<typeof useOpening>['opening']; titel?: string; rechts?: ReactNode; voet?: ReactNode; sheets?: ReactNode; children: ReactNode }) {
  const insets = useSafeAreaInsets()
  const speelt = !!useNu()
  return (
    <Screen opening={opening} ground={color.podcastsGrond} fade={color.podcastsGrond} toast={false} sheets={
        <>
          {voet && <View style={{ position: 'absolute', left: EDGE, right: EDGE, bottom: insets.bottom + 14 }}>{voet}</View>}
          {sheets}
        </>
      }>
      <PullScroll contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: EDGE, paddingBottom: voet ? insets.bottom + 110 : speelt ? aboveBar(insets.bottom) : insets.bottom + 40, gap: 20 }} keyboardShouldPersistTaps="handled">
        <Arrive rise={0} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Terug terug={opening?.close} />
          {rechts}
        </Arrive>
        {!!titel && (
          <Title size={38} style={{ marginHorizontal: 4 }}>
            {titel}
          </Title>
        )}
        {children}
      </PullScroll>
    </Screen>
  )
}
