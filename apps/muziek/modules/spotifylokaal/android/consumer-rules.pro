# De SDK van Spotify zoekt zijn eigen klassen op naam en maakt ze met een lege constructor. De regels in de aar houden
# alleen de naam vast; R8 gooit de constructor dan weg en de SDK denkt dat Spotify niet op de telefoon staat.
# Ook leest en schrijft hij berichten met Gson, op naam van de velden. Daarom blijft alles heel.
-keep class com.spotify.** { *; }
-keepattributes Signature, *Annotation*
# De SDK kan ook met Jackson werken; dat gebruiken we niet
-dontwarn com.fasterxml.jackson.**
-dontwarn com.spotify.base.annotations.**
