// Words that mean the same, so that a sentence can be compared by what it means and
// not only by how it is put: "turn the sound up" is "raise the volume", and "who
// coded you" is "chkoun li sawbek". One line for each meaning: English and French
// words, then after the bar those of Darija and Arabic, in both scripts. Darija is
// kept by its consonants (sound() in recall.mjs), since nobody spells it like
// anybody else. A word may stand on more than one line.
export const MEANINGS=`
who: who whom qui | chkoun شكون مين
what: what which quoi que quel quelle quels quelles qu | chno chnou achno ach chnahowa ina achmen شنو اشنو اش ماذا اينا اشمن
where: where | fin فين اين وين
when: when quand | imta fo9ach امتى فوقاش متى
why: why pourquoi | 3lach 3lah علاش علاه لماذا ليش
how: how comment | kifach kif كيفاش كيف kidayr كيداير
much: many much combien | chhal شحال كم
you: you your yours yourself tu toi te ton ta tes vous votre vos t | nta nti dyalek lik 3lik bik rassek m3ak نتا نتي انت انتي ديالك ليك عليك بيك راسك معاك فيك kidayr كيداير
i: i me my mine myself je moi mon ma mes j m | ana dyali liya 3liya biya m3aya rassi fiya انا ديالي ليا عليا بيا معايا راسي فيا
he: he him his himself guy walid il lui son sa ses | howa dyalo lih 3lih bih m3ah fih هو ديالو ليه عليه بيه معاه فيه وليد
have: have has got own as avoir | 3ndek 3ndi 3ndo عندك عندي عندو
want: want wish veux voudrais envie | bghit bagh bghiti بغيت باغي بغيتي
can: can able could peux peut possible capable | 9der momkin قدر ممكن تستطيع
do: doing do fais fait faire done | dir dar دير دار تفعل
make: made built build builds building created create creates creator coded coder programmed developed designed wrote written constructed behind assembled construit cree createur programme concu developpe author maker powered | sawb sayeb sn3 barmej tsawb msawb صاوب صنع برمج تصاوب مصاوب صمم
maker: developer programmer engineer author maker creator owner boss company developpeur programmeur ingenieur createur |
speak: speak speaking talk talking speaks chat parle parler parles | hder هضر تكلم تتكلم
answer: answer answers answering reply respond response reponds repondre reponse | jaweb جاوب جواب
tell: tell say said telling dis dire raconte | goul gol 7ki 3awd قول قل حكي اخبرني
ask: ask asks asked asking question questions demander demande poser pose | sowel so2al سول سوال اسال
hear: hear hears hearing heard listen listens listening listened entends entendre ecoute ecoutes ecouter | sma3 سمع تسمعني اسمع
understand: understand understands understanding understood misunderstood comprends comprendre compris | fhem فهم تفهم مفهوم
know: know knows knowing knew sais sait savoir connais connait maitrise maitriser familiar | 3ref عرف تعرف
remember: remember remembers memory souviens rappelles memoire | 3a9el عاقل تتذكر
forget: forget forgot forgets delete erase oublie oublier efface | nsa نسى انس
learn: learn learns learning teach teaches apprends apprendre | t3ellem 3ellem تعلم علم
love: love loves like likes adore adores enjoy enjoys aime aimes aimer kiss | bghi 7ebb كنبغيك احب
prefer: favourite favorite prefer prefers preferred prefere preferee preferes preferer | mfeddel 3ajbek kay3ejbo مفضل فضل عاجبك
show: show shows display montre montrer affiche see look looks view watch voir regarde regarder | wri chouf وري شوف ارني انظر
see: see look looks looking view watch voir regarde regarder | chouf شوف انظر
thing: something anything thing things stuff chose choses truc trucs | 7aja حاجه شيء
beautiful: beautiful pretty nice lovely gorgeous cool awesome amazing great wonderful fantastic excellent perfect brilliant impressive incredible superb neat wow stunning magnificent beau belle joli jolie magnifique genial geniale incroyable impressionnant excellente parfait parfaite chouette superbe bravo chapeau incredible clean smooth | zwin wa3r mzyan nadi khatir زوين واعر مزيان ناضي رايع جميل ممتاز 3jeb عجب
good: good well fine ok okay bien bon bonne | mzyan bikhir labas مزيان بخير لاباس جيد kidayr كيداير
bad: bad terrible awful horrible worst poor useless garbage trash rubbish nul nulle mauvais mauvaise pire inutile suck sucks | khayb خايب
stupid: stupid dumb idiot silly fool moron bete stupide imbecile | 7mar mkellekh bhim حمار مكلخ غبي بهيم
smart: smart smarter clever intelligent genius bright malin | dki ذكي
wrong: wrong incorrect false mistake mistaken error errors faux fausse erreur trompes | ghalet ghalta غالط غلط خطا
true: true truth sure certain serious seriously honest vrai vraie serieux serieusement certain | bsse7 nit mt2eked بصح نيت متاكد حقا
lie: lie lies lying liar mens menteur | kdeb كدب
happy: happy glad excited delighted content contente heureux heureuse | fer7an فرحان سعيد
sad: sad unhappy depressed lonely alone upset triste deprime seul seule malheureux | 7zin bou7di حزين بوحدي
tense: stressed stress anxious angry nervous worried stresse enerve | m3esseb معصب
tired: tired exhausted sleepy fatigue fatiguee creve epuise sommeil | 3yan 3yit عيان عييت متعب تعبت
sick: sick ill malade | mrid مريض
bored: bored boring ennuie ennuyeux | m9elle9 مقلق الملل
hungry: hungry thirsty starving faim soif | jou3 ji3an الجوع جيعان جايع
eat: eat eats food manger mange manges drink drinks bois boire coffee tea pizza sandwich | akol ناكل كتاكل تاكل atay chreb اتاي شرب
day: day today days jour journee | nhar lyoum نهار يوم اليوم
date: date calendar month year | التاريخ تاريخ
time: time clock hour heure | sa3a wa9t ساعه الساعه وقت
weather: weather rain raining rainy sunny snowing cold temperature forecast meteo pluie pleut pleuvoir froid weekend wind windy storm | jaw chta berd الجو الشتا البرد الطقس
name: name names nom prenom | smiya smit اسم سميه سميت
age: age old born birthday anniversaire | 3mr عمر تزاد
live: lives live from home country city habites habite viens ville pays | saken mnin ساكن تسكن يسكن منين
work: work works working job jobs career employed business travail travaille travailler boulot emploi | khdem khdam khedma خدم خدام خدمه يعمل عمل
project: project projects portfolio app apps application applications realisations projet projets | machro3 machari3 مشروع مشاريع
site: site website webpage page websites | sit السيت الموقع موقع
skill: skill skills competence competences abilities stack technologies technology technologie techno tech framework frameworks tools abilities ability | maharat مهارات تكنولوجيا
code: code source repository repo github | الكود كود
study: study studies studying studied school university college degree education student graduate graduated graduation diploma exam etudes etudie etudier etudiant ecole universite diplome examen | 9ra 9raya قرا قرايه درس يدرس
experience: experience experienced internship internships intern stage stages | tajriba تجربه خبره الستاج
years: years year ans annees beginner junior senior | snin سنين
company: company companies employer entreprise entreprises societe firm | charika شركه
contact: contact reach email mail phone call message linkedin joindre contacter ecrire appeler adresse coordonnees | twasl 3iyet تواصل اتواصل الايميل النمره عيط
hire: hire hires hiring recruit employ recruiter recruiting embaucher recruter offer |
money: salary paid pay pays charge charges price cost rich money expensive salaire prix paye | khelles flous خلص الفلوس
married: married single girlfriend boyfriend wife husband couple celibataire marie | mzewej m2abes مزوج متزوج صاحبه
hobby: hobbies hobby passions loisirs sport football free | هوايات
photo: photo photos picture pictures image portrait ressemble | tsouira صوره تصويره
voice: voice voices sound sounds volume audio speaker speakers voix | sout صوت
loud: loud louder raise increase fort forte monte augmente toolow tooquiet toosoft | jehd tle3 3elli زيد طلع ارفع الجهد
quiet: quiet quieter quietly soft softer softly low lower whisper decrease reduce baisse moins doucement tooloud toohigh | chwiya n9ess nzel شويه نقص نزل اخفض
fast: fast faster quick quicker quickly speed hurry vite rapide rapidement accelere depeche tooslow | serbi zreb zerba سربي زرب الزربه اسرع
slow: slow slower slowly lentement ralentis toofast | tqel التقل تقل ابطا ببطء
move: move moves moving movement spin spinning rotate rotating turning bouge bouger tourne tourner | t7errek 7araka dour تحرك الحركه دور
stop: stop stops halt freeze pause arrete arreter | 7bess وقف حبس توقف
back: leave leaving exit quit return back out quitter quitte sors retour sortir revenir ramene | khrej rje3 خرج رجع اخرج رجعني
open: open launch ouvre ouvrir | 7ell حل افتح
sleep: sleep sleeping nap asleep bed rest dors dormir coucher repose | n3es نعس نام تنام رتاح
wake: wake awake waking reveille debout | fi9 nod فيق نوض استيقظ
off: off shutdown shut eteins eteindre | tfi طفي
game: game games play plays playing jeu jeux jouer joue jouons quiz | l3eb nl3bo لعب لعبه نلعبو
music: music song songs sing sings singing rap beatbox chante chanson chanter musique | ghenni غني اغنيه الموسيقى
dance: dance dances dancing danse danser trick tricks | chte7 شطح ارقص
joke: joke jokes funny laugh smile humor humour blague blagues drole rire sourire | nokta da7k نكته ضحك
story: story stories tale histoire | 9issa 7ikaya قصه حكايه
secret: secret secrets hidden hiding easter | serr سر
fact: fact facts interesting surprising fun amusant interessant | ma3louma معلومه
number: number numbers nombre numero chiffre | re9m رقم
guess: guess guessing devine deviner mind | خمن
count: count counting compte compter | 7seb حسب
colour: color colour colors colours red blue green pink yellow black purple couleur rouge bleu vert | loun اللون لون حمر زرق
machine: robot bot machine ai software program algorithm model human person real humain personne ia logiciel intelligence artificial artificielle | bnadem robot بنادم روبو روبوت انسان ذكاء
private: private privacy safe data record records recording recorded save saved saves store stored keep keeps kept spy spying spies track tracking send enregistres enregistre espionnes prive donnees gardes | sejjel jessess سجل تجسس معلوماتي محميه
friend: friend friends brother sister family ami amis famille | s7ab khout صحاب خوت اصدقاء
language: language languages langue langues francais french english anglais arabic arabe darija spanish german italian espagnol | loghat 3arbiya darija fransawiya ngliziya لغات اللغه العربيه الدارجه الفرنسيه الانجليزيه
help: help helps helping assist aide aider aidez | 3awn عاون ساعد مساعده
idea: idea ideas example examples suggestion suggestions options exemples idees | فكره
use: use uses using used utilise utiliser utilisent try essayer tester | sta3mel ستعمل jereb جرب
new: new newest latest last recent recently lately nouveau nouvelle neuf dernier derniere recemment | jdid akhir جديد اخر
first: first oldest earliest premier premiere ancien | lowel اول
best: best strongest top greatest better smarter meilleur meilleure meilleurs mieux | a7sen احسن افضل
big: big biggest bigger large huge grand grande gros | kbir كبير
hard: hard hardest difficult toughest complex difficile dur | s3ib صعيب
reason: reason reasons convince persuade raison raisons convaincs | 9ne3 قنع الاسباب
quality: qualities quality strengths different special stands qualites atouts forces |
begin: start begin starting commencer commence first | bda نبدا
wait: wait hold moment second minute attends attendre seconde patiente | tsenna sber blati تسنا صبر بلاتي دقيقه لحظه
bye: bye goodbye later ciao tchao revoir bientot adieu | bslama thalla بسلامه تهلا باي
hi: hello hi hey salut coucou hiya heya | ahlan مرحبا اهلا
thanks: thanks thank thankful grateful merci obliged appreciate appreciated | choukran شكرا
sorry: sorry apologize apologies desole desolee pardon | sme7 سمح اسف
win: passed won celebrate party succeeded reussi fete | nje7 نجح ربح
die: die dead dying kill killing suicide mourir suicider | nmout نموت الانتحار
space: space stars galaxy universe espace etoiles | fada الفضاء
screen: screen fullscreen ecran | الشاشه
near: zoom closer near approach rapproche pres | 9erreb قرب اقترب
far: farther further away recule loin | b3ed بعد ابتعد
news: news headlines actualites nouvelles | lakhbar الاخبار
alive: alive living conscious aware vivant | 7ay حي
useful: useful utile |
praise: | lhamdoulillah hamdoulah hmdlh الحمد
give: give donne donner donnez | 3ti عطي
`;
// Words that carry no meaning of their own here.
export const EMPTY='not else other others autre one ones most kind sort type a an the is are was were be been being am does did to of in at for with and or it its this that these those there some any just please as by if then than about so into over after before will would should may might us we our they them their le la les un une des du de d l et ou est sont es suis en au aux avec pour dans sur par ce cet cette c ca se s y ne n on nous | wach f b w chi had hadi hada hadak dak li lli homa hia mn m3a 3la و ف ب ل اللي ديال هاد هذا هذه هادي شي واش هل من في على إلى ان هي هما مع عن لي';
