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
