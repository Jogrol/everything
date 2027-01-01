import { MediaStream as NativeStroom, mediaDevices, RTCPeerConnection as Native, RTCView } from 'react-native-webrtc'
import { createElement } from 'react'

/** WebRTC op de telefoon, met dezelfde vorm als in de browser. */
export const RTCPeerConnection = Native as unknown as typeof globalThis.RTCPeerConnection

export const stroomVan = (spoor: MediaStreamTrack) => new NativeStroom([spoor as never]) as unknown as MediaStream

export const openMicrofoon = () =>
  // Geen ruisonderdrukking of echofilter: die maken juist het zachte geluid weg waar het hier om gaat
  mediaDevices.getUserMedia({
    audio: { googEchoCancellation: false, googNoiseSuppression: false, googAutoGainControl: false, googHighpassFilter: true } as never,
  }) as unknown as Promise<MediaStream>

export const openCamera = (kant: 'voor' | 'achter') =>
  mediaDevices.getUserMedia({
    video: { facingMode: kant === 'voor' ? 'user' : 'environment', width: 960, height: 540, frameRate: 15 },
  }) as unknown as Promise<MediaStream>

export function stopStroom(stroom: MediaStream | null) {
  if (!stroom) return
  for (const t of stroom.getTracks()) t.stop()
  ;(stroom as unknown as { release?: () => void }).release?.()
}

/** Geluid speelt vanzelf zodra de verbinding er is; dit regelt alleen hoe hard. */
export function speler(stroom: MediaStream) {
  const spoor = stroom.getAudioTracks()[0] as unknown as { _setVolume: (v: number) => void } | undefined
  return { volume: (v: 0 | 1) => spoor?._setVolume(v), stop: () => {} }
}

export function Beeld({ stroom }: { stroom: MediaStream }) {
  return createElement(RTCView, { streamURL: (stroom as unknown as { toURL: () => string }).toURL(), objectFit: 'cover', style: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } })
}
