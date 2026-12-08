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
- 102 preguntas en `supabase/trivia_seed.sql` (25 por dificultad, 27 en Beatles Buff: fechas exactas, números de catálogo, datos de sesión).
- Las respuestas viven solo en la base de datos; el navegador nunca las recibe antes de responder.
- Para añadir preguntas: agrega filas al seed y ejecútalo en el SQL Editor de Supabase.

## Estructura

```
index.html            entrada (rutas con #/)
css/styles.css        diseño por épocas (Cavern, Beatlemanía, estudio, psicodelia, Apple/Abbey Road)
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
