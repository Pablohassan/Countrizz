/**
 * Les sons du jeu (direction artistique `docs/superpowers/specs/2026-12-04-countrizz-sons-direction-artistique.md`, choix
 * de l'utilisateur du 05/12) : des bruitages d'objets (feutre, gomme, tampon, cartes, horloge), des souffles pour le vol,
 * la bande-son de l'intro. Fabriqués par `scripts/sons/fabrique.py` et `intro.py` ; fichiers dans `public/sons/`.
 *
 * Web Audio : les navigateurs n'ouvrent le son qu'après un geste de l'utilisateur. Avant ce geste, rien n'est joué (et
 * rien ne l'est en retard : un son qui arrive après son image n'a plus de sens). Le réglage « Sons » (À propos) coupe tout.
 */
export type Son =
  | 'juste' | 'faux' | 'tampon' | 'refuse' | 'feutre' | 'serie' | 'bonus' | 'tic' | 'vol'
  | 'passeport' | 'page' | 'sceau' | 'record' | 'bouton' | 'intro';

/** Les sons préchargés au premier geste (l'intro se charge à part, dès son montage). */
export const SONS_DU_JEU: readonly Son[] = ['juste', 'faux', 'tampon', 'refuse', 'feutre', 'serie', 'bonus', 'tic', 'vol', 'passeport', 'page', 'sceau', 'record', 'bouton'];

/** Bruitages : lus un peu plus haut ou plus bas, un peu plus fort ou moins, pour ne jamais sonner deux fois pareil. */
const VARIABLES: ReadonlySet<Son> = new Set(['juste', 'faux', 'tampon', 'refuse', 'feutre', 'bonus', 'tic', 'page', 'bouton']);
const VARIE_DEMI_TONS = 0.5, VARIE_DB = 1.5;

export const fichierSon = (s: Son): string => `/sons/${s}.m4a`;

export interface Options {
  /** Départ différé (ms), sur l'horloge audio (plus juste qu'un `setTimeout`). */
  delaiMs?: number;
  /** Lire à partir de cet instant du fichier (s) : l'intro rejoint la vidéo en cours ; une fonction est lue au moment où
   *  le son part (le fichier a pu mettre du temps à charger). */
  debutS?: number | (() => number);
  /** Vitesse de lecture (le vol épouse la durée du vol). */
  taux?: number;
  gainDb?: number;
}

export interface Lecture { arreter(fonduS?: number): void }

/** Ce que le jeu demande au son du navigateur ; un double en test. */
export interface Moteur {
  /** Le son est permis (contexte audio en marche). */
  pret(): boolean;
  /** À appeler DANS un geste de l'utilisateur. */
  deverrouiller(): void;
  charger(url: string): Promise<unknown>;
  lancer(tampon: unknown, o: { delaiS: number; debutS: number; taux: number; gainDb: number }): Lecture | null;
}

const SILENCE: Lecture = { arreter() {} };

export function createSons(moteur: Moteur | null, enabled = true, hasard: () => number = Math.random) {
  let on = enabled;
  const tampons = new Map<Son, Promise<unknown>>();
  const charger = (s: Son) => {
    if (!moteur) return null;
    let t = tampons.get(s);
    if (!t) { t = moteur.charger(fichierSon(s)); t.catch(() => tampons.delete(s)); tampons.set(s, t); }
    return t;
  };
  return {
    get enabled() { return on; },
    setEnabled(v: boolean) { on = v; },
    /** Le son est permis : un geste a eu lieu (ou le navigateur l'autorise d'emblée : appli installée). */
    pret: () => !!moteur && moteur.pret(),
    deverrouiller() {
      if (!moteur || !on) return;
      moteur.deverrouiller();
      for (const s of SONS_DU_JEU) void charger(s)?.catch(() => {});
    },
    precharger(s: Son) { if (on) void charger(s)?.catch(() => {}); },
    jouer(s: Son, o: Options = {}): Lecture {
      if (!on || !moteur) return SILENCE;
      const t = charger(s);
      if (!t) return SILENCE;
      const demande = performance.now();
      let lecture: Lecture | null = null, arrete = false;
      void t.then((tampon) => {
        if (arrete || !on || !moteur.pret()) return;
        const varie = VARIABLES.has(s);
        const dt = varie ? (hasard() * 2 - 1) * VARIE_DEMI_TONS : 0;
        const dg = varie ? (hasard() * 2 - 1) * VARIE_DB : 0;
        // le temps passé à charger est pris sur le délai demandé (au premier son seulement)
        const delaiS = Math.max(0, ((o.delaiMs ?? 0) - (performance.now() - demande)) / 1000);
        lecture = moteur.lancer(tampon, { delaiS: o.delaiMs ? delaiS : 0, debutS: typeof o.debutS === 'function' ? o.debutS() : o.debutS ?? 0, taux: (o.taux ?? 1) * 2 ** (dt / 12), gainDb: (o.gainDb ?? 0) + dg });
      }, () => {});
      return { arreter(f = 0.15) { arrete = true; lecture?.arreter(f); } };
    },
  };
}
export type Sons = ReturnType<typeof createSons>;

