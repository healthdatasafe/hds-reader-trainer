import { localizeText, settings as hdsSettings } from 'hds-lib';

/**
 * The texts the trainer shows, in English and French. Same pattern as hds-forms-js: each text goes through hds-lib's
 * `localizeText`, so the language set with `applyLanguage` (hds-lib's preferred locales) applies to these texts and to
 * every hds-lib / hds-forms-js / hds-reader-ui text alike. `{var}` is replaced by `t`.
 */
export const TEXTS = {
  title: { en: 'HDS Reader trainer', fr: 'HDS Reader trainer' },

  'settings.title': { en: 'Settings', fr: 'Réglages' },
  'settings.endpoint': { en: 'Reader endpoint', fr: 'Adresse du Reader' },
  'settings.endpointHint': { en: 'An https address, or /reader through the dev server proxy.', fr: 'Une adresse https, ou /reader par le proxy du serveur de développement.' },
  'settings.endpointInvalid': { en: 'Enter an https address or a path starting with /.', fr: 'Saisissez une adresse https ou un chemin commençant par /.' },
  'settings.useDemo': { en: 'Demo Reader', fr: 'Reader de démo' },
  'settings.useProxy': { en: 'Dev proxy (/reader)', fr: 'Proxy de dev (/reader)' },
  'settings.appKey': { en: 'App key', fr: 'Clé d’application' },
  'settings.appKeyHint': { en: 'Kept in this tab’s memory only, unless you choose to remember it.', fr: 'Gardée en mémoire dans cet onglet uniquement, sauf si vous choisissez de la mémoriser.' },
  'settings.remember': { en: 'Remember on this device', fr: 'Mémoriser sur cet appareil' },
  'settings.rememberUnavailable': { en: 'The key can be remembered only on a backloop.dev address or on {host}.', fr: 'La clé ne peut être mémorisée que sur une adresse backloop.dev ou sur {host}.' },
  'settings.language': { en: 'Language', fr: 'Langue' },
  'settings.mode': { en: 'Mode', fr: 'Mode' },
  'mode.live': { en: 'Live: reads on the Reader', fr: 'Direct : lectures sur le Reader' },
  'mode.replay': { en: 'Replay: saved reads, nothing sent', fr: 'Rejeu : lectures enregistrées, rien n’est envoyé' },
  'language.en': { en: 'English', fr: 'English' },
  'language.fr': { en: 'Français', fr: 'Français' },

  'intake.title': { en: 'Document', fr: 'Document' },
  'intake.notice': { en: 'Synthetic charts or the anonymised D38 tables only.', fr: 'Uniquement des tableaux synthétiques ou les tableaux anonymisés D38.' },
  'intake.local': { en: 'The file stays in this browser. Only a live read sends it, to the Reader endpoint, when you start it.', fr: 'Le fichier reste dans ce navigateur. Seule une lecture en direct l’envoie, à l’adresse du Reader, quand vous la lancez.' },
  'intake.pick': { en: 'Choose a file (PNG, JPEG or PDF)', fr: 'Choisir un fichier (PNG, JPEG ou PDF)' },
  'intake.loaded': { en: '{name}, {size}', fr: '{name}, {size}' },
  'intake.rejected': { en: 'Only PNG, JPEG or PDF files.', fr: 'Uniquement des fichiers PNG, JPEG ou PDF.' },
  'intake.unreadable': { en: 'This file could not be read.', fr: 'Ce fichier n’a pas pu être lu.' },
  'intake.clear': { en: 'Remove', fr: 'Retirer' },
  'size.kb': { en: '{n} kB', fr: '{n} ko' },

  'zone.noDocument': { en: 'No document yet.', fr: 'Pas encore de document.' },
  'zone.pdf': { en: 'PDF document: {name}', fr: 'Document PDF : {name}' },
  'zone.chartPending': { en: 'The chart as read will appear here.', fr: 'Le tableau tel qu’il a été lu apparaîtra ici.' },

  'setup.title': { en: 'Run', fr: 'Lecture' },
  'setup.live.record': { en: 'Record this run (a JSON file to download; never the key, never the document)', fr: 'Enregistrer cette lecture (un fichier JSON à télécharger ; jamais la clé, jamais le document)' },
  'setup.live.needKey': { en: 'Paste the app key in the settings to read live.', fr: 'Collez la clé d’application dans les réglages pour lire en direct.' },
  'setup.live.needDocument': { en: 'Pick a document to read.', fr: 'Choisissez un document à lire.' },
  'setup.live.needEndpoint': { en: 'Enter a valid Reader endpoint.', fr: 'Saisissez une adresse de Reader valide.' },
  'setup.live.ready': { en: 'Ready: the document goes to {endpoint}.', fr: 'Prêt : le document part vers {endpoint}.' },
  'setup.replay.fixture': { en: 'Bundled synthetic recording', fr: 'Enregistrement synthétique fourni' },
  'setup.replay.pick': { en: 'Or a recording file (JSON)', fr: 'Ou un fichier d’enregistrement (JSON)' },
  'setup.replay.picked': { en: 'Recording: {name}', fr: 'Enregistrement : {name}' },
  'setup.replay.invalid': { en: 'This file is not a Reader recording (hds-reader-recording/1).', fr: 'Ce fichier n’est pas un enregistrement du Reader (hds-reader-recording/1).' },
  'setup.replay.none': { en: 'Choose a recording to replay.', fr: 'Choisissez un enregistrement à rejouer.' },
  'setup.replay.picture': { en: 'Without a picked document, the preset’s synthetic picture is shown.', fr: 'Sans document choisi, l’image synthétique du préréglage est affichée.' },
  'fixture.live-s-creighton-0003': { en: 'Live — synthetic handwritten chart (engine 0.55.1)', fr: 'Direct — tableau manuscrit synthétique (moteur 0.55.1)' },
  'fixture.chart-row-date': { en: 'UI replay, made up (not a read) — a row’s day asked then answered', fr: 'Rejeu d’interface, inventé (pas une lecture) — le jour d’une ligne demandé puis répondu' },
  'fixture.chart-busy-error': { en: 'UI replay, made up (not a read) — read refused “busy”, then failing', fr: 'Rejeu d’interface, inventé (pas une lecture) — lecture refusée « occupé », puis en échec' },

  'control.start': { en: 'Start the read', fr: 'Lancer la lecture' },
  'control.retry': { en: 'Try again', fr: 'Réessayer' },
  'control.leave': { en: 'End the session', fr: 'Terminer la session' },
  'control.refresh': { en: 'Read the draft again', fr: 'Relire le brouillon' },
  'control.phase.idle': { en: 'Not started.', fr: 'Pas commencée.' },
  'control.phase.working': { en: 'Working: {step}…', fr: 'En cours : {step}…' },
  'control.phase.done': { en: 'Status: {status}.', fr: 'Statut : {status}.' },
  'control.phase.busy': { en: 'The Reader is busy with another read. Try again in a moment.', fr: 'Le Reader est occupé par une autre lecture. Réessayez dans un instant.' },
  'control.phase.on-hold': { en: 'On hold: {code}.', fr: 'En attente : {code}.' },
  'control.phase.error': { en: 'Error: {code}.', fr: 'Erreur : {code}.' },
  'control.phase.closed': { en: 'Session ended: the Reader deleted it.', fr: 'Session terminée : le Reader l’a supprimée.' },
  'control.needsDocument': { en: 'The Reader asked for the document again: sent once more from memory.', fr: 'Le Reader a redemandé le document : renvoyé une fois depuis la mémoire.' },
  'control.step.open': { en: 'opening the session', fr: 'ouverture de la session' },
  'control.step.submit': { en: 'sending the document', fr: 'envoi du document' },
  'control.step.read': { en: 'reading', fr: 'lecture' },
  'control.step.answer': { en: 'sending the answer', fr: 'envoi de la réponse' },
  'control.step.draft': { en: 'reading the draft', fr: 'lecture du brouillon' },
  'control.versions': { en: 'Engine {engine}, KB {kb}', fr: 'Moteur {engine}, KB {kb}' },
  'control.unknown': { en: 'unknown', fr: 'inconnu' },
  'control.mode.live': { en: 'Live', fr: 'Direct' },
  'control.mode.replay': { en: 'Replay', fr: 'Rejeu' },
  'control.rows': { en: 'Rows’ first days', fr: 'Premiers jours des lignes' },
  'control.rowRefused.after': { en: 'This row would end after today.', fr: 'Cette ligne finirait après aujourd’hui.' },
  'control.rowRefused.overlap': { en: 'This row would overlap its neighbour.', fr: 'Cette ligne chevaucherait sa voisine.' },
  'control.answerFailed': { en: 'The answer was not taken: {code}.', fr: 'La réponse n’a pas été prise : {code}.' },
  'control.notRecorded': { en: 'This replay does not hold that answer: nothing was sent, and the replay stays where it was.', fr: 'Ce rejeu ne contient pas cette réponse : rien n’a été envoyé, et le rejeu reste où il était.' },
  'control.view.chart': { en: 'Digital chart', fr: 'Tableau numérique' },
  'control.view.chat': { en: 'Chat view', fr: 'Vue conversation' },
  'control.view.label': { en: 'What the document zone shows', fr: 'Ce que montre la zone du document' },
  'control.chatNote': { en: 'The run as her chat with the Reader would show it: a simulation over this session (no proposed document, no check against her record). Values decided here are local, as on the control screen.', fr: 'Le déroulé tel que sa conversation avec le Reader le montrerait : une simulation sur cette session (pas de document proposé, pas de comparaison avec son dossier). Les valeurs décidées ici restent locales, comme sur l’écran de contrôle.' },
  'control.noChart':{ en: 'No chart in the draft yet.', fr: 'Pas encore de tableau dans le brouillon.' },
  'control.modelLoading': { en: 'Loading the HDS model…', fr: 'Chargement du modèle HDS…' },
  'control.modelFailed': { en: 'The HDS model could not be loaded: the chart cannot be drawn.', fr: 'Le modèle HDS n’a pas pu être chargé : le tableau ne peut pas être dessiné.' },
  'control.box': { en: 'Row {row}, box {day}', fr: 'Ligne {row}, case {day}' },
  'control.questions': { en: 'The Reader’s questions ({n})', fr: 'Les questions du Reader ({n})' },
  'control.question.row': { en: 'Row {row}: its first day, under “Rows’ first days” above ({state}).', fr: 'Ligne {row} : son premier jour, sous « Premiers jours des lignes » ci-dessus ({state}).' },
  'control.question.unsupported': { en: 'Not supported here yet: the trainer cannot show or answer this question.', fr: 'Pas encore pris en charge ici : le trainer ne peut ni afficher ni répondre à cette question.' },
  'control.decisions': { en: 'Decisions kept here: {n} (the session API takes answers only).', fr: 'Décisions gardées ici : {n} (l’API de session ne prend que les réponses).' },
  'control.downloadRecording': { en: 'Download the recording', fr: 'Télécharger l’enregistrement' },
  'control.exportCorrections': { en: 'Export the corrections', fr: 'Exporter les corrections' },
  'control.exportHint': { en: 'Codes only (no picture, no date, no text): the file goes to HDS3, under _local/artifacts/.', fr: 'Codes seulement (ni image, ni date, ni texte) : le fichier va à HDS3, sous _local/artifacts/.' },
  'control.exportFailed': { en: 'No export: {reason}', fr: 'Pas d’export : {reason}' },
  'control.save': { en: 'Save this run', fr: 'Enregistrer cette lecture' },
  'control.saved': { en: 'Run saved in this browser.', fr: 'Lecture enregistrée dans ce navigateur.' },
  'control.localOnly': { en: 'A run of a picked document stays on this device: never commit real runs.', fr: 'Une lecture d’un document choisi reste sur cet appareil : ne jamais committer de vraies lectures.' },

  'score.title': { en: 'Score against a truth', fr: 'Score face à une vérité' },
  'score.truthBundled': { en: 'Use the test charts’ truth (set v1)', fr: 'Utiliser la vérité des tableaux de test (série v1)' },
  'score.truthPick': { en: 'Or a truth file (same format)', fr: 'Ou un fichier de vérité (même format)' },
  'score.truthLoaded': { en: 'Truth: {name} ({n} charts)', fr: 'Vérité : {name} ({n} tableaux)' },
  'score.truthInvalid': { en: 'Not a truth file: {reason}', fr: 'Pas un fichier de vérité : {reason}' },
  'score.noTruth': { en: 'Load a truth file to score the read.', fr: 'Chargez un fichier de vérité pour noter la lecture.' },
  'score.chart': { en: 'Chart of the truth', fr: 'Tableau de la vérité' },
  'score.chooseChart': { en: 'Choose a chart', fr: 'Choisir un tableau' },
  'score.noDraft': { en: 'No draft to score yet.', fr: 'Pas encore de brouillon à noter.' },
  'score.counts': { en: 'Read: {exact} exact, {partly} partly (right parts), {wrong} wrong, {notRead} not read, {mustAsk} not read (must ask), {absent} absent ({cells} boxes); {outside} outside the truth.', fr: 'Lecture : {exact} exactes, {partly} partielles (parties justes), {wrong} fausses, {notRead} non lues, {mustAsk} non lues (à demander), {absent} absentes ({cells} cases) ; {outside} hors de la vérité.' },
  'score.keptCounts': { en: 'After the decisions: {right} right, {wrong} wrong, {undecided} undecided.', fr: 'Après les décisions : {right} justes, {wrong} fausses, {undecided} non décidées.' },
  'score.diff': { en: 'Box by box', fr: 'Case par case' },
  'score.col.box': { en: 'Box', fr: 'Case' },
  'score.col.truth': { en: 'Truth', fr: 'Vérité' },
  'score.col.read': { en: 'Read', fr: 'Lu' },
  'score.col.verdict': { en: 'Read is', fr: 'Lecture' },
  'score.col.kept': { en: 'Kept', fr: 'Gardé' },
  'score.col.keptVerdict': { en: 'Kept is', fr: 'Gardé' },
  'score.empty': { en: '(empty)', fr: '(vide)' },
  'score.verdict.exact': { en: 'exact', fr: 'exacte' },
  'score.verdict.partly': { en: 'partly (right parts)', fr: 'partielle (parties justes)' },
  'score.verdict.right': { en: 'right', fr: 'juste' },
  'score.verdict.wrong': { en: 'wrong', fr: 'faux' },
  'score.verdict.not-read': { en: 'not read', fr: 'non lu' },
  'score.verdict.must-ask': { en: 'not read (must ask)', fr: 'non lu (à demander)' },
  'score.verdict.absent': { en: 'absent', fr: 'absente' },
  'score.verdict.outside': { en: 'outside the truth', fr: 'hors de la vérité' },
  'score.verdict.undecided': { en: 'undecided', fr: 'non décidé' },
  'score.onlyDiff': { en: 'Only the boxes not exact', fr: 'Seulement les cases pas exactes' },

  'runs.title': { en: 'Saved runs', fr: 'Lectures enregistrées' },
  'runs.notice': { en: 'Kept in this browser only. Never commit real runs: only synthetic ones may become fixtures.', fr: 'Gardées dans ce navigateur uniquement. Ne jamais committer de vraies lectures : seules les synthétiques peuvent devenir des fixtures.' },
  'runs.none': { en: 'No run saved yet.', fr: 'Aucune lecture enregistrée.' },
  'runs.export': { en: 'Export all (JSON)', fr: 'Tout exporter (JSON)' },
  'runs.import': { en: 'Import runs (JSON)', fr: 'Importer des lectures (JSON)' },
  'runs.imported': { en: '{n} runs imported.', fr: '{n} lectures importées.' },
  'runs.importFailed': { en: 'Not a runs file.', fr: 'Pas un fichier de lectures.' },
  'runs.replay': { en: 'Replay', fr: 'Rejouer' },
  'runs.delete': { en: 'Delete', fr: 'Supprimer' },
  'runs.compareA': { en: 'Compare A', fr: 'Comparer A' },
  'runs.compareB': { en: 'Compare B', fr: 'Comparer B' },
  'runs.source.fixture': { en: 'synthetic', fr: 'synthétique' },
  'runs.source.local': { en: 'local document', fr: 'document local' },
  'runs.noScore': { en: 'not scored', fr: 'non noté' },
  'runs.compare': { en: 'Run A against run B', fr: 'Lecture A face à lecture B' },
  'runs.compareNeedsScores': { en: 'Both runs need a score to be compared.', fr: 'Les deux lectures doivent être notées pour être comparées.' },
  'runs.otherTruth': { en: 'The two runs were scored against different charts.', fr: 'Les deux lectures ont été notées face à des tableaux différents.' },
  'runs.unchanged': { en: 'No box changed.', fr: 'Aucune case n’a changé.' },
  'runs.changed': { en: '{n} boxes changed', fr: '{n} cases ont changé' },

  'label.open': { en: 'Label pictures', fr: 'Étiqueter des images' },
  'label.back': { en: 'Back to the trainer', fr: 'Retour au trainer' },
  'label.title': { en: 'Label pictures', fr: 'Étiqueter des images' },
  'label.notice': { en: 'The pictures are opened from this device and only shown: never sent, never saved. The answers stay in this browser, without any file name.', fr: 'Les images sont ouvertes depuis cet appareil et seulement affichées : jamais envoyées, jamais enregistrées. Les réponses restent dans ce navigateur, sans aucun nom de fichier.' },
  'label.labeller': { en: 'Who labels?', fr: 'Qui étiquette ?' },
  'label.pickFiles': { en: 'Choose pictures (PNG, JPEG)', fr: 'Choisir des images (PNG, JPEG)' },
  'label.pickFolder': { en: 'Or a folder', fr: 'Ou un dossier' },
  'label.import': { en: 'Or carry on from an export (JSON)', fr: 'Ou reprendre un export (JSON)' },
  'label.imported': { en: '{n} labels taken up again.', fr: '{n} étiquettes reprises.' },
  'label.importFailed': { en: 'Not an export of labeller {labeller}.', fr: 'Ce n’est pas un export de l’étiqueteur {labeller}.' },
  'label.loading': { en: 'Opening the pictures: {done} of {total}…', fr: 'Ouverture des images : {done} sur {total}…' },
  'label.left': { en: 'Left out: {other} other files, {unreadable} unreadable, {same} already there.', fr: 'Laissés de côté : {other} autres fichiers, {unreadable} illisibles, {same} déjà là.' },
  'label.notKept': { en: 'This browser does not keep the answers: export them before closing this tab.', fr: 'Ce navigateur ne garde pas les réponses : exportez-les avant de fermer cet onglet.' },
  'label.picture': { en: 'Picture to label', fr: 'Image à étiqueter' },
  'label.question': { en: 'Is this a whole, flat, legible chart of this form (Creighton, 35 days by 6 rows)?', fr: 'Est-ce un tableau de ce formulaire (Creighton, 35 jours sur 6 lignes), entier, à plat et lisible ?' },
  'label.yes': { en: 'Yes', fr: 'Oui' },
  'label.no': { en: 'No: {reason}', fr: 'Non : {reason}' },
  'label.reason.cut': { en: 'cut', fr: 'coupé' },
  'label.reason.blurred': { en: 'blurred', fr: 'flou' },
  'label.reason.dark': { en: 'dark', fr: 'sombre' },
  'label.reason.covered': { en: 'covered', fr: 'masqué' },
  'label.reason.not-a-chart': { en: 'not a chart', fr: 'pas un tableau' },
  'label.reason.other': { en: 'other', fr: 'autre' },
  'label.previous': { en: 'Previous', fr: 'Précédente' },
  'label.next': { en: 'Next', fr: 'Suivante' },
  'label.position': { en: 'Picture {n} of {total} ({labelled} labelled)', fr: 'Image {n} sur {total} ({labelled} étiquetées)' },
  'label.done': { en: 'Every picture has a label.', fr: 'Toutes les images ont une étiquette.' },
  'label.export': { en: 'Export the labels', fr: 'Exporter les étiquettes' },
  'label.exportHint': { en: 'Codes and counts only: per picture, its SHA-256, its size, the answer and the reason. The file goes to HDS6.', fr: 'Codes et comptes seulement : par image, son SHA-256, ses dimensions, la réponse et la raison. Le fichier va à HDS6.' },
  'label.unshowable': { en: 'This picture cannot be shown: go to the next one.', fr: 'Cette image ne peut pas être affichée : passez à la suivante.' },
  'label.full': { en: 'Show at its own size', fr: 'Afficher en taille réelle' },
  'label.fit': { en: 'Fit to the screen', fr: 'Ajuster à l’écran' }
} as const;

export type TextKey = keyof typeof TEXTS;

export const LANGUAGES = ['en', 'fr'] as const;
export type Language = typeof LANGUAGES[number];

export function isLanguage (v: unknown): v is Language {
  return typeof v === 'string' && (LANGUAGES as readonly string[]).includes(v);
}

/** A text in the current language, `{var}` replaced */
export function t (key: TextKey, vars: Record<string, string | number> = {}): string {
  let text = localizeText(TEXTS[key]) ?? TEXTS[key].en;
  for (const [k, v] of Object.entries(vars)) text = text.split(`{${k}}`).join(String(v));
  return text;
}

/** Sets the language for the trainer's texts and for hds-lib's (its preferred locales); also `<html lang>` */
export function applyLanguage (language: Language): void {
  hdsSettings.setPreferredLocales([language]);
  if (typeof document !== 'undefined') document.documentElement.lang = language;
}

/** The browser's language when it is one of ours, else English */
export function browserLanguage (): Language {
  const tag = typeof navigator !== 'undefined' ? navigator.language : '';
  const lang = (tag ?? '').toLowerCase().split('-')[0];
  return isLanguage(lang) ? lang : 'en';
}
