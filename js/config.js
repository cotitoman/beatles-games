// Claves públicas de Supabase (la "publishable key" está pensada para ir en el navegador;
// la seguridad la dan las políticas RLS de la base de datos).
export const SUPABASE_URL = 'https://mmsqmudhtlfolsjnhqha.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_bb9QWxbQ9E5KuWLWlH5noQ_EbdXw5Xt';

// Modos del juego "Adivina la canción"
export const MODES = {
  facil:   { id: 'facil',   name: 'Fácil',        clip: 2.0, points: 10,  tiers: ['facil'],            era: 'cavern',      blurb: 'Los grandes éxitos. 2 segundos.' },
  medio:   { id: 'medio',   name: 'Medio',        clip: 1.0, points: 25,  tiers: ['facil', 'medio'],   era: 'beatlemania', blurb: 'Éxitos y clásicos de los discos. 1 segundo.' },
  dificil: { id: 'dificil', name: 'Difícil',      clip: 0.5, points: 50,  tiers: ['medio', 'dificil'], era: 'psychedelic', blurb: 'Canciones de álbum. Medio segundo.' },
  buff:    { id: 'buff',    name: 'Beatles Buff', clip: 0.2, points: 100, tiers: ['dificil', 'buff'],  era: 'late',        blurb: 'Rarezas y joyas escondidas. 0,2 segundos.' },
};

// Contrarreloj: tiempo total a elegir (segundos)
export const TIME_ATTACK_DURATIONS = [60, 120, 180];

// Trivia: segundos para responder cada pregunta, por dificultad
export const TRIVIA = {
  questions: 10,
  seconds: { facil: 20, medio: 20, dificil: 15, buff: 15 },
  blurb: {
    facil: 'Lo básico: miembros, discos y canciones famosas.',
    medio: 'Para quien conoce bien la historia de la banda.',
    dificil: 'Grabaciones, estudios y detalles para fans.',
    buff: 'Fechas exactas, números de catálogo y datos de sesión. Extremo.',
  },
};

// Completa la letra (los valores reales se aplican en el servidor; aquí solo se muestran)
export const LYRICS = {
  seconds: { facil: 45, medio: 60, dificil: 90, buff: 150 },
  perBlank: { facil: 3, medio: 5, dificil: 6, buff: 8 },
  hides: {
    facil: '3 palabras de 4 versos, con la primera letra y el largo como pista.',
    medio: '6 palabras de 4 versos, solo con el largo como pista.',
    dificil: '2 versos completos de 5, sin pistas.',
    buff: '4 versos completos de 6, sin pistas. Extremo.',
  },
};

// Adivina por la letra (los valores reales se aplican en el servidor; aquí solo se muestran)
export const LYRICS_GUESS = {
  seconds: { facil: 30, medio: 30, dificil: 25, buff: 20 },
  points: { facil: 10, medio: 25, dificil: 50, buff: 100 },
  shows: {
    facil: '4 versos de canciones muy conocidas.',
    medio: '2 versos de éxitos y clásicos.',
    dificil: '1 verso, lejos del estribillo.',
    buff: '1 verso de una rareza, lejos del estribillo. Extremo.',
  },
};

export const MAX_ATTEMPTS = 3;
export const REVEAL_SECONDS = 5;
