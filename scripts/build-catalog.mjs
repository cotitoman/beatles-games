// Genera data/catalog.json a partir de la API pública de iTunes.
// Uso: node scripts/build-catalog.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// Discografía canónica (UK) + Past Masters (singles y rarezas)
const ALBUMS = [
  { id: 'please-please-me', itunes: 1441164816, year: 1963, era: 'cavern', title: 'Please Please Me' },
  { id: 'with-the-beatles', itunes: 1441164362, year: 1963, era: 'beatlemania', title: 'With The Beatles' },
  { id: 'a-hard-days-night', itunes: 1441164416, year: 1964, era: 'beatlemania', title: "A Hard Day's Night" },
  { id: 'beatles-for-sale', itunes: 1441165005, year: 1964, era: 'beatlemania', title: 'Beatles For Sale' },
  { id: 'help', itunes: 1441164524, year: 1965, era: 'beatlemania', title: 'Help!' },
  { id: 'rubber-soul', itunes: 1441164359, year: 1965, era: 'studio', title: 'Rubber Soul' },
  { id: 'revolver', itunes: 1441164670, year: 1966, era: 'studio', title: 'Revolver' },
  { id: 'sgt-pepper', itunes: 1441164604, year: 1967, era: 'psychedelic', title: "Sgt. Pepper's Lonely Hearts Club Band" },
  { id: 'magical-mystery-tour', itunes: 1441163490, year: 1967, era: 'psychedelic', title: 'Magical Mystery Tour' },
  { id: 'white-album', itunes: 1441133180, year: 1968, era: 'late', title: 'The Beatles (White Album)' },
  { id: 'yellow-submarine', itunes: 1441164525, year: 1969, era: 'psychedelic', title: 'Yellow Submarine' },
  { id: 'abbey-road', itunes: 1441164426, year: 1969, era: 'late', title: 'Abbey Road' },
  { id: 'let-it-be', itunes: 1441164495, year: 1970, era: 'late', title: 'Let It Be' },
  { id: 'past-masters', itunes: 1441133181, year: 1988, era: 'singles', title: 'Past Masters (Singles)' },
];

// Niveles de popularidad. Lo que no aparece aquí queda en "buff".
const EASY = `Hey Jude|Let It Be|Yesterday|Here Comes the Sun|Come Together|Yellow Submarine|Help!|A Hard Day's Night|Twist and Shout|I Want to Hold Your Hand|She Loves You|All You Need Is Love|Hello, Goodbye|Penny Lane|Strawberry Fields Forever|Eleanor Rigby|Something|Love Me Do|Can't Buy Me Love|Ob-La-Di, Ob-La-Da|Lucy in the Sky with Diamonds|With a Little Help from My Friends|Get Back|Michelle|In My Life|Blackbird|Day Tripper|All My Loving|Help|Sgt. Pepper's Lonely Hearts Club Band|Ticket to Ride|Twist and Shout|Don't Let Me Down|Revolution|Here Comes the Sun|Octopus's Garden|While My Guitar Gently Weeps|Norwegian Wood (This Bird Has Flown)|Drive My Car|Please Please Me|Paperback Writer|The Long and Winding Road|Across the Universe|I Saw Her Standing There|Nowhere Man`;
const MEDIUM = `Eight Days a Week|And I Love Her|Can't Buy Me Love|I Feel Fine|We Can Work It Out|From Me to You|Back in the U.S.S.R.|Helter Skelter|Taxman|Got to Get You Into My Life|Here, There and Everywhere|Tomorrow Never Knows|A Day in the Life|Magical Mystery Tour|The Fool On the Hill|I Am the Walrus|Golden Slumbers|Carry That Weight|The End|Oh! Darling|Maxwell's Silver Hammer|I Want You (She's So Heavy)|Because|You've Got to Hide Your Love Away|I've Just Seen a Face|If I Fell|Things We Said Today|Rain|Lady Madonna|The Ballad of John and Yoko|Dear Prudence|Julia|Happiness Is a Warm Gun|Two of Us|Dig a Pony|I Me Mine|Girl|If I Needed Someone|Run for Your Life|You Won't See Me|Good Day Sunshine|Here Comes the Sun|Fixing a Hole|Getting Better|When I'm Sixty-Four|Lovely Rita|She's Leaving Home|Being for the Benefit of Mr. Kite!|Hey Bulldog|All Together Now|Money (That's What I Want)|Roll Over Beethoven|Please Mr. Postman|Rock and Roll Music|No Reply|I'm a Loser|Words of Love|I'll Follow the Sun|Baby's In Black|Kansas City / Hey-Hey-Hey-Hey!|Act Naturally|The Night Before|Another Girl|You're Going to Lose That Girl|Think For Yourself|The Word|Day Tripper|I'm Only Sleeping|And Your Bird Can Sing|For No One|She Said She Said|Doctor Robert|Yer Blues|Sexy Sadie|Glass Onion|Mother Nature's Son|Rocky Raccoon|Birthday|Martha My Dear|I Will|Polythene Pam|She Came In Through the Bathroom Window|You Never Give Me Your Money|Sun King|Here Comes the Sun|I've Got a Feeling|One After 909|For You Blue|Anna (Go to Him)|Do You Want to Know a Secret|P.S. I Love You|Boys|Chains|Misery|Ask Me Why|All I've Got to Do|It Won't Be Long|Don't Bother Me|Till There Was You|Hold Me Tight|I Should Have Known Better|Tell Me Why|Any Time At All|I'll Cry Instead|When I Get Home|You Can't Do That|I'll Be Back|Eleanor Rigby|Love You To|Within You Without You|Blue Jay Way|Your Mother Should Know|Baby You're a Rich Man|Only a Northern Song|It's All Too Much|Hey Bulldog|Revolution 1|Cry Baby Cry|Dizzy Miss Lizzy|Tell Me What You See|Yes It Is|I'm Down|Old Brown Shoe|Across the Universe|Hello Little Girl`;