/** Le souffle du vol est fait pour 7,5 s ; un vol dure 6,3 à 9 s (spec vol cinématique) : la lecture s'y ajuste. */
export const VOL_S = 7.5;
export const tauxVol = (dureeMs: number): number => Math.min(1.3, Math.max(0.75, dureeMs > 0 ? VOL_S / (dureeMs / 1000) : 1.3));

/** Chrono : un tic à chaque seconde qui change pendant les 5 dernières (pas à zéro : la partie finit). */
export const TIC_S = 5;
export const ticAJouer = (avant: number, maintenant: number, enMarche: boolean): boolean =>
  enMarche && maintenant !== avant && maintenant >= 1 && maintenant <= TIC_S;

/** « Sons » (À propos) : oui par défaut ; `'0'` mémorisé = non. */
export const sonsOn = (stored: string | null): boolean => stored !== '0';

/** Le moteur du navigateur (Web Audio) ; `null` sans Web Audio (tests, vieux navigateurs). */
export function moteurNavigateur(): Moteur | null {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  let ctx: AudioContext | null = null;
  const contexte = (): AudioContext => {
    if (!ctx || ctx.state === 'closed') ctx = new AC();
    return ctx;
  };
  return {
    pret: () => ctx?.state === 'running',
    deverrouiller() {
      // iPhone (iOS 17+) : jouer même interrupteur « silencieux » basculé, comme une vidéo
      try { const s = (navigator as { audioSession?: { type: string } }).audioSession; if (s) s.type = 'playback'; } catch { /* rien */ }
      try {
        const c = contexte();
        // un échantillon muet joué dans le geste : Safari n'ouvre le son qu'ainsi
        const b = c.createBufferSource(); b.buffer = c.createBuffer(1, 1, 22050); b.connect(c.destination); b.start(0);
        if (c.state !== 'running') void c.resume().catch(() => {});
      } catch { /* pas de son, le jeu continue */ }
    },
    charger: (url) => fetch(url)
      .then((r) => { if (!r.ok) throw new Error(`${url} : ${r.status}`); return r.arrayBuffer(); })
      .then((b) => new Promise<AudioBuffer>((ok, ko) => { contexte().decodeAudioData(b, ok, ko); })),
    lancer(tampon, o) {
      const c = ctx;
      if (!c || c.state !== 'running') return null;
      try {
        const src = c.createBufferSource(), g = c.createGain();
        src.buffer = tampon as AudioBuffer; src.playbackRate.value = o.taux; g.gain.value = 10 ** (o.gainDb / 20);
        src.connect(g); g.connect(c.destination);
        // l'intro rejoint la vidéo : le son sort avec la latence de sortie, on part d'autant plus loin
        const debut = o.debutS > 0 ? Math.min(o.debutS + (c.outputLatency || c.baseLatency || 0), src.buffer.duration) : 0;
        src.start(c.currentTime + o.delaiS, debut);
        return {
          arreter(f = 0.15) {
            try {
              const n = c.currentTime;
              g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(g.gain.value, n); g.gain.linearRampToValueAtTime(0, n + f);
              src.stop(n + f + 0.02);
            } catch { /* déjà fini */ }
          },
        };
      } catch { return null; }
    },
  };
}

/** Les sons de l'appli (un seul contexte audio) ; le réglage « Sons » est appliqué par App au démarrage. */
export const sons = createSons(moteurNavigateur());

/**
 * Branché une fois par App : le premier geste ouvre le son (et précharge les sons du jeu) ; chaque bouton de l'interface
 * fait son clic de carton (pas les réponses : elles ont leur propre son).
 */
export function brancherSons(s: Sons = sons): () => void {
  const geste = (e: Event) => {
    s.deverrouiller();
    const b = (e.target as Element | null)?.closest?.('button, [role="button"]');
    if (e.type === 'pointerdown' && b && !b.closest('.reponses, .reponses--drapeaux, .passeport')) s.jouer('bouton');
  };
  addEventListener('pointerdown', geste, true);
  addEventListener('keydown', geste, true);
  return () => { removeEventListener('pointerdown', geste, true); removeEventListener('keydown', geste, true); };
}
