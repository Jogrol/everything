# Podcasts

Schrijft afleveringen uit (Soniox) en vat ze samen (Claude) voor de app Podcasts. Zonder deze functie werkt de app gewoon; alleen "Maak er tekst van" en de samenvatting doen dan niets. Alleen leden van het huishouden in Thuis kunnen hem gebruiken.

Neerzetten, vanuit deze map, op een computer waar Supabase is ingelogd. De twee sleutels vul je zelf in en komen niet in deze repo:

```sh
supabase secrets set SONIOX_API_KEY=... ANTHROPIC_API_KEY=... --project-ref nnjsegntvqvynpotwpvh
supabase functions deploy podcast --project-ref nnjsegntvqvynpotwpvh --use-api
```

Werkt één van de twee sleutels, dan staat alleen dat deel aan. Stel bij beide diensten een maandlimiet in.
