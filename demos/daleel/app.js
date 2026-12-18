const copy = {
  skip: ['Aller au contenu', 'دوز للمحتوى'],
  all: ['Tout', 'الكل'],
  remaining: ['À préparer', 'اللي باقي'],
  scope: ['Maroc  /  Documents de voyage', 'المغرب  /  وثائق السفر'],
  title: ['Passeport marocain', 'الباسبور المغربي'],
  subtitle: ['Préparez les pièces pour une demande au Maroc, pour une personne majeure.', 'وجد الوثائق باش تدفع طلب الباسبور فالمغرب لشخص بالغ.'],
  profile: ['Votre situation', 'الحالة ديالك'],
  type: ['Type de demande', 'نوع الطلب'],
  person: ['Pour qui ?', 'لمن؟'],
  first: ['Première demande', 'أول طلب'],
  renew: ['Renouvellement', 'تجديد'],
  local: ['Perte ou vol au Maroc', 'ضاع ولا تسرق فالمغرب'],
  abroad: ['Perte ou vol à l’étranger', 'ضاع ولا تسرق خارج المغرب'],
  adult: ['Adulte sans tutelle', 'شخص بالغ بلا وصاية'],
  protected: ['Adulte sous tutelle', 'شخص بالغ تحت الوصاية'],
  source: ['Source officielle', 'المصدر الرسمي'],
  review: ['Vérifié le 15 décembre 2026', 'تراجع نهار 15 دجنبر 2026'],
  list: ['Pièces à préparer', 'الوثائق اللي خاصك توجد'],
  formLink: ['Formulaire officiel', 'الاستمارة الرسمية'],
  printLabel: ['Imprimer / PDF', 'طبع اللائحة / PDF'],
  copyLabel: ['Copier la liste', 'انسخ اللائحة'],
  copied: ['Liste copiée', 'انسخت اللائحة'],
  copyUnavailable: ['Copie indisponible', 'النسخ ما تمكنش'],
  resetLabel: ['Tout décocher', 'حيد العلامات'],
  confirm: ['Décocher toutes les pièces de cette liste ?', 'واش بغيتي تحيد العلامات من هاد اللائحة؟'],
  notice: ['Guide indépendant. Confirmez les exigences sur le portail officiel avant le dépôt.', 'هاد الدليل مستقل. تأكد من الشروط فالموقع الرسمي قبل ما تدفع.'],
  saved: ['Progression enregistrée sur cet appareil.', 'التقدم ديالك محفوظ فهاد الجهاز.'],
  temporary: ['Sauvegarde indisponible sur cet appareil.', 'ما قدرناش نحفظو التقدم فهاد الجهاز.'],
  complete: ['Liste complétée', 'كملتي اللائحة'],
  form: ['Formulaire de demande', 'استمارة الطلب'],
  self: ['Remplissez, datez et signez la demande. Utilisez le code e-timbre à 16 chiffres pour les droits de timbre.', 'عمر الاستمارة ودير التاريخ ووقّعها. استعمل كود التمبر الإلكتروني ديال 16 رقم باش تخلص الرسوم.'],
  proxy: ['Un parent ou, à défaut, le représentant légal remplit, date et signe la demande. Le paiement utilise un e-timbre à 16 chiffres.', 'الأب ولا الأم، وإلا الممثل القانوني، كيعمر الاستمارة وكيدير التاريخ وكيوقّع. الأداء بتمبر إلكتروني ديال 16 رقم.'],
  identity: ['Carte nationale électronique', 'البطاقة الوطنية الإلكترونية'],
  identityText: ['Préparez une copie de la CNIE valide du demandeur.', 'وجد نسخة من البطاقة الوطنية ديال صاحب الطلب، خاصها تكون باقي صالحة.'],
  photo: ['Photo récente · 35 × 45 mm', 'تصويرة جديدة · 35 × 45 ملم'],
  photoText: ['De face, visage entièrement visible, sur fond bleu clair, blanc ou gris clair.', 'تصويرة من القدام، الوجه كامل باين، والخلفية زرقا فاتحة، بيضا ولا رمادية فاتحة.'],
  authority: ['Représentation légale', 'النيابة القانونية'],
  authorityText: ['Joignez une preuve de l’identité du représentant et de son pouvoir de représentation.', 'زيد وثيقة كتثبت هوية الممثل القانوني والصفة ديالو.'],
  previous: ['Ancien passeport', 'الباسبور القديم'],
  previousText: ['Présentez-le ou fournissez un justificatif indiquant ce qu’il est devenu.', 'جيب الباسبور القديم ولا وثيقة كتبرر شنو وقع ليه.'],
  loss: ['Déclaration de perte ou de vol', 'تصريح بالضياع ولا السرقة'],
  localText: ['Faites inscrire le numéro de l’ancien passeport dans la déclaration auprès de la police ou de la gendarmerie royale compétente.', 'دير التصريح عند الشرطة ولا الدرك الملكي المختص فالمنطقة. خاص يكون فيه رقم الباسبور القديم.'],
  abroadText: ['Déclarez les faits à la police locale ou, à défaut, au consulat ou à l’ambassade du Maroc. Faites préciser le numéro du passeport.', 'دير التصريح عند الشرطة المحلية، وإلا عند القنصلية ولا السفارة المغربية. خاص يكون فيه رقم الباسبور.'],
  representative: ['La déclaration revient au représentant légal.', 'الممثل القانوني هو اللي كيدير التصريح.']
};

