# De SDK van Spotify leest en schrijft zijn berichten met Gson, op naam van de velden.
# De regels voor zijn eigen klassen zitten al in de aar; dit vult ze aan.
-keep class com.spotify.protocol.mappers.gson.** { *; }
-keepattributes Signature, *Annotation*
# De SDK kan ook met Jackson werken; dat gebruiken we niet
-dontwarn com.fasterxml.jackson.**
-dontwarn com.spotify.base.annotations.**
