import { arrivalAltitude, arrivalZoom, limitingHalfAngle, overviewAltitude, type FramingParams, type Viewport } from './framing';
import { planFlight, type Flight, type FlightParams, type Pose } from './flight';
import { homePose } from './home';
import { northUp, rotate, toVec, type LngLat } from '../geo/vec';

export interface FrameTarget { areaKm2: number; cap: { center: LngLat; radiusDeg: number } }

export interface CountryFlight { minMs: number; maxMs: number; timeScale: number; peakShare: number }

/**
 * Dézoom du joueur pendant la question (09/12 : jamais de zoom avant, recul jusqu'à la vue d'ensemble) : `gestureSpan`,
 * rapport d'écart des doigts qui parcourt tout le recul ; `minOut`, recul minimal permis (pays déjà vu de haut) ;
 * `returnMs`, durée du retour au cadrage.
 */
export interface PinchParams { gestureSpan: number; minOut: number; returnMs: number }

export interface DirectorOptions {
  viewport: Viewport;
  framing: FramingParams;
  flight: Omit<FlightParams, 'alphaRad' | 'reducedMotion' | 'zoom'>;
  reducedMotion: boolean;
  /** Point survolé au démarrage, en vue d'ensemble. */
  start: LngLat;
  /**
   * Vols entre pays (spec 2026-12-04, vol cinématique) : durée bornée à [minMs ; maxMs], ralentie par `timeScale`, recul au
   * moins à `peakShare` de l'altitude de vue d'ensemble. Absent : les vols entre pays prennent `flight`.
   */
  countryFlight?: CountryFlight;
  /** Plafond des vols rapides vers un pays (niveau Difficile, 13/12) ; absent : celui de `flight`. */
  rapideCapMs?: number;
  /** Dézoom au pincement pendant la question ; absent : jamais ouvert. */
  pinch?: PinchParams;
  /** Démarrer sur la vue d'accueil « lever de Terre » (home.ts) plutôt qu'en vue d'ensemble au-dessus de `start`. */
  startAtHome?: boolean;
}

/**
 * Pose de la frame courante ; `cut` signale une coupe (mouvement réduit) que la couche de rendu peut fondre ; `pitch` :
 * tangage de la caméra (rad), non nul seulement autour de la vue d'accueil ; `axisY` : hauteur de l'axe optique à l'écran,
 * NDC — zone libre, camera/safeArea.ts.
 */
export interface FramePose extends Pose { cut: boolean; pitch: number; axisY: number }

/** Vol lancé : sa durée (le 3-2-1 s'y règle) et son issue — `true` à l'arrivée, `false` s'il a été remplacé avant. */
export interface FlightTicket { durationMs: number; arrived: Promise<boolean> }

const AXIS_Y = [0, 1, 0] as const;
/** Recadrage après un changement de viewport : vol court, sur place. */
const REFRAME_MS = { minMs: 300, maxMs: 600 } as const;

/**
 * Pilote de caméra, sans three ni React : la boucle de rendu appelle `update(now)` à chaque frame et place la
 * caméra en `dir · (1 + altitude)`, regard vers l'origine, `up` en haut. Le jeu attend `flyTo`.
 */
/** Options d'un vol vers un pays : `rapide`, le vol d'avant le 04/12 (niveau Difficile, spec 2026-12-09) même avec `countryFlight`. */
export interface FlyOptions { rapide?: boolean }

export class CameraDirector {
  private pose: Pose;
  private viewport: Viewport;
  /** Tout le canvas : la vue d'accueil s'y règle (maquette H3), sans zone libre ni axe décalé. */
  private full: Viewport;
  private framing: FramingParams;
  private readonly opts: DirectorOptions;
  private flight: { plan: Flight; startMs: number; settle: (arrived: boolean) => void; pitch: [number, number]; axis: [number, number] } | null = null;
  private pitch = 0;
  /** Hauteur de l'axe optique : courante, et celle que demande la zone libre. */
  private axisY = 0;
  private axisTarget = 0;
  /** À la vue d'accueil (ou en route vers elle) : un changement de viewport ne la recadre pas comme un pays. */
  private atHome = false;
  private now = 0;
  private reducedMotion: boolean;
  /** Rotation demandée ; effective seulement hors mouvement réduit. */
  private spinDegPerSec = 0;
  /** Calotte visée par le dernier vol ; `null` = vue d'ensemble. */
  private target: FrameTarget | null = null;
  private reframePending = false;
  /** Dézoom du joueur : facteur d'altitude affiché et visé (1 = cadrage du pays), ouvert ou non, retour en cours. */
  private pinchNow = 1;
  private pinchTarget = 1;
  /** Avancée du geste, de 0 (cadrage du pays) à 1 (vue d'ensemble), en échelle log. */
  private pinchU = 0;
  private pinchAllowed = false;
  private pinchReleased = false;
  private pinchReturn: { from: number; t0: number } | null = null;

