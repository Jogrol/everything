import Constants from 'expo-constants'
import * as Updates from 'expo-updates'
import { useEffect } from 'react'
import { AppState, Platform } from 'react-native'
import { record } from './log'

/** Vaker dan dit kijken heeft geen zin. */
const AGAIN = 15 * 60_000
/** Zo lang weg geweest, dan ben je nergens meer midden in en mag de app zichzelf vernieuwen. */
const AWAY = 30 * 60_000

const on = Platform.OS !== 'web' && !__DEV__ && Updates.isEnabled

/** Welke code er draait, voor het logboek: zo is na te gaan of een update is aangekomen. Het nummer is dat van Expo. */
export function running() {
  if (!Updates.isEnabled) return 'zonder updates'
  if (Updates.isEmergencyLaunch) return 'teruggevallen op het installatiebestand, de update startte niet'
  if (Updates.isEmbeddedLaunch) return 'zoals geïnstalleerd'
  return `update ${Updates.updateId} van ${Updates.createdAt?.toISOString().slice(0, 16)}`
}

/**
 * Haalt een nieuwe versie op zonder dat je iets hoeft te installeren. De app kijkt bij het openen en als je
 * terugkomt. Wat klaarstaat, gaat in bij de volgende start, of als je terugkomt na een half uur.
 * Met `calm` alleen bij een nieuwe start, voor een app die door moet lopen zoals Babyfoon.
 */
export function useUpdates(calm = false) {
  useEffect(() => {
    if (!on) return
    record('draait', running())
    let checked = Date.now()
    let left = 0
    let waiting = false
    const sub = AppState.addEventListener('change', async (state) => {
      if (state === 'background') {
        left = Date.now()
        return
      }
      if (state !== 'active') return
      const away = left ? Date.now() - left : 0
      left = 0
      try {
        if (!waiting && Date.now() - checked > AGAIN) {
          checked = Date.now()
          if ((await Updates.checkForUpdateAsync()).isAvailable) waiting = (await Updates.fetchUpdateAsync()).isNew
        }
        // Ook wat de app bij het starten zelf al ophaalde.
        waiting ||= Updates.latestContext.isUpdatePending
        if (waiting && !calm && away > AWAY && AppState.currentState === 'active') await Updates.reloadAsync()
      } catch {
        // Geen verbinding: de volgende keer weer.
      }
    })
    return () => sub.remove()
  }, [calm])
}

/** Bijvoorbeeld "Versie 1.3.0, bijgewerkt op 1 januari om 15:04". */
export function versionLine() {
  const version = `Versie ${Constants.expoConfig?.version ?? '?'}`
  if (!on || Updates.isEmbeddedLaunch || !Updates.createdAt) return version
  const day = Updates.createdAt.toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' })
  const time = Updates.createdAt.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })
  return `${version}, bijgewerkt op ${day} om ${time}`
}
