import { router, usePathname, type Href } from 'expo-router'
import { useEffect } from 'react'
import { createStore } from '../lib/store'

/** Het scherm dat open is; `useScreenPath` in de schil houdt dit bij. */
export const path = createStore('/')

export function useScreenPath() {
  const now = usePathname()
  useEffect(() => path.set(now), [now])
}

/** Naar een ander scherm, zodat "Terug" weer uitkomt waar je was. Sta je er al, dan alleen de nieuwe velden. */
export function go(to: string, params?: Record<string, string>) {
  if (path.get() !== to) router.push((params ? { pathname: to, params } : to) as Href)
  else if (params) router.setParams(params)
}

/** Naar het beginscherm. Dat leest `start` en de andere velden, net als vanuit het snelmenu op het beginscherm van de telefoon. */
export function home(params: Record<string, string>) {
  if (path.get() === '/') router.setParams(params)
  else router.dismissTo({ pathname: '/', params } as Href)
}

export const goBack = { label: 'Terug', run: () => router.canGoBack() && router.back() } as const
