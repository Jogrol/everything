import { createElement } from 'react'

/** In de browser, om het scherm te bekijken. */
export const Speler = ({ video }: { video: string; onKlaar: () => void; onFout: () => void }) =>
  createElement('iframe', { src: `https://www.youtube.com/embed/${video}?autoplay=1&fs=0&hl=nl`, title: 'Trailer', allow: 'autoplay', style: { border: 0, width: '100%', height: '100%', background: '#000' } })
