/** Lijntekeningen op een vlak van 24 bij 24. */
export const icons = {
  raster: '<rect x="4.5" y="4.5" width="6" height="6" rx="1.5"/><rect x="13.5" y="4.5" width="6" height="6" rx="1.5"/><rect x="4.5" y="13.5" width="6" height="6" rx="1.5"/><rect x="13.5" y="13.5" width="6" height="6" rx="1.5"/>',
  kaart: '<rect x="7" y="4" width="10" height="16" rx="2.5"/><path d="M3.5 7v10M20.5 7v10"/>',
  zoek: '<circle cx="11" cy="11" r="6"/><path d="m15.5 15.5 4.5 4.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  min: '<path d="M5 12h14"/>',
  neer: '<path d="m5 9 7 6 7-6"/>',
  vink: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  lijst: '<path d="m4 7 1.5 1.5L8 6M4 16.5 5.5 18 8 15.5M12 7.5h8M12 17h8"/>',
  pan: '<path d="M5 10.5h14V16a3.5 3.5 0 0 1-3.5 3.5h-7A3.5 3.5 0 0 1 5 16zM2.5 10.5h19M9.5 7V4.5M14.5 7V4.5"/>',
  kar: '<path d="M3 5h2.5l2 10h10l2-7.5H6.2"/><circle cx="9" cy="19" r="1.3"/><circle cx="16.5" cy="19" r="1.3"/>',
  deel: '<path d="M12 15V4M8 7.5 12 4l4 3.5M6 12v7h12v-7"/>',
  pen: '<path d="m5 19 1-4L16.5 4.5l3 3L9 18z"/>',
  klok: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
  pers: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.6-4 3.3-6 7-6s6.400 2 7 6"/>',
  link: '<path d="M10 14l4-4M8.5 11.5 6 14a3 3 0 0 0 4 4l2.5-2.5M15.5 12.5 18 10a3 3 0 0 0-4-4l-2.5 2.5"/>',
  prul: '<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7"/>',
  door: '<path d="m9 5 7 7-7 7"/>',
  terug: '<path d="m15 5-7 7 7 7"/>',
  kruis: '<path d="M6 6l12 12M18 6 6 18"/>',
  posten: '<path d="M5 7h14M5 12h14M5 17h9"/>',
  muur: '<rect x="4" y="13" width="16" height="7" rx="1.5"/><rect x="4" y="4" width="7" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/>',
  euro: '<path d="M17.5 7a6.5 6.5 0 1 0 0 10M4 10.5h9M4 13.5h8"/>',
  greep: '<path d="M5 9h14M5 15h14"/>',
}

export type IconName = keyof typeof icons
