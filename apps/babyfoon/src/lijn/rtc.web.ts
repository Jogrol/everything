import { createElement } from 'react'

export const RTCPeerConnection = globalThis.RTCPeerConnection
export const stroomVan = (spoor: MediaStreamTrack) => new MediaStream([spoor])
export const openMicrofoon = () => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
export const openCamera = (kant: 'voor' | 'achter') =>
  navigator.mediaDevices.getUserMedia({ video: { facingMode: kant === 'voor' ? 'user' : 'environment', width: 960, height: 540, frameRate: 15 } })

export function stopStroom(stroom: MediaStream | null) {
  for (const t of stroom?.getTracks() ?? []) t.stop()
}

export function speler(stroom: MediaStream) {
  const audio = new Audio()
  audio.srcObject = stroom
  audio.muted = true
  audio.play().catch(() => {})
  return {
    volume(v: 0 | 1) {
      audio.muted = v === 0
      audio.play().catch(() => {})
    },
    stop() {
      audio.srcObject = null
    },
  }
}

export function Beeld({ stroom }: { stroom: MediaStream }) {
  return createElement('video', {
    autoPlay: true,
    muted: true,
    playsInline: true,
    style: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' },
    ref: (el: HTMLVideoElement | null) => {
      if (el && el.srcObject !== stroom) el.srcObject = stroom
    },
  })
}