const byId = id => document.getElementById(id);
const kinds = ['first', 'renew', 'local', 'abroad'];
const people = ['adult', 'protected'];
const storageKey = 'daleel.passport.v1';
const listKey = () => state.kind + '-' + state.guardian;
let state = { kind: 'first', guardian: 'adult', lang: 'fr', checked: [], lists: {} };
let pendingOnly = false;
let copyTimer;
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved && kinds.includes(saved.kind) && people.includes(saved.guardian)
      && ['fr', 'ary'].includes(saved.lang) && Array.isArray(saved.checked) && saved.lists && typeof saved.lists === 'object') {
    state = {
      ...state,
      kind: saved.kind,
      guardian: saved.guardian,
      lang: saved.lang,
      checked: [...new Set(saved.checked.filter(item => typeof item === 'string'))],
      lists: Object.fromEntries(Object.entries(saved.lists).filter(([, items]) => Array.isArray(items)))
    };
  }
} catch {
  // A damaged or inaccessible record should not prevent starting a fresh list.
}

const t = key => copy[key][state.lang === 'fr' ? 0 : 1];

function requirements() {
  const represented = state.guardian === 'protected';
  const rows = [
    ['form', t(represented ? 'proxy' : 'self')],
    ['identity', t('identityText')],
    ['photo', t('photoText')]
  ];
  if (represented) rows.push(['authority', t('authorityText')]);
  if (state.kind === 'renew') rows.push(['previous', t('previousText')]);
  if (['local', 'abroad'].includes(state.kind)) {
    rows.push(['loss', t(state.kind + 'Text') + (represented ? ' ' + t('representative') : '')]);
  }
  return rows;
}

function profileText() {
  return [t(state.kind), t(state.guardian)].join(' · ');
}

function updateFilter() {
  byId('all').setAttribute('aria-pressed', String(!pendingOnly));
  byId('remaining').setAttribute('aria-pressed', String(pendingOnly));
  for (const label of byId('items').children) {
    label.hidden = pendingOnly && label.querySelector('input').checked;
  }
}

