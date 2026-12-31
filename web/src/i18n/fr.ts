import type { Messages } from './types';

export const fr: Messages = {
  modes: { flag: 'Drapeau', country: 'Pays', capital: 'Capitale' },
  prompts: { flag: 'Quel est son drapeau ?', country: 'Quel est ce pays ?', capital: 'Quelle est sa capitale ?' },
  home: { yourName: 'Ton nom', defaultName: 'Globetrotteur', namePrompt: 'Écris ton nom', nameRequired: 'Ton nom pour jouer !', play: 'Jouer', scores: 'Scores', about: 'À propos', language: 'Langue', soon: 'Bientôt', later: 'Plus tard', passport: 'Passeport {n}/{total}' },
  intro: { skip: 'Passer ›', videoLabel: 'Countrizz : une Terre en pâte à modeler tombe du ciel et montre la France' },
  level: { facile: 'Facile', normal: 'Normal', difficile: 'Difficile', easySubNamed: 'Pays nommé, vol lent, sans piège', easySubFar: 'Vol lent, réponses d’autres continents', normalSub: 'Vol lent, sans piège', hardSub: 'Vol rapide, voisins en piège' },
  mode: { back: '‹ Retour', player: 'Joueur :', choose: 'Choisis ton mode', record: 'Record', new: 'Nouveau', daily: 'Défi du jour', dailySub: '{mode} · 10 pays', dailyDone: '✓ {score} pts', dailyShare: 'Fait · toucher pour partager' },
  hud: { quit: 'Quitter', score: 'Score', secondsLeft: { one: '{seconds} seconde restante', other: '{seconds} secondes restantes' }, paused: 'Partie en pause', bonus: '+2 s' },
  reveal: { label: '{country} · {capital}', correct: 'Bonne réponse : {answer}', wrong: 'Raté : c’était {answer}' },
  passport: { label: 'Passeport : {n} tampons', streak: '×{n} de suite !', name: 'NOM', mode: 'MODE', date: 'DATE', number: 'N°', newRecord: 'NOUVEAU RECORD', skip: 'Toucher pour passer' },
  end: {
    timeUp: 'Temps écoulé !', modeLine: 'Mode {mode} · {name}', newRecord: 'Nouveau record !', points: { one: 'point', other: 'points' },
    correctOf: { one: '{correct} bonne réponse sur {total}', other: '{correct} bonnes réponses sur {total}' }, previousRecord: 'Ancien record : {score}', replay: 'Rejouer',
    changeMode: 'Changer de mode', scores: 'Scores', notSaved: 'Ton score ne peut pas être gardé sur cet appareil',
    daily: 'Défi du jour', share: 'Partager le résultat', copied: 'Résultat copié !',
    newStamps: { one: '+{n} nouveau tampon dans ton passeport', other: '+{n} nouveaux tampons dans ton passeport' },
  },
  scores: { title: 'Top scores', you: '· toi', replay: 'Rejouer', back: '‹ Retour', empty: 'Pas encore de score dans ce mode' },
  about: {
    title: 'À propos', back: '‹ Retour', install: 'Installer l’appli',
    installText: 'Countrizz sur ton écran d’accueil, jouable même sans réseau.',
    iosTip: 'Sur iPhone et iPad : touche Partager ⬆︎ puis « Sur l’écran d’accueil ».',
    share: 'Partager le jeu', shareText: 'Envoie Countrizz à tes amis et à ta famille.', linkCopied: 'Lien copié !',
    legal: 'Mentions et licences', vibrations: 'Vibrations', sounds: 'Sons',
  },
  loading: { text: 'Préparation du globe…' },
  errors: {
    oops: 'Oups !', loadTitle: 'Le globe n’a pas pu se charger', loadText: 'Vérifie ta connexion, puis réessaie.', retry: 'Réessayer',
    loadHint: 'Si le problème continue, recharge la page.',
    ohNo: 'Oh non !', unsupportedTitle: 'Ton navigateur ne peut pas afficher le globe',
    unsupportedText: 'Le globe 3D est le cœur du jeu : il n’y a pas de version sans lui.',
    unsupportedHint: 'Countrizz a besoin de WebGPU ou de WebGL 2. Essaie avec un navigateur récent : Chrome, Edge, Firefox ou Safari à jour.',
  },
  rotate: { title: 'Tourne ton téléphone', text: 'Countrizz se joue en portrait.', paused: 'Partie en pause' },
};
