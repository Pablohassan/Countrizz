import { lazy, Suspense, useState, type ReactNode } from 'react';
import type { GameResult } from '../app/finish';
import type { CountryRecord } from '../data/types';
import type { Round } from '../game/rules';
import type { Lang } from '../game/types';
import { fill, plural, type Messages } from '../i18n';
import type { ShareOutcome } from './share';
import './screens.css';

/** Le passeport de fin (spec 2026-11-29), chargé à la demande : hors du fichier principal. */
const Passeport = lazy(() => import('./passeport/Passeport'));

/** `fill`, les valeurs en gras (« <b>19</b> bonnes réponses sur <b>24</b> », maquette F1). */
export function fillBold(template: string, vars: Record<string, string | number>): ReactNode[] {
  return template.split(/(\{\w+\})/).map((part, i) => {
    const k = /^\{(\w+)\}$/.exec(part)?.[1];
    if (!k) return part;
    if (!(k in vars)) throw new Error(`fillBold : valeur manquante pour {${k}}`);
    return <b key={i}>{vars[k]}</b>;
  });
}

interface Props {
  m: Messages; lang: Lang; name: string; result: GameResult; rounds: Round[]; records: ReadonlyMap<string, CountryRecord>;
  onReplay(): void; onChangeMode(): void; onScores(): void;
  /** Tampons nouveaux dans la collection pendant cette partie (spec 2026-12-04 §4). */
  nouveaux?: number;
  /** Défi du jour (spec 2026-12-04 §5) : « Partager le résultat » à la place de « Rejouer » (une tentative par jour). */
  onShareDefi?: () => Promise<ShareOutcome>;
}

/**
 * Fin : titre et ligne du mode, puis le passeport tamponné de la partie (spec 2026-11-29 : il remplace la carte crème F1 ; score
 * et bonnes réponses sur son sceau, « Nouveau record » sur sa page d'identité), les boutons dessous, utilisables tout de suite.
 */
export function EndScreen({ m, lang, name, result, rounds, records, onReplay, onChangeMode, onScores, nouveaux = 0, onShareDefi }: Props) {
  const [copie, setCopie] = useState(false);
  return (
    <div className="ecran fin">
      <div className="fin-haut">
        <div>
          <h1 className="fin-titre">{onShareDefi ? m.end.daily : m.end.timeUp}</h1>
          <p className="fin-mode">{fill(m.end.modeLine, { mode: result.niveau ? `${m.modes[result.mode]} · ${m.level[result.niveau]}` : m.modes[result.mode], name })}</p>
        </div>
        <div className="fin-passeport">
          <p className="sr">{fillBold(plural(lang, result.correct, m.end.correctOf), { correct: result.correct, total: result.total })} · {result.score} {plural(lang, result.score, m.end.points)}{result.record ? ` · ${m.end.newRecord}` : ''}</p>
          <Suspense fallback={null}>
            <Passeport m={m} lang={lang} rounds={rounds} records={records} name={name} mode={m.modes[result.mode]} date={new Date(result.entry.at)}
              score={result.score} correct={result.correct} total={result.total} record={result.record} />
          </Suspense>
        </div>
        <div className="fin-boutons">
          {onShareDefi
            ? <button type="button" className="bouton-violet fin-rejouer fin-partager" onClick={() => { void onShareDefi().then((r) => setCopie(r === 'copied')); }}>
                <span>{copie ? m.end.copied : m.end.share}</span>
              </button>
            : <button type="button" className="bouton-violet fin-rejouer" onClick={onReplay}><span>{m.end.replay}</span></button>}
          <div className="fin-rang2">
            <button type="button" className="bouton-nuit" onClick={onChangeMode}><span>{m.end.changeMode}</span></button>
            <button type="button" className="bouton-nuit" onClick={onScores}><span>{m.end.scores}</span></button>
          </div>
        </div>
        {nouveaux > 0 && <p className="fin-nouveaux">{fill(plural(lang, nouveaux, m.end.newStamps), { n: nouveaux })}</p>}
        {result.previousBest !== null && <p className="fin-ancien">{fill(m.end.previousRecord, { score: result.previousBest })}</p>}
        {!result.saved && <p className="fin-perdu">{m.end.notSaved}</p>}
      </div>
    </div>
  );
}
