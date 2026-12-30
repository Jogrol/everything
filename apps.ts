/** Elke mini app is een eigen installeerbare app op hetzelfde adres, onder zijn eigen pad. */
export const apps = {
  boodschappen: {
    name: 'Boodschappen',
    description: 'De boodschappenlijst van Thuis.',
    background: '#FFF4CC',
    shortcuts: [
      { name: 'Boodschap toevoegen', url: '/boodschappen/?start=toevoegen' },
      { name: 'Bestel bij Jumbo', url: '/boodschappen/?start=jumbo' },
    ],
  },
  recepten: {
    name: 'Recepten',
    description: 'De recepten van Thuis.',
    background: '#F4F1F0',
    shortcuts: [{ name: 'Zoek een recept', url: '/recepten/alle?zoek' }],
  },
}

export type AppId = keyof typeof apps
