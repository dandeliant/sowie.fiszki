/* 🗣️ Generator mówienia — które tematy pasują do którego rozdziału (dla kafelków w aplikacji).
   SF_SPEAK_MAP.u[idPodręcznika][unitN] = [id tematów], SF_SPEAK_MAP.t[id] = 'ikona tytuł'. Adres: mowienie.html?t=<id>.
   Te same dane co SF_SPEAK_UNITS w mowienie-data.js — po zmianie tam uruchom: node .claude/sftest/mow-map.js. */
(function (root) {
'use strict';
const u = {}, t = {"introduce":"👋 Przedstaw się",
"about-me":"🪪 O mnie, o nim, o niej",
"birthday":"🎂 Wiek i urodziny",
"where-from":"🌍 Skąd jesteś?",
"passport":"🛂 Paszport — wywiad",
"do-you-like":"😋 Do you like…?",
"likes-dislikes":"❤️ Lubi czy nie lubi?",
"food-there-is":"🥕 There is… / There are…",
"food-thoughts":"🍋 Smaki i opinie",
"how-many":"🔢 How many…?",
"quantifiers":"⚖️ Mało, dużo, każdy, oba…",
"art-there-is":"🖼️ Sztuka i media: there is / was",
"restaurant":"🍽️ W restauracji",
"shops":"🏪 Szukam sklepu",
"town":"🎡 W mieście",
"shops-perfect":"🛍️ Zakupy: ever, never, already, just",
"shops-must-cant":"🕵️ Na pewno / to niemożliwe",
"how-much":"💷 Ile to kosztuje?",
"animals-eat-live":"🐅 Co jedzą? Gdzie żyją?",
"animals-food":"🐻 Co lubi miś?",
"pet":"🐹 Czy ma zwierzątko?",
"weather":"🌦️ Jaka jest pogoda?",
"weather-clothes":"🧣 Pogoda i ubrania",
"beach":"🏖️ Na plaży",
"outdoor":"🥾 Na dworze",
"illness":"🤒 Co ci dolega?",
"routine":"⏰ Mój dzień",
"how-often":"📅 Jak często?",
"present-simple":"💬 Pełnym zdaniem",
"simple-continuous":"🕒 Zwykle czy teraz?",
"workplaces":"🏢 Miejsca pracy: at, in, on",
"prepositions":"📦 Gdzie jest piłka?",
"where-is-toy":"🛹 Gdzie jest deskorolka?",
"can":"💪 Umiem, nie umiem",
"be-have-got":"⚖️ Być czy mieć?",
"object-pronouns":"👉 Mnie, ciebie, jego…",
"have-to-jobs":"👷 Co muszą robić?",
"modals":"💪 Mogę i muszę",
"too-enough":"🌡️ Za bardzo, wystarczająco",
"whose":"🧦 Czyje to jest?",
"at-in-on-time":"🕒 at, in, on: kiedy?",
"yes-no":"✅ Tak czy nie?",
"numbers":"🔢 Liczby",
"years":"📜 Lata i daty",
"time":"🕐 Która godzina?",
"pictures":"🖼️ Obrazki i zdania"};
`
klasa1|2:be-have-got yes-no;3:numbers;4:introduce;5:animals-food pictures pet;6:do-you-like food-there-is;7:where-is-toy;8:yes-no
klasa2|2:at-in-on-time;3:weather-clothes;4:weather;5:animals-eat-live;6:likes-dislikes do-you-like;7:illness;8:town
klasa3|2:be-have-got prepositions;3:routine present-simple time;4:workplaces have-to-jobs;5:animals-eat-live;6:beach outdoor;7:can present-simple
klasa4|1:how-often present-simple;2:whose simple-continuous;3:be-have-got;4:weather-clothes whose;5:quantifiers how-many;6:town;7:where-from passport;8:birthday at-in-on-time
klasa5|1:town;3:outdoor;4:prepositions;5:food-thoughts restaurant;6:animals-eat-live;7:workplaces have-to-jobs;8:can how-often
klasa6|1:prepositions;2:too-enough;3:how-much shops;4:illness;5:modals;6:beach passport;7:birthday years;8:restaurant
klasa7|2:modals;4:weather;5:have-to-jobs;6:can;8:how-much too-enough
klasa8|3:object-pronouns;4:illness
startEn1|2:be-have-got;3:numbers weather-clothes;4:introduce likes-dislikes;5:animals-eat-live;6:do-you-like;7:illness;8:town weather
startEn2|3:routine birthday;4:have-to-jobs be-have-got;5:how-much shops;6:where-from;7:can;8:town modals
startEn3|1:town;5:restaurant;6:workplaces how-much;7:illness;8:modals
startEn4|3:art-there-is;4:weather;6:illness
numbers|1:numbers;2:numbers;3:numbers;4:numbers years
ordinals|1:birthday;2:birthday;3:birthday
pronouns|1:be-have-got;2:object-pronouns;3:whose;4:whose
tiger1|1:whose;3:introduce;4:food-there-is;5:animals-food can;6:where-is-toy
tiger2|1:prepositions;2:pet animals-food;3:weather-clothes;5:illness;6:town
tiger3|1:likes-dislikes;3:food-thoughts;4:routine;5:can;6:beach
kidscan1|5:can;6:do-you-like
joinbugsteam1|1:numbers;2:where-is-toy;3:yes-no;4:animals-food;5:do-you-like
bugsteam2|1:weather-clothes weather;2:animals-food;3:prepositions;5:do-you-like;6:town can
bugsteam3|1:animals-eat-live;3:routine;5:shops;6:outdoor
beHappy2|6:weather-clothes weather;7:animals-food;8:outdoor
superheroes2|1:prepositions;2:food-there-is do-you-like;3:routine
superheroes3|2:workplaces have-to-jobs;3:illness;5:prepositions
stayBrainy4|1:numbers;2:where-from be-have-got;3:whose how-much;5:can;6:food-there-is;7:time how-often;8:town
stepsplus4|2:be-have-got;5:animals-eat-live pet;7:routine how-often;8:present-simple
stepsplus5|2:how-many;6:where-from;7:about-me;myTown:town
together4|1:numbers introduce;2:weather-clothes;3:whose how-much;5:do-you-like quantifiers;6:about-me;7:routine how-often
together5|2:how-many;4:illness;5:too-enough;6:birthday;8:weather
together6|1:modals;2:modals;5:illness;6:simple-continuous;7:shops-perfect shops-must-cant shops
together7|1:art-there-is;5:how-much;6:workplaces;8:weather
brainy5|1:where-from weather;3:present-simple;4:how-often;6:shops;8:birthday
brainy6|1:have-to-jobs;2:prepositions;3:object-pronouns;4:animals-eat-live;5:food-thoughts restaurant;6:illness;7:modals
brainy7|2:weather-clothes;4:how-much;6:modals
link5|1:where-from passport;2:have-to-jobs;3:shops;8:quantifiers restaurant
englishA1|1:introduce;2:weather-clothes;3:where-is-toy;4:be-have-got;5:can;6:routine time;7:animals-eat-live
englishA2|2:shops how-much;5:illness;6:how-many quantifiers
goldExperienceA2|1:about-me likes-dislikes;4:how-much;8:weather;9:quantifiers
travelEnglish|1:passport;3:restaurant`.trim().split('\n').forEach(l => { const p = l.split('|'), o = u[p[0]] = {}; p[1].split(';').forEach(x => { const q = x.split(':'); o[/^\d/.test(q[0]) ? 'unit' + q[0] : q[0]] = q[1].split(' '); }); });
const API = { SF_SPEAK_MAP: { u, t } };
Object.assign(root, API);
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
