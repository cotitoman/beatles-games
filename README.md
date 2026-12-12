# Beatles Games 🎸

Página de minijuegos de los Beatles, hecha con HTML/CSS/JS (sin build) + **Supabase** (cuentas, perfiles, puntos, ranking y avatares). Se publica gratis con **GitHub Pages**.

## Juegos

### Adivina la canción
| Modo | Fragmento | Puntos | Canciones |
|---|---|---|---|
| Fácil | 2 s | 10 | Los grandes éxitos |
| Medio | 1 s | 25 | Éxitos + clásicos de los discos |
| Difícil | 0,5 s | 50 | Canciones de álbum |
| Beatles Buff | 0,2 s | 100 | Rarezas y joyas escondidas |

- 3 intentos por canción; el fragmento se puede repetir.
- Al acertar (o rendirse) aparece la portada del álbum/single y la canción sigue sonando 5 segundos.
- Los puntos los calcula el servidor (`record_win`), no el navegador.

### Contrarreloj
- Eliges dificultad (Fácil, Medio, Difícil, Beatles Buff) y tiempo total (1, 2 o 3 minutos).
- Adivinas todas las canciones que puedas: fallos ilimitados, `Esc` para pasar, `Espacio` para repetir el fragmento.
- Cada acierto suma los puntos de su dificultad al total de la cuenta y al ranking "Contrarreloj".
- El servidor valida el tiempo de la partida (`start_timeattack` / `timeattack_hit`) y guarda las mejores partidas.

### Trivia Beatle
- 10 preguntas con 4 alternativas; 20 s por pregunta (Fácil/Medio) o 15 s (Difícil/Beatles Buff). Teclas 1–4 o A–D.
- 474 preguntas (Fácil 120, Medio 119, Difícil 124, Beatles Buff 111: fechas exactas, números de catálogo, datos de sesión).
- Las preguntas no se repiten: el servidor recuerda las que vio cada cuenta y el navegador las de quien juega sin cuenta; solo vuelven cuando ya se vio todo el banco de esa dificultad.
- El banco de preguntas **no está en este repositorio** para no exponer las respuestas: vive solo en la base de datos (tabla `trivia_questions`, sin acceso público).
- Las respuestas viven solo en la base de datos; el navegador nunca las recibe antes de responder.

### Completa la letra
| Modo | Qué se oculta | Pista | Tiempo (modo con reloj) | Puntos por palabra |
|---|---|---|---|---|
| Fácil | 3 palabras de 4 versos | primera letra + largo | 45 s | 3 |
| Medio | 6 palabras de 4 versos | largo | 60 s | 5 |
| Difícil | 2 versos completos de 5 | ninguna | 90 s | 6 |
| Beatles Buff | 4 versos completos de 6 | ninguna | 150 s | 8 |

- Modo **sin tiempo** o **con tiempo** (×1,5 puntos; si se acaba el reloj se corrige lo escrito). Completar todo da +50%.
- La Edge Function `lyrics` (`supabase/functions/lyrics`) pide la letra en el momento a [LRCLIB](https://lrclib.net), elige el fragmento y las palabras ocultas y solo guarda esas palabras en `lyrics_runs`. La página no almacena letras.
- `answer_lyrics` corrige en el servidor (sin importar mayúsculas ni signos; se acepta un error de tipeo en palabras de 5+ letras).

### Adivina por la letra
| Modo | Versos al empezar | Canciones | Tiempo (modo con reloj) | Puntos |
|---|---|---|---|---|
| Fácil | 4 | grandes éxitos | 30 s | 10 |
| Medio | 2 | éxitos y clásicos | 30 s | 25 |
| Difícil | 1, lejos del estribillo | canciones de álbum | 25 s | 50 |
| Beatles Buff | 1, lejos del estribillo | rarezas | 20 s | 100 |

- El título se tapa con ▬▬▬ en la letra. 3 intentos: cada fallo revela un verso más y el acierto vale 100% / 60% / 30%. Con reloj ×1,5.
- Misma Edge Function `lyrics` con `game: 'guess'`; la canción correcta y los versos de pista quedan en `lyrics_runs` (kind `guess`) y la RPC `guess_lyrics` corrige cada intento. El navegador no sabe la canción hasta que termina la ronda.

### Amigos y chat
- **Amistades**: se envía una solicitud (desde la página Amigos por nombre de usuario o desde un perfil) y la otra persona la acepta o rechaza. Si ambos se envían solicitud, se aceptan solas.
- **Chat**: entre amigos es directo. A alguien que no es tu amigo, tu primer mensaje le llega como **solicitud de chat** (máx. 3 mensajes hasta que acepte); puede aceptarla o rechazarla. Hacerse amigos acepta el chat automáticamente.
- El menú muestra **Amigos** con un aviso de solicitudes y mensajes sin leer. Los mensajes llegan en tiempo real (Supabase Realtime) con respaldo de consulta cada 6 s.
- Tablas `friendships`, `conversations`, `messages` con RLS (solo los participantes pueden leer); toda escritura pasa por las RPC `send_friend_request`, `respond_friend_request`, `remove_friend`, `send_message`, `respond_chat`, `mark_chat_read`, `get_social`, `social_counts`.
## Estructura

```
index.html            entrada (rutas con #/)
css/styles.css        diseño: blanco y negro de 1963-64 más un color por época
js/art.js             ilustraciones SVG originales (escenario, bombo, fundas, paso de cebra)
assets/fonts/         Bootle y su complemento en español
js/config.js          URL/clave pública de Supabase y configuración de los modos
js/views/*.js         páginas: inicio, juego, ranking, perfil, discografía
data/catalog.json     211 canciones + 14 álbumes (generado desde la API de iTunes)
scripts/              build-catalog.mjs (regenerar catálogo) y serve.mjs (servidor local)
supabase/schema.sql   esquema de la base de datos
```

## Desarrollo local

```
node scripts/serve.mjs
```
y abre http://localhost:5173

## Añadir un juego nuevo
1. Crea `js/views/mi-juego.js` con una función `render(app)`.
2. Regístrala en `routes` dentro de `js/app.js` y añade su tarjeta en `js/views/home.js`.
3. Para que sume puntos, usa `record_win` (o crea una función SQL nueva) con un `game` distinto en la tabla `plays`.

Audio y portadas: API pública de iTunes. Página de fans sin fines de lucro.

## Fuentes
- **Bootle** (Northern Fonts Ltd., 2001), distribuida como freeware en https://www.fontspace.com/bootle-font-f2373. `Bootle.ttf` va sin modificar.
- **Bootle-ES.woff2**: tildes, ñ, ¿ ¡ y comillas que Bootle no trae, compuestos con sus letras por `scripts/build-bootle-es.py`.
- **Jost** (Google Fonts) para textos largos. En Bootle, la `T` mayúscula es la T caída del logo y la `B` mayúscula es la B alta.
