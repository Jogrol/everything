# Downloads

De besloten map in Supabase achter de pagina Apps installeren. `supabase/functions/apps` geeft uploadlinks, geheime downloadlinks en ruimt oude versies op. De map `apps` maakt hij de eerste keer zelf.

Opnieuw neerzetten, vanuit deze map, op een computer waar Supabase is ingelogd:

```sh
supabase functions deploy apps --project-ref nnjsegntvqvynpotwpvh --no-verify-jwt --use-api
```

`--no-verify-jwt` hoort erbij: de functie controleert zelf de uploadsleutel. Een app neerzetten gaat met `zet-online.py` in de projectbestanden (`mini-apps/downloadpagina`). Andere sleutel: zet de sha256 ervan in `index.ts` en zet de functie opnieuw neer.
