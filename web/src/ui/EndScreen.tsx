import { lazy, Suspense, type ReactNode } from 'react';
import type { GameResult } from '../app/finish';
import type { CountryRecord } from '../data/types';
import type { Round } from '../game/rules';
import type { Lang } from '../game/types';
import { fill, plural, type Messages } from '../i18n';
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
}

/**
 * Fin : titre et ligne du mode, puis le passeport tamponné de la partie (spec 2026-11-29 : il remplace la carte crème F1 ; score
 * et bonnes réponses sur son sceau, « Nouveau record » sur sa page d'identité), les boutons dessous, utilisables tout de suite.
 */
export function EndScreen({ m, lang, name, result, rounds, records, onReplay, onChangeMode, onScores }: Props) {
  return (
    <div className="ecran fin">
      <div className="fin-haut">
        <div>
          <h1 className="fin-titre">{m.end.timeUp}</h1>
          <p className="fin-mode">{fill(m.end.modeLine, { mode: m.modes[result.mode], name })}</p>
        </div>
        <div className="fin-passeport">
          <p className="sr">{fillBold(plural(lang, result.correct, m.end.correctOf), { correct: result.correct, total: result.total })} · {result.score} {plural(lang, result.score, m.end.points)}{result.record ? ` · ${m.end.newRecord}` : ''}</p>
          <Suspense fallback={null}>
            <Passeport m={m} lang={lang} rounds={rounds} records={records} name={name} mode={m.modes[result.mode]} date={new Date(result.entry.at)}
              score={result.score} correct={result.correct} total={result.total} record={result.record} />
          </Suspense>
        </div>
        <div className="fin-boutons">
          <button type="button" className="bouton-violet fin-rejouer" onClick={onReplay}><span>{m.end.replay}</span></button>
          <div className="fin-rang2">
            <button type="button" className="bouton-nuit" onClick={onChangeMode}><span>{m.end.changeMode}</span></button>
            <button type="button" className="bouton-nuit" onClick={onScores}><span>{m.end.scores}</span></button>
          </div>
        </div>
        {result.previousBest !== null && <p className="fin-ancien">{fill(m.end.previousRecord, { score: result.previousBest })}</p>}
        {!result.saved && <p className="fin-perdu">{m.end.notSaved}</p>}
      </div>
    </div>
  );
}
