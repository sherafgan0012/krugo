'use strict';
const bank=[
[['Which planet is closest to the Sun?','Какая планета ближе всего к Солнцу?'],[['Mercury','Меркурий'],['Venus','Венера'],['Mars','Марс'],['Earth','Земля']],0],
[['How many sides does a hexagon have?','Сколько сторон у шестиугольника?'],[['Five','Пять'],['Six','Шесть'],['Seven','Семь'],['Eight','Восемь']],1],
[['Which ocean is largest?','Какой океан самый большой?'],[['Atlantic','Атлантический'],['Indian','Индийский'],['Pacific','Тихий'],['Arctic','Северный Ледовитый']],2],
[['Which city is the capital of Japan?','Какой город является столицей Японии?'],[['Kyoto','Киото'],['Osaka','Осака'],['Seoul','Сеул'],['Tokyo','Токио']],3],
[['How many minutes are in two hours?','Сколько минут в двух часах?'],[['120','120'],['100','100'],['90','90'],['60','60']],0],
[['What is the chemical symbol for oxygen?','Какой химический символ кислорода?'],[['Au','Au'],['O','O'],['H','H'],['Fe','Fe']],1],
[['Which animal is a mammal?','Какое животное является млекопитающим?'],[['Shark','Акула'],['Octopus','Осьминог'],['Dolphin','Дельфин'],['Trout','Форель']],2],
[['How many strings does a standard violin have?','Сколько струн у стандартной скрипки?'],[['Three','Три'],['Six','Шесть'],['Five','Пять'],['Four','Четыре']],3],
[['Which planet is known for its prominent rings?','Какая планета известна своими яркими кольцами?'],[['Saturn','Сатурн'],['Mercury','Меркурий'],['Mars','Марс'],['Earth','Земля']],0],
[['What is the largest land animal?','Какое наземное животное самое крупное?'],[['Giraffe','Жираф'],['African elephant','Африканский слон'],['Hippopotamus','Бегемот'],['Rhinoceros','Носорог']],1],
[['What is 9 multiplied by 7?','Сколько будет 9 умножить на 7?'],[['56','56'],['72','72'],['63','63'],['49','49']],2],
[['Which continent contains the Sahara?','На каком континенте находится Сахара?'],[['Asia','Азия'],['Europe','Европа'],['Australia','Австралия'],['Africa','Африка']],3],
[['What is the freezing point of pure water in Celsius at standard pressure?','При какой температуре по Цельсию замерзает чистая вода при стандартном давлении?'],[['0','0'],['10','10'],['-10','-10'],['100','100']],0],
[['How many squares are on a standard chessboard?','Сколько клеток на стандартной шахматной доске?'],[['81','81'],['64','64'],['49','49'],['100','100']],1],
[['Which gas makes up most of Earth’s atmosphere?','Какой газ составляет большую часть атмосферы Земли?'],[['Oxygen','Кислород'],['Carbon dioxide','Углекислый газ'],['Nitrogen','Азот'],['Helium','Гелий']],2],
[['Which instrument has black and white keys?','У какого инструмента есть чёрные и белые клавиши?'],[['Violin','Скрипка'],['Trumpet','Труба'],['Flute','Флейта'],['Piano','Фортепиано']],3]
];
function start(s,shuffle){s.questions=shuffle(bank).slice(0,5).map(([question,choices,correct])=>{const order=shuffle([0,1,2,3]);return {question,choices:order.map(i=>choices[i]),correct:order.indexOf(correct)}});s.round=0;s.answers={};s.scores=Object.fromEntries(s.players.map(id=>[id,0]))}
function answer(s,id,b){if(s.phase!=='playing'||b.round!==s.round||!Number.isInteger(b.option)||b.option<0||b.option>3||Object.hasOwn(s.answers,id))return false;s.answers[id]=b.option;if(b.option===s.questions[s.round].correct)s.scores[id]+=3;if(Object.keys(s.answers).length===s.players.length){s.round++;s.answers={};if(s.round===s.questions.length)s.phase='finished'}return true}
function view(s,id){const out={round:Math.min(s.round+1,s.questions.length),total:s.questions.length,score:s.scores[id]||0};if(s.phase==='playing'){out.question=s.questions[s.round].question;out.choices=s.questions[s.round].choices;out.answered=Object.hasOwn(s.answers,id);out.answerCount=Object.keys(s.answers).length}else if(s.phase==='finished')out.results=s.players.map(uid=>({id:uid,points:s.scores[uid]||0})).sort((a,b)=>b.points-a.points);return out}
module.exports={start,answer,view};