// "Medio" real: subconjunto. Lo que está en MEDIUM_CORE es medio; el resto de MEDIUM, difícil.
const MEDIUM_CORE = new Set(`Eight Days a Week|And I Love Her|I Feel Fine|We Can Work It Out|From Me to You|Back in the U.S.S.R.|Helter Skelter|Taxman|Got to Get You Into My Life|Here, There and Everywhere|Tomorrow Never Knows|A Day in the Life|Magical Mystery Tour|The Fool On the Hill|I Am the Walrus|Golden Slumbers|Carry That Weight|The End|Oh! Darling|Maxwell's Silver Hammer|I Want You (She's So Heavy)|Because|You've Got to Hide Your Love Away|I've Just Seen a Face|If I Fell|Rain|Lady Madonna|The Ballad of John and Yoko|Dear Prudence|Julia|Two of Us|Girl|Good Day Sunshine|Getting Better|When I'm Sixty-Four|Lovely Rita|She's Leaving Home|All Together Now|Money (That's What I Want)|Roll Over Beethoven|Please Mr. Postman|Rock and Roll Music|I'm a Loser|I'll Follow the Sun|Act Naturally|For No One|Rocky Raccoon|Birthday|I Will|You Never Give Me Your Money|Sun King|I've Got a Feeling|Do You Want to Know a Secret|P.S. I Love You|Till There Was You|I Should Have Known Better|Hey Bulldog|Your Mother Should Know|I'm Down|I'm Only Sleeping|And Your Bird Can Sing|Happiness Is a Warm Gun|Mother Nature's Son|Martha My Dear|Fixing a Hole|Being for the Benefit of Mr. Kite!|Baby's In Black|No Reply`.split('|').map(norm));

function norm(s) {
  return s.toLowerCase()
    .replace(/\s*[-–]\s*(remaster(ed)?|mono|stereo|single version|\d{4} (mix|remaster)).*$/i, '')
    .replace(/\s*\((remaster(ed)?|mono|stereo)[^)]*\)/gi, '')
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

function cleanTitle(t) {
  return t
    .replace(/\s*[-–]\s*(Remaster(ed)?|Mono|Stereo|Single Version|\d{4} (Mix|Remaster)).*$/i, '')
    .replace(/\s*\((Remaster(ed)?|Mono|Stereo|\d{4} (Mix|Remaster))[^)]*\)/gi, '')
    .trim();
}

// Instrumentales orquestales de George Martin (no son de la banda), versiones duplicadas o en alemán
const EXCLUDE = new Set(['Pepperland', 'Sea of Time', 'Sea of Holes', 'Sea of Monsters', 'March of the Meanies',
  'Pepperland Laid Waste', 'Yellow Submarine In Pepperland', 'Love Me Do (Single Version)',
  'Komm, Gib Mir Deine Hand', 'Sie Liebt Dich'].map(norm));
MEDIUM_CORE.add(norm('Please Mister Postman'));

const easySet = new Set(EASY.split('|').map(norm));
const mediumAll = new Set(MEDIUM.split('|').map(norm));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const albums = [];
const songs = [];
const seen = new Set();

for (const a of ALBUMS) {
  const res = await fetch(`https://itunes.apple.com/lookup?id=${a.itunes}&entity=song&limit=200&country=us`);
  const json = await res.json();
  const coll = json.results.find((r) => r.wrapperType === 'collection');
  const cover = coll.artworkUrl100.replace('100x100bb', '600x600bb');
  albums.push({ ...a, cover, trackCount: coll.trackCount });
  for (const t of json.results.filter((r) => r.wrapperType === 'track' && r.kind === 'song')) {
    const title = cleanTitle(t.trackName);
    const key = norm(title);
    if (EXCLUDE.has(key)) continue;
    if (seen.has(key)) continue; // primera aparición = álbum original
    seen.add(key);
    let tier = 'buff';
    if (easySet.has(key)) tier = 'facil';
    else if (MEDIUM_CORE.has(key)) tier = 'medio';
    else if (mediumAll.has(key)) tier = 'dificil';
    songs.push({
      id: t.trackId,
      title,
      album: a.id,
      track: t.trackNumber,
      disc: t.discNumber,
      tier,
      preview: t.previewUrl,
    });
  }
  await sleep(400);
}

// Lo que no es ni fácil ni medio ni difícil (deep cuts, Revolution 9, etc.) = buff.
mkdirSync(join(root, 'data'), { recursive: true });
writeFileSync(join(root, 'data', 'catalog.json'), JSON.stringify({ albums, songs }, null, 1));
const count = (t) => songs.filter((s) => s.tier === t).length;
console.log(`albums ${albums.length} songs ${songs.length} facil ${count('facil')} medio ${count('medio')} dificil ${count('dificil')} buff ${count('buff')}`);
console.log('sin preview:', songs.filter((s) => !s.preview).map((s) => s.title));