  constructor(opts: DirectorOptions) {
    this.opts = opts;
    this.reducedMotion = opts.reducedMotion;
    this.viewport = opts.viewport;
    this.full = opts.viewport;
    this.framing = opts.framing;
    if (opts.startAtHome) {
      const h = homePose(opts.viewport);
      this.pose = { dir: h.dir, altitude: h.altitude, up: h.up };
      this.pitch = h.pitch;
      this.atHome = true;
    } else {
      const dir = toVec(opts.start);
      this.pose = { dir, altitude: overviewAltitude(opts.viewport, opts.framing), up: northUp(dir) };
    }
  }

  /**
   * Spec §5 : α est recalculé au redimensionnement. Le vol en cours finit tel qu'il a été planifié (aucun saut) ;
   * ensuite, ou tout de suite au repos, un vol court recadre la cible courante (ou la vue d'ensemble).
   */
  setViewport(v: Viewport, axisY = 0, full: Viewport = v): void {
    const same = (a: Viewport, b: Viewport) => a.width === b.width && a.height === b.height && a.fovYDeg === b.fovYDeg;
    if (same(v, this.viewport) && same(full, this.full) && axisY === this.axisTarget) return;
    this.viewport = v;
    this.full = full;
    this.axisTarget = axisY;
    if (this.flight) this.reframePending = true;
    else this.reframe();
  }

  /** Change le cadrage des vols suivants (page de calibration). */
  setFraming(p: FramingParams): void { this.framing = p; }

  /** Rotation lente au repos (degrés de longitude par seconde, vers l'ouest) ; 0 l'arrête ; suspendue en mouvement réduit (spec 2A §5.7). */
  setIdleSpin(degPerSec: number): void { this.spinDegPerSec = degPerSec; }

  /** Spec 2A §5.7, relu à chaud : le vol en cours finit tel quel ; les suivants coupent ; la rotation demandée attend. */
  setReducedMotion(on: boolean): void { this.reducedMotion = on; }

  /** Vole vers la calotte du pays ; `arrived` : true à l'arrivée, false si un autre vol le remplace. */
  flyTo(target: FrameTarget, o: FlyOptions = {}): FlightTicket {
    this.target = target;
    this.atHome = false;
    const dir = toVec(target.cap.center);
    const altitude = arrivalAltitude(target, this.viewport, this.framing);
    const c = o.rapide ? undefined : this.opts.countryFlight;
    const flight: Partial<FlightParams> | undefined = c ? {
      minMs: c.minMs, maxMs: c.maxMs, timeScale: c.timeScale,
      cinematic: { minPeakAltitude: c.peakShare * overviewAltitude(this.viewport, this.framing) },
    } : o.rapide && this.opts.rapideCapMs !== undefined ? { capMs: this.opts.rapideCapMs } : undefined;
    return this.flyToPose({ dir, altitude, up: northUp(dir) }, 0, this.axisTarget, arrivalZoom(target, this.viewport, this.framing), flight);
  }

  /**
   * Ouvre (question affichée) ou ferme (réponse, sortie) le dézoom au pincement ; fermé, la vue revient au cadrage du pays.
   * Dézoom seulement, au pincement seulement, jusqu'à la vue d'ensemble (09/12).
   */
  allowPinch(on: boolean): void {
    this.pinchAllowed = on && !!this.opts.pinch;
    if (!this.pinchAllowed) this.pinchReleased = true;
  }

  get pinchOpen(): boolean { return this.pinchAllowed; }

  /**
   * Écart des doigts avant / après le geste : `f` > 1 (doigts rapprochés) recule. Borné entre le cadrage du pays (aucun zoom
   * avant) et la vue d'ensemble (au moins `minOut`) ; un rapprochement de `gestureSpan` parcourt tout le recul.
   */
  pinch(f: number): void {
    if (!this.pinchAllowed || this.flight || !(f > 0)) return;
    const p = this.opts.pinch!;
    const cap = Math.max(p.minOut, overviewAltitude(this.viewport, this.framing) / this.pose.altitude);
    this.pinchU = Math.min(1, Math.max(0, this.pinchU + Math.log(f) / Math.log(p.gestureSpan)));
    this.pinchTarget = Math.exp(this.pinchU * Math.log(cap));
    this.pinchReleased = false;
    this.pinchReturn = null;
  }

  /** Doigts levés : la vue revient au cadrage du pays. */
  releasePinch(): void { if (this.pinchAllowed) this.pinchReleased = true; }

  /** Remonte à la vue d'ensemble au-dessus du point courant (même ticket que `flyTo`). */
  flyToOverview(): FlightTicket {
    this.target = null;
    this.atHome = false;
    return this.flyToPose({ ...this.pose, altitude: overviewAltitude(this.viewport, this.framing), up: northUp(this.pose.dir) });
  }

  /** Rejoint la vue d'accueil « lever de Terre », tangage compris (même ticket que `flyTo`). */
  flyToHome(): FlightTicket {
    this.target = null;
    this.atHome = true;
    // la zone libre ne vaut que pour les pays : l'accueil garde tout l'écran et l'axe au centre (revue finale 2A-4)
    const h = homePose(this.full);
    return this.flyToPose({ dir: h.dir, altitude: h.altitude, up: h.up }, h.pitch, 0);
  }