function updateProgress() {
  const total = requirements().length;
  const count = state.checked.length;
  byId('bar').max = total;
  byId('bar').value = count;
  const progressText = count === total ? t('complete') : count + ' / ' + total;
  byId('bar').setAttribute('aria-valuetext', progressText);
  byId('count').textContent = progressText;
  byId('left').textContent = total - count;
  byId('done').hidden = count !== total;
  byId('profile-print').textContent = profileText();
  byId('reset').disabled = !count;
  updateFilter();
  state.lists[listKey()] = state.checked;
  let persistent = true;
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    persistent = false;
  }
  byId('storage').textContent = t(persistent ? 'saved' : 'temporary');
}

function render() {
  const french = state.lang === 'fr';
  document.documentElement.lang = state.lang;
  document.documentElement.dir = french ? 'ltr' : 'rtl';
  document.title = 'Daleel · ' + t('title');
  const language = byId('language');
  language.lang = french ? 'ary' : 'fr';
  language.querySelector('span').textContent = french ? 'الدارجة' : 'Français';
  document.querySelectorAll('[data-key]').forEach(node => {
    node.textContent = t(node.dataset.key);
  });
  for (const [id, options] of [['kind', kinds], ['guardian', people]]) {
    byId(id).replaceChildren(...options.map(value => new Option(t(value), value)));
    byId(id).value = state[id];
  }
  const rows = requirements();
  state.checked = rows.map(([key]) => key).filter(key => state.checked.includes(key));
  byId('items').replaceChildren(...rows.map(([key, detail]) => {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = state.checked.includes(key);
    input.onchange = () => {
      state.checked = input.checked ? [...state.checked, key] : state.checked.filter(item => item !== key);
      const moveFocus = pendingOnly && input.checked;
      updateProgress();
      if (moveFocus) {
        let next = label.nextElementSibling;
        while (next?.hidden) next = next.nextElementSibling;
        const first = byId('items').querySelector('label:not([hidden])');
        ((next || first)?.querySelector('input') || byId('all')).focus();
      }
    };
    const text = document.createElement('span');
    const title = document.createElement('strong');
    title.textContent = t(key);
    text.append(title, detail);
    label.append(input, text);
    return label;
  }));
  updateProgress();
}

for (const id of ['all', 'remaining']) {
  byId(id).onclick = () => {
    pendingOnly = id === 'remaining';
    updateFilter();
  };
}
for (const id of ['kind', 'guardian']) {
  byId(id).onchange = event => {
    pendingOnly = false;
    state[id] = event.target.value;
    const previous = state.lists[listKey()];
    state.checked = Array.isArray(previous) ? previous : [];
    render();
  };
}
byId('language').onclick = () => {
  state.lang = state.lang === 'fr' ? 'ary' : 'fr';
  render();
};
byId('reset').onclick = () => {
  if (confirm(t('confirm'))) {
    state.checked = [];
    render();
    byId('all').focus();
  }
};
byId('print').onclick = () => window.print();
byId('copy').onclick = async () => {
  const rows = requirements().map(([key, detail]) =>
    `${state.checked.includes(key) ? '[x]' : '[ ]'} ${t(key)} — ${detail}`
  );
  const text = [
    'Daleel · ' + t('title'),
    t('subtitle'),
    profileText(),
    state.checked.length + ' / ' + rows.length,
    '', ...rows, '',
    t('notice'),
    t('review'),
    document.querySelector('.source a').href
  ].join('\n');
  const status = byId('copy').querySelector('span');
  clearTimeout(copyTimer);
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const field = document.createElement('textarea');
      field.value = text;
      field.setAttribute('readonly', '');
      field.style.position = 'fixed';
      field.style.opacity = '0';
      document.body.append(field);
      try {
        field.select();
        if (!document.execCommand('copy')) throw new Error('Copy failed');
      } finally {
        field.remove();
        byId('copy').focus();
      }
    }
    status.textContent = t('copied');
  } catch {
    status.textContent = t('copyUnavailable');
  }
  copyTimer = window.setTimeout(() => {
    status.textContent = t('copyLabel');
  }, 1800);
};
render();
