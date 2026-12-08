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

export const MAX_ATTEMPTS = 3;
export const REVEAL_SECONDS = 5;
