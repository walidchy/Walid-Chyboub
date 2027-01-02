// The small recordings from which Orbit puts an answer together that nobody could
// record in advance: the time, the result of a sum, a list of projects. Each is
// cut out of a whole sentence (tools/voice.py), so that it keeps the melody it has
// there: [name, what is written, what is said before it, what is said, what follows].
import {projects} from './knowledge.mjs';

const UNDER_TWENTY='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS='twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
export const inWords=n=>n<20?UNDER_TWENTY[n]:n===100?'one hundred':TENS[Math.floor(n/10)-2]+(n%10?'-'+UNDER_TWENTY[n%10]:'');
const ORDINALS={one:'first',two:'second',three:'third',five:'fifth',eight:'eighth',nine:'ninth',twelve:'twelfth',twenty:'twentieth',thirty:'thirtieth'};
const ordinal=n=>{const [ten,one]=inWords(n).split('-'),last=one||ten;return (one?ten+'-':'')+(ORDINALS[last]||last+'th')};
const DAYS='Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ');
const counting=(n,make,from=0)=>Array.from({length:n},(_,i)=>make(i+from));
const short=title=>title.replace(/ AI$/,'');
export const slugOf=title=>title.toLowerCase().replace(/ /g,'-');

const BITS=[
    // "It is eight | oh seven."
    ...counting(12,n=>['hour-'+n,'It is '+inWords(n),'','It is '+inWords(n)+',','oh five.'],1),
    ['minute-0','exactly.','It is eight,','exactly.',''],
    ...counting(9,n=>['minute-'+n,'oh '+inWords(n)+'.','It is eight,','oh '+inWords(n)+'.',''],1),
    // "Today is Monday, | the twenty-eighth."
    ...DAYS.map((day,n)=>['day-'+n,'Today is '+day+',','','Today is '+day+',','the twenty-eighth.']),
    ...counting(31,n=>['of-'+n,'the '+ordinal(n)+'.','Today is Monday,','the '+ordinal(n)+'.',''],1),
    // "That would be | forty-two." "Let us say | seven." "You rolled a | four."
    ['makes','That would be','','That would be:','forty-two.'],['say','Let us say','','Let us say,','forty-two.'],['rolled','You rolled','','You rolled,','a four.'],
    // "Then | seventy-five?"
    ['then','Then','','Then,','forty-two.'],['how-about','How about','','How about,','forty-two.'],['perhaps','Perhaps','','Perhaps,','forty-two.'],
    ...counting(101,n=>['number-'+n,n+'.','That would be:',inWords(n)+'.','']),
    // "I found three. | LifeOS, | AutoSphere, | and Food Relay." "Is it LifeOS, | or Daleel?"
    ['found-1','I found just one.','','I found just one.',''],...counting(projects.length-1,n=>['found-'+n,'I found '+inWords(n)+'.','','I found '+inWords(n)+'.',''],2),
    ['around','They are all around me.','','They are all around me.',''],['none','None of his projects does that.','','None of his projects does that.',''],
    ...projects.flatMap(({title})=>[['name-'+slugOf(title),short(title)+',','',short(title)+',','and more.'],['last-'+slugOf(title),'and '+short(title)+'.','DevBrain,','and '+short(title)+'.',''],['or-'+slugOf(title),'or '+short(title)+'?','Is it LifeOS,','or '+short(title)+'?','']]),
    // "No. | It was Daleel."
    ...['AutoSphere','Security Lab','GENESIS','Daleel','ATHAR'].map(title=>['was-'+slugOf(title),'It was '+title+'.','No.','It was '+title+'.','']),
    // "Does Aman use React?"
    ['yes','Yes, it does.','','Yes, it does.',''],['no','No, it does not.','','No, it does not.',''],['underneath','Underneath, yes.','','Underneath, yes.','']
];
// name: what is written when it is said.
export const bits=new Map(BITS.map(([name,shown])=>[name,shown]));
// For the recording: the three parts of the sentence, the middle one being kept.
export const takes=BITS.map(([name,,before,said,after])=>({name,before,said,after}));