  private flyToPose(to: Pose, toPitch = 0, toAxis = this.axisTarget, zoom?: number, flight?: Partial<FlightParams>): FlightTicket {
    this.flight?.settle(false);
    // le dézoom du joueur est repris dans la pose de départ : aucun saut
    if (this.pinchNow !== 1) this.pose = { ...this.pose, altitude: this.pose.altitude * this.pinchNow };
    this.pinchNow = this.pinchTarget = 1;
    this.pinchU = 0;
    this.pinchAllowed = this.pinchReleased = false;
    this.pinchReturn = null;
    this.spinDegPerSec = 0;
    this.reframePending = false;
    const plan = planFlight(this.pose, to, {
      ...this.opts.flight,
      ...flight,
      zoom,
      alphaRad: limitingHalfAngle(this.viewport),
      reducedMotion: this.reducedMotion,
    });
    let settle!: (arrived: boolean) => void;
    const arrived = new Promise<boolean>((r) => { settle = r; });
    this.flight = { plan, startMs: this.now, settle, pitch: [this.pitch, toPitch], axis: [this.axisY, toAxis] };
    return { durationMs: plan.durationMs, arrived };
  }

  /** Vol court vers l'altitude que demande le viewport courant, même direction ; aucune promesse à résoudre. */
  private reframe(): void {
    if (this.atHome) {
      // l'altitude de l'accueil ne dépend pas du viewport ; le tangage suit le champ vertical
      this.pitch = homePose(this.full).pitch;
      this.axisY = 0;
      return;
    }
    const altitude = this.target
      ? arrivalAltitude(this.target, this.viewport, this.framing)
      : overviewAltitude(this.viewport, this.framing);
    if (Math.abs(altitude - this.pose.altitude) < 1e-9 && this.axisY === this.axisTarget) return;
    const plan = planFlight(this.pose, { ...this.pose, altitude }, {
      ...this.opts.flight,
      ...REFRAME_MS,
      alphaRad: limitingHalfAngle(this.viewport),
      reducedMotion: this.reducedMotion,
    });
    this.flight = { plan, startMs: this.now, settle: () => {}, pitch: [this.pitch, this.pitch], axis: [this.axisY, this.axisTarget] };
  }

  update(nowMs: number): FramePose {
    const elapsed = Math.max(0, nowMs - this.now);
    // plafonné : au retour d'un onglet caché (plus aucune image), la rotation ne rattrape pas toute l'absence
    const dt = Math.min(100, elapsed);
    this.now = nowMs;
    let cut = false;
    if (this.flight) {
      const { plan, startMs, settle, pitch, axis } = this.flight;
      const t = plan.durationMs === 0 ? 1 : (nowMs - startMs) / plan.durationMs;
      this.pose = plan.at(t);
      const s = Math.min(1, Math.max(0, t));
      const e = s * s * (3 - 2 * s);
      this.pitch = pitch[0] + (pitch[1] - pitch[0]) * e;
      this.axisY = axis[0] + (axis[1] - axis[0]) * e;
      if (t >= 1) {
        cut = plan.durationMs === 0;
        this.flight = null;
        settle(true);
        if (this.reframePending) {
          this.reframePending = false;
          this.reframe();
        }
      }
    } else if (this.spinDegPerSec !== 0 && !this.reducedMotion) {
      const dir = rotate(this.pose.dir, AXIS_Y, (-this.spinDegPerSec * Math.PI / 180) * (dt / 1000));
      this.pose = { ...this.pose, dir, up: northUp(dir) };
    }
    this.updatePinch(nowMs, elapsed);
    return { ...this.pose, altitude: this.pose.altitude * this.pinchNow, cut, pitch: this.pitch, axisY: this.axisY };
  }

  /** Sous les doigts, le dézoom suit de près (échelle log) ; au retour, une courbe lissée aux deux bouts, partie de la vue affichée. */
  private updatePinch(nowMs: number, elapsed: number): void {
    if (this.pinchReleased) {
      this.pinchReleased = false;
      this.pinchTarget = 1;
      this.pinchU = 0;
      this.pinchReturn = this.pinchNow !== 1 ? { from: Math.log(this.pinchNow), t0: nowMs } : null;
    }
    if (this.pinchReturn) {
      const s = Math.min(1, (nowMs - this.pinchReturn.t0) / (this.opts.pinch?.returnMs ?? 800));
      const e = s * s * s * (s * (s * 6 - 15) + 10);
      this.pinchNow = s >= 1 ? 1 : Math.exp(this.pinchReturn.from * (1 - e));
      if (s >= 1) this.pinchReturn = null;
    } else if (this.pinchNow !== this.pinchTarget) {
      const l = Math.log(this.pinchNow), c = Math.log(this.pinchTarget);
      const n = c + (l - c) * Math.exp(-elapsed / 110);
      this.pinchNow = Math.abs(n - c) < 1e-4 ? this.pinchTarget : Math.exp(n);
    }
  }
}
