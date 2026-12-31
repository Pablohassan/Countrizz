import type { Messages } from './types';

export const en: Messages = {
  modes: { flag: 'Flag', country: 'Country', capital: 'Capital' },
  prompts: { flag: 'Which is its flag?', country: 'Which country is this?', capital: 'What is its capital?' },
  home: { yourName: 'Your name', defaultName: 'Globetrotter', namePrompt: 'Type your name', nameRequired: 'Your name to play!', play: 'Play', scores: 'Scores', about: 'About', language: 'Language', soon: 'Soon', later: 'Later', passport: 'Passport {n}/{total}' },
  intro: { skip: 'Skip ›', videoLabel: 'Countrizz: a modelling-clay Earth falls from the sky and shows France' },
  level: { facile: 'Easy', normal: 'Normal', difficile: 'Hard', easySubNamed: 'Country named, slow flights, no traps', easySubFar: 'Slow flights, answers from other continents', normalSub: 'Slow flights, no traps', hardSub: 'Fast flights, neighbours as traps' },
  mode: { back: '‹ Back', player: 'Player:', choose: 'Pick your mode', record: 'Best', new: 'New', daily: 'Daily challenge', dailySub: '{mode} · 10 countries', dailyDone: '✓ {score} pts', dailyShare: 'Done · tap to share' },
  hud: { quit: 'Quit', score: 'Score', secondsLeft: { one: '{seconds} second left', other: '{seconds} seconds left' }, paused: 'Game paused', bonus: '+2 s' },
  reveal: { label: '{country} · {capital}', correct: 'Right: {answer}', wrong: 'Missed: it was {answer}' },
  passport: { label: 'Passport: {n} stamps', streak: '{n} in a row!', name: 'NAME', mode: 'MODE', date: 'DATE', number: 'NO.', newRecord: 'NEW RECORD', skip: 'Tap to skip' },
  end: {
    timeUp: 'Time’s up!', modeLine: '{mode} mode · {name}', newRecord: 'New record!', points: { one: 'point', other: 'points' },
    correctOf: { one: '{correct} right answer out of {total}', other: '{correct} right answers out of {total}' }, previousRecord: 'Previous best: {score}', replay: 'Play again',
    changeMode: 'Change mode', scores: 'Scores', notSaved: 'Your score can’t be saved on this device',
    daily: 'Daily challenge', share: 'Share result', copied: 'Result copied!',
    newStamps: { one: '+{n} new stamp in your passport', other: '+{n} new stamps in your passport' },
  },
  scores: { title: 'Top scores', you: '· you', replay: 'Play again', back: '‹ Back', empty: 'No score yet in this mode' },
  about: {
    title: 'About', back: '‹ Back', install: 'Install the app',
    installText: 'Countrizz on your home screen, playable even offline.',
    iosTip: 'On iPhone and iPad: tap Share ⬆︎ then “Add to Home Screen”.',
    share: 'Share the game', shareText: 'Send Countrizz to your friends and family.', linkCopied: 'Link copied!',
    legal: 'Credits & licences', vibrations: 'Vibration', sounds: 'Sound',
  },
  loading: { text: 'Getting the globe ready…' },
  errors: {
    oops: 'Oops!', loadTitle: 'The globe couldn’t load', loadText: 'Check your connection, then try again.', retry: 'Try again',
    loadHint: 'If it keeps happening, reload the page.',
    ohNo: 'Oh no!', unsupportedTitle: 'Your browser can’t show the globe',
    unsupportedText: 'The 3D globe is the heart of the game: there’s no version without it.',
    unsupportedHint: 'Countrizz needs WebGPU or WebGL 2. Try an up-to-date browser: Chrome, Edge, Firefox or Safari.',
  },
  rotate: { title: 'Turn your phone', text: 'Countrizz is played in portrait mode.', paused: 'Game paused' },
};
