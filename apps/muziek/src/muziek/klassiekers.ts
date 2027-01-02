/** Oude albums om te ontdekken, als aanvulling op de jubilea die de muzieksites zelf aanhalen. Breed gekozen: pop en rock, maar ook jazz, soul, reggae, hiphop, elektronisch en muziek van buiten de VS en Engeland. */
const LIJST = `
Alice Coltrane|Journey in Satchidananda
Arthur Russell|World of Echo
Aphex Twin|Selected Ambient Works 85-92
Astor Piazzolla|Tango: Zero Hour
Augustus Pablo|King Tubbys Meets Rockers Uptown
Autechre|Tri Repetae
Bad Brains|Bad Brains
Big Star|#1 Record
Bill Evans|Sunday at the Village Vanguard
Bill Withers|Still Bill
Black Sabbath|Paranoid
Bobbie Gentry|Ode to Billie Joe
Boards of Canada|Music Has the Right to Children
Brian Eno|Another Green World
Broadcast|The Noise Made by People
Buena Vista Social Club|Buena Vista Social Club
Burning Spear|Marcus Garvey
Caetano Veloso|Transa
Can|Ege Bamyasi
Captain Beefheart & His Magic Band|Safe as Milk
Carole King|Tapestry
Cesária Évora|Miss Perfumado
Charles Mingus|Mingus Ah Um
Cocteau Twins|Heaven or Las Vegas
Curtis Mayfield|Curtis
D'Angelo|Voodoo
De La Soul|3 Feet High and Rising
Digable Planets|Blowout Comb
DJ Shadow|Endtroducing.....
Donny Hathaway|Extension of a Man
Dusty Springfield|Dusty in Memphis
Eric Dolphy|Out to Lunch!
Erykah Badu|Mama's Gun
ESG|Come Away with ESG
Fela Kuti|Zombie
Françoise Hardy|La question
Fugazi|Repeater
Funkadelic|Maggot Brain
Gal Costa|Gal Costa
Gang of Four|Entertainment!
Getz/Gilberto|Getz/Gilberto
Gil Scott-Heron|Pieces of a Man
Golden Earring|Moontan
Grace Jones|Nightclubbing
Gram Parsons|Grievous Angel
Harry Nilsson|Nilsson Schmilsson
Herbie Hancock|Head Hunters
Isaac Hayes|Hot Buttered Soul
J Dilla|Donuts
Joan Armatrading|Joan Armatrading
John Martyn|Solid Air
Joni Mitchell|Hejira
Jorge Ben|África Brasil
Joy Division|Closer
Judee Sill|Judee Sill
Julie Driscoll|1969
Karen Dalton|In My Own Time
Kate Bush|The Dreaming
King Sunny Adé|Juju Music
Kraftwerk|Trans-Europe Express
Labi Siffre|Crying Laughing Loving Lying
Laura Nyro|Eli and the Thirteenth Confession
Laurie Anderson|Big Science
Lee "Scratch" Perry|Super Ape
Leonard Cohen|Songs of Love and Hate
Linda Perhacs|Parallelograms
Linton Kwesi Johnson|Bass Culture
Love|Forever Changes
Marianne Faithfull|Broken English
Massive Attack|Blue Lines
Max Roach|We Insist! Max Roach's Freedom Now Suite
Milton Nascimento|Clube da Esquina
Minnie Riperton|Perfect Angel
Mulatu Astatke|Mulatu of Ethiopia
My Bloody Valentine|Loveless
Nas|Illmatic
Neu!|Neu!
Nick Drake|Bryter Layter
Nico|Chelsea Girl
Nina Simone|Wild Is the Wind
Novos Baianos|Acabou Chorare
Orchestra Baobab|Pirates Choice
Os Mutantes|Os Mutantes
Patti Smith|Horses
Pharoah Sanders|Karma
PJ Harvey|Dry
Portishead|Dummy
Public Image Ltd|Metal Box
Robert Wyatt|Rock Bottom
Roberta Flack|First Take
Rodríguez|Cold Fact
Roxy Music|For Your Pleasure
Sade|Love Deluxe
Scott Walker|Scott 4
Serge Gainsbourg|Histoire de Melody Nelson
Shuggie Otis|Inspiration Information
Sibylle Baier|Colour Green
Silver Apples|Silver Apples
Slint|Spiderland
Slowdive|Souvlaki
Sly & The Family Stone|There's a Riot Goin' On
Souls of Mischief|93 'til Infinity
Stereolab|Emperor Tomato Ketchup
Steve Reich|Music for 18 Musicians
Suicide|Suicide
Sun Ra|Lanquidity
Talk Talk|Spirit of Eden
Television|Marquee Moon
Terry Callier|What Color Is Love
The Congos|Heart of the Congos
The Durutti Column|LC
The Feelies|Crazy Rhythms
The Modern Lovers|The Modern Lovers
The Pharcyde|Bizarre Ride II the Pharcyde
The Raincoats|The Raincoats
The Roches|The Roches
The Slits|Cut
The Zombies|Odessey and Oracle
Tim Buckley|Happy Sad
Tom Waits|Rain Dogs
Tom Zé|Estudando o Samba
Toots & The Maytals|Funky Kingston
Townes Van Zandt|Townes Van Zandt
Tricky|Maxinquaye
Vashti Bunyan|Just Another Diamond Day
Wire|Pink Flag
X-Ray Spex|Germfree Adolescents
Yellow Magic Orchestra|Solid State Survivor
Young Marble Giants|Colossal Youth`
export const KLASSIEKERS = LIJST.trim().split('\n').map((r) => {
  const [artiest, titel] = r.split('|') as [string, string]
  return { artiest, titel }
})
