// MDSMEDICINE · 쥐룡기어 V1.05 — 🇳🇱 서프리슬란트어(Frysk) 5,000단어 뉘앙스 통합 압축 사전 엔진
// - 원본 5개 사전 파일(1~5000번) 전량 파싱 통합 (단순 영어 고유명사 중복 제외 4601개 실용 어휘 100% 보존)
// - 각 항목: 네덜란드어 원형 - 1순위 정통 서프리슬란트어, 2순위(동의어/구어), 3순위(뉘앙스)

export interface FryskNuanceEntry {
  /** 1순위 정통 서프리슬란트어 */
  primary: string;
  /** 1~3순위 전체 뉘앙스 배열 */
  nuances: string[];
}

export interface FryskReverseNuanceEntry {
  /** 네덜란드어 원형 */
  nl: string;
  /** 1순위 정통 서프리슬란트어 */
  primary: string;
  /** 1~3순위 전체 뉘앙스 배열 */
  nuances: string[];
}

export type FryskNuancePreset = 'basic' | 'wadden' | 'glacier';

export const FRYSK_NUANCE_SOURCE_TOTAL = 5000;

/**
 * [V1.05] "1. ik - ik, 'k, iksels" 또는 "ik - ik, 'k, iksels" 형식의 5,000단어 뉘앙스 사전 파서
 */
export function parseFryskNuanceDict(rawLines: string): Record<string, FryskNuanceEntry> {
  const dict: Record<string, FryskNuanceEntry> = {};
  const lines = rawLines.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const match = trimmed.match(/^(?:\d+\.\s*)?([^\s-]+)\s*-\s*(.+)$/);
    if (!match) continue;
    const nlKey = match[1].toLowerCase().trim();
    const nuances = match[2]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (nlKey && nuances.length > 0 && !dict[nlKey]) {
      dict[nlKey] = {
        primary: nuances[0],
        nuances,
      };
    }
  }
  return dict;
}

/**
 * [V1.05] 경량 압축 내장 5,000단어 뉘앙스 사전 데이터 (4601개 실용 어휘 · 1~3순위 뉘앙스 완비)
 */
export const FRYSK_NUANCE_DICT_RAW = `ik - ik, 'k, iksels
je - do, jo, jimme
het - it, 't, dat
de - de, 'e
dat - dat, 't, wat
is - is, 's, bestiet
een - in, ien, 'n
niet - net, gjin
en - en, 'n
van - fan, út, oer
wat - wat, hokker, eat
we - wy, we
in - yn, binnen, oer
ze - sy, se, hja
hij - hy, er
te - te, om, by
zijn - wêze, syn, harren
op - op, oan, boppe
maar - mar, dochs, allinne
er - der, er, dêr
met - mei, tegearre mei
die - dy, dat, dejinge
voor - foar, earder, ta
heb - haw, ha, 'k ha
me - my, mysels
als - as, doe't, lykas
was - wie, wiene
ben - bin, binn'
om - om, rûnom, foar
dit - dit, dizze
mijn - myn, mines
aan - oan, by, op
n - in, 'n
u - jo, jimme
dan - dan, doe, as
naar - nei, ta, ferfelend
weet - wit, ken
hier - hjir, hjirwei
zo - sa, dus, daliks
jij - do, dû, jo
kan - kin, mei
geen - gjin, net ien
nog - noch, hieltyd
heeft - hat, besit
hem - him, er
wel - wol, goed, ja
ja - ja, jawol, wis
moet - moat, hoecht
wil - wol, winsket
hebben - hawwe, ha, besitte
goed - goed, bêst, moai
haar - har, hier, harres
nee - nee, né, net
hoe - hoe, hoefolle, op wat wize
nu - no, op dit stuit, hjoed-de-dei
waar - wêr, wier, guod
over - oer, foarby, oerbleaun
ook - ek, mei, allyksa
doen - dwaan, meitsje, sette
uit - út, ôf, foarby
zou - soe, soene
ga - gean, rint
of - of, oftewol, as
gaan - gean, rinne, reizgje
bent - bist, binne
mij - my, mysels
bij - by, neist, tichtby
al - al, alle, alhiel
ons - ús, ússels
had - hie, hiene
m - him, 'm
iets - eat, wat, in bytsje
daar - dêr, dêre, doe
jullie - jimme, jim
hebt - hast, hawwe
gaat - giet, ferrint
zal - sil, sille
kom - kom, komst
waarom - wêrom, wêrfoar
meer - mear, mar, fierder
deze - dizze, dit
t - it, 't
laat - lit, let, te let
moeten - moatte, hoege
kunnen - kinne, meie, by steat wêze
dus - dus, dêrom, sa
jou - dy, jo, dyn
denk - tink, mien, fyn
wie - wa, hokker
alles - alles, alhiel, elkenien
echt - echt, wier, oprjocht
doe - doch, dwaan, meitsje
door - troch, fia, oan
alleen - allinne, iensum, mar
s - 's, des
toch - dochs, lykwols, wol
zien - sjen, besjen, fernimme
eens - ris, ienris, iens
weg - wei, dyk, paad
man - man, keardel, echtgenoat
misschien - miskien, faaks, mooglik
laten - litte, tastean
nooit - nea, nimmer
nou - no, no ja, bêst
terug - werom, wer
zei - sei, spriek
mee - mei, tegearre
oké - okee, goed, akkoart
niets - neat, gjin ding
iemand - immen, ien
toen - doe, doe't, destiids
komt - komt, oankomt
even - efkes, eefkes, lyk
veel - in soad, folle, ferskate
onze - ús, úzes
gewoon - gewoan, normaal, sljochtwei
weten - witte, kenne
komen - komme, oankomme
mensen - minsken, lju, folk
nodig - nedich, needsaaklik
tot - oant, ta, oan
worden - wurde, reitsje
zeggen - sizze, prate, útdrukke
leven - libben, libje, bestean
tijd - tiid, skoft, perioade
weer - wer, waar, op 'e nij
twee - twa, beide
net - krekt, kreas, net
tegen - tsjin, oan, rûn
z - syn, 's
maken - meitsje, dwaan, feroarsaakje
omdat - omdat, om't, want
zit - sit, befynt him
uw - jo, jins
zeg - sis, hear, fertel
wordt - wurdt, rekket
hou - hâld, hâld fan
kijk - sjoch, besjoch, pas op
wij - wy, we
heel - hiel, tige, hielendal
gedaan - dien, makke, klear
altijd - altyd, hieltyd, ivich
mag - mei, kin
dood - dea, ferstoarn, libbenleas
zeker - wis, grif, seker
af - ôf, klear, wei
jaar - jier, jierren
hun - harren, har
dag - dei, dei!, hoi
jouw - dyn, jo
huis - hûs, wente, thús
dacht - tocht, miende
wilde - woe, wylde, woest
allemaal - allegear, allegearre, alles
vader - heit, faar
doet - docht, makket
wacht - wachtsje, wacht, bewekker
vrouw - frou, wiif, echtgenoate
kunt - kinst, kinne
zie - sjoch, merk op
keer - kear, reis, momint
andere - oare, oars
zoals - lykas, sa't, bygelyks
zij - sy, hja, se
geef - jow, jou, oerlangje
waren - wiene, guod, wêze
anders - oars, oare, oarsom
zich - him, har, himsels
willen - wolle, winskje, ferlangje
dank - tank, tanke, tankberens
erg - slim, tige, erch
bedankt - tanke, tige tank, betanke
wilt - wolst, wolle
geld - jild, sinten, kapitaal
één - ien, inkeld
spijt - spyt, berou
praten - prate, sprekke, kletse
werk - wurk, baan, arbeid
kon - koe, koene
iedereen - elkenien, elk, allegear
beter - better, sûner, foarút
moeder - mem, moer
staat - stiet, steat, tastân
niemand - nimmen, gjinien
gezien - sjoen, besjoen, oangeande
werd - waard, waarden
niks - neat, gjin ding
vinden - fine, tinke, ûntdekke
oh - och, oh, ach
binnen - binnen, yn, oer
zitten - sitte, ferbliuwe
zullen - sille, moatte
na - nei, neidat, efter
wist - wist, koe
vind - fyn, tink, mien
helpen - helpe, bystean, stypje
genoeg - genôch, foldwaande, tefreden
uur - oere, oer
elkaar - elkoar, inoar, mei-inoar
ging - gie, giene
hele - hiele, folsleine, hiel
sorry - sorry, it spyt my, ekskús
vast - fêst, wis, grif
neem - nim, pak, oannimme
leuk - leuk, moai, aardich
klaar - klear, ree, ôf
god - God, de Heare
alle - alle, eltse, allegear
maak - meitsje, doch
natuurlijk - fansels, natuerlik, wis
lang - lang, fier, stadich
bedoel - bedoel, mien
drie - trije
kwam - kaam, kamen
zegt - seit, sprekt
toe - ta, ticht, oan
hé - hé, hei, hoi
graag - graach, mei wille, leafst
eerste - earste, begjin, foarste
maakt - makket, docht
dingen - dingen, saken, guod
krijgen - krije, ûntfange, bemachtigje
alsjeblieft - asjebleaft, asjeblyft, graach
steeds - hieltyd, altyd, mar wer
ziet - sjocht, merkt op
vertellen - fertelle, sizze, ferslach dwaan
zonder - sûnder, bûten
deed - die, diene
houden - hâlde, bewarje, leafhawwe
hallo - hallo, goeie, hoi
idee - idee, gedachte, plan
achter - efter, nei, efteroan
geven - jaan, oerlangje, skinke
geweest - west, kaam
onder - ûnder, minder as, tusken
helemaal - hielendal, alhiel, folslein
mooi - moai, prachtich, kreas
blijven - bliuwe, stean bliuwe
kijken - sjen, besjen, glûpe
moest - moast, moasten
naam - namme, ropnamme
goede - goede, bêste, deugdsume
zag - seach, seagen
auto - auto, wein, koets
grote - grutte, flinke, belangrike
blijf - bliuw, hâld oan
luister - harkje, hear, lústerje
lijkt - liket, skynt
ooit - ea, ienris, oait
snel - fluch, gau, rap
paar - pear, stel, guon
vragen - freegje, fragen, fersykje
kun - kinst, kin
wanneer - wannear, as, hoenear
gebeurd - bard, foarfallen
vriend - freon, maat, kammeraat
meneer - menear, hear, baas
beetje - bytsje, stikje, wat
nieuwe - nije, farske, moderne
gek - gek, mâl, healwiis
want - want, omdat, om't
kinderen - bern, jonges, neiteam
hand - hân, poat, help
zorgen - soargje, soargen, noed
laatste - lêste, meast resinte, uterste
geweldig - geweldich, prachtich, fantastysk
mr - menear, hear
hadden - hiene, hienen
vraag - fraach, fersyk, freegje
zelfs - sels, ek noch
bang - bang, benaud, skrikken
enige - iennige, inkele, guon
eten - ite, iten, miel
nemen - nimme, pakke, meinimme
samen - tegearre, mei-inoar, gear
zelf - sels, eigen
geleden - lyn, ferlyn
hoor - hear, harkje, wis
gevonden - fûn, ûntdutsen
jongen - jonge, fint, knul
staan - stean, oerein stean
o - o, och, oh
denken - tinke, neitinke, miene
vandaag - hjoed, fan 'e dei
gezegd - sein, sprutsen
denkt - tinkt, mient
beste - bêste, leafste, treflikste
thuis - thús, yn hûs
heen - hinne, wei, nei ta
wereld - wrâld, ierde, ierdbol
jongens - jonges, manlju, maten
ken - ken, wit
eerst - earst, foarôf, earstkommende
eigen - eigen, persoanlik
zoon - soan, jonge
vertel - fertel, sis, praat
buiten - bûten, útsein, bûtenút
meisje - famke, faam, dochter
gelijk - gelyk, daliks, rjocht
morgen - moarn, moarntiid, de oare deis
probleem - probleem, swierrichheid, soarch
geloof - leauwe, leau, oertsjûging
alsof - as, krekt as, as wie it
halen - helje, ophelje, berikke
hen - harren, har, se
zouden - soene, soenen
hoop - hoopje, hoop, bult
elke - eltse, elts, iedere
vermoord - fermoarde, ombrocht
familie - famylje, sibben, gesin
politie - plysje, plysjemacht
verdomme - ferdomme, ferhip, bliksem
bijna - hast, skielk, op in hier nei
eigenlijk - eins, feitlik, yn werklikheid
mannen - manlju, mannen, keardels
wou - woe, winske
zat - siet, sêd, genôch
werken - wurkje, arbeidzje, funksjonearje
horen - hearre, harkje, thúshearre
vrienden - freonen, maten, kammeraten
precies - krekt, presys, eksakt
kind - bern, lytse, neikommeling
manier - manier, wize, gedrach
kleine - lytse, behindige, jonge
begrijp - begryp, snap, ferstean
geeft - jout, skinkt
houdt - hâldt, bewarret
hè - hè, net wier?, dochs?
orde - oarder, regel, kreas
verder - fierder, boppedat, foarút
rustig - rêstich, kalm, stil
wachten - wachtsje, ôfwachtsje, opwachtsje
krijg - krij, ûntfang
hoofd - holle, haad, baas
soms - soms, somtiden, wolris
stop - stopje, hâld op, stilstean
vroeg - betiid, frege, iere
daarom - dêrom, om dy reden
gebeurt - bart, fynt plak
volgens - neffens, lykas
dagen - dagen, deien
gehad - hân, meimakke
gemaakt - makke, dien, skepen
open - iepen, frij, oprjocht
krijgt - krijt, ûntfangt
kant - kant, side, râne
voel - fiel, fernim
zoek - sykje, wei, kwyt
vond - fûn, tocht
zaak - saak, winkel, oangelegenheid
bel - belje, skille, bel
werkt - wurket, funksjonearret
volgende - folgjende, oare, kommende
vanavond - fannacht, jûn, fan 'e jûn
kans - kâns, mooglikheid, lot
probeer - besykje, probearje
blij - bliid, lokkich, fleurich
best - bêst, goed, tige
gehoord - heard, fernommen
zoeken - sykje, opsykje, speurje
verteld - ferteld, sein
ding - ding, foarwerp, saak
oude - âlde, eardere, fersliten
tussen - tusken, middenyn
moment - momint, amerij, skoftke
pas - pas, stap, krekt
vijf - fiif
plaats - plak, doarp, stêd
zet - set, pleats, slach
prima - prima, bêst, treflik
geloven - leauwe, betrouwe
vindt - fynt, tinkt
stad - stêd, plak
pijn - pine, sear, fertriet
eruit - derút, út
slecht - min, slim, kwea
minuten - minuten, skoftke
hulp - help, stipe, bystân
brengen - bringe, ôfleverje, meisleepje
pak - pak, pakje, kostúm
school - skoalle, oplieding
jezelf - dysels, josels
hoeveel - hoefolle, watfoar oantal
broer - broer, bruorren
kamer - keamer, fertrek, romte
heet - hjit, hyt, skerp
plan - plan, foarnimmen, idee
spreken - sprekke, prate, rede hâlde
soort - soarte, type, slach
betekent - betsjut, hâldt yn
vier - fjouwer, fier
ligt - leit, rêst
haal - helje, pak, berik
ergens - earne, op in plak
juist - krekt, goed, rjocht
dokter - dokter, arts, genêshear
welke - hokker, watfoar
gebruiken - brûke, tapasse, benutte
ogen - eagen, blik
agent - agint, plysjeman, fertsjintwurdiger
blijft - bliuwt, hâldt oan
proberen - besykje, probearje, testen
later - letter, neitiid, oan 'e ein
ie - hy, er
word - wurd, reitsje
voordat - foardat, eardat, ear't
help - help, helpe, rêd
foto - foto, plaatsje, ôfbylding
vrij - frij, los, frijwat
zodat - sadat, dat
klopt - kloppet, strykt, is wier
dochter - dochter, famke
problemen - problemen, swierrichheden, soargen
gaf - joech, skonk
kent - ken, wit fan
week - wike, weak, sêft
water - wetter, focht
praat - praat, sprek, klets
beginnen - begjinne, úteinsette, starte
handen - hannen, poaten
bellen - belje, skille, bûlen
deur - doar, yngong
mis - mis, misse, mist
boven - boppe, oer, heger
eerder - earder, betider, leaver
groot - grut, flink, rom
plek - plak, stee, lokaasje
echte - echte, wiere, oprjochte
moeilijk - dreech, lestich, swier
baby - poppe, baby, lytse
spelen - boartsje, spylje, meidwaan
hoeft - hoecht, moat
zoveel - safolle, sa'n soad
sinds - sûnt, fan doe ôf
stoppen - stopje, ophâlde, útskeakelje
doden - deadzje, deaden, ombringe
vrouwen - froulju, frouljus, wiven
land - lân, steat, grûn
lekker - lekker, noflik, smaaklik
hetzelfde - itselde, gelyk, deselde
pakken - pakke, gripe, nimme
schat - skat, leafste, rykdom
verhaal - ferhaal, teltsje, ferslach
druk - drok, drokte, druk
waarschijnlijk - wierskynlik, faaks, mooglik
vergeten - ferjitte, fergetten
breng - bring, nim mei
snap - snap, begryp, ferstean
ervan - derfan, dêrfan
gebeuren - barre, foarfalle, plakfine
mooie - moaie, prachtige, kreaze
bloed - bloed, bloeden
bed - bêd, sliepplak, kribbe
dollar - dollar, jild
mevrouw - mefrou, frou
kreeg - krige, ûntfong
nacht - nacht, tsjuster
mogelijk - mooglik, tinkber, faaks
lopen - rinne, kuierje, gean
wees - wês, weesbern
gelukkig - lokkich, bliid, gelokkich
vermoorden - fermoardzje, ombringe, deadzje
maanden - moannen, tiid
nieuws - nijs, berjocht, tyding
waarheid - wierheid, de echte saak
hoi - hoi, goeie, hallo
bezig - dwaande, drok, oan 'e gong
papa - heit, heity, papa
liet - liet, lit
klinkt - klinkt, heart oan
sta - stean, steat
zaken - saken, hannel, dingen
reden - reden, oarsaak, motyf
zorg - soarch, noed, soargje
tien - tsien
voorbij - foarby, oer, lâns
hart - hert, moed, kearn
avond - jûn, jûntiid
schiet - sjit, fluch, sjitte
hoorde - hearde, fernom
terwijl - wylst, ûnderwilens, wêrby't
zes - seis
gekomen - kommen, oankommen
stel - stel, pear, oannimme
baas - baas, haad, lieder
schuld - skuld, ferantwurdlikens
vriendin - freondinne, faam, maat
the - de, it
begin - begjin, oanfang, start
duidelijk - dúdlik, helder, klear
vol - fol, hielendal, sêd
zult - silst, sille
rond - rûn, om, hinne
veilig - feilich, wis, beskerme
klein - lyts, behindich, jong
redden - rêde, befrije, helpe
ander - oar, oare, ferskillend
moord - moard, deaslach
eraan - deroan, dêroan
voelt - fielt, fernimt
jaren - jierren, leeftyd
gezicht - gesicht, antlit, eagen
zoiets - saeat, sawat, sokssawat
lichaam - lichem, liif, gestel
nummer - nûmer, getal, liet
wakker - wekker, wekker wurden, alert
ouders - âlden, âlders, heit en mem
per - per, mei, foar eltse
leren - leare, learen, stúdzje
ver - fier, fiere, ôfstan
eerlijk - earlik, oprjocht, rjochtfeardich
mam - mem, memmy
los - los, frij, ûnbûn
fout - flater, ferkeard, mis
telefoon - telefoan, tastel
fijn - fyn, noflik, moai
liefde - leafde, wille, genegenheid
liggen - lizze, rêste, sitte
meteen - daliks, fuortendaliks, direkt
mama - mem, memmy, mama
slapen - sliepe, rêste, pitten
mogen - meie, tastean, leafhawwe
zeer - sear, tige, hiel
dezelfde - deselde, itselde
vaak - faak, gauris, regelmjittich
alstublieft - asjebleaft, asjeblyft
vallen - falle, delkomme, stroffelje
lk - ik, 'k
houd - hâld, hâld fan
erop - derop, dêrop
neer - del, omleech, nei ûnderen
langs - lâns, foarby, by del
deel - diel, stik, part
oud - âld, earder, fersliten
stond - stie, stiene
buurt - buert, omkriten, wyk
belangrijk - wichtich, belangryk, grut
sterven - stjerre, ferstjerre, deagean
drinken - drinke, slokje, drank
rest - rest, oerbliuwsel, rêst
begrepen - begrepen, snapt, ferstien
baan - baan, wurk, rûte
dicht - ticht, tichtby, sletten
vergeet - ferjit, tink net oan
beneden - ûnder, omleech, ûnderoan
hoort - heart, thúsheart
jack - Jack, jas, jek
geval - gefal, sitewaasje, foarfal
tijdens - ûnder, by, yn 'e tiid fan
team - team, ploech, groep
vooruit - foarút, mar ta, foaroan
gebruikt - brûkt, tapast
kop - kop, holle, kopke
zetten - sette, pleatse, lizze
oke - okee, goed, bêst
oorlog - oarloch, striid, kriich
kennen - kenne, witte fan
vertelde - fertelde, sei
mezelf - mysels, my
hey - hei, hoi, hé
inderdaad - yndie, wier, sekuer
wapen - wapen, gewear, stik ark
john - John, Jan
geluk - lok, gelok, foarspoed
hield - hold, hie leaf
mond - mûle, bek, mûning
maakte - makke, die
rust - rêst, stilte, kalmte
weken - wiken, weake
betalen - betelje, ôfrekkenje, jild jaan
gegeven - jûn, skonk, feit
sir - menear, hear
klootzak - klootsek, smjunt, ezel
vertrouwen - fertrouwe, betrouwen, leauwe
ermee - dermei, dêrmei
overal - oeral, op alle plakken
neemt - nimt, pakt
anderen - oaren, oare minsken
recht - rjocht, rjochtút, wet
elk - elts, eltse, ieder
kantoor - kantoar, buro, wurkplak
tweede - twadde, oare
aardig - aardich, freonlik, leuk
daarna - dêrnei, doe, neitiid
vanaf - fanôf, sûnt, fan
hard - hurd, lûd, swier
vent - fint, keardel, man
liever - leaver, graach, earder
nam - naam, pakte
welkom - wolkom, gastfrij
stuk - stik, diel, stikken
onderzoek - ûndersyk, speurwurk, stúdzje
bewijs - bewiis, oantoaning, teken
eén - ien, inkeld
haat - haat, hate, ôfkear
veranderen - feroarje, wikselje, oanpasse
zin - sin, nocht, betsjutting
woord - wurd, term, belofte
vandaan - wei, fanôf, hjirwei
straks - aanst, daliks, letter
ontmoeten - moetsje, tsjinkomme, treffe
zus - sus, suster
film - film, bioskoopfilm
ontmoet - moetet, troffen
zichzelf - himsels, harsels
nieuw - nij, farsk, modern
kerel - keardel, fint, man
miljoen - miljoen
gebeld - belle, skille
ok - okee, goed, akkoart
new - nij
kwaad - lulk, kwea, lilk
werden - waarden, wurden
nergens - nearne, op gjin plak
allebei - beide, allebeide, tegearre
lieverd - leafste, skat, leave
gisteren - juster, de dei foar hjoed
minder - minder, leger, lytser
ervoor - derfoar, dêrfoar
verloren - ferlern, kwyt, wei
erin - deryn, dêryn
enkel - inkeld, mar, ankel
stil - stil, rêstich, kalm
boek - boek, wurk, bûk
noemen - neame, hjitte, oantsjutte
antwoord - antwurd, beskie, reaksje
pap - heit, pap, brij
miss - juffer, misse
probeerde - besocht, probearre
valt - falt, komt del
licht - ljocht, helder, net swier
gegaan - gien, rûn
geworden - wurden, rekke
informatie - ynformaasje, gegevens, nijs
pa - heit, pa
kwijt - kwyt, wei, ferlern
aarde - ierde, grûn, wrâld
konden - koene, koenen
gesproken - sprutsen, praat
slechte - minne, slimme, kweade
persoon - persoan, minske, yndividu
ziekenhuis - sikehûs, klinyk
hond - hûn, hûntsje
gevoel - gefoel, emoasje, yndruk
boos - lilk, lulk, kwea
grappig - grappich, komysk, nuver
ten - te, ta, oan
voorzichtig - foarsichtich, sekuer, kalm
normaal - normaal, gewoan, wenst
kapitein - kaptein, skipper, gesachfierder
mens - minske, persoan
meisjes - famkes, fammen
beschermen - beskermje, hoedzje, ferdigenje
nogal - frijwat, nochal, aardich
voelen - fiele, fernimme, taaste
degene - dejinge, dyjinge, wa't
eindelijk - einliks, op 't lêst, úteinlik
heren - hearen, manlju
loopt - rint, kuiert, giet
rijden - ride, fiere, reizgje
prachtig - prachtich, moai, skitterjend
vreemd - frjemd, nuver, ûnbekend
trouwen - trouwe, boaskje, yn it houlik trede
moordenaar - moardner, deadslagger
president - presidint, foarsitter
kopen - keapje, oanskaffe
hoezo - hoe sa?, wêrom?, hoe dat sa?
gevangenis - finzenis, sel, bajes
koffie - kofje, bakje
plezier - wille, nocht, fermaak
verkeerd - ferkeard, mis, fout
punt - punt, stip, saak
vechten - fjochtsje, stride, slaan
contact - kontakt, ferbining, oanrekking
meen - mien, bedoel, serieus
schip - skip, boat, fartúch
einde - ein, slot, ôfrin
verwacht - ferwachtet, rekkenet op
advocaat - abbekaat, rjochtsgelearde
begint - begjint, set útein
begon - begûn, sette útein
ziek - siik, net lekker, mislik
gang - gong, paad, faasje
enkele - inkele, pear, ien
stap - stap, treed, pas
erbij - derby, dêrby
gevraagd - frege, fersocht
heer - hear, menear, Heare
zomaar - samar, sûnder reden, gewoan
getrouwd - troud, boaske
jezus - Jezus, Kristus
serieus - serieus, earnstich, wier
pardon - pardon, ekskús, ferjouwing
herinner - tebinnenbringe, ûnthâlde, werom tinke
spel - spul, boartsjen, wedstriid
controle - kontrôle, tafersjoch, behearsking
he - hé, hè, hei
gebeurde - barde, foel foar
daarmee - dêrmei, dermei
seks - seks, frijen
grond - grûn, ierde, flier
opnieuw - op 'e nij, wer, fannijs
bedoelt - bedoelt, mient
stellen - stelle, pleatse, sette
acht - acht, achtte, oandacht
naartoe - hinne, nei ta
winnen - winne, oerwinne, fertsjinje
beloof - ûnthjit, beloof
perfect - perfekt, folmakke, treflik
waard - wurdich, weardefol
nadat - neidat, nei't
gebruik - gebrûk, gewoante, tapassing
veranderd - feroare, wiksele
mrs - mefrou, frou
gekregen - krigen, ûntfongen
juiste - krekte, goede, rjochte
michael - Michael, Michiel
schatje - skatsje, leafste, popke
begrijpen - begripe, snappe, ferstean
gingen - giene, gienen
leeft - libbet, bestiet
kwamen - kamen, oankamen
vroeger - eartiids, foarhinne, earder
leg - lis, pleats, út lizze
dames - dames, froulju
koning - kening, foarst
verlaten - ferlitte, fuortgean, iensum
lucht - loft, himel, rook
wapens - wapens, gewearen
verliezen - ferlieze, kwytreitsje
schieten - sjitte, fjurje
zeven - sân
probeert - besiket, probearret
langer - langer, mear
half - heal, healwei
behalve - útsein, bûten, op... nei
woorden - wurden, termen, taal
leger - leger, krychsmacht
meest - meast, it measte
slim - tûk, ferstannich, kloeck
ongeveer - sawat, rûchwei, likernôch
toekomst - takomst, moarn
brengt - bringt, leveret op
stuur - stjoer, stjoere, roer
spullen - guod, saken, dingen
geheim - geheim, ferburgen, stil
hierheen - hjirhinne, dizze kant op
sommige - guon, somlike, inkelde
trots - grutsk, trotsk, heechmoedich
relatie - relaasje, ferhâlding, bân
ongeluk - ûngelok, ûnheil, ramp
vraagt - freget, fersiket
gestolen - stellen, rôve, pikt
makkelijk - maklik, ienfâldich, licht
weinig - min, net folle, krap
tenminste - teminsten, alteast, yn alle gefallen
kracht - krêft, macht, sterkte
trek - lûk, nocht, sin oan iten
helpt - helpt, stipet
lief - leaf, aardich, sêft
eet - yt, ite
afgelopen - ôfrûn, foarby, lêst
men - men, immen, de minsken
lijken - lykje, lyk, deaden
frank - Frank, frijmoedich
wilden - woene, woenen
lange - lange, grutte, hege
werkte - wurke, funksjonearre
loop - rin, gong, piip
bekend - bekend, ferneamd, fertroud
genomen - nommen, pakt
meid - faam, famke, tsjinstfaam
hoef - hoech, hoef
ter - ta, te, oan
volgen - folgje, neirinnen, oerienkomme
gedood - deade, ombrocht
maand - moanne, tiidrek
voelde - fielde, fernom
nietwaar - net wier?, dochs?, of net?
val - fal, fâle, stroffelje
bewijzen - bewize, oantoane, bewizen
idioot - idioat, gek, healwize
belde - belle, skille
via - fia, troch, oer
slechts - mar, allinne, inkeld
slachtoffer - slachtoffer, troffen persoan
dienst - tsjinst, wurk, help
zodra - sadree't, sa gau as
onzin - ûnsin, flauwekul, kletspraat
leek - like, skynde, net-saakkundige
eentje - ientsje, ien
grootste - grutste, wichtichste
sturen - stjoere, ferstjoere, bestjoere
goeie - goeie, goede, bêste
george - George, Joris
feest - feest, partij, wille
vreselijk - ferskriklik, grouwélich, slim
erover - deroer, dêroer
erger - slimmer, minder, erch
raar - nuver, frjemd, gek
omhoog - omheech, nei boppen
slaap - sliep, sliepe, rêst
succes - súkses, slagjen, lok
wonen - wenje, ferbliuwe, húsmanje
vertrekken - fuortgean, ôfreizgje, fertrekke
gevaar - gefaar, risiko, bedriging
begonnen - begûn, úteinset
ieder - elts, ieder, elkenien
afspraak - ôfspraak, date, oerienkomst
ziens - oant sjen, oant letter
mocht - mocht, koe, leaf hie
absoluut - absolút, perfoarst, hielendal
vorige - foarige, lêste, eardere
lag - lei, leine
ene - iene, ien
hemel - himel, loft, paradys
zwarte - swarte, tsjustere
totdat - oant, oantdat
muziek - muzyk, klanken
oom - omke, oom
fantastisch - fantastysk, geweldich, prachtich
luisteren - harkje, lústerje, hearre
trouwens - trouwens, oerigens, boppedat
lezen - lêze, bestudearje
ruimte - romte, plak, hielal
naast - neist, by, tichtby
schuldig - skuldich, fout, ferantwurdlik
jawel - jawol, wis, grif
gered - rêden, befrijd
begrijpt - begrypt, snapt
vanwege - fanwegen, troch, om
gisteravond - justerjûn, foarige jûn
sterk - sterk, krêftich, fêst
peter - Peter, Piter
pistool - pistoal, gewear, fjoerwapen
noem - neam, hjit
tenzij - útsein as, of it moat wêze dat
droom - dream, dreame, winsk
camera - kamera, fototastel
straat - strjitte, dyk, wei
bank - bank, sitbank, jildbank
viel - foel, foelen
zolang - salang, salang't
vooral - foaral, benammen, yn it bysûnder
meeste - measte, grutste part
geest - geast, siel, spûk
bedrijf - bedriuw, saak, ûndernimming
verkeerde - ferkearde, foute, misse
woont - wennet, ferbliuwt
beide - beide, allebeide, twa
blijkbaar - blykber, nei alle gedachten, skynber
kijkt - sjocht, besjocht
verliefd - fereale, leafhawwend
geprobeerd - besocht, probearre
moesten - moasten, moast
verkopen - ferkeapje, hannelje
meter - meter, mjitapparaat
vuur - fjoer, brân, sjitte
slaan - slaan, klappe, reitsje
hotel - hotel, herberch, sliepplak
geweldige - geweldige, prachtige, treflike
gedacht - tocht, miend
rug - rêch, efterkant
drugs - drugs, ferdôvjende middels
let - pas op, let op, oandacht
iedere - eltse, elts, iedere
gaten - gatten, iepeningen, holten
lieve - leave, aardige, sêfte
doel - doel, bestimming, eachmerk
stierf - stoar, ferstoar
tv - tv, telefyzje
jammer - spitich, jammer, skande
lijst - list, oersjoch, râne
kleren - klean, kledaazje
gevaarlijk - gefaarlik, risikofol, net feilich
stom - dom, stom, ûnnoazel
vliegtuig - fleantúch, fleanmasine
excuseer - ekskusearje, pardon, ferjou
dragen - drage, oanhawwe, tile
jong - jong, jeugdich, lyts
betaald - betelle, ôfrekkene
namen - nammen, namen
kende - koe, wist fan
herinneren - tebinnenbringe, ûnthâlde, werom tinke
stomme - domme, stomme, nuvere
welk - hokker, watfoar
groep - groep, ploech, keppel
uh - eh, uh, nou
schrijven - skriuwe, notearje, op papier sette
huwelijk - houlik, trouwen, echt
bestaat - bestiet, libbet
geleerd - leard, bestudearre
schelen - skele, útmeitsje, ferskille
goedemorgen - goeie moarn, goemoarn
regels - regels, wetten, foarskriften
jonge - jonge, jeugdige, lytse
voorstellen - foarstelle, yntrodusearje, oanbiede
lukt - slagget, giet goed
prijs - priis, kosten, beleaning
missen - misse, ferlangje nei, misrinnen
gesprek - petear, praatsje, oerlis
vertelt - fertelt, seit
zover - safier, oant no ta
zak - sek, bûse, tas
deden - diene, dienen
gebracht - brocht, ôflevere
vanuit - fanút, fanôf
vertrouw - fertrou, betrou, leau
trekken - lûke, reizgje, ferfarre
verdomde - ferdomde, ferflokte
onderweg - ûnderweis, op paad
delen - diele, parten, stikken
gemist - mist, misrûn
leuke - leuke, moaie, aardige
direct - direkt, daliks, rjochtstreeks
daarvoor - dêrfoar, derfoar
raken - reitsje, oanreitsje, wurde
geraakt - rekke, troffen
gezin - gesin, húshâlding, famylje
dom - dom, ûnnoazel, stom
keuze - kar, opsje, beslissing
boot - boat, skip, skûtsje
vonden - fûnen, tochten
verleden - ferline, eartiids, foarby
situatie - sitewaasje, tastân, omstannichheid
tafel - tafel, boerd
band - bân, groep, lint
gedachten - tinzen, gedachten, ideeën
moe - wurch, slieperich, ôfmêde
duurt - duorret, nimt tiid
stem - stim, lûd, miening
zwaar - swier, dreech, lestich
vliegen - fleane, miggen
reis - reis, tocht, trip
partner - partner, maat, echtgenoat
shit - skyt, ferhip, rotsoai
vertaling - oersetting, fertaling
gestuurd - stjoerd, ferstjoerd
honger - honger, trek, sin oan iten
gebouw - gebou, pân, hûs
speelt - spilet, boartet
spreek - sprek, praat
geboren - berne, op 'e wrâld kommen
derde - tredde, ien tredde
luitenant - luitenant, ofsier
generaal - generaal, legerlieder
dronken - dronken, sêd, yn 'e oalje
kolonel - kolonel, ofsier
raad - rie, advys, riede
agenten - aginten, plysjes
regel - regel, rigel, foarskrift
red - rêd, befrij, help
henry - Henry, Hindrik
macht - macht, krêft, gesach
seconden - sekonden, amerij
gefeliciteerd - lokwinske, fan herte lokwinske
bureau - buro, kantoar, tafel
gast - gast, besiker, keardel
koud - kâld, fris, kil
dr - dokter, dr.
deal - deal, ôfspraak, hannel
oma - beppe, grutmem
rechter - rjochter, rjochterkant
ruzie - rûzje, striid, spul
vlucht - flecht, ûntsnapping, reis
liep - rûn, kuierre
gelooft - leaut, betrout
james - James, Jakob
tuurlijk - fansels, natuerlik, wis
liefje - leafke, skat, popke
bracht - brocht, levere ôf
arme - earme, stakker, behoeftige
grapje - grapke, aardichheid, gekheid
regelen - regelje, oarderje, yn oarder meitsje
gewerkt - wurke, arbeide
zeiden - seine, sprieken
teken - teken, sinjaal, symboal
lachen - laitsje, glimkje, wille hawwe
bericht - berjocht, tyding, nijs
keek - seach, besocht
oog - each, blik, útsjoch
hel - hel, ellinde, ferskrikking
show - show, foarstelling, sjen litte
arm - earm, earmoedich, lid
dansen - dûnsje, dûnsjen
sleutel - kaai, oplossing
moeite - muoite, ynspanning, lêst
dame - dame, frou
extra - ekstra, boppedat, mear
onmogelijk - ûnmooglik, net te dwaan
gebroken - brutsen, stikken, kapot
zoekt - siket, speuret
zweer - swar, swerre, ûnthjit
leggen - lizze, pleatse, delsette
lijk - lyk, dea lichem, lykje
kapot - stikken, kapot, brutsen
paul - Paul, Paulus
kaart - kaart, kaartsje, lânkaart
bleef - bleau, bleaune
club - klup, feriening, groep
dode - deade, ferstoarne, libbenleaze
ma - mem, ma
uiteindelijk - úteinlik, op 't lêst, einliks
sneller - flugger, hurder, rapper
wet - wet, regel, foarskrift
brand - brân, fjoer, brâne
negen - njoggen
leiden - liede, bestjoere, foargean
aantal - oantal, tal, hoemannichte
verdwenen - ferdwûn, wei, fuort
wegwezen - fuortwêze, opkrassen, meitsje datst fuortkomst
max - Max, maksimaal
helaas - spitigernôch, helaas, jammer
mijne - mines, de mine, myn
zon - sinne, sinneljocht
volg - folgje, gean efteroan
bal - bal, kûgel, dûnsfeest
plannen - plannen, planne, foarnimmens
zwanger - swier, yn ferwachting
tijdje - skoftke, tiidsje, momint
eind - ein, slot, útein
komaan - kom op, komoan, foarút
i - ik, I
amerika - Amearika, de Feriene Steaten
operatie - operaasje, yngreep, aksje
betrokken - belutsen, behelle, bewolke
lastig - lestich, dreech, ferfelend
gebied - gebiet, krite, terrein
persoonlijk - persoanlik, eigen, sels
diep - djip, yntins, leech
a - a, in
respect - respekt, earbied, acht
maat - maat, freon, grutte
steek - stek, styk, prik
liegen - lige, ûnwierheid sprekke
kerk - tsjerke, godshûs
wedstrijd - wedstriid, spul, striid
schoenen - skuon, fuotark
raak - rekke, treffe, reitsje
bar - bar, kafee, kroech
rijk - ryk, begoedige, keninkryk
meestal - meastentiids, meastal, gewoanwei
witte - wite, blanke, ljochte
missie - missy, opdracht, taak
waarvoor - wêrfoar, wêrom
midden - midden, sintrum, tuskenyn
lijn - line, streek, tou
kost - kostet, iten, kost
waarop - wêrop, dêrop
brief - brief, skriuwen, berjocht
mary - Mary, Marije
rij - rige, ryd, rigele
beiden - beide, allebeide
r - r
getuige - tsjûge, eachtsjûge
hoeven - hoege, moatte, hoef
cool - koel, gaaf, moai
meiden - fammen, famkes
amerikaanse - Amerikaanske
rot - rot, ferrotte, min
gekocht - kocht, oanskaft
gezet - set, pleatst, dellein
rode - reade, read
kwalijk - kwealik, slim, ferkeard
aanval - oanfal, stoarmrin, bui
adres - adres, wenplak
feestje - feestje, partijke
aandacht - oandacht, omtinken, fokus
eer - ear, eare, respekt
risico - risiko, gefaar, kâns
zee - see, oseaan, wetter
hoog - heech, boppe, lûd
ziel - siel, geast, hert
bevel - befel, opdracht, oarder
rechercheur - resjersjeur, speurder
kiezen - kieze, útkieze, stimme
volledig - folslein, hielendal, kompleet
computer - kompjûter, rekkenmasine
gelezen - lêzen, bestudearre
sarah - Sarah, Sara
kont - kont, efterste, gat
zelfmoord - selsmoard, selsdeading
hopelijk - hooplik, sa't wy hoopje
daarvan - dêrfan, derfan
gewonnen - wûn, oerwûn
uitleggen - útlizze, ferklearje, dúdlik meitsje
les - les, ûnderwiis, learing
paard - hynder, hynst
slag - slach, klap, striid
sprak - spriek, prate
winkel - winkel, saak, hannel
angst - eangst, bangens, skrik
sluiten - slute, tichtdwaan, einigje
zuster - suster, sus, ferpleechster
planeet - planeet, wrâld
wagen - wein, auto, weagje
bereiken - berikke, helje, oankomme
sluit - slút, docht ticht
interessant - nijsgjirrich, ynteressant, boeiend
beloofd - ûnthjitten, beloofd
dromen - dreame, dreamen, winsken
muur - muorre, wand, skieding
verdachte - fertochte, skuldige
positie - posysje, plak, stân
laatst - lêst, koartlyn, lêsten
zaten - sieten, siet
zul - sil, silst
bekijken - besjen, oansjen, ûndersykje
wisten - wisten, koene
rennen - drave, rinne, flechtsje
helft - helte, healwei
zulke - sokke, soksoarte, sa'n
warm - waarm, hjit, freonlik
park - park, plantsoen, tún
ls - is, as
leeg - leech, iel, sûnder ynhâld
ontdekt - ûntdutsen, fûn
broek - broek, bûse
stelen - stelle, rôvje, pikke
lul - lul, kletse, ezel
bezoek - besite, besyk, gast
sergeant - sersjant, ûnderofsier
dieren - bisten, dieren
keus - kar, opsje, beslissing
gewond - ferwûne, sear dien
gevallen - fallen, gefallen, sitewaasjes
vanmorgen - fannemoarn, fan 'e moarn
kort - koart, lyts, gau
sla - sla, slaan, slaad
haast - hast, haast, drokte
geschreven - skreaun, notearre
onderzoeken - ûndersykje, speurje, besjen
speel - spylje, boartsje
neus - noas, snút
bewegen - bewege, ferpleatse, roere
heerlijk - hearlik, lekker, prachtich
jane - Jane, Jantsje
enig - iennich, inkeld, prachtich
volk - folk, minsken, naasje
verdient - fertsjinnet, is wurdich
meester - master, learaar, baas
verschillende - ferskate, ferskillende, ûnderskate
systeem - systeem, stelsel, oarder
speciale - spesjale, bysûndere, aparte
verdienen - fertsjinje, wurdich wêze
spreekt - sprekt, praat
hangt - hinget, hinget ôf
vijand - fijân, tsjinstanner
groter - grutter, heger, flinker
allen - allegear, elkenien, alle
ach - ach, och, no ja
verklaring - ferklearring, útlis, tsjûgenis
ontslagen - ûntslein, frijlitten
verkocht - ferkocht, ferhannele
tante - muoike, tante
ray - Ray, striel
vreemde - frjemde, nuvere, ûnbekende
meegenomen - meinommen, meibrocht
benen - skonken, biennen
raam - rút, finster, ramt
belachelijk - belachlik, healwiis, gek
geschiedenis - skiednis, ferline, ferhaal
hoogte - hichte, top, nivo
ring - ring, bân, rûnte
weekend - wykein, ein fan 'e wike
verrassing - ferrassing, skrik
gehouden - hâlden, bewarre
wijn - wyn, drank
erachter - derefter, dêrefter
bezorgd - besoarge, ûngerêst, bang
gehaald - helle, berikt
gelukt - slagge, goed gien
bus - bus, wein, doaze
mes - mes, knyft, dolk
geheime - geheime, ferburgen, stille
bom - bom, eksplosyf
weggaan - fuortgean, fertrekke, wei gean
vrede - frede, rêst, stilte
liegt - liicht, sprekt ûnwierheid
belt - bellet, skillet
ongelooflijk - ûnleauwich, ûnbidich, net te leauwen
will - Will, wol
spul - guod, spul, saken
zagen - seagen, seagje
da - dêr, dat
betere - bettere, sûnere
bestaan - bestean, libje, wêze
lift - lift, opheffe, meiride
nek - nekke, hals
vriendje - freontsje, feint, maat
getuigen - tsjûgje, tsjûgen
held - held, dapper minske
meenemen - meinimme, meibringe
tas - tas, bûse, sek
sheriff - sheriff, plysjeman
waarvan - wêrfan, dêrfan
slachtoffers - slachtoffers, troffen minsken
donker - tsjuster, donker, dûnker
slaat - slacht, rekket
feit - feit, wierheid, saak
teveel - tefolle, te in soad
dachten - tochten, mienden
dichtbij - tichtby, nei by, flakby
gooi - smyt, goai, smite
excuses - ekskús, ferûntskuldiging, spyt
been - skonk, bien, bonke
rekening - rekken, nota, ferantwurding
spoor - spoar, paad, teken
overleven - oerlibje, libjen bliuwe
links - lofts, linkerkant
drink - drink, slok
boeken - boeken, boeke, reservearje
gevecht - gefjocht, striid, slach
d - d
professor - professor, heechlearaar
knap - knap, moai, tûk
gestopt - stoppe, ophâlden
waarmee - wêrmei, dêrmei
boord - board, kraach, râne
verschil - ferskil, ûnderskie
speciaal - spesjaal, bysûnder, apart
thee - tee, bakje tee
verjaardag - jierdei, bertedei
sporen - spoaren, tekens, rail
draagt - draacht, hat oan
alweer - alwer, op 'e nij, wer
levend - libbend, yn libben
raakt - rekket, treft
verlies - ferlies, ferlieze, skea
hoge - hege, grutte, djoere
beslissing - beslissing, beslút, kar
richting - rjochting, kant, koers
appartement - appartemint, flat, wente
lot - lot, bestimming, kâns
vannacht - fannacht, dizze nacht
gepakt - pakt, fongen, oppakt
trein - trein, spoarwein
draai - draai, bocht, kear
voeten - fuotten, poaten
collega - kollega, meiwurker
bereid - ree, klear, tarist
enorme - enoarme, grutte, ûnbidige
ijs - iis, iisko
verandert - feroaret, wikselet
gesloten - sletten, ticht, ôfsletten
raakte - rekke, trof
bedoelde - bedoelde, miende
duren - duorje, oanhâlde
you - do, jo, jimme
energie - enerzjy, krêft, pit
beurt - beurt, kear, oan 'e beurt
indruk - yndruk, gefoel, effekt
vlees - fleis, spier
zingen - sjonge, sjongt
koop - keap, keapje, hannel
dader - dieder, skuldige
reed - ried, rieden
ophouden - ophâlde, stopje, einigje
inspecteur - ynspekteur, tafersjochhâlder
ah - ach, oh, ah
gevoelens - gefoelens, emoasjes
la - la, lade, Los Angeles
gestorven - stoarn, ferstoarn, deagien
begraven - begrave, begroeven, bedobbe
homo - homo, homoseksueel
strijd - striid, gefjocht, wrakseling
geregeld - regele, yn oarder, faak
zware - swiere, drege, hurde
kennis - kunde, kennis, kunde hawwe
last - lêst, swierrichheid, lading
bill - Bill, rekken
glas - glês, gleske, rút
patiënt - pasjint, sike
keuken - keuken, itensieden
plaatsen - pleatse, plakken, sette
neergeschoten - delsketten, sketten
gebruikte - brûkte, tapaste
godsnaam - yn goedensnamme, om 'e wille fan God
eh - eh, uh
opa - pake, grutheit
monster - meunster, gedrocht, stekproef
zwart - swart, tsjuster, yllegaal
huilen - gûle, skrieme, triennen litte
betaal - betelje, rekkenje ôf
geholpen - holpen, bystien
stoel - stoel, sitplak
sloeg - sloech, rekke
boodschap - boadskip, berjocht, tyding
bedanken - betankje, tank sizze
grap - grap, aardichheid, gekheid
hangen - hingje, ophingje
gasten - gasten, besikers, keardels
kilometer - kilometer, km
test - test, proef, eksamen
koningin - keninginne, foarstinne
basis - basis, grûnslach, fûnemint
adem - siken, azem, lucht
kalm - kalm, rêstich, stil
haalt - hellet, berikt
mark - Mark, merk
dankzij - tanksij, troch, mei help fan
cel - sel, finzenissel
hoek - hoeke, kant, râne
ouwe - âlde, âld
kogel - kûgel, patroan
ochtend - moarn, moarntiid
soldaten - soldaten, militêren
vlak - flak, plat, tichtby
prachtige - prachtige, moaie, skitterjende
kat - kat, poes
voet - foet, poat, ûnderkant
totaal - totaal, hielendal, alhiel
jurk - jurk, kleed
hiermee - hjirmei, mei dit
ineens - ynienen, samar, op slach
enorm - enoarm, ûnbidich, tige grut
soldaat - soldaat, militêr, strider
overleden - ferstoarn, stoarn, dea
waarin - wêryn, dêryn
gooien - smite, goaie, werpe
gepraat - praat, sprutsen, kletst
vernietigen - ferneatigje, stikken meitsje, útroegje
werkelijk - wier, werklik, echt
moorden - moarden, moardzje, deaslach
richard - Richard, Ryk
rechts - rjochts, rjochterkant
onschuldig - ûnskuldich, skjin, suver
regering - regear, oerheid, bestjoer
and - en
bos - bosk, wâld, bûske
opschieten - opsjitte, haast meitsje, fluch dwaan
breken - brekke, stikken gean, skoerje
gevangen - fongen, finzen, oppakt
rol - rol, taak, rôlje
beeld - byld, ôfbylding, útsjoch
noemt - neamt, hjit
wraak - wraak, ferjilding
ervaring - ûnderfining, belibbing, kunde
afstand - ôfstân, fierens, romte
eraf - derôf, dêrôf
vele - in soad, folle, ferskate
gratis - fergees, foar neat
verantwoordelijk - ferantwurdlik, oanspraaklik
veiligheid - feiligens, wissichheid, beskerming
boom - beam, stamme
eikel - ikel, ezel, idioat
dorp - doarp, plak, buorskip
ontsnappen - ûntsnappe, flechtsje, útnaaie
dak - dak, tek, boppekant
toestemming - tastimming, goedkarring, ferlof
eenmaal - ienris, ien kear, dochs
lees - lês, lêze
noemde - neamde, hjitte
tekenen - tekenje, sketse, ûndertekenje
dossier - dossier, map, stikken
bier - bier, pilske
geslagen - slein, klapt, ferslein
leeftijd - leeftyd, âldens, jierren
passen - passe, oppassen, oanpasse
geluid - lûd, klank, lawaai
wens - winsk, winskje, ferlangst
verdorie - ferhip, bliksem, ferdomme
achteruit - efterút, tebek, minder
perfecte - perfekte, folmakke, treflike
blauwe - blauwe, blau
doorgaan - trochgean, oanhâlde, fierder gean
gat - gat, iepening, kûle
uitzoeken - útsykje, ûndersykje, kieze
lunch - lunch, middeisiten
eiland - eilân, lân
besloten - besletten, beslist, privee
klote - klote, min, ferfelend
verschrikkelijk - ferskriklik, grouwélich, slim
controleren - kontrolearje, neisjen, behearskje
schoon - skjin, suver, moai
dna - DNA, erflik materiaal
slaapt - sliept, rêst
restaurant - restaurant, ytkafee
gearresteerd - arrestearre, oppakt, oanhâlden
belangrijke - wichtige, belangrike, grutte
schoot - skeat, skoat, skoot
goud - goud, gouden
bespreken - beprate, oerlizze, besprekke
vermist - fermist, kwyt, wei
code - koade, geheimskrift, regel
stuurde - stjoerde, ferstjoerde
toevallig - tafallich, samar, by tafal
heilige - hillige, hillich, wijd
schrijf - skriuw, notearje
edelachtbare - edelachtbere, rjochter
fijne - fine, noflike, moaie
stelt - stelt, set, freget
stukje - stikje, bytsje, diel
vieren - fiere, feestfiere
misdaad - misdie, krimineliteit, delikt
commandant - kommandant, befelhawwer
gezeten - sitten, sitten hân
simpel - simpel, ienfâldich, maklik
behoorlijk - behoarlik, aardich, flink
armen - earms, earmen
ware - wiere, echte, as
ouder - âlder, âldere, heit of mem
past - past, strykt, past op
draaien - draaie, keare, spylje
kate - Kate, Katryn
sleutels - kaaien
zorgt - soarget, past op
zocht - socht, speurde
leiding - lieding, bestjoer, buis
schreef - skreau, notearre
draait - draait, keart, rint
programma - programma, útstjoering, skema
vakantie - fakânsje, frije tiid
okay - okee, goed, akkoart
geweten - gewisse, witten, ferstân
leidt - liedt, fiert ta
hoelang - hoelang, hoe lang
lab - lab, laboratoarium
nadenken - neitinke, prakkesearje, oerwage
radio - radio, tastel
verbergen - ferbergje, ferside stopje, ferhulle
chris - Chris, Kristiaan
geniet - genietsje, nocht hawwe
verpest - ferpest, bedoarn, stikken makke
sterft - stjert, ferstjert
slot - slot, ein, kastiel
walter - Walter, Wouter
bouwen - bouwe, oprjochtsje, meitsje
opdracht - opdracht, taak, befel
vertrek - fertrek, fuortgean, keamer
daniel - Daniel, Daniël
woon - wenje, wennet
actie - aksje, hanneling, beweging
tijden - tiden, perioaden
klas - klasse, skoalklasse, groep
taak - taak, opdracht, plicht
vorm - foarm, model, kondysje
toegang - tagong, yngong, rjocht
bruiloft - brulloft, troufeest
gelogen - liigd, ûnwierheid sprutsen
parijs - Parys
waardoor - wêrtroch, dêrtroch
levens - libbens, bestean
eric - Eric, Eark
vis - fisk, fiskje
volwassen - folwoeksen, grut, ryp
betreft - oangiet, wat oanbelanget
maan - moanne, himellichem
vuile - smoarge, fule, gemiene
krant - krante, deiblêd
langzaam - stadich, traach, kalm
cliënt - kliïnt, klant
medicijnen - medisinen, genêsmiddels, pillen
leider - lieder, baas, foarman
mist - mist, dize, miste
taxi - taksy, auto
antwoorden - antwurdzje, antwurden, beskie jaan
video - fideo, filmke
twaalf - tolve
martin - Martin, Marten
welterusten - sliep lekker, goede nacht, rêst wol
proces - proses, rjochtsaak, ferrin
beweging - beweging, aksje, feroaring
uren - oeren, tiid
gemakkelijk - maklik, ienfâldich, licht
verdwijnen - ferdwine, wei wurde, fuortgean
advies - advys, rie, tip
pad - paad, wei, rûte
hoer - hoer, prostituee
procent - prosint, persint
waarover - wêroer, dêroer
der - fan 'e, der
draag - draach, haw oan
terecht - terjochte, mei rjocht, op syn plak
doos - doaze, kiste, bak
goedenavond - goeiejûn, goede jûn
vrijheid - frijheid, romte, ûnôfhinklikens
kosten - kosten, kostje, priis
vergeef - ferjou, nim net kwea-ôf
hersenen - harsens, brein, ferstân
gemeen - gemien, kwea, ûnfatsoenlik
rood - read, reade
hoewel - hoewol, alhoewol, dochs
wonder - wûnder, mirakel, nuver
directeur - direkteur, baas, lieder
fles - flesse, fleske
geweer - gewear, buks, wapen
bezit - besit, eigendom, hawwe
kregen - krigen, ûntfongen
chef - sjef, baas, kok
brug - brêge, oergong
wind - wyn, stoarm, lucht
lol - wille, lol, nocht
mening - miening, oardiel, tinkbyld
verhalen - ferhalen, teltsjes
aangenaam - oangenaam, noflik, prettich
majoor - majoar, ofsier
drankje - drankje, gleske, slokje
voorkomen - foarkomme, tefoaren komme, úterlik
neef - neef, omkesizzer
jaloers - jaloersk, oergeunstich
sexy - seksy, oantreklik
vergeven - ferjaan, ferjûn, kwyt skelle
klanten - klanten, keapers, kliïnten
gedrag - gedrach, hâlden en dragen
leer - lear, leare, learen
top - top, boppeste, prima
vaker - faker, mear, gauris
voedsel - iten, fiedsel, kost
gewone - gewoane, normale, deistige
blijkt - blykt, docht bliken
hopen - hoopje, ferwachtsje, bulten
binnenkort - meikoarten, ynkoarten, gau
onmiddellijk - daliks, fuortendaliks, direkt
huid - hûd, fel, skyn
street - strjitte
dol - gek, mâl, fereale
papieren - papieren, dokuminten, stikken
ontbijt - moarnsiten, brea-iten
minuut - minút, amerij
gauw - gau, fluch, rap
trap - trep, skop, skoppe
verloor - ferlear, rekke kwyt
genoemd - neamd, hjitten
zakken - sekken, bûsen, sakje
ontvangen - ûntfange, krije, wolkom hjitte
honden - hûnen
ophalen - ophelje, helje, optille
volgt - folget, komt nei
rare - nuvere, frjemde, gekke
verband - ferbân, relaasje, wynsel
wint - wint, oerwint
stopt - stoppet, hâldt op
twijfel - twifel, ûnwissichheid, twifelje
aanvallen - oanfalle, bestoarmje, oanfallen
verraden - ferriede, ferried, oanjaan
oplossen - oplosse, útfine, ferdwine
bloemen - blommen, bloeisel
kussen - tútsje, kessen, tút
stemmen - stimme, stimmen, kieze
gegeten - iten, opiten
keren - kearen, keare, draaie
opnemen - opnimme, ynskriuwe, registrearje
schade - skea, ferlies, nadeel
rivier - rivier, stream, wetter
jas - jas, mantel, jek
mijnheer - menear, hear
geweld - geweld, krêft, agressy
durf - doare, moed, lef
engels - Ingelsk, Ingelske taal
detective - detektive, speurder
gestoord - steurd, gek, healwiis
hoopte - hope, ferwachte
wezen - wêzen, skepsel, wêze
ster - stjer, himellichem, ferneamdheid
officier - ofsier, befelhawwer
captain - kaptein, skipper
tonen - toane, sjen litte, toanen
nachts - nachts, yn 'e nacht
universiteit - universiteit, hegeskoalle
bedacht - betocht, útfûn, foarsichtich
motor - motor, masine, brommer
zomer - simmer, simmertiid
dikke - tsjokke, dikke, fette
bepaalde - bepaalde, beskate, fêststelde
vertrokken - fuortgien, ôfreizge, fertrokken
ergste - slimste, minste, erchste
medische - medyske, genêskundige
bijzonder - bysûnder, apart, spesjaal
tanden - tosken, gebit
arts - arts, dokter, genêshear
knul - knul, jonge, fint
persoonlijke - persoanlike, eigen, privee
bedoeling - bedoeling, opset, plan
bedenken - betinke, útfine, neitinke
favoriete - favorite, leafste, bêste
gegevens - gegevens, ynformaasje, feiten
tegenhouden - tsjinhâlde, keare, stopje
opeens - ynienen, samar, op slach
akkoord - akkoart, iens, goed
kus - tút, tútsje, pats
beveiliging - befeiliging, bewaking, beskerming
openen - iepenje, iependwaan, losmeitsje
start - start, begjin, oanfang
anna - Anna, Anneke
rapport - rapport, ferslach, siferlist
echtgenoot - echtgenoat, man, gade
gezocht - socht, opsocht, speurd
verborgen - ferburgen, ferside, geheim
sommigen - guon, somlike minsken
trouw - trou, loyal, fêst
krachten - krêften, machten, enerzjy
momentje - momintsje, amerijke, efkes
ruikt - rûkt, stjonkt
roep - rop, roppe, skrieme
details - details, bysûnderheden, punten
charles - Charles, Karel
betaalt - betellet, rekkenet ôf
geheimen - geheimen, ferburgen saken
date - date, ôfspraakje, datum
gekozen - keazen, útkeazen, stimd
nagedacht - neitocht, prakkisearre
betekenen - betsjutte, ynhâlde, wearde hawwe
carrière - karriêre, wurkpaad, rinbaan
yeah - ja, jawol, jee
vrije - frije, losse, ûnbûne
luistert - harket, lústeret
type - type, soarte, model
honderd - hûndert
rook - reek, damp, rûke
halve - heale, heal
beest - bist, dier, meunster
afgesproken - ôfpraat, fêstlein, akkoart
rijdt - rydt, fiert
ballen - ballen, kûgels, lef
afdeling - ôfdieling, seksje, groep
eigenaar - eigner, besitter, baas
publiek - publyk, taskôgers, iepenbier
belangrijkste - wichtichste, belangrykste, grutste
leef - libje, libbet
vorig - foarich, lêst, earder
boel - boel, spul, in soad
burgemeester - boargemaster
wellicht - miskien, faaks, mooglik
springen - springe, hippe, sprong meitsje
pete - Pete, Piter
twintig - tweintich
speelde - spile, boarte
vecht - fjochtet, striidt
bad - bad, badkûp, bea
vermoordde - fermoarde, brocht om
gedoe - gedoch, drokte, spul
genaamd - neamd, hjitten
droeg - droech, hie oan
terugkomen - weromkomme, werkeare
toilet - húske, toilet, wc
duizenden - tûzenen, in soad
kerels - keardels, mannen, finten
super - super, geweldich, treflik
lach - laits, laitsje, glimke
nerveus - senuweftich, ûnrêstich, spand
hielp - holp, stipe
oplossing - oplossing, antwurd, útkomst
geïnteresseerd - ynteressearre, nijsgjirrich, belutsen
meegemaakt - meimakke, belibbe, ûnderfûn
sterren - stjerren, himellichems
km - km, kilometer
waardeer - wurdearje, heechachtsje
klant - klant, keaper, kliïnt
overkomen - oerkomme, barre, foarfalle
beelden - bylden, plaatsjes, stânbylden
oren - earen, gehoar
voeren - fiere, fuorje, jaan
strand - strân, kust, sân
gekke - gekke, mâle, healwize
steun - stipe, help, bystân
kamp - kamp, legerplak, partij
rusten - rêste, útrêste, sliepe
steen - stien, rots, kei
blik - blik, eachopslach, blikje
verlaat - ferlit, giet fuort, ferlet
neuken - neuke, frije
veroorzaakt - feroarsake, ta stân brocht
bieden - biede, oanbiede, jaan
aangevallen - oanfallen, bestoarme
telefoontje - telefoantsje, belje, tastel
aangedaan - oandien, rekke, oanlutsen
luke - Luke, Lukas
trekt - lûkt, reizget
dik - tsjok, dik, fet
duizend - tûzen
annie - Annie, Antje
wow - wauw, wow, geweldich
ziekte - sykte, kwaal, oandwaning
christus - Kristus, Jezus
magie - magy, tsjoenderij, betovering
coach - coach, trainer, begelieder
geloofde - leaude, betroude
gevolgd - folge, neirûn
doelwit - doelwyt, doel, mikpunt
landen - lannen, lânje, delkomme
nauwelijks - amper, kwealik, hast net
geslapen - sliept, rêsten
veld - fjild, lân, greide
gebleven - bleaun, oerbleaun
fouten - flaters, fouten, misstappen
prinses - prinsesse, foarstinne
paniek - panyk, skrik, eangst
kleur - kleur, tint
vaders - heiten, foarâlden
duitse - Dútske
post - post, brieven, plak
steken - stekke, prikke, stykjen
theorie - teory, tinkbyld, oanname
verwachten - ferwachtsje, rekkenje op, hoopje
zwak - swak, slap, flau
vangen - fange, gripe, pakke
vissen - fiskje, fisken
ontmoette - moete, trof
testen - teste, probearje, testen
ontsnapt - ûntsnapt, flechte
geschoten - sketten, fjurre
prins - prins, foarst
loog - liigde, spriek ûnwierheid
duivel - duvel, satan, kweade
pond - pûn, gewicht, munt
moeders - memmen
harde - hurde, swiere, lûde
machine - masine, apparaat, tastel
grens - grins, skieding, limyt
signaal - sinjaal, teken, boadskip
locatie - lokaasje, plak, stee
eeuwig - ivich, altyd, einleas
drank - drank, alkohol, drinken
begrafenis - begraffenis, útfeart
lid - lid, diel, dielnimmer
verslaan - ferslaan, oerwinne, winne fan
kies - kies, kieze, tosk
verkoop - ferkeap, hannel, ferkeapje
ondanks - nettsjinsteande, al, hoewol
genezen - genêze, better wurde, heelje
laag - leech, laach, ûnder
engeland - Ingelân
afmaken - ôfmeitsje, klearmeitsje, deadzje
domme - domme, ûnnoazele, stomme
tevreden - tefreden, bliid, foldien
herinnert - bringt tebinnen, ûnthâldt
lijden - lije, pine hawwe, ferdriet
vergadering - gearkomste, fergadering, oerlis
flat - flat, appartemint, gebou
logisch - logysk, fanselssprekkend, ferstannich
stappen - stappe, stappen, útgean
gaven - joegen, jeften, talinten
jury - sjuery, beoardielers
zwaard - swurd, klinge
nogmaals - nochris, noch in kear, op 'e nij
pers - parse, media, parse
schot - skot, sjitten, skot
dankbaar - tankber, bliid, erkentlik
bron - boarne, oarsprong, welle
maria - Maria, Marije
wiens - waans, fan wa
taart - taart, gebak, koeke
schattig - skattich, leaf, aardich
grace - Grace, genede
lukken - slagje, goed gean, lokke
vijanden - fijannen, tsjinstanners
uitgenodigd - útnûge, frege
achtergelaten - efterlitten, ferlitten
vingers - fingers
aandoen - oandwaan, oanlûke, oansette
gelaten - litten, rêstich, kalm
broers - bruorren
meerdere - meardere, ferskate, mear as ien
lui - loai, traach, lju
project - projekt, plan, ûndernimming
kunst - keunst, feardigens
san - San, hillige
city - stêd, sintrum
bende - binde, troep, rotsoai
vrijdag - freed
jagen - jeie, achternei sitte
las - lies, lêsde, las
menselijke - minsklike, humane
releases - útjeften, frijlittingen
makkelijker - makliker, ienfâldiger, lichter
vertrekt - giet fuort, fertrekt, reizget ôf
gedragen - gedrage, hâlde en drage, droegen
manieren - manieren, wizen, fatsoen
films - films
straf - straf, boete, tucht
miljoenen - miljoenen
melk - molke, suvel
vriendelijk - freonlik, aardich, leaf
william - William, Willem
korte - koarte, lytse, bondige
schijnt - skynt, liket
carl - Carl, Karel
belang - belang, gewicht, nut
rechtbank - rjochtbank, gerjocht
vluchten - flechtsje, útnaaie, flechten
sterke - sterke, krêftige, fêste
compleet - kompleet, folslein, hielendal
jouwe - dines, jowes, dyn
eng - grizelich, eng, smel
vreselijke - ferskriklike, grouwélige, slimme
opstaan - oerein komme, opstean, wekker wurde
gezond - sûn, fit, fris
war - oarloch, striid, war
bijvoorbeeld - bygelyks, sa as
sterker - sterker, krêftiger, hurder
ideeën - ideeën, tinzen, plannen
verboden - ferbean, net tastien
normale - normale, gewoane, wenstige
roken - smoke, reekje
tegenover - foaroer, tsjinoer, yn ferliking mei
ernstig - earnstich, slim, serieus
snapt - snapt, begrypt, ferstiet
aannemen - oannimme, akseptearje, leauwe
tuin - tún, hôf, grientetún
duur - djoer, kostber, tiidsduor
to - ta, nei, om
ln - yn
kip - hin, kip, plomfee
broeder - broer, bruorren, muonts
moed - moed, lef, dapperens
uitstekend - treflik, poerbêst, útstekend
arresteren - arrestearje, oppakke, oanhâlde
ruim - rom, breed, mear as
kelder - kelder, ûndergrûn
dichterbij - tichterby, neierby
afscheid - ôfskie, farwol
trut - trut, teef, gemien wiif
gedachte - gedachte, tins, idee
patiënten - pasjinten, siken
toeval - tafal, lot, gelok
sukkel - sukkel, stakker, ezel
lenen - liene, útliene
tegenwoordig - tsjintwurdich, hjoed-de-dei, no
kanker - kanker, sykte
genieten - genietsje, nocht hawwe, wille hawwe
hiervan - hjirfan, fan dit
vergissing - fersin, flater, misferstân
herinneringen - oantinkens, herinneringen
stuurt - stjoert, ferstjoert, bestjoert
paarden - hynders
kocht - kocht, skafte oan
frankrijk - Frankryk
omgeving - omjouwing, omkriten, buert
menselijk - minsklik, humaan
gaaf - gaaf, moai, heel
volle - folle, hiele, rike
simon - Simon, Symen
mooiste - moaiste, prachtichste, kreazeste
gezelschap - selskip, groep, besite
kast - kast, spyn
opzij - oan 'e kant, sydlings, wei
reizen - reizgje, reizen, tochten
officieel - offisjeel, formeel, wetlik
verliest - ferliest, rekket kwyt
toon - toan, klank, sjen litte
spelletje - spultsje, boartsjen
vanochtend - fannemoarn, fan 'e moarn
verdiend - fertsjinne, wurdich
truck - frachtwein, truck
buren - buorlju, buorren
minister - minister, bewâldsman
kaarten - kaarten, kaartspylje
zojuist - sakrekt, krekt, justjes
borst - boarst, boezem
vernietigd - ferneatige, stikken makke
hoger - heger, boppe, djoerder
vloer - flier, grûn, boaiem
heus - wier, echt, grif
vasthouden - fêsthâlde, gripe, oanhâlde
flink - flink, stevich, grut
bepaald - bepaald, beskaat, wis
maatje - maatsje, freon, kammeraat
blanke - blanke, wite
aanbod - oanbod, foarstel, beskikberens
juffrouw - juffer, juf, mefrou
doodde - deade, brocht om
kwestie - kwestje, saak, fraachstik
vingerafdrukken - fingerôfdrukken
verstopt - ferside, ferburgen, tichtset
saai - saai, ferfelend, ientoanich
zette - sette, pleatste
ontvoerd - ûntfierd, meinommen
bevalt - befalt, liket goed, krijt in bern
harder - hurder, flugger, lûder
tent - tinte, kamp, saak
rose - Rose, roas
schreeuwen - skrieme, raze, gûle
ontslag - ûntslach, frijlitting
vlug - fluch, gau, rap
contract - kontrakt, oerienkomst, ôfspraak
bek - bek, mûle, snaffel
internet - ynternet, web
stukken - stikken, dielen, dokuminten
bekijk - besjoch, sjoch ris oan
hiervoor - hjirfoar, foar dit
opgelost - oplost, klear, útfûn
behandelen - behannelje, fersoargje, omgean mei
roepen - roppe, skrieme, oproppe
kilo - kilo, kilogram
gaande - geande, oan 'e gong, dwaande
leerde - learde, studearre
zwemmen - swimme, baaie
reet - kont, efterste, spjalt
noorden - noarden, it noarden
opgesloten - opsletten, finzen set
stopte - stoppe, hold op
daardoor - dêrtroch, dertroch
kerst - kryst, krysttiid
mexico - Meksiko
leugenaar - liger, bedrager
berg - berch, bult, hichte
alarm - alaarm, warskôging, sirene
bedoeld - bedoeld, miend, ornearre
genoegen - nocht, wille, tefredenheid
bereikt - berikt, helle, oankommen
redenen - redenen, oarsaken, motiven
haalde - helle, berikte
raden - riede, gisse, advisearje
punten - punten, stippen, saken
erom - derom, dêrom
vervangen - ferfange, wikselje, yn it plak komme
vormen - foarmje, foarmen, meitsje
senator - senator, folksfertsjintwurdiger
eenheid - ienheid, groep, gehiel
hank - Hank, Hindrik
interesse - ynteresse, belangstelling, nijsgjirrigens
doorheen - dertroch, dêrtroch, trochhinne
pauze - skoft, pauze, rêst
geheugen - ûnthâld, oantinken, geheugen
opgeven - opjaan, ophâlde, oerjaan
beslissen - beslisse, beslute, kieze
omstandigheden - omstannichheden, sitewaasje, tastân
lady - frou, dame, lady
eenvoudig - ienfâldich, simpel, maklik
talent - talint, jefte, oanlis
koken - siede, koitsje, itensiede
des - fan 'e, des
vandoor - fuort, wei, útnaaid
diner - diner, jûnsiten, miel
pillen - pillen, medisinen, tabletten
gedronken - dronken, slokt
vogel - fûgel, fûgeltsje
papier - papier, blêd, dokumint
louis - Louis, Loadewyk
west - west, westen
opgenomen - opnommen, ynskreaun, registrearre
cadeau - kado, presint, jefte
verstand - ferstân, brein, yntelliginsje
bak - bak, doaze, finzenis
beslist - beslist, wis, perfoarst
neen - nee, né, net
invloed - ynfloed, macht, wurking
pizza - pizza
slaapkamer - sliepkeamer
storm - stoarm, ûnwaar, rûzje
bescherming - beskerming, hoede, feiligens
vermoordt - fermoardet, bringt om
big - grut, baarch, big
wit - wyt, blank, ljocht
woonde - wenne, ferbleau
biertje - bierke, pilske
gekeken - sjoen, besjoen
verantwoordelijkheid - ferantwurdlikens, plicht
moeilijke - drege, lestige, swiere
roger - Roger, begrepen
stilte - stilte, rêst, kalmte
militaire - militêre, kriichs-
aangezien - om't, omdat, sjoen it feit dat
kogels - kûgels, patroanen
elf - alve, elfke
high - heech, heechop, stoned
smith - Smith, smid
ontdekken - ûntdekke, fine, útfine
volledige - folsleine, hiele, komplete
cent - sint, jild
deuren - doarren, yngongen
ambulance - ambulânse, sikewein
majesteit - majesteit, heechheid
klap - klap, slach, knal
toegeven - tajaan, bekenne, ynsjen
hoed - hoed, pet, deksel
besluit - beslút, beslissing, kar
verdomd - ferdomd, ferflokt, tige
leugen - leagen, ûnwierheid, ferhaaltsje
vaarwel - farwol, ôfskie, it bêste
verzoek - fersyk, fraach, oanfraach
mogelijkheid - mooglikheid, kâns, opsje
verdween - ferdwûn, gie wei
reken - rekkenje, tel, fertrou
westen - westen, it westen
garage - garaazje, auto-stalling, wurkplak
zaterdag - sneon
kluis - klûs, brânkast, feilich plak
blauw - blau, dronken
station - stasjon, halte
vervelend - ferfelend, lestich, spitich
zicht - sicht, útsjoch, byld
manager - manager, baas, lieder
troep - troep, rotsoai, groep
rotzooi - rotsoai, rommel, binde
klus - klus, karwei, taak
gewend - wend, fertroud
vs - FS, Feriene Steaten, tsjin
taal - taal, spraak
duitsers - Dútsers
reactie - reaksje, antwurd, gefolch
gebouwd - boud, oprjochte
overtuigen - oertsjûgje, oerhelje, bewize
niveau - nivo, peil, hichte
huh - hè?, wat?, huh?
bleek - bliek, blykte, bleek
liedje - liet, ferske, sankje
piloot - piloat, fleander
bezoeken - besykje, op besite gean
herken - werken, ken werom
schoonheid - skientme, moaiens, skjinheid
aanbieden - oanbiede, jaan, presintearje
politiek - polityk, steatkunde
rekenen - rekkenje, telle, fertrouwe op
streek - streek, krite, grap
vinger - finger
kust - kust, strân, tútet
geesten - geasten, spûken, sielen
verhuizen - ferhúzje, ferfarre
schepen - skippen, boaten
graf - grêf, rêstplak
jazeker - jawis, grif, perfoarst
sms - sms, berjochtsje
dier - bist, dier
verandering - feroaring, wiksel, oanpassing
blind - blyn, sûnder sicht, blynwei
goden - goaden
bekeken - besjoen, oansjoen, ûndersocht
gespeeld - spile, boarte
wed - wedzje, gokke
verdediging - ferdigening, beskerming
sara - Sara, Sarah
gewacht - wachte, ôfwachte
job - baan, wurk, Job
accepteren - akseptearje, oannimme, goedkarre
overheid - oerheid, regear, bestjoer
aanklacht - oanklacht, beskuldiging
verbonden - ferbûn, keppele, ferbûn wêze
valse - falske, ûnechte, gemiene
lily - Lily, leelje
bomen - beammen
dans - dûns, dûnsje
eieren - aaien
huizen - huzen, wenten
trok - luts, reizge
aardige - aardige, freonlike, leuke
badkamer - badkeamer
gouden - gouden, fan goud, kostbere
aankomen - oankomme, arrivearje, swierder wurde
leraar - learaar, master, dosint
gerust - gerêst, kalm, mar
amper - amper, kwealik, hast net
achterlaten - efterlitte, ferlitte
grotere - gruttere, flinker, hegere
vertrok - gie fuort, fertrok, reizge ôf
natuur - natuer, karakter, aard
vals - falsk, ûnecht, gemien
opgewonden - opwûn, entûsjast, geil
uwe - jowes, jo
gescheiden - skieden, útinoar
waarde - wearde, priis, belang
keel - kiel, strôt
verdedigen - ferdigenje, beskermje, opkomme foar
pakt - pakt, grypt, nimt
geduld - geduld, rêst, kalmte
snelheid - faasje, snelheid, tempo
binnenkomen - binnenkomme, yntrede
naakt - neaken, bleat
stroom - stream, elektrisiteit, krêft
bidden - bidde, smeekje
troepen - troepen, soldaten, leger
onderzocht - ûndersocht, besjoen, speurd
poging - poging, besykjen, kâns
plus - plus, boppedat, foardiel
heette - hjitte, neamd waard
wetenschap - wittenskip, kunde
studeren - studearje, leare
leefde - libbe, bestie
verbrand - ferbaarnd, baarnd
voordeel - foardiel, winst, nut
graden - graden, nivo's
duurde - duorre, naam tiid
behandeld - behannele, fersoarge
smaak - smaak, foarkar, styl
woede - lilkens, lulkens, grime
uiteraard - fansels, natuerlik, wis
feiten - feiten, wierheden, gegevens
klootzakken - klootsekken, smjunten
eeuw - iuw, hûndert jier
stof - stof, materiaal, ûnderwerp
veranderde - feroare, wiksele
wijs - wiis, ferstannich, wize
ho - ho, stop, wacht
opgepakt - oppakt, arrestearre, oanhâlden
koffer - koffer, tas
rechten - rjochten, wetten, rjochtsgeleardheid
maandag - moandei
overtuigd - oertsjûge, wis
maakten - makken, diene
king - kening, King
buik - búk, mage
ex - eks, eardere partner
stonden - stiene, stienen
lossen - losse, ôflade, oplosse
zondag - snein
afspraakje - ôfspraakje, date
voren - foaren, nei foaren
lieten - lieten, litte
bergen - bergen, hichten, opbergje
vrees - eangst, skrik, freze
zuiden - suden, it suden
it - it
ongelofelijk - ûnleauwich, net te leauwen, ûnbidich
lichamen - lichems, liven, liken
groene - griene, grien, ûnryp
oceaan - oseaan, wrâldsee
leugens - leagens, ûnwierheden
marine - marine, seemacht
voorlopig - foarearst, tydlik, earst
virus - firus, syktekiem
aanwezig - oanwêzich, der wêze
vertaald - oerset, fertaald
controleer - kontrolearje, sjoch nei
groeien - groeie, waakse, grutter wurde
daarbij - dêrby, derby, boppedat
knappe - knappe, moaie, tûke
gepland - pland, ôfpraat
plekken - plakken, steeën, lokaasjes
kleding - klean, kledaazje
hemelsnaam - yn himelsnamme, om 'e wille fan God
stal - stâl, stiel, pikte
franse - Frânske
gevangene - finzene, arrestant
tong - tonge, taal
ernaar - dernei, dêrnei
zonde - sûnde, skande, jammer
verslagen - ferslein, ferslaggen, rapporten
rijke - rike, begoedige
helen - Helen, genêze, hielje
momenteel - op dit stuit, no, tsjintwurdich
gas - gas, benzine
wegens - fanwegen, om, troch
sliep - sliepte, rêste
gevangenen - finzenen
verloofde - ferloofde, breid/brêgeman
brak - briek, stikken gie, sâltich
chauffeur - sjauffeur, bestjoerder
commissaris - kommissaris, plysjebaas
sync - syngronisaasje, syngronisearje
privé - privee, persoanlik, besletten
waarschuwen - warskôgje, omtinken jaan
schrijft - skriuwt, notearret
erheen - derhinne, dêrhinne
plegen - pleegje, begean, dwaan
excuus - ekskús, ferûntskuldiging, smoes
mogelijke - mooglike, tinkbere
eindigen - einigje, ophâlde, slute
verslag - ferslach, rapport, berjocht
feite - feit, yn feite, eins
donkere - tsjustere, donkere, dûnkere
lieg - liich, sprek ûnwierheid
personeel - personiel, meiwurkers
dubbele - dûbele, twafâldige
honderden - hûnderten, in soad
behandeling - behanneling, fersoarging, kuer
sterf - stjer, ferstjer, gean dea
vliegveld - fleanfjild, lofthaven
tegelijk - tagelyk, op itselde stuit
wc - wc, húske, toilet
heks - heks, tsjoenster
verklaren - ferklearje, útlizze, sizze
pakte - pakte, griep, naam
lucas - Lucas, Lukas
ervandoor - derfan troch, fuort, útnaaid
verdacht - fertocht, nuver, net te betrouwen
verrast - ferrast, fernuvere
verliet - ferliet, gie fuort fan
pot - pot, pôt, potsje
eenzaam - iensum, allinne, ferlitten
bord - boerd, skûtel, buordsje
poort - poarte, yngong, doar
redt - rêdt, befrijt, helpt
vrolijk - fleurich, bliid, opgewekt
leert - leart, studearret
quality - kwaliteit, deugd
verdieping - ferdjipping, etaazje
champagne - sjampanje
stenen - stiennen, rotsen
haten - haatsje, ôfkear hawwe fan
melden - melde, oanjaan, berjochtsje
godverdomme - godferdomme, ferhip
wensen - winskje, winsken, ferlangje
ronde - rûnte, omloop, rûne
kerstman - Krystman
gunst - geunst, tsjinst, foardiel
vegas - Vegas, Las Vegas
ruik - rûk, fernim
dienen - tsjinje, helpe, moatte
liefste - leafste, bêste, skat
verdien - fertsjinje, bin wurdich
besloot - besleat, besliste
aanraken - oanreitsje, fiele, taaste
netjes - kreas, skjin, fatsoenlik
morgenochtend - moarnier, moarn te moarn
b - b
universum - universum, hielal
kerstmis - Kryst, Krysttiid
ha - ha, haha
genade - genede, meilijen, ferjouwing
ademen - sykhelje, azemje
voorstel - foarstel, idee, plan
orders - oarders, befellen, bestellingen
shirt - shirt, himd, trui
vanmiddag - fanmiddei, fan 'e middei
ruil - ruil, wiksel, ruilje
knieën - knibbels
quantity - hoemannichte, kwantiteit
april - april
voorbeeld - foarbyld, model, yllustraasje
doc - dokter, doc
graven - grave, grêven, greven
geur - rook, geur, lucht
okee - okee, goed, akkoart
belangrijker - wichtiger, belangriker
brood - brea, bôle
ontdekte - ûntduts, fûn
pensioen - pensjoen, rêst
telt - telt, rekkenet, hat gewicht
minstens - op syn minst, teminsten
dief - dief, rôver, ynbrekker
assistent - assistint, helper
komst - komst, oankomst
markt - merk, merke, hannel
burgers - boargers, ynwenners, hamburgers
russische - Russyske
zwijgen - swije, stil wêze, neat sizze
vogels - fûgels
dichter - dichter, tichterby
horloge - horloazje, klokje
ontzettend - ûnbidich, tige, ferskriklik
lord - hear, lord, ealman
slimme - tûke, ferstannige, kloeke
overval - oerfal, rôf
alibi - aliby, ûnskuld-bewiis
daarover - dêroer, deroer
herstellen - herstelle, better wurde, reparearje
terrein - terrein, gebiet, grûn
beer - bear, knuffel
ontmoeting - moeting, gearkomste
wijze - wize, manier, wiis minske
verstoppen - ferside stopje, ferbergje, tichtsette
fan - fan, leafhawwer, oanhinger
ren - draaf, rin, flechtsje
brieven - brieven, post
terugkomt - weromkomt, werkeart
centrum - sintrum, midden, kearn
hoefde - hoechde, moast
staten - steaten, lannen
partij - partij, groep, feest
handel - hannel, saken, kommersje
materiaal - materiaal, stof, spul
engel - ingel, skat
meent - mient, bedoelt, is serieus
vierde - fjirde, fierde
koos - keas, útkeas, Koos
haven - haven, oanlisplak
artikel - artikel, stik, foarwerp
onschuldige - ûnskuldige, skjinne
reputatie - reputaasje, namme, oansjen
kim - Kim, hoarizon
gezondheid - sûnens, fitheid, tsjoch
opzoeken - opsykje, besykje, neisjen
huur - hier, hiere, hierpriis
gekend - kend, witten fan
gepleegd - pleege, begien, dien
zelfde - selde, deselde, itselde
komende - kommende, oansteande, folgjende
kaas - tsiis
volgde - folge, rûn efteroan
gebaseerd - basearre, grûnfêste
boerderij - pleats, buorkerij
dossiers - dossiers, mappen, stikken
daarheen - dêrhinne, derhinne
bevelen - befelje, oarders, opdrachten
britse - Britske, Ingelske
omgaan - omgean, mei-inoar lûke, behannelje
technologie - technology, technyk
verderop - fierderop, in eintsje fierder
gouverneur - gûverneur, bestjoerder
stelde - stelde, sette, frege
jeugd - jeugd, jongerein, bernejierren
regen - rein, bui, wiet
advocaten - abbekaten, rjochtsgelearden
hartelijk - hertlik, freonlik, waarm
schrikken - skrikke, kjel wurde
kloppen - klopje, strykje, slaan
motief - motyf, reden, patroan
bovendien - boppedat, dêrneist, ek noch
ramp - ramp, ûngelok, ellinde
toestand - tastân, sitewaasje, gedoch
medelijden - meilijen, begrutsjen
bewaren - bewarje, opslaan, fêsthâlde
zwembad - swimbad
plicht - plicht, taak, ferplichting
studenten - studinten, learlingen
bezwaar - beswier, tsjinwurp, probleem
wauw - wauw, wow, moai
interesseert - ynteressearret, boeit, skeelt
beroep - berop, fak, wurk
daarin - dêryn, deryn
verwijderd - ferwidere, fuorthelle, fier
ruiken - rûke, snúve
donder - tonger, bliksem, donderje
um - uhm, eh
onszelf - ússels
lichten - ljochten, lampen, optille
min - min, minder, minus
teleurgesteld - teloarsteld, spitich, tryst
geheel - gehiel, hielendal, folslein
wijzen - wize, oanwize, wizen
china - Sina
nachtmerrie - nachtmerje, kweade dream
scheiden - skiede, útinoar gean
cijfers - sifers, getallen
nat - wiet, fochtich, trochwiet
dwars - dwers, tsjin, skean
wolf - wolf
verkoopt - ferkeapet, hannelet
vriendschap - freonskip, bân
wild - wyld, woest, wyldfleis
lokale - lokale, pleatslike
elizabeth - Elizabeth, Lysbeth
briefje - briefke, bryfke, biljet
jacht - jacht, jeien, plezierboat
betaalde - betelle, rekkenne ôf
hierin - hjiryn, yn dit
vergat - fergeat, tocht net oan
eindigt - einiget, hâldt op
optreden - optrede, foarstelling, hannelje
groen - grien, ûnryp, nij
lemand - immen, ien
veilige - feilige, wisse, beskerme
afgesloten - ôfsletten, ticht, klear
richten - rjochtsje, mikke, stjoere
verdriet - fertriet, pine, rou
whisky - whisky
duitsland - Dútslân
minst - minst, it minste
lekkere - lekkere, noflike, smaaklike
priester - pryster, geastlike
seconde - sekonde, amerij
ms - mefrou, juffer, MS
muren - muorren, wanden
wezens - wêzens, skepsels
uniform - unifoarm, tsjinstklean
belofte - belofte, ûnthjit, tasizzing
bemanning - bemanning, personiel, ploech
oefenen - oefenje, traine, probearje
leden - leden, dielnimmers, lidden
gooide - smiet, goaide
mars - Mars, mars, tocht
verklaart - ferklearret, leit út, seit
overwinning - oerwinning, sege, winst
allerlei - allerhande, alderhande, ferskate
verzet - ferset, tsjinstân, protest
bekende - bekende, ferneamde, kunde
koers - koers, rjochting, priis
middelbare - middelbere, tusken-
gedeelte - gedielte, diel, stik
voldoende - foldwaande, genôch, goed
training - training, oefening, oplieding
voorbereid - taret, ree, klear
waarheen - wêrhinne, wêr nei ta
olie - oalje, fet
drinkt - drinkt, slokt
schoten - skotten, sketten
klonk - klonk, hearde oan
tellen - telle, rekkenje, meitelle
getekend - tekene, ûndertekene
onderwerp - ûnderwerp, tema, saak
klok - klok, oerwurk
winter - winter, wintertiid
proost - tsjoch, proast, sûnens
bevestigen - befêstigje, fêstmeitsje, beamje
black - swart, Black
pik - pik, lul, stelle
alcohol - alkohol, drank
steunen - stypje, helpe, leunje
zwijg - swij, hâld dy stil
wedden - wedzje, gokke
gok - gok, gokke, kâns
douche - dûs, dûse
oor - ear, gehoar, hânfet
redelijk - ridlik, aardich, frijwat
bepalen - bepale, fêststelle, beslisse
gemeenschap - mienskip, folk, seks
maag - mage, búk
overkomt - oerkomt, bart
seizoen - seizoen, jiertiid
lijf - liif, lichem
echter - lykwols, dochs, mar
andrew - Andrew, Andries
groeten - groetnis, groetsje, goeie
zielig - sielich, tryst, meilijenwekkend
gave - jefte, talint, gave
stand - stân, posysje, skoer
nationale - nasjonale, lanlike
beantwoorden - beäntwurdzje, antwurd jaan
wandelen - kuierje, rinne
berichten - berjochten, tydingen, nijs
waarschuwing - warskôging, sinjaal
delict - delikt, misdie, oertrêding
gozer - keardel, fint, jonge
online - online, op ynternet
wassen - waskje, skjinmeitsje, groeie
hang - hingje, hinget
bewust - bewust, mei opsetsin, wekker
gewaarschuwd - warskôge
geldt - jildt, is fan tapassing
aangenomen - oannommen, akseptearre
sprong - sprong, sprong meitsje
kaartje - kaartsje, biljet, tagongskaart
spelletjes - spultsjes, boartsjen
geliefde - leafste, beminde, partner
letten - lette, oandacht jaan, oppassen
onthouden - ûnthâlde, bewarje, net ferjitte
woestijn - woastyn, sânflakte
reageren - reagearje, antwurdzje
model - model, foarbyld, foarm
race - race, wedstriid, hurdrinne
doei - dei, oant sjen, doei
scheelt - skeelt, makket út, ferskilt
explosie - eksploazje, ûntploffing, knal
mobiel - mobyl, mobile telefoan, beweechlik
kist - kiste, deakiste, doaze
gods - Gods, fan God
samenwerken - gearwurkje, mei-inoar wurkje
breekt - brekt, giet stikken
meedoen - meidwaan, dielnimme
data - data, gegevens, datums
begreep - begriep, snapte, ferstie
ophangen - ophingje, ôfbrekke
verpesten - ferpeste, bedjerre, stikken meitsje
monsters - meunsters, gedrochten
hekel - hekel, ôfkear, grouwél
hal - hal, gong, romte
pagina - side, blêdside
lunchen - lunche, middeisite
middag - middei, neimiddei
verdiende - fertsjinne, wurdich wie
gereed - ree, klear, tarist
moordenaars - moardners, deadslaggers
daarop - dêrop, derop
stoor - steur, fal lêstich
house - hûs, House
verwachtte - ferwachte, rekkenne op
idioten - idioaten, gekken, healwizen
gedag - dei, goeie, ôfskie
gevochten - fochten, striden
vertrouwt - fertrout, betrout, leaut
plotseling - ynienen, samar, op slach
smerig - smoarch, fûl, gemien
fuck - ferdomme, neuke, fuck
tweeën - twaen, mei syn twaen
vlieg - mich, flean, fleane
verkracht - ferkrêfte, misbrûkt
busje - buske, weintsje
hi - hoi, goeie, hallo
bewakers - bewekkers, wachters
vloek - flok, ferflokking
lege - lege, iele, sûnder ynhâld
botten - bonken, biennen
lef - lef, moed, dapperens
sprake - sprake, praat
kansen - kânsen, mooglikheden
bril - bril, eagen
gesteld - steld, set, frege
resultaten - resultaten, útkomsten, gefolgen
schutter - skutter, sjitter
ontslaan - ûntslaan, fuortstjoere, frijlitte
vriendinnen - freondinnen, fammen
gegooid - smiten, goaid
nummers - nûmers, getallen, lieten
slet - slet, hoer
identiteit - identiteit, wa't men is
walgelijk - walchlik, grouwélich, smoarch
joden - Joaden
crimineel - krimineel, misdiediger, yllegaal
vlakbij - flakby, tichtby, nei by
genie - sjeny, tûk minske
route - rûte, wei, paad
uitzien - útsjen, ferlangje nei, lykje
vliegt - fljocht, reizget troch de loft
hierover - hjir oer, oer dit
verschuldigd - skuldich, te beteljen
gedwongen - twongen, moatte
beweegt - beweecht, roert him
texas - Teksas
spiegel - spegel, werjefte
openbaar - iepenbier, publyk, frij tagonklik
borsten - boarsten
gezellig - gesellich, noflik, waarm
mensheid - minskheid, it minskdom
noch - noch, net... en net
romantisch - romantysk, leafdefol
indrukwekkend - yndrukwekkend, grutsk, moai
burger - boarger, ynwenner, hamburger
soorten - soarten, typen, slaggen
gevaarlijke - gefaarlike, risikofolle
herinnering - oantinken, herinnering, ûnthâld
hersens - harsens, brein, ferstân
aap - aap
lelijk - lilk, ûnmoai, gemien
bewaker - bewekker, wachter
mannetje - mantsje, lyts man, fint
besef - besef, ynsjoch, begryp
banden - bannen, autobannen, relaasjes
degenen - dejingen, dyjingen
ingewikkeld - yngewikkeld, dreech, kompleks
leest - lêst, bestudearret
dertig - tritich
hielden - holden, hiene leaf
winst - winst, foardiel, opbringst
snijden - snije, kerve, hakje
koude - kâlde, frisse, kille
zowel - sawol, beide
lagen - leine, lagen, nivo's
cheque - sjek, betelbewiis
onlangs - koartlyn, lêsten, net lang lyn
wijst - wiist, jout oan
frans - Frânsk, Frâns
verwijderen - ferwiderje, fuorthelje, wiskje
spannend - spannend, boeiend, opwinend
gelukkige - lokkige, blide
snelle - flugge, rappe, hurde
starten - starte, begjinne, oansette
hoogste - heechste, boppeste, grutste
bedreiging - bedriging, gefaar
stelletje - steltsje, pear, groepke
dekking - dekking, beskerming, skûlplak
constant - konstant, hieltyd, oanhâldend
neerschieten - delskeate, delsjitte
lied - liet, ferske, sang
qoq - qoq
tel - tel, telle, amerij
nep - nep, falsk, ûnecht
scheiding - skieding, grins, útinoar gean
veroordeeld - feroardiele, straft
vuil - smoarch, fûl, rommel
my - my, myn
winnaar - winner, oerwinner
stijl - styl, wize, manier
doodt - deadet, bringt om
klagen - kleie, eamelje, seure
c - c
branden - brâne, ferbrâne, fjoer
at - iet, by
verzamelen - sammelje, byinoar bringe
verontschuldigen - ferûntskuldigje, ekskús oanbiede
onbekende - ûnbekende, frjemde
smeek - smeekje, bidde, freegje
jongeman - jongfeint, jonge man
politieke - politike, steatkundige
pop - poppe, popmuzyk
gevolgen - gefolgen, resultaten, útkomsten
partners - partners, maten, kompagnons
verbaasd - fernuvere, ferbjustere, ferrast
student - studint, learling
onthoud - ûnthâld, ferjit net
zacht - sêft, stil, kalm
ellende - ellinde, narichheid, fertriet
iemands - immens, fan immen
mogelijkheden - mooglikheden, kânsen, opsjes
ongerust - ûngerêst, besoarge, bang
jeetje - jeetje, heden, myn himel
schaduw - skaad, skimer, efterfolgje
resultaat - resultaat, útkomst, gefolch
apparaat - apparaat, tastel, masine
teruggaan - weromgean, werkeare
roept - ropt, skriemt, skalt
aangekomen - oankommen, arrivearre
zijde - side, kant, seide
media - media, parse
zorgde - soarge, paste op
waardeloos - weardeleas, neat wurdich, min
doctor - dokter, arts
gewild - wold, winske, populêr
weggegaan - fuortgien, fertrokken, wei gien
makker - maat, kammeraat, freon
middernacht - middernacht, tolve oere nachts
onderdeel - ûnderdiel, part, stik
verplaatsen - ferpleatse, ferskowe, ferhúzje
touw - tou, koarde, line
dinsdag - tiisdei
ondertiteling - ûndertiteling
chief - sjef, baas, lieder
slang - slang, tuinslang
vervolgens - dêrnei, doe, neitiid
overeenkomst - oerienkomst, kontrakt, ôfspraak
broertje - bruorke, lyts broer
kasteel - kastiel, slot, boarch
letterlijk - letterlik, wurd foar wurd, echt
huiswerk - húswurk, skoalwurk
gelopen - rûn, kuiere
welnee - wolnee, nee hear, gjin sprake fan
ontspannen - ûntspanne, rêstich, kalm
voort - fuort, fierder, foarút
leidde - late, fierde ta
merken - fernimme, merkje, merken
overeen - oerien, gelyk, iens
waarbij - wêrby, dêrby
verdwijnt - ferdwynt, giet wei
eisen - easkje, easken, ferlangje
californië - Kalifornje
spring - spring, hip
ondertussen - ûnderwilens, wylst, tuskentiids
gezorgd - soarge, oppast
beloofde - ûnthjitte, beloofde
catherine - Catherine, Katryn
leveren - leverje, bringe, opleverje
avonds - jûns, yn 'e jûn
brown - brún, Brown
schouder - skouder
justitie - justysje, rjochtspraak
wanhopig - wanhopich, sûnder hoop, radeloas
dek - dek, deksel, dak
gsm - mobyl, gsm, telefoan
opruimen - opromje, skjinmeitsje, oarderje
geschikt - geskikt, goed, handich
won - wûn, oerwûn
storen - steure, lêstich falle, yn 'e wei sitte
wachtte - wachte, ôfwachte
verrader - ferrieder, skurk
gerechtigheid - gerjochtichheid, rjochtfeardigens
briljant - briljant, treflik, geniaal
richt - rjochtet, mikket
dringend - driuwend, hastich, needsaaklik
pen - pinne, skriuwark
win - win, oerwin
hartaanval - hertoanfal, hertstilstân
namelijk - nammentlik, om't, dus
godzijdank - godseitank, gelokkich
warme - waarme, hjitte, freonlike
schilderij - skilderij, doek
volkomen - folslein, hielendal, alhiel
verbinding - ferbining, kontakt, bân
lever - lever, leverje
oosten - easten, it easten
fiets - fyts, rydwiel
sport - sport, beweging, spul
campagne - kampanje, aksje
gewicht - gewicht, swierte, belang
prettig - noflik, prettich, oangenaam
seksuele - seksuele
handelen - hannelje, dwaan, keapmanje
donderdag - tongersdei
meegaan - meigean, mei-inoar gean
daaraan - dêroan, deroan
rand - râne, kant, grins
nieuwsgierig - nijsgjirrich, benijd
vocht - focht, fochtichheid, focht
therapie - terapy, behanneling
amen - amen, sa sei it
miller - Miller, mûnder
kanten - kanten, siden, rânen
spion - spion, geheim agint
helder - helder, dúdlik, klear
stront - stront, skyt, ûnsin
middelen - middels, jild, medisinen
zand - sân
golf - weach, golf, slach
opgegeven - opjûn, ophâlden, oanjûn
vampier - fampier, bloedsûger
dwingen - twinge, ferplichtsje
opdagen - opdaagje, ferskine, komme
schande - skande, skamte, spitich
geschenk - geskink, kado, jefte
sneeuw - snie
lippen - lippen
wond - wûne, sear, ferwûning
fabriek - fabryk, wurkplak
varken - baarch, swyn
overleefd - oerlibbe, libjen bleaun
aanklager - oanklager, offisier fan justysje
etentje - itentsje, diner, miel
lacht - laitsjet, glimket
as - jiske, as, spil
omlaag - omleech, nei ûnderen, del
verdachten - fertochten, skuldigen
vaste - fêste, wisse, stevige
verdrietig - fertrietlik, tryst, sear
concentreren - konsintrearje, oandacht hâlde
durft - doart, hat moed
straten - strjitten, diken, wegen
bezorgen - besoargje, bringe, ôfleverje
bovenop - boppe-op, op 'e top
angeles - Angeles, Los Angeles
grijp - gryp, pak, fang
opeten - opite, fersline
hof - hôf, rjochtbank, tún
admiraal - admiraal, flootfâld
vertrouwde - fertroude, betroude, bekende
filmen - filmje, opnimme
achterna - efternei, efteroan
bedrijven - bedriuwen, saken, ûndernimmingen
kampioen - kampioen, winner, bêste
duwen - triuwe, stjitte
marshall - Marshall, maarskalk
heleboel - hiele boel, in soad, folle
bereik - berik, ôfstân, helje
hoorden - hearden, fernommen
uitgaan - útgean, stappe, dôvje
diamanten - diamanten, ealstiennen
negeren - negearje, gjin omtinken jaan, oerslaan
besefte - besefte, seach yn, begriep
gekwetst - kwetst, sear dien, ferwûne
geplaatst - pleatst, set, dellein
stinkt - stjonkt, rûkt min
moeilijker - dreger, lestiger, swierder
duisternis - tsjusterens, tsjuster, donkerte
moge - mei, lit
optie - opsje, kar, mooglikheid
herhaal - werhelje, sis nochris
hee - hé, hei, hoi
doorbrengen - trochbringe, besteegje
minste - minste, lytste
illegaal - yllegaal, ferbean, tsjin de wet
wegen - wegen, diken, wage
tieten - titten, boarsten
vet - fet, tsjok, gaaf
houding - hâlding, posysje, gedrach
miljard - miljard
interview - ynterview, fraachpetear
levende - libbene, libjende
gericht - rjochte, mikt, stjoerd
weggaat - fuortgiet, fertrekt
zuurstof - soerstof, lucht
daarbinnen - dêrbinnen, derbinnen
scherp - skerp, snijend, tûk
rock - rock, rots, stien
oudere - âldere, âlder
brein - brein, harsens, ferstân
stemming - stimming, sfear, stimmen
on - oan, op
geintje - grapke, aardichheid
sindsdien - sûnt dy tiid, sûnt
sociale - sosjale, maatskiplike, freonlike
vijftien - fyftjin
families - famyljes, gesinnen, sibben
smerige - smoarge, fule, gemiene
veroorzaken - feroarsaakje, ta stân bringe
rommel - rommel, rotsoai, troep
benzine - benzine, brânstof
merk - merk, teken, fernim
truc - trúk, list, keunstje
hete - hjitte, waarme, skerpe
hout - hout, bosk
marie - Marie, Marije
gedurende - ûnder, yn 'e rin fan, tidens
hek - stek, ôffreding
junior - junior, jongere
gelegd - lein, pleatst, delset
bruid - breid
gevoelig - gefoelich, sear, sêft
bravo - bravo, moai sa, goed dien
aanwezigheid - oanwêzigens, der wêze
magische - magyske, betoverjende
schrijver - skriuwer, auteur
sex - seks, frijen
goeds - goeds, wat goeds
koopt - keapet, skaft oan
edward - Edward, Edwert
gras - gers, greide
versie - ferzje, útjefte, foarm
beschikbaar - beskikber, frij, ta beskikking
puur - suver, puor, echt
volgend - folgjend, kommend, oar
kamers - keamers, fertrekken
meekomen - meikomme, meigean
vies - smoarch, fûl, grouwélich
lig - lis, rêst
geboorte - berte, komst op 'e wrâld
euh - eh, uh
el - el, de
achterin - efteryn, hielendal efteroan
helikopter - helikopter, wentelwjuk
voorgoed - foargoed, foar altyd, definityf
geruchten - geroften, praatsjes
verstandig - ferstannich, wiis, tûk
vrouwelijke - froulike
stak - stiek, prikte
bied - bied, oanbiede
huidige - hjoeddeiske, tsjintwurdige, no
jacob - Jacob, Jakob
museum - museum
prettige - noflike, prettige, oangename
dokters - dokters, artsen
white - wyt, White
beroemd - ferneamd, bekend, roemryk
dwaas - dwaas, gek, dom
betekend - betsjutte, ynhâlden
achteren - efteren, nei efteren
verenigde - feriene, ferbûne
telefoontjes - telefoantsjes, berjochten
aanwijzingen - oanwizingen, spoaren, tips
effect - effekt, wurking, gefolch
praatte - prate, spriek, kletste
fort - fort, festing, boarch
inclusief - ynklusyf, mei, ynbegrepen
gecontroleerd - kontrolearre, neisjoen
momenten - mominten, amerijen, tiden
masker - masker, momkape
dapper - dapper, moedich, flink
lading - lading, fracht, lêst
organisatie - organisaasje, feriening, oarder
florida - Floarida
studio - studio, wurkplak
ontstaan - ûntstean, begjinne, komme
schitterend - skitterjend, prachtich, geweldich
flauw - flau, swak, sûnder smaak
hut - hutte, keet, kajút
suiker - sûker
kopie - kopy, ôfdruk, neimakke
vieze - smoarge, fule, grouwélige
velen - in soad, folle minsken
bommen - bommen, eksplosiven
beloven - ûnthjitte, belove, tasizze
fantasie - fantasy, ferbylding, dream
voorafging - foarôfgie, earder barde
e - e
bevestigd - befêstige, fêstmakke, beame
identificeren - identifisearje, werkenne, fêststelle
gif - gif, fergif
middel - middel, medisyn, taille
beters - betters, wat betters
beloning - beleaning, priis, tank
gevoeld - field, fernommen
handtekening - hantekening, ûndertekening
tunnel - tunnel, ûndergrûnske wei
voer - foer, iten, fier
trainen - traine, oefenje, opliede
bibliotheek - bibleteek, boekerij
ketting - keatling, ketting, halsbân
wegging - fuortgie, fertrok
betwijfel - betwifelje, twifelje oan
zegen - segen, lok, segenje
nicht - nicht, omkesizzer
planten - planten, plantsje, gewaaksen
jordan - Jordan, Jordaanje
personen - persoanen, minsken, lju
zekere - wisse, beskate, feilige
feesten - feesten, feestfiere, partijen
dochters - dochters, famkes
expert - ekspert, saakkundige, kenner
fantastische - fantastyske, geweldige, prachtige
tranen - triennen, gûlen
rende - draafde, rûn, flechte
daarbuiten - dêrbûten, derbûten, bûtenút
vuren - fjurje, sjitte, fjoeren
leuker - leuker, moaier, aardiger
studie - stúdzje, ûndersyk, oplieding
rat - rôt, ferrieder
kleed - kleed, tapyt, jurk
grootvader - pake, grutheit
bedenk - betink, fyn út, tink nei
café - kafee, kroech, herberch
gooit - smyt, goait, werpt
kliniek - klinyk, sikehûs
opleiding - oplieding, stúdzje, training
mevr - mefrou, frou
beschermd - beskerme, hoede, feilich
pols - pols, hângewricht
gelul - kletspraat, ûnsin, flauwekul
overvallen - oerfalle, oerfallen, oerweldigje
chinese - Sineeske
weglopen - fuortrinne, útnaaie, flechtsje
podium - poadium, toaniel, bühne
wegkomt - fuortkomt, ûntkomt, frijkomt
uitnodiging - útnûging, fersyk
ramen - ruten, finsters, skatte
zekerheid - wissichheid, feiligens, sekerheid
goedenacht - goeienacht, goede nacht, sliep lekker
zusje - suske, lyts suster
bevrijden - befrije, loslitte, rêde
aangeraakt - oanrekke, field, taaste
gestoken - stutsen, prikke
betrapt - trappearre, pakt, sjoen
herkennen - werkenne, weromkenne
vijfde - fyfde
roze - rôze
bodem - boaiem, grûn, ûnderkant
tip - tip, rie, foai
behoefte - ferlet, behoefte, winsk
terroristen - terroristen
bewezen - bewiisd, oantoand
ofwel - oftewol, as, of
keizer - keizer, foarst
teef - teef, bitch, gemien wiif
medisch - medysk, genêskundich
centrale - sintrale, haadkantoar, middelpunt
veroorloven - betelje kinne, tastean, permintearje
brave - brave, goede, kreas
legt - leit, pleatst, set del
teddy - teddy, knuffelbear, Teddy
redde - rêde, befrijde, holp
rechtszaak - rjochtsaak, proses
danken - tankje, tank sizze
stress - stress, spanning, drokte
penny - penny, sint, Penny
bewijst - bewiist, toant oan
afhandelen - ôfhannelje, klearmeitsje, regelje
verraad - ferried, ûntrou
kruis - krús, krúspunt
probeerden - besochten, probearren
ogenblik - amerij, momint, eachwink
oorzaak - oarsaak, reden, grûn
interessante - nijsgjirrige, ynteressante, boeiende
schema - skema, planning, oersjoch
repareren - reparearje, meitsje, opknappe
bewusteloos - bewusteleas, fan 'e wrâld, flau fallen
maagd - faam, maagd, ûnskuldich
live - live, streekrjocht, libbend
soep - sop, bûljon
plassen - pisje, mige, plassen
gedumpt - dumpt, fuortsmiten, sitte litten
pech - pech, ûngelok, tsjinslach
kennelijk - blykber, nei alle gedachten, skynber
slagen - slagje, slaggen, oerwinne
sophie - Sophie, Sofy
droog - droech, toar, nuchter
besteld - besteld, oanfrege
morgenavond - moarnjûn, moarn te jûn
walker - Walker, kuierder
maaltijd - miel, iten, mieltijd
technisch - technysk
sigaret - sigaret, peuk
voeden - fiede, fuorje, ite jaan
smaakt - smakket, priuwt
scène - sêne, toanielstik, opskuor
schaam - skamje, skamst
rusland - Ruslân
overste - oerste, luitenant-kolonel, baas
gelegenheid - gelegenheid, kâns, momint
miste - miste, rûn mis
kiest - kiest, siket út, stimt
kalmeer - kalmearje, wurd rêstich, bedaairje
bot - bonke, bot, rûch
gereden - riden, fierd
kaartjes - kaartsjes, biljetten
positief - posityf, goed, geunstich
grenzen - grinzen, limiten, skiedingen
gewoonlijk - gewoanwei, meastal, normaal
rijd - ryd, fier
schedel - plasse, skedel, hollebonke
beschermt - beskermet, hoedet, ferdigenet
mei - maaie
graaf - greve, graaf, grave
kreng - kreng, teef, gemien wiif
beantwoord - beäntwurde, antwurd jûn
uitdaging - útdaging, proef
onderhandelen - ûnderhannelje, oerlizze, ôfsprekke
koekjes - koekjes, biskútsjes
geopend - iepene, iepen
fase - faze, stadium, perioade
excuseren - ekskusearje, ferûntskuldigje
blazen - blaze, pûste, waaie
oproep - oprop, rop, boadskip
groots - grutsk, grut, machtich
ei - aai
verpleegster - ferpleechster, suster
opname - opname, opnimmen
waarschuw - warskôgje, jou omtinken
bijeenkomst - gearkomste, byienkomst, fergadering
diegene - dyjinge, dejinge
gezichten - gesichten, antlitten
demon - demon, duvel, kweade geast
vroegen - fregen, fersochten
overstuur - oerstjoer, fan 'e wize, oandien
rekeningen - rekkens, nota's
vergist - fersind, mis hân
hoogheid - heechheid, majesteit
relaties - relaasjes, ferhâldingen, bannen
geleid - laat, fierd, bestjoerd
dodelijk - deadlik, fataal
leid - lied, bestjoer, gean foar
biedt - biedt, jout oan
hieruit - hjirút, út dit
doodgaan - deagean, stjerre, ferstjerre
triest - tryst, fertrietlik, sielich
bijbel - Bibel, hillige skrift
staart - sturt, sjocht oan
mijl - myl, ôfstân
kopje - kopke, bakje
aanpakken - oanpakke, oanfetsje, regelje
proef - proef, test, priuw
psychiater - psychiater, sielsdokter
pakje - pakje, pakket, doaske
pijnlijk - pynlik, sear, ûngemaklik
ontvoering - ûntfiering, roof
vers - farsk, nij, ferske
klinken - klinke, lûd jaan, oanhearre
uitzicht - útsjoch, sicht, perspektyf
waarderen - wurdearje, heechachtsje, skatte
dick - Dick, pik, ezel
bestellen - bestelle, oanfreegje
ondervragen - ûnderfreegje, ferhearre
ontspan - ûntspan, kalmearje, rêst út
hoofdpijn - pineholle, hollepine
eventjes - efkes, eefkes, in amerij
verdwaald - ferdwaald, it paad bjuster
verbaast - fernuveret, ferrast
chinees - Sineesk, Sinees
aanslag - oanslach, oanfal
namens - út namme fan, foar
klasse - klasse, kwaliteit, groep
tijdelijk - tydlik, foarearst, net foar altyd
beslissingen - beslissingen, besluten, karren
weleens - wolris, soms, ea
realiteit - realiteit, werklikheid
breek - brek, meitsje stikken
beroemde - ferneamde, bekende, roemrike
hmm - hmm, mmm
vóór - foar, earder as
h - h
tekst - tekst, wurden, skriuwen
angel - ingel, angel, Angel
tank - tank, pânserwein
bloeddruk - bloeddruk
vliegtuigen - fleantugen, fleanmasinen
nul - nul, neat
kerstfeest - krystfeest, Kryst
zijne - sines, syn
afdrukken - ôfdrukke, printsje, ôfdrukken
hartslag - hertslach, pols
simpele - simpele, ienfâldige, maklike
patroon - patroan, model, kûgel
afgewezen - ôfwiisd, wegere, net oannommen
verander - feroarje, wikselje, pas oan
wetten - wetten, regels, foarskriften
opgegroeid - opgroeid, grutwurden
bedreigd - bedrige, yn gefaar
verzinnen - betinke, útfine, lige
legende - leginde, ferhaal, sêge
promotie - promoasje, foarútgong, reklame
realiseerde - realisearre, besefte, seach yn
ooh - ooh, och, oh
boodschappen - boadskippen, ynkeapen
oordeel - oardiel, miening, fûnis
hill - heuvel, Hill
overleed - ferstoar, stoar, gie dea
overheen - oerhinne, oer
voorzitter - foarsitter, presidint
lafaard - leffert, bangeboks
slechter - minder, slimmer, kweader
overnemen - oernimme, yn it plak komme
zenuwachtig - senuweftich, ûnrêstich, spand
buitenlandse - bûtenlânske, frjemde
chaos - gaos, wanorder, binde
koninkrijk - keninkryk, ryk
kranten - kranten, deiblêden
bijzondere - bysûndere, spesjale, aparte
steven - Steven, stêven
vloog - fleach, fleagen
boeten - boetsje, betelje, boetes
dure - djoere, kostbere
beschadigd - skansearre, stikken, beskeadige
levert - leveret, bringt op
vanzelf - fansels, út himsels
uitziet - útsjocht, liket
nood - need, gefaar, earmoede
negatief - negatyf, min, tsjin
schudden - skodzje, trilje
vat - fet, tonne, begryp
telkens - hieltyd, eltse kear, steeds
casino - kasino, gokhal
wonden - wûnen, ferwûningen
onbekend - ûnbekend, frjemd
vrachtwagen - frachtwein, truck
heelal - hielal, universum, romte
trappen - treppen, skoppe, traapje
one - ien
aanwijzing - oanwizing, spoar, tip
gedraag - gedraach, hâld dy kreas
natuurlijke - natuerlike, echte, fansels
ingang - yngong, doar, poarte
schone - skjinne, suvere, moaie
herkent - werkent, ken werom
vullen - folje, folmeitsje
riep - rôp, skriemde
sigaretten - sigaretten, peuken
achtergrond - eftergrûn, komôf
keuzes - karren, opsjes, beslissingen
vooruitgang - foarútgong, ferbettering
zoenen - tútsje, kúsje, tuten
haatte - hate, hie in hekel oan
afschuwelijk - grouwélich, ferskriklik, walchlik
coma - koma, djippe sliep
betekende - betsjutte, hold yn
kwetsen - kwetse, sear dwaan, beledigje
boze - lilke, lulke, kweade
verspreiden - ferspriede, útwreidzje
federale - federale, lanlike
bekennen - bekenne, tajaan
emoties - emoasjes, gefoelens
humor - humor, gekheid, wille
theater - teater, skouboarch, toaniel
bijzonders - bysûnders, spesjaals
aantrekkelijk - oantreklik, moai, knap
ondergoed - ûnderguod, ûnderklean
beet - byt, biet, fêst
meegebracht - meibrocht, meinommen
smeerlap - smjunt, smeerlap, skurk
allang - al lang, lang lyn
documenten - dokuminten, papieren, stikken
serie - searje, rige
verbranden - ferbrâne, baarne
bewaar - bewarje, hâld fêst
proeven - priuwe, testen, proeven
hartstikke - tige, hiel, geweldich
datum - datum, dei
green - grien, Green
uitvoeren - útfiere, dwaan, folbringe
meende - miende, bedoelde
grot - grot, hol, hoale
woning - wente, hûs, wenplak
kut - kut, ferdomme, min
uitmaken - útmeitsje, beëinigje, skele
dubbel - dûbel, twa kear
broeders - bruorren, muontsen
brigadier - brigadier, plysjeman
langskomen - delkomme, oanstekke, besykje
stabiel - stabyl, fêst, rêstich
televisie - telefyzje, tv
status - status, stân, posysje
knop - knop, skeakeler
doorlopen - trochrinne, fierder gean
terugtrekken - weromlûke, ôfheakje
vijftig - fyftich
ingehuurd - ynhierd, oannommen
achterkant - efterkant, efterside
hebbes - hebbes, ik ha dy, pakt
affaire - affêre, ferhâlding, saak
verschrikkelijke - ferskriklike, grouwélige, slimme
francis - Francis, Frâns
strafblad - strafblêd, ferline
nachten - nachten
reageert - reagearret, antwurdet
periode - perioade, tiidrek, skoft
gedraagt - gedraacht, hâldt him
college - kolleezje, les, skoalle
openbare - iepenbiere, publike
uitweg - útwei, oplossing, flechtwei
lets - eat, wat (typo foar iets)
eeuwen - iuwen, hûnderten jierren
italië - Itaalje
margaret - Margaret, Margryt
noodgeval - neidgefal, need, alaarm
mammie - memmy, memke
miles - Miles, milen
doodsbang - deadsbang, tige benaud
toren - toer, hege bou
vermiste - fermiste, kwytrekke
koorts - koarts, hjittens
bevriend - befreone, freonen wêze
portemonnee - beurs, pong, portemonnee
matthew - Matthew, Mattéus
kandidaat - kandidaat, gadingmakker
verzekering - fersekering, garânsje
weghalen - fuorthelje, weihelje
communicatie - kommunikaasje, kontakt, oerlis
booth - Booth, hokje
artsen - artsen, dokters
jochie - jonkje, knul, lytse jonge
correct - korrekt, krekt, goed
longen - longen
wiet - wyt, hasj, kannabis
gesprekken - petearen, praatsjes
beschuldigd - beskuldige, oanklage
little - lyts, Little
pest - pest, sykte, narje
hierbij - hjirby, mei dit
verzonnen - betocht, útfûn, liigd
zieke - sike, pasjint
gebrek - tekoart, brek, gemis
engelse - Ingelske
vak - fak, berop, laach
vermogen - fermogen, krêft, rykdom
verplicht - ferplichte, moatte, needsaaklik
oppakken - oppakke, arrestearje, optille
vriendjes - freontsjes, maten
mankeert - mankearret, skeelt
arrestatie - arrestaasje, oanhâlding
overkant - oerkant, oare side
september - septimber
uitgeschakeld - útskeakele, bûten spul set
rijbewijs - rydbewiis
instructies - ynstruksjes, oanwizings, befellen
diefstal - stellerij, dieverij, rôf
mooier - moaier, prachtiger, kreazer
grijpen - gripe, pakke, fange
info - ynfo, ynformaasje
zing - sjong, sjonge
l - l
moderne - moderne, hjoeddeiske, nije
joseph - Joseph, Joazef
populair - populêr, leafst, bekend
voorzien - foarsjen, leverje, foarútsjen
beslag - beslach, oername
loslaten - loslitte, frijlitte
penis - penis, pik, lid
eenheden - ienheden, groepen, troepen
juni - juny
vandaar - fandêr, dêrom, om dy reden
caroline - Caroline, Karoline
dronk - dronk, slokte
aangeboden - oanbean, presintearre
ras - ras, soarte, slach
daad - die, hanneling, aksje
overgeven - oerjaan, spuie, kotsje
geraken - reitsje, komme, bedarje
netwerk - netwurk, ferbiningen
creëren - kreëarje, skeppe, meitsje
gespannen - spand, senuweftich, strak
incident - ynsidint, foarfal, ûngelok
passie - passy, hertstocht, leafde
tape - tape, bân, plakbân
tenslotte - ommers, úteinlik, op 't lêst
voorbereiden - tariede, klearmeitsje
criminelen - kriminelen, misdiedigers
daden - dieden, hannelingen, aksjes
verplaatst - ferpleatst, ferskood
ruilen - ruilje, wikselje
eigendom - eigendom, besit
mijzelf - mysels, my
avontuur - aventoer, belibbing
love - leafde, leafhawwe
meld - meld, jou oan
zwakke - swakke, slappe, flauwe
emotioneel - emosjoneel, gefoelich, oandien
snelweg - autodyk, snelwei
bescherm - beskermje, hoedzje
ervaren - betûft, ûnderfine, meimeitsje
dominee - dûmny, predikant
discussie - diskusje, petear, striderij
island - eilân, Island
bood - bea, joech oan
titel - titel, namme, opskrift
speelgoed - boartersguod
vergeleken - fergelike, yn ferliking mei
boy - jonge, fint
bewustzijn - bewustwêzen, ferstân
rollen - rôlje, rollen, taken
greep - griep, pakte, gryp
gemerkt - fernommen, opmurken
zoektocht - syktocht, speurtocht
hol - hol, hoale, leech
ministerie - ministearje, departemint
goedkoop - goedkeap, net djoer
long - long, lang
crisis - krisis, needtastân
privacy - privacy, priveelibben
woensdag - woansdei
rit - rit, tocht, rydpartij
no - nee, gjin
veronderstel - ferûnderstel, nim oan, tink
dorst - toarst, drang nei drinken
koelkast - kuolkast, iiskast
toont - toant, lit sjen
terugkeren - weromkeare, weromkomme
flinke - flinke, grutte, stevige
vleugels - wjukken, fleugels
verlegen - ferlegen, skruten, beskieden
strak - strak, krap, rjocht
plat - plat, flak, rûch
lessen - lessen, ûnderwiis
dagboek - deiboek, oantekeningsboek
commentaar - kommentaar, krityk, opmerking
premier - premier, minister-presidint
schuur - skuorre, hok
draak - draak, meunster
tevoorschijn - tefoarskyn, foar it ljocht
steekt - stekt, prikket
werkten - wurken, arbeiden
jonger - jonger, lytser
nut - nut, foardiel, sin
verspillen - fergrieme, ferspille, wei smite
k - k
spanning - spanning, stress, elektrisiteit
zone - sône, gebiet, krite
check - kontrolearje, sjoch nei, sjek
duistere - tsjustere, dûnkere, geheimsinnige
stervende - stjerrende, op stjerren nei dea
ernstige - earnstige, slimme, serieuze
opzet - opset, bedoeling, plan
motel - motel, hotel
beweert - beweart, seit, hâldt út
inbraak - ynbraak, stellerij
oudste - âldste, earstberne
opgegeten - opiten, ferslûn
nazi - nazy
ongelukkig - ûngelokkich, fertrietlik, spitich
doorzoeken - trochsykje, neisjen
riskeren - riskearje, weagje
stukjes - stikjes, bytsjes, dieltsjes
uitslag - útslach, resultaat, hûdútslach
chirurg - sjirurch, dokter
gedroomd - dreamd, winske
commando - kommando, befel, soldaat
chocolade - sûkelarje, sûkelade
zout - sâlt
tja - tja, no ja, ach
medicijn - medisyn, genêsmiddel
plastic - plestik, keunststof
teruggekomen - weromkommen, werkeard
crane - Crane, kraan
temperatuur - temperatuer, waarmte
karakter - karakter, aard, personaazje
rechtstreeks - streekrjocht, direkt, rjochtstreeks
betekenis - betsjutting, sin, wearde
weigeren - wegerje, ôfwize, net wolle
acteur - akteur, spiler
ton - ton, tonne, hûnderttûzen
bemoei - bemuoi, bemuoie
massa - massa, mannichte, in soad
stephen - Stephen, Stefan
ambassadeur - ambassadeur, gesant
verloofd - ferloofd, tasein
lust - nocht, sin, begearte
vrijen - frije, seks hawwe, tútsje
krankzinnig - gek, healwiis, kranksinnich
drukken - drukke, triuwe, printsje
paspoort - paspoart, reisdokumint
toestaan - tastean, talitte, goedkarre
journalist - sjoernalist, ferslachjouwer
diepe - djippe, yntinse, lege
misdaden - misdieden, delikten
verbergt - ferberget, stoppet ferside
maal - kear, miel, mealle
experiment - eksperimint, proef
bleven - bleaune, bleaunen
arresteer - arrestearje, pak op
snoep - snobbersguod, snobje
vlag - flagge, findel
profiel - profyl, sydoansicht, beskriuwing
erdoor - dertroch, dêrtroch
apart - apart, bysûnder, los
hing - hong, hongen
slimmer - tûker, ferstanniger, kloeker
lelijke - lilke, ûnmoaie, gemiene
centimeter - sintimeter, sm
glimlach - glimke, glimkje
verdwijn - ferdwyn, gean wei, meitsje datst fuortkomst
draaide - draaide, kearde
uitschakelen - útskeakelje, útsette, ferslaan
financiële - finansjele, jildlike
pappa - heit, heity, pappa
afval - ôffal, rommel, jiskefetguod
ratten - rôtten, ferrieders
morgenvroeg - moarnier, moarn betiid
jee - jee, myn himel, wauw
moedig - moedich, dapper, flink
groeit - groeit, waakst, wurdt grutter
voertuig - fiertúch, wein, auto
wetenschappers - wittenskippers, gelearden
koe - ko
mochten - mochten, koene
joch - jonge, knul, fint
tijdstip - tiidstip, momint, oere
link - link, keppeling, ferbân
hitte - hjittens, waarmte
rotzak - rotsek, smjunt, klootsek
voorwaarden - betingsten, foarwaarden, regels
schoonmaken - skjinmeitsje, himmelje, poetsje
bezocht - besocht, op besite west
augustus - augustus
undercover - undercover, yn it geheim
aard - aard, karakter, natuer
concert - konsert, optreden
kleuren - kleuren, tinten, kleurje
gevolg - gefolch, resultaat, útkomst
handig - handich, tûk, praktysk
geslaagd - slagge, goed gien, suksesfol
heten - hjitte, neamd wurde
whoa - ho, wauw, whoa
gekost - koste
bekentenis - bekentenis, tajaan
gebeurtenissen - barrens, foarfallen, saken
vrijgelaten - frijlitten, loslitten
maling - maling, neat skele, gekheid
juli - july
bewerkt - bewurke, oanpast
steden - stêden
agenda - aginda, kalinder, list
vielen - foelen, kamen del
set - set, stel, filmset
zender - stjoerder, kanaal
daarboven - dêrboppe, derboppe
virginia - Firginia
loon - lean, salaris, fertsjinste
herkende - werkende, koe werom
snappen - snappe, begripe, ferstean
kostte - koste
verspreid - ferspraat, útwreide
werkelijkheid - werklikheid, realiteit
mysterie - mystearje, riedsel, geheim
wennen - wenne, fertroud reitsje
robot - robot, masine
brachten - brochten, levere ôf
contant - kontant, jild yn hannen
frisse - frisse, koele, farske
schakel - skeakel, skeakelje, keppel
katten - katten, poezen
tweeling - twilling
india - Yndia
cadeautje - kadootsje, presintsje
fortuin - fortún, rykdom, lok
lane - leane, strjitte, Lane
gemak - gemak, komfort, rêst
bedrogen - bedragen, foar de gek hâlden
uitkomen - útkomme, wier wurde, tefoarskyn komme
zoe - Zoe, Zoë
geweren - gewearen, buksen, wapens
mobiele - mobile, ferpleatsbere
gekleed - klaaid, oanklaaid
verkeer - ferkear, omgong
computers - kompjûters
madame - mefrou, madame
knuffel - knuffel, oankrûpe, omearming
aangeven - oanjaan, jaan, melde
brandstof - brânstof, benzine
verf - ferve, kleur
traditie - tradysje, gewoante, gebrûk
schoft - smjunt, skoft, skurk
bid - bid, smeekje
drama - drama, trageedzje, toaniel
francisco - Francisco, San Francisco
kwetsbaar - kwetsber, gefoelich, swak
testament - testamint, lêste wil
veiliger - feiliger, wisser
vloot - float, skippen
beseft - beseft, sjocht yn, begrypt
waag - weagje, doare
demonen - demoanen, duvels
drankjes - drankjes, gleskes
overleeft - oerlibbet, bliuwt yn libben
star - stjer, Star
opgevoed - grutbrocht, opfied
kleiner - lytser, minder
slechtste - minste, slimste, kweadste
diensten - tsjinsten, help, wurk
symbool - symboal, teken, byld
bezet - beset, fol, ynnommen
favoriet - favoryt, leafste, bêste
actief - aktyf, dwaande, libbendich
gele - giele, giel
doodgeschoten - deasketten, delsketten
beheersen - behearskje, yn 'e hân hâlde, kenne
getrokken - lutsen, tichte
oefening - oefening, training, proef
eerlijke - earlike, oprjochte, rjochtfeardige
meesten - measten, it grutste part
kwart - kertier, fearn, fjirde part
gokken - gokke, wedzje, spylje
uiterlijk - uterlik, foarkommen, op syn lêst
beesten - bisten, dieren, meunsters
winkelen - winkelje, boadskipjen dwaan
jersey - Jersey, trui
vermijden - mije, út 'e wei gean
waanzin - gekte, waansin, healwizens
legde - lei, pleatste, sette del
nuttig - nuttich, handich, brûkber
gewapend - bewapene, mei wapens
interne - ynterne, ynderlike, binnen-
raket - raket, fjoerpylk
gewonden - ferwûnen, minsken mei wûnen
verhuisd - ferhuze, ferfarre
afsluiten - ôfslute, tichtdwaan, einigje
puinhoop - puinhoop, binde, rotsoai
glazen - glêzen, fan glês
borg - boarch, garânsje, boarchsom
thanksgiving - Thanksgiving, tankdei
knie - knibbel
munitie - munysje, kûgels, patroanen
bewaard - bewarre, opslein
bay - baai, bocht
zusters - susters, ferpleechsters
kindje - berntsje, lytse, poppe
heuvel - heuvel, bult, hichte
flikker - flikker, homo, lazer op
chip - sjip, skyfke
straffen - straffe, boetsje litte, straffen
handschoenen - wanten, moffen, hânscoen
nederlandse - Nederlânske
moeilijkheden - swierrichheden, problemen, lêst
schulden - skulden, tekoarten
beweeg - beweech, roer dy
opgehangen - ophongen, ôfbrutsen
heerlijke - hearlike, lekkere, prachtige
go - gean, start, go
metro - metro, ûndergrûnske
doof - dôf, net hearre kinne
officiële - offisjele, formele, wetlike
bevroren - beferzen, stiif fan 'e kjeld
lawaai - lawaai, herje, drokte
wreed - wreed, hurd, sûnder meilijen
benieuwd - benijd, nijsgjirrich
by - by, troch
scherm - skerm, byldskerm, beskerming
japanse - Japanske
duiken - dûke, ûnder wetter gean
euro - euro
laptop - laptop, kompjûter
techniek - technyk, metoade, keunst
spraken - sprieken, praten
bestuur - bestjoer, lieding, regear
staren - stoarje, starrich sjen
hoeren - hoeren, prostituees
douchen - dûse, waskje
zielen - sielen, geasten, minsken
varen - farre, sile
huren - hiere, pachtsje
kanaal - kanaal, feart, stjoerder
beleefd - beleefd, fatsoenlik, kreas
helden - helden, dappere minsken
speler - spiler, dielnimmer, akteur
verkrachting - ferkrêfting, misbrûk
datje - datst, dat jo
opties - opsjes, mooglikheden, karren
football - fuotbal, Amerikaansk fuotbal
bevat - befettet, sit yn, hâldt yn
beroofd - berôve, stellen fan
paleis - paleis, kastiel
timing - timing, it krekte momint
ontkennen - ûntkenne, ôfstride, net tajaan
applaus - applaus, klappe
brandt - brânt, baarnt, stiet yn 'e brân
mobieltje - mobyltsje, telefoan
fruit - fruit, fruchten
kooi - koai, hok, sel
alexander - Alexander, Aleksander
tempel - timpel, godshûs
toegestaan - tastien, talitten, mei
verlangen - ferlangje, ferlangst, winskje
bedrag - bedrach, som jild
schop - skop, skeppe, skoppe
laden - lade, folje, laden
bud - Bud, maat
goedemiddag - goeiemiddei, goede middei
zonden - sûnden, misstappen, stjoerden
aandelen - oandielen, parten
jongetje - jonkje, lyts jonge
luisterde - harke, lústere
eeuwige - ivige, einleaze
gebouwen - gebouwen, pânen, huzen
toekomstige - takomstige, kommende
buitenaardse - bûtenierdske, frjemde
verwoest - ferwoastge, ferneatige, stikken makke
bevallen - befalle, goed lykje, in bern krije
bond - bûn, feriening, Bond
enthousiast - entûsjast, fûleindich, bliid
inpakken - ynpakke, klearmeitsje
commissie - kommisje, bestjoer, groep
recept - resept, foarskrift
trouwde - troude, boaske
politieagent - plysjeman, agint
overlijden - ferstjerre, stjerre, dea
berlijn - Berlyn
generatie - generaasje, slachte
all - allegear, alle
stiekem - temûk, stikem, yn it geheim
machtige - machtige, sterke, grutte
grappen - grappen, aardichheden, gekheid
versieren - fersiere, moai meitsje, ferliede
kern - kearn, midden, pit
roman - roman, boek, ferhaal
weggelopen - fuortrûn, útnaaid, flechte
stierven - stoaren, ferstoaren
attentie - omtinken, oandacht, pas op
lokken - lokje, ferliede, oanlûke
steelt - stelt, rôvet, pikt
yo - yo, hoi, hei
procedure - proseduere, gong fan saken, metoade
terugbrengen - werombringe, weromjaan
uzelf - josels
eerwaarde - earwearde, dûmny, pryster
speech - taspraak, rede, praatsje
durven - doare, moed hawwe
opgeblazen - opblaasd, ûntploft, grutsk
bagage - bagaazje, koffers, pakken
south - súd, suden
dient - tsjinnet, moat, helpt
aflevering - ôflevering, diel
voorgesteld - foarsteld, yntrodusearre, oanbean
hogere - hegere, boppeste
gemeld - melden, oanjûn, berjochte
revolutie - revolúsje, omkear, opstân
plekje - plakje, steetsje
accepteer - akseptearje, nim oan
misbruik - misbrûk, ferkeard gebrûk
motoren - motoaren, masinen
konijn - knyn
santa - Santa, Krystman
schamen - skamje, ferlegen wêze
kok - kok, itensieder
bossen - bosken, wâlden
clay - klaai, Clay
gereedschap - ark, gereid, stik ark
behouden - behâlde, bewarje, feilich
reclame - reklame, advertinsje
zussen - susters, sussen
stok - stôk, tûke
bloeden - bliede, bloed ferlieze
getraind - traind, oefene, oplaat
anthony - Anthony, Anton
versterking - fersterking, help, stipe
toestel - tastel, apparaat, fleantúch
castle - kastiel, Castle
blaas - blaas, blaze, pûste
das - das, stropdas, dassen
county - greefskip, distrikt
wetenschapper - wittenskipper, gelearde
toespraak - taspraak, rede, speech
website - webside, ynternetside
doodsoorzaak - deadsoarsaak
bijten - bite, knauwe
pure - suvere, echte, puore
dieper - djipper, yntinser, leger
hoofdkwartier - haadkertier, sintrale
korporaal - korporaal, ûnderofsier
gerucht - geroft, praatsje
standaard - standert, gewoan, noarm
begrip - begryp, ynsjoch, meilijen
mamma - mem, memmy, mamma
road - wei, dyk, paad
geneukt - neukt, frijd
legaal - legaal, wetlik, tastien
originele - orizjinele, oarspronklike, aparte
dumpen - dumpe, fuortsmite, sitte litte
dollars - dollars, jild
ochtends - moarns, yn 'e moarn
erbuiten - derbûten, dêrbûten
symptomen - symptomen, ferskynsels, tekens
kostuum - kostúm, pak, klean
besproken - bepraat, oerlein, reservearre
zenuwen - senuwen, spanning
bevindt - befynt, sit, is
bevrijd - befrijd, loslitten, frij
bemoeien - bemuoie, dermei dwaande hâlde
laarzen - learzens, learsen
jasje - jaske, jekje
hufter - hufter, smjunt, skurk
volwassenen - folwoeksenen, grutte minsken
combinatie - kombinaasje, gearstalling, koade
bestond - bestie, libbe
afhankelijk - ôfhinklik, bûn oan
verhouding - ferhâlding, relaasje, proporsje
weigerde - wegere, wiisde ôf
behandelt - behannelet, fersoarget
buurman - buorman
misverstand - misferstân, fersin
waaraan - wêroan, dêroan
gij - do, jo, jimme
goedmaken - goedmeitsje, herstelle, fersoenje
verwondingen - ferwûningen, wûnen, letsel
watje - leffert, sêft aai, watje
sloot - sleat, slute, tichtdie
cirkel - sirkel, rûnte, kring
ontploffen - ûntploffe, barste, knalle
dodelijke - deadlike, fatale
lager - leger, ûnder, minder
opereren - operearje, yngripe, wurkje
braaf - braaf, goed, kreas
moordwapen - moardwapen
gehele - hiele, folsleine, komplete
gevuld - fold, fol
canada - Kanada
misdrijf - misdriuw, misdie, delikt
broodje - broadsje, bôle
simply - gewoanwei, simpelwei
vermoeden - fermoeden, tinken, fermoedzje
besmet - besmet, oanstutsen, siik
lesje - leske, learing
opzetten - opsette, bouwe, begjinne
haren - hierren, hier
firma - firma, bedriuw, saak
uitgevoerd - útfierd, dien, folbrocht
wiskunde - wiskunde, rekkenskip
blok - blok, stik, gebou
illegale - yllegale, ferbeane
stevig - stevich, sterk, fêst
trekker - trekker, lûker, traktor
beurs - beurs, merke, stúdzjebeurs
concentreer - konsintrearje, hâld oandacht
telefoonnummer - telefoannûmer
begaan - begean, pleegje, meilijen hawwe
volhouden - folhâlde, trochsette, oanhâlde
droomde - dreamde, winske
jarig - jierdei, jierdei hawwe
explosieven - eksplosiven, springstof
bewaking - bewaking, befeiliging, tafersjoch
lage - lege, ûnderste, gemiene
weigert - wegeret, wiist ôf
prooi - proai, bút, slachtoffer
schoppen - skoppe, traapje, skeppen
afspreken - ôfsprekke, fêstlizze, moetsje
grapjes - grapkes, aardichheden
bouw - bou, bouwen, gestel
zingt - sjongt
mm - mm, milimeter, mmm
bijt - byt, knaut
noemden - neamden, hjitten
maffia - maffia, ûnderwrâld
hoofdstuk - haadstik, diel
omdraaien - omdraaie, omkeare
internationale - ynternasjonale, wrâldwide
diego - Diego, San Diego
gewoonte - gewoante, gebrûk, tradysje
snij - snij, kerf, hakje
mysterieuze - mysterieuze, geheimsinnige, riedseleftige
ontworpen - ûntwurpen, betocht, makke
nagels - neils, spikers
that - dat, dy
dozen - doazen, kisten
plant - plant, gewaaks, plantsje
von - fan, von
piano - piano
opblazen - opblaze, ûntploffe litte, oerdriuwe
goedendag - goeie, goeiedei, hallo
november - novimber
hoeveelheid - hoemannichte, oantal, massa
trouwt - trout, boasket
vergelijken - fergelykje, neistinoar lizze
fans - fans, leafhawwers, oanhingers
up - op, omheech
zochten - sochten, speurden
teams - teams, ploegen, groepen
gestraft - straft, boete krigen
inzet - ynset, muoite, weddenskip
uitgeput - útput, dea-wurch, op
voorraad - foarrie, ried, opslach
doorgeven - trochjaan, oerlangje, fertelle
dutch - Nederlânsk, Hollânsk
heroïne - heroïne, drugs
philip - Philip, Filips
ontwikkeld - ûntwikkele, groeid, foarme
telefoons - telefoans, tastellen
weduwe - widdo, widdofrou
opsluiten - opslute, finzen sette
gestoorde - steurde, gekke, healwize
belangrijks - wichtichs, belangryks
strategie - strategy, plan, taktyk
pastoor - pastoar, pryster
jungle - oerwâld, jungle, wyldernis
typisch - typysk, skaaimerkend, krekt
liepen - rûnen, kuieren
schoen - skoech
gisterenavond - justerjûn
overdreven - oerdreaun, tefolle, ekstreem
spelers - spilers, dielnimmers
indianen - Yndianen
voordeur - foardoar
huil - gûl, skriem
zonen - soannen
goedkope - goedkeape, net djoere, goedkeap
klacht - klacht, beswier, pine
tijger - tiger
verzeker - fersekerje, garandearje, beloof
rots - rots, stien, klip
borrel - boarrel, slokje, drankje
spoedig - gau, meikoarten, fluch
bestanden - bestannen, triemmen, dokuminten
accent - aksint, klam, útspraak
boer - boer, lânbouwer
verwerken - ferwurkje, te boppe komme, behannelje
rechtszaal - rjochtseal
schreeuwde - skriemde, raasde, gûlde
hall - hal, seal, Hall
ruimen - romje, leechmeitsje, fuorthelje
overwegen - oerwage, neitinke oer
schietpartij - sjitpartij, gefjocht
sowieso - hoe dan ek, yn alle gefallen, dochs
vee - fee, kij, bisten
professionele - profesjonele, saakkundige
earl - Earl, greve
schreeuw - gjalp, skreau, raas
bronnen - boarnen, wellen
defensie - definsje, ferdigening, leger
geleefd - libbe, bestien
uitgang - útgong, doar
boeren - boeren, buorkje
script - skript, draaiboek, tekst
christian - Christian, Kristiaan
serieuze - serieuze, earnstige
smeris - plysjeman, smeris
uniek - unyk, bysûnder, iennich
avenue - leane, avenue, strjitte
kou - kjeld, kâldens
oktober - oktober
secretaresse - sekretaresse
wijf - wiif, frou
cellen - sellen, finzenissellen
algemeen - algemien, gewoan, breed
klimmen - klimme, klauterje, stige
pikken - pikke, stelle, akseptearje
draad - tried, kabel, line
achternaam - efternamme, famyljenamme
veranderingen - feroaringen, oanpassingen
verstaan - ferstean, begripe, hearre
zeep - sjippe
ann - Ann, Anna
afghanistan - Afganistan
gefaald - mislearre, faald, tekortsketten
sectie - seksje, ôfdieling, lykskôging
cultuur - kultuer, beskaving
blue - blau, tryst, Blue
werknemers - wurknimmers, personiel
verward - betize, yn 'e war, ferbjustere
wegkomen - fuortkomme, ûntkomme, frijkomme
tof - gaaf, leuk, moai
indien - as, yndien, foar it gefal dat
gebeten - biten, lilk
cliënten - kliïnten, klanten
katherine - Katherine, Katryn
slaaf - slaaf, tsjinstfeint
aankomt - oankomt, arrivearret
opgevallen - opfallen, fernommen
schouders - skouders
congres - kongres, gearkomste
vaardigheden - feardigheden, kunde, talinten
ongemakkelijk - ûngemaklik, lestich, ferlegen
auditie - audysje, proefspul
vermoed - fermoedzje, tink, nim oan
porno - porno
lijdt - lijt, hat pine
hoofdinspecteur - haadynspekteur
amerikaans - Amerikaansk
zelden - komselden, hast nea, selden
vermoorde - fermoarde, ombrochte
uitkomt - útkomt, wier wurdt
verre - fiere, fier
nuchter - nofteren, kalm, net dronken
kwartier - kertier, fearns oere
slaven - slaven
jongedame - jongedame, jonge frou, faam
scholen - skoallen
daisy - Daisy, madeliefke
duke - hartoch, Duke
seksueel - seksueel
professioneel - profesjoneel, saakkundich
geladen - laden, fol, spand
grazen - gerskje, weidzje
informant - ynformant, tipjouwer
for - foar
exact - eksakt, krekt, presys
drieën - trijen, mei syn trijen
levenslang - libbenslang, foar altyd
blank - blank, wyt
modder - modder, drek, slyk
zaal - seal, romte, hal
vredesnaam - yn fredesnamme, om 'e wille fan 'e frede
beleid - belied, strategy, oanpak
leerling - learling, studint, skoalbern
relax - ûntspan, doch rêstich oan, kalm
juwelen - juwielen, sieraden, ealstiennen
nest - nêst, bêd, thús
spaans - Spaansk
duw - triuw, stjit
morgens - moarns, yn 'e moarn
parkeerplaats - parkearplak
regelmatig - regelmjittich, geregeld, faak
troost - treast, treastgje, stipe
engelen - ingels
halt - halt, stop, stilstean
complete - komplete, folsleine, hiele
overeind - oerein, rjochtop, steande
voetbal - fuotbal
klappen - klappen, slaggen, klappe
tiener - tsiener, jongerein
totale - totale, folsleine, hiele
apen - apen
verlof - ferlof, frije tiid, tastimming
schild - skyld, beskerming
emotionele - emosjonele, gefoelige
mekaar - elkoar, inoar, mei-inoar
ofzo - of sa, of soksawat
ritje - ritsje, tochtsje
falen - mislearje, fale, tekortkomme
riem - rym, gurdle, roeispaan
tekort - tekoart, brek, minder
plots - ynienen, samar, op slach
enge - grizelige, enge, smelle
beu - sêd, nocht ôf, wurch fan
functie - funksje, baan, taak
krachtig - krêftich, sterk, machtich
innemen - ynnimme, slikje, feroverje
jean - Jean, Jan
afleiding - ôflieding, fermaak
karl - Karl, Karel
vergiftigd - fergiftige
zweet - swit, switte
opent - iepenet, docht iepen
vrijwillig - frijwillich, út eigen beweging
militair - militêr, soldaat
kenden - koene, wisten fan
lente - maityd, foarjier
vreugde - freugde, bliidskip, wille
verklaar - ferklearje, lis út, sis
time - tiid
ingebroken - ynbrutsen
ertoe - derta, dêrta
kwijtgeraakt - kwytrekke, ferlern
fransen - Frânsen
marge - marzje, romte, râne
keken - seagen, besochten
bestand - bestân, triem, wapenstilstân
bloedt - bliedt, ferliest bloed
bruin - brún
opsporen - opspoare, sykje, fine
gewapende - bewapene
vietnam - Fietnam
lake - mar, wetter, Lake
bevolking - befolking, ynwenners, folk
voortaan - tenei, fan no ôf oan
verdragen - ferdrage, úthâlde, ferdraggen
hersteld - hersteld, better wurden, reparearre
kleintje - lytske, poppe, bern
lamp - lampe, ljocht
hakken - hakje, snije, hakken
voortdurend - oanhâldend, hieltyd, konstant
verblijf - ferbliuw, wenplak, ûnderdak
allemachtig - almachtich, myn himel
stone - stien, Stone
britten - Britten, Ingelsen
put - put, boarne, kûle
ambassade - ambassade, gesantskip
christopher - Christopher, Kristoffel
vampiers - fampiers, bloedsûgers
bishop - biskop, Bishop
beledigd - beledige, kwetst
doorzocht - trochsocht, neisjoen
bingo - bingo, krekt, rekke
respecteren - respektearje, earbiedigje
dankjewel - tankewol, tige tank
koninklijke - keninklike
vrouwtje - wyfke, froutsje
arrest - arrest, fûnis, oanhâlding
salaris - salaris, lean
verstop - stopje ferside, ferbergje
grootmoeder - beppe, grutmem
herhalen - werhelje, nochris sizze
aanvaard - oanfurde, akseptearre
verrassen - ferrasse, oerfalle
banen - banen, wurk, paden
stille - stille, rêstige, kalme
clown - clown, gek
zowat - sawat, hast, likernôch
bewijsmateriaal - bewiismateriaal, bewizen
naaien - naaie, neuke, bedrage
maart - maart
terugkwam - weromkaam
pet - pet, muts, hoed
bloem - blom, moal
klop - klop, klopje, strykje
se - se, sy
getest - test, probearre
planeten - planeten, wrâlden
radar - radar
drijven - driuwe, sweve, jeie
dekken - dekke, beskermje, betelje
misselijk - mislik, siik, walchlik
liefst - leafst, it leafst, graach
paus - paus
doorgaat - trochgiet, oanhâldt
front - front, foarkant, foarline
aangeklaagd - oanklage, beskuldige
achteraan - efteroan, hielendal efteryn
regelt - regelet, makket yn oarder
onbeleefd - ûnbeleefd, ûnfatsoenlik, rûch
lichte - ljochte, lichte, net swiere
recente - resinte, koartlyn, nije
schaal - skaal, skûtel, mjitte
plaat - plaat, plaatsje, skive
geniaal - geniaal, tûk, briljant
cocaïne - kokaïne, drugs
daag - dei, oant sjen, daagje út
zwaartekracht - swiertekrêft
cowboy - cowboy
satelliet - satellyt, keunstmoanne
geobsedeerd - obsedearre, beset fan
schakelen - skeakelje, feroarje
hup - hup, foarút, kom op
verbeteren - ferbetterje, opknappe, korrigearje
machines - masinen, apparaten
kalmeren - kalmearje, bedarje, rêstich wurde
versta - ferstean, begryp, hear
treffen - treffe, moetsje, reitsje
stapel - steapel, bult, stapelgek
getuigenis - tsjûgenis, ferklearring
doorstaan - trochstean, úthâlde, oerlibje
paradijs - paradys, himel
stoer - stoer, flink, dapper
zeldzaam - seldsum, bysûnder, krap
echo - echo, wjerklank
beroven - berôvje, stelle fan
achterhalen - efterhelje, útfine, ynhelje
mannelijke - manlike
jager - jager, fleanmasine
opening - iepening, gat, begjin
overdag - oerdeis, by dei
gebakken - bakt, briede
gabriel - Gabriel, Gabriël
ongeval - ûngelok, ûnheil
schok - skok, skrik, klap
apparatuur - apparatuer, tastellen, ark
elektrische - elektryske
sukkels - sukkels, stakkers, ezels
vanwaar - wêrwei, wêrfan
beëindigen - beëinigje, ophâlde, slute
service - tsjinst, service, help
tovenaar - tsjoender, magiër
gene - gen, Gene
helm - helm, hollebeskerming
streng - strang, hurd, sekuer
offer - offer, slachtoffer
operaties - operaasjes, yngrepen
elkaars - elkoars, inoars
verknald - ferknald, ferpest, mislearre
praktijk - praktyk, wurklikheid, sprekkeamer
gesneden - snien, kerven
genaaid - naaid, bedragen, neukt
coördinaten - koördinaten, lokaasje
extreem - ekstreem, tige, uterste
heksen - heksen, tsjoensters
technische - technyske
reageerde - reagearre, antwurde
wolven - wolven
lek - lek, gat, lekt
actrice - aktrise, spylster
leiders - lieders, bazen, foarmannen
vervloekt - ferflokt, ferdomd
oproepen - oproppe, belje, oproppen
praktisch - praktysk, handich, hast
monsieur - menear, monsieur
verslaafd - ferslave, ôfhinklik
opgezet - opset, boud, swollen
winkelcentrum - winkelsintrum
schut - skut, foar skut
bijeen - byinoar, tegearre
ontbreekt - ûntbrekt, mist, is der net
teruggeven - weromjaan
bedank - betankje, sis tank
tegenstander - tsjinstanner, fijân
onzichtbaar - ûnsichtber, net te sjen
bod - bod, oanbod
daarnet - sakrekt, krekt, justjes
infectie - ynfeksje, ûntstekking, besmetting
verschijnen - ferskine, opdaagje, útkomme
detail - detail, bysûnderheid, punt
pleegde - pleege, begie, die
terrorist - terrorist
omgekomen - omkommen, ferstoarn, deagien
autopsie - autopsy, lykskôging
biologische - biologyske, natuerlike
smeken - smeekje, bidde
inzetten - ynsette, brûke, wedzje
aanklagen - oankleie, beskuldigje
traceren - trasearje, opspoare, folgje
boekje - boekje, skrift
amber - Amber, barnstien
zinloos - sinleas, nutteleas, om 'e nocht
straling - strieling, ljocht
prijzen - prizen, kosten, priizgje
kofferbak - kofferbak, efterbak
wenst - winsket, ferlanget
opwindend - opwinend, spannend, boeiend
succesvol - suksesfol, slagge
district - distrikt, wyk, gebiet
doordat - trochdat, omdat, om't
kwade - kweade, lilke, minne
gebruikten - brûkten, tapasten
geluisterd - harke, lústere
happy - bliid, lokkich
kroon - kroan, top
beschuldigen - beskuldigje, oankleie
loyaliteit - loyaliteit, trou
ai - ai, au, och
leerlingen - learlingen, studinten
troy - Troy, Troaje
therapeut - terapeut, behanneler
besparen - besparje, sparje
officieren - ofsieren, befelhawwers
creditcard - kredytkaart
italiaanse - Italjaanske
trauma - trauma, skok, wûne
kritiek - krityk, kommentaar, kritysk
gemene - gemiene, kweade, ûnfatsoenlike
tandarts - toskedokter
wonderen - wûnders, mirakels
passagiers - passazjiers, reizgers
minuutje - minútsje, amerij
activiteiten - aktiviteiten, dwaanden
klaarmaken - klearmeitsje, tariede
afgenomen - ôfnommen, minder wurden, ôfhelle
beschrijven - beskriuwe, útlizze
gebeden - gebeden, bidden
mariniers - mariniers, soldaten
raketten - raketten, fjoerpylken
bruine - brune, brún
bitch - teef, bitch, gemien wiif
regent - reint, regint
ontwikkelen - ûntwikkelje, groeie, meitsje
fysiek - fysyk, lichaamlik
staf - stêf, personiel, stok
ademt - sykhellet, azemet
politiebureau - plysjeburo
depressief - depressyf, tryst, swiermoedich
grootte - grutte, omfang, mjitte
pan - panne, pot
afnemen - ôfnimme, minder wurde, ôfhelje
dagelijks - deistich, alle dagen
behoort - heart ta, moat
ogenblikje - amerijke, momintsje, efkes
noodzakelijk - needsaaklik, nedich
ontploft - ûntploft, barst, knalt
x - x
circus - sirkus, gedoch
verse - farske, nije
insecten - ynsekten, miggen
pijp - piip, buis
bedekt - bedutsen, tichtmakke
riskant - riskant, gefaarlik
nichtje - nichtsje, lyts nicht
kruipen - krûpe, stadich gean
rondje - rûntsje, rûnte, traktaasje
verklaard - ferklearre, útlein, sein
schijn - skyn, ljocht, liket
verrot - ferrotte, rot, min
sokken - sokken, hoazen
intelligent - yntelligint, tûk, ferstannich
charmant - sjarmant, aardich, moai
buck - Buck, dollar, bok
leed - lijen, fertriet, pine
autoriteiten - autoriteiten, oerheid, bestjoer
dadelijk - daliks, aanst, fuortendaliks
voert - fiert, fuorret
joodse - Joadske
atmosfeer - atmosfear, sfear, loft
stapt - stapt, rint
veertig - fjirtich
tenen - teannen
noord - noard, noarden
eenzame - iensume, ferlitten
zogenaamde - saneamde, sa't it hjit
violet - fiolet, pears, Violet
metaal - metaal, izer
beach - strân, Beach
ontsnapte - ûntsnapte, flechte
neuk - neuk, frij
uitmaakt - útmakket, skeelt, beëiniget
pil - pil, tablet, medisyn
kalkoen - kalkoen
sector - sektor, gebiet, ôfdieling
huilt - gûlt, skriemt
alhoewel - alhoewol, hoewol
zeuren - seure, eamelje, kleie
aanpassen - oanpasse, feroarje, wenne
toezicht - tafersjoch, kontrôle, bewaking
shock - skok, skrik
prioriteit - prioriteit, foarrang
werelden - wrâlden, planeten
sparen - sparje, bewarje, ûntsjen
rondlopen - omrinne, kuierje
world - wrâld
gijzelaars - gizelders
east - east, easten
baard - burd
geleend - liend, útliend
paranoïde - paranoïde, efterdochtich
papierwerk - papierwurk, administraasje
verbazingwekkend - fernuverjend, geweldich, bjusterbaarlik
chase - Chase, efterfolging
stark - Stark, sterk
verkiezingen - ferkiezings, stimmen
your - dyn, jo, jimme
afgeleid - ôflaat, net by de les
bakken - bakke, briede, bakken
menigte - mannichte, kliber, folk
huilde - gûlde, skriemde
nutteloos - nutteleas, sinleas, weardeleas
contacten - kontakten, ferbiningen, kunde
nakijken - neisjen, kontrolearje
koper - keaper, koper
overlevenden - oerlibbenen
gezonde - sûne, fitte, frisse
stapte - stapte, rûn
eve - Eve, Eva
christine - Christine, Kristine
bestemming - bestimming, doel, lot
tumor - tumor, geswel
luxe - lúkse, rykdom, komfort
geschorst - skorst, útsteld
politieman - plysjeman, agint
dieven - dieven, rôvers
klere - klean, ferdomde
transport - transport, ferfier
blinde - bline, blyn
reeds - al, al lang
troon - troan, sit
eikels - ikels, ezels, idioaten
chemische - gemyske, skiekundige
grand - grut, Grand, tûzen
wolken - wolken
schilderen - skilderje, fervje
boeien - boeie, hânboeien, ynteressearje
beseffen - beseffe, ynsjen, begripe
scan - scan, ûndersyk, neisjen
tanks - tanks, pânserweinen
special - spesjaal, bysûnder
doorgebracht - trochbrocht, bestege
vergunning - fergunning, tastimming
vastgebonden - fêstbûn
checken - kontrolearje, neisjen
voorkeur - foarkar, smaak
mislukt - mislearre, net slagge
vreemds - frjemds, nuvers
heilig - hillich, wijd, suver
schei - hâld op, skied
huisje - húske, wente
lachte - laitsje, glimke
verhoor - ferhear, ûnderfreging
getroffen - troffen, rekke, moete
beschouw - beskôgje, sjoch as
vrijwel - hast, frijwol, sa goed as
lieveling - leafste, skat, favoryt
tempo - tempo, faasje, ritme
aankwam - oankaam, arrivearre
wodka - wodka
egoïstisch - egoïstysk, selsuchtich
oppassen - oppassen, foarsichtich wêze, passe op
bekijkt - besjocht, sjocht oan
alvast - alvast, foarôf, earst mar
maten - maten, mjitten, freonen
analyse - analyze, ûndersyk
uitleg - útlis, ferklearring
baker - Baker, bakker
doelen - doelen, bestimmingen
duidelijkheid - dúdlikens, helderheid
genoten - genoaten, wille hân
slaag - slagje, klappen, slach
database - databank, gegevensbank
gelegen - lein, plak, goed útkomme
sebastian - Sebastian, Sebastiaan
hobby - hobby, frijetiidsbesteging
goeiemorgen - goeie moarn, goemoarn
figuur - figuer, foarm, persoan
aantrekken - oanlûke, oandwaan, ynteressearje
vroege - iere, betide
beschermde - beskerme, hoede
ceremonie - seremoanje, plegtichheid
opgehaald - ophelle, helle
product - produkt, guod, artikel
instinct - ynstinkt, gefoel, natuer
uitnodigen - útnûgje, freegje
communiceren - kommunisearje, prate, kontakt hawwe
em - him, harren, 'm
opstand - opstân, rebûlje, ferset
protocol - protokol, regels, proseduere
poten - poaten, fuotten, hannen
fascinerend - fassinearjend, boeiend, nijsgjirrich
staal - stiel, izer, foarbyld
diploma - diploma, bewiis
warmte - waarmte, hjittens
plaatselijke - pleatslike, lokale
wachtwoord - wachtwurd, koade
steeg - stiege, steech, stige
december - desimber
mazzel - lok, gelok, mazzel
aangetrokken - oanlutsen, oandien
tegelijkertijd - tagelyk, op itselde stuit
uitstappen - útstappe, derút gean
hanna - Hanna, Hannah
gewelddadig - gewelddiedich, agressyf, wreed
gekken - gekken, healwizen, mâlen
stam - stamme, folk, famylje
spieren - spieren, krêft
gedicht - gedicht, fers
hope - hoop, Hope
elektriciteit - elektrisiteit, stroom
twijfelen - twifelje, net wis wêze
kloten - klote, min, ballen
gênant - pynlik, ferlegen, sjenant
terugbellen - werombelje, weromskille
examen - eksamen, test, proef
krijt - kryt
rotsen - rotsen, stiennen, klippen
huwelijksreis - houliksreis
sterkste - sterkste, krêftichste
toast - toast, tsjoch, roastere brea
wisselen - wikselje, ruilje, feroarje
speelden - spilen, boarten
kwaliteit - kwaliteit, deugd, nivo
bell - bel, klok, Bell
minnaar - minner, leafste, frijer
acties - aksjes, hannelingen
vreemden - frjemden, ûnbekenden
tuig - túch, skorem, ark
nachtmerries - nachtmerjes, kweade dreamen
beperkt - beheind, lyts, krap
ticket - kaartsje, biljet, tagongskaart
knal - knal, klap, slach
tegenstelling - tsjinstelling, ferskil
be - wêze
lukte - slagge, gie goed
fisher - Fisher, fisker
chips - sjips, patat
schrik - skrik, eangst
tragedie - trageedzje, drama, ramp
liedjes - lieten, ferskes
lijkschouwer - lykskôger, dokter
air - loft, lucht
spijtig - spitich, jammer
leeuw - liuw
alpha - alfa, earste
oppas - oppas, berne-oppas
redding - rêding, befrijing, help
slangen - slangen
golven - weagen, golven
verzin - betink, fyn út
zesde - sechsde, seisde
januari - jannewaris
luid - lûd, hurd
organiseren - organisearje, regelje, opsette
bewaken - bewekje, beskermje, oppassen
schuilplaats - skûlplak, ûnderdûkadres
mietje - leffert, mietje, watje
zachte - sêfte, stille, kalme
klooster - kleaster
vergif - fergif, gif
knopen - knopen, knope, oaninoar bine
uitgevonden - útfûn, betocht
blond - blûn, ljocht
ongetwijfeld - sûnder twifel, grif, wis
verzekeren - fersekerje, garandearje
koppel - pear, stel, keppelje
spreuk - spreuk, siswize, betsjoening
aankan - oankin, oan kin
afvragen - ôffreegje, benijd wêze
times - tiden, kearen, Times
naald - nulle, spjelde
jagers - jagers
duits - Dútsk
harten - herten, hert
speciaals - spesjaals, bysûnders
menu - menu, spiiskaart
gebeurtenis - barren, foarfal, saak
cd - cd, skiif
straal - striel, ljochtstriel
tatoeage - tatoeaazje
deken - tekken, kleed
rent - draaft, rint, flechtet
terugkeer - weromkomst, werkeare
tapijt - tapyt, kleed
gitaar - gitaar
bestuderen - bestudearje, ûndersykje, leare
gestaan - stien
gps - gps, navigaasje
balans - balâns, lykwicht
blonde - blûne, ljochte
oven - ûne, oven
koppig - koppich, stânhêstich, dwers
lening - liening, skuld
hamer - hammer
heden - hjoed, no, hjoed-de-dei
gehoopt - hope, ferwachte
noah - Noah, Noäch
hot - hjit, seksy, populêr
herinnerde - brocht tebinnen, ûnthold
handboeien - hânboeien
buitenland - bûtenlân
id - ID, identiteitsbewiis
rex - Rex, kening
vette - fette, tsjokke, gave
groepen - groepen, ploegen, keppels
belasting - belesting, lêst, druk
wijsheid - wiisheid, ferstân, ynsjoch
australië - Austraalje
jaagt - jaget, sit efternei
verzorgen - fersoargje, oppassen, behannelje
verdere - fierdere, oare
oprecht - oprjocht, earlik, wier
day - dei, Day
stoere - stoere, flinke, dappere
kitty - Kitty, katteke
treden - trede, stappe, treppen
trui - trui, spencer
respecteer - respektearje, acht
gewoond - wenne, ferbleaun
gigantische - gigantyske, enoarme, ûnbidige
guy - keardel, fint, Guy
natie - naasje, folk, lân
roos - roas, Roos
medicatie - medikaasje, medisinen
ridder - ridder
sperma - sperma, sied
appel - apel, appel
economie - ekonomy, hannel
hunt - jacht, Hunt
nucleaire - nukleêre, atoom-
beschaving - beskaving, kultuer
boter - bûter
bezoekers - besikers, gasten
dealer - dealer, hanneler
serveerster - servearster, betsjinning
adviseur - adviseur, riedjouwer
uitzondering - útsûndering, apart gefal
gevlucht - flechte, útnaaid
toppers - toppers, bêsten
unieke - unike, bysûndere, iennige
haai - haai
hoofden - hollen, haden, bazen
jarenlang - jierrenlang, in soad jierren
springt - springt, hipt
compliment - komplimint, lof
romantische - romantyske, leafdefolle
bestuurder - bestjoerder, sjauffeur
kap - kap, kappe, ophâlde
connectie - koneksje, ferbining, kontakt
inzien - ynsjen, begripe, beseffe
kletsen - kletse, prate, babbelje
blanken - blanken, witen
achterlijk - efterlik, dom, gek
maatschappij - maatskippij, mienskip, bedriuw
achtervolgen - efterfolgje, efternei sitte
geluiden - lûden, klanken
gekust - tute, kúst
weddenschap - weddenskip, gok
uitspraak - útspraak, fûnis, siswize
finale - finale, einstriid, slot
uitstekende - treflike, poerbêste, útstekende
verzetten - fersette, tsjinstribbelje, ferpleatse
scheppen - skeppe, meitsje, opskeppe
organen - organen, ynderlike dielen
zielige - sielige, tryste
vereerd - fereare, grutsk
systemen - systemen, stelsels
muis - mûs
raadsel - riedsel, mystearje, puzel
ondervraagd - ûnderfrege, ferheard
cake - cake, koeke, gebak
afzetten - ôfsette, bedrage, útskeakelje
eerlijkheid - earlikens, oprjochtens
hunter - jager, Hunter
hieraan - hjir oan, oan dit
ontwikkeling - ûntwikkeling, groei, foarútgong
duim - tomme
stoute - stoute, ûndogenske, gekke
lost - ferlern, kwyt, oplost
dekmantel - dekmantel, ferhulling, skyn
gebieden - gebieten, kriten, streken
behandel - behannelje, fersoargje
geroepen - roppen, oproppen
oogje - eachje, each
loser - ferliezer, sukkel, loser
grey - griis, Grey
g - g
dwong - twong, ferplichte
hopeloos - hopeleas, sûnder hoop, wanhopich
hierna - hjirnei, nei dit
grondig - grûnich, sekuer, djipgeand
v - v
receptie - resepsje, ûntfangst, baly
haak - heak, hoek
gezegend - segene, lokkich
vallei - delling, fallei
kunstenaar - keunstner, artyst
verbind - ferbyn, keppel, ferbine
geïdentificeerd - identifisearre, werkend
visioen - fisioen, dreambyld
le - le, de
logeren - útfanhúzje, oernachtsje
teleur - teloar, teloarstelle
beschrijving - beskriuwing, útlis
banken - banken, sitbanken
waardeloze - weardeleaze, minne
stoelen - stuollen, sitplakken
vrijgezel - frijfeint, frijgesel, allinne
mode - moade, styl, trend
foute - foute, ferkearde, misse
weerstaan - wjerstean, tsjinhâlde
campus - kampus, skoalterrein
achterdeur - efterdoar
bedriegen - bedrage, ferride, oplichtsje
poesje - poeske, katteke
herstel - herstel, betterskip, reparaasje
voorouders - foarâlden, foarfaars
dvdrip - dvdrip
out - út, bûten
nieuwste - nijste, meast resinte
afspraken - ôfspraken, oerienkomsten
erna - dernei, dêrnei
dc - DC, Washington D.C.
hierop - hjir op, op dit
stadje - stedsje, lyts stêd
geil - geil, opwûn
kleinzoon - pakesizzer, beppesizzer, bernsbern
eenvoudige - ienfâldige, simpele, maklike
bernard - Bernard, Bearend
beledigen - beledigje, kwetse
opletten - oplette, oandacht jaan, oppassen
dieet - dieet, fiedingsplan
intussen - ûnderwilens, tuskentiids
gestudeerd - studearre, leard
voorstelling - foarstelling, show, byld
waardevol - weardefol, kostber, wichtich
eis - eask, betingst, easkje
rechterhand - rjochterhân, helper
koeien - kij
publieke - publike, iepenbiere
coke - koke, kokaïne, kola
nare - ferfelende, kweade, nuvere
realiseer - realisearje, besef, sjoch yn
langzamer - stadiger, trager
diagnose - diagnoaze, fêststelling
buddy - maat, freon, Buddy
handdoek - handoek
silver - sulver, Silver
beweren - bewearje, sizze, úthâlde
rebellen - rebellen, opstannelingen
origineel - orizjineel, oarspronklik, apart
uiterste - uterste, lêste, ekstreme
honkbal - honkbal
liter - liter
afgemaakt - ôfmakke, klearmakke, deade
verberg - ferbergje, stopje ferside
zakenman - sakeman, hanneler
eeuwigheid - ivichheid, tige lang
record - rekord, bêste prestaasje
leuks - leuks, moais, aardichs
trip - trip, reis, tocht
eindigde - einige, hold op
directe - direkte, streekrjochte, daliks
pakhuis - pakhûs, opslachplak
bepaalt - bepaalt, stelt fêst, beslist
expres - mei opsetsin, bewust, ekspres
waaronder - wêrûnder, dêrûnder
stort - stoart, falt del, betellet
girl - famke, faam
beschoten - besketten, fjurre op
ongewoon - ûngewoan, bysûnder, frjemd
jarige - jierdei-fierende, jarige
woonkamer - wenkeamer, keamer
shuttle - shuttle, romtefear, pendelbus
grijze - grize, griis
aanvaarden - oanfurdzje, akseptearje, oannimme
ezel - ezel, domkop
luchthaven - lofthaven, fleanfjild
onderschat - ûnderskat, te leech ynskat
litteken - litteken, wûne-spoar
academie - akademy, hegeskoalle
stoort - steurt, falt lêstich
positieve - positive, goede, geunstige
stalen - stielen, fan stiel, stielen (fan stelle)
saus - saus, sjú
voorkant - foarkant, foarside
kwijtraken - kwytreitsje, ferlieze
teleurstellen - teloarstelle, sitte litte
fris - fris, koel, farsk
overtuigend - oertsjûgjend, dúdlik, sterk
lijnen - linen, streken, touwen
fox - foks, Fox
au - au, ai, sear
uurtje - oerke, skoftke
verlopen - ferrûn, ôfrûn, ferrinne
goedgekeurd - goedkard, akkoart
flessen - flessen
ego - ego, ik, selsbyld
lakens - lekkens, bêdguod
lengte - lingte, hichte, ôfstân
freak - freak, nuver minske, gek
klaus - Klaus, Klaas
medewerkers - meiwurkers, personiel, kollega's
enterprise - ûndernimming, bedriuw, Enterprise
bonen - beannen
ongeacht - nettsjinsteande, sûnder te sjen nei
schilderijen - skilderijen, doeken
fysieke - fysike, lichaamlike
ontwerp - ûntwerp, plan, model
nader - neier, tichterby, fierder
hetgeen - wat, datjinge
jongeren - jongerein, jeugd
linker - lofter, linkerkant
doodstraf - deadstraf
rondhangen - omhingje, neat dwaan
grof - grof, rûch, ûnbeleefd
zachtjes - sêftsjes, stil, kalm
tand - tosk
invasie - ynfaazje, ynfal
jood - Joad
gebruikelijke - wenstige, gewoane, normale
diverse - ferskate, ferskillende
uitgemaakt - útmakke, beëinige, oer
traag - traach, stadich, loai
pissen - pisje, mige, plasse
supermarkt - supermerk, winkel
ploech - ploech, team, groep
geopereerd - operearre
negeer - negearje, jou gjin omtinken
wijk - wyk, buert, stedsdiel
onderdelen - ûnderdielen, parten, stikken
vreemdeling - frjemdling, ûnbekende`;

export const FRYSK_NUANCE_DICT: Record<string, FryskNuanceEntry> =
  parseFryskNuanceDict(FRYSK_NUANCE_DICT_RAW);

export const FRYSK_NUANCE_DICT_SIZE = Object.keys(FRYSK_NUANCE_DICT).length;

/**
 * [V1.05] 서프리슬란트어(Frysk) -> 네덜란드어 원형 및 1·2·3순위 전체 뉘앙스 역방향 색인
 * - 빈도순(1~5000)으로 등록되므로 핵심 고빈도 어휘(wetter→water, heit→vader, mem→moeder, kâld→koud 등)가 최우선 매칭됨
 */
function buildReverseNuanceIndex(
  dict: Record<string, FryskNuanceEntry>,
): Record<string, FryskReverseNuanceEntry> {
  const rev: Record<string, FryskReverseNuanceEntry> = {};
  const keys = Object.keys(dict);
  // 1차 패스: 각 사전 항목의 1순위(primary) 표제어 우선 등록
  for (const nl of keys) {
    const entry = dict[nl];
    const pKey = entry.primary.toLowerCase().trim();
    if (pKey && !rev[pKey]) {
      rev[pKey] = { nl, primary: entry.primary, nuances: entry.nuances };
    }
  }
  // 2차 패스: 2~3순위 동의어·뉘앙스 변형도 역방향 색인에 추가
  for (const nl of keys) {
    const entry = dict[nl];
    for (let i = 1; i < entry.nuances.length; i++) {
      const nKey = entry.nuances[i].toLowerCase().trim();
      if (nKey && !rev[nKey]) {
        rev[nKey] = { nl, primary: entry.primary, nuances: entry.nuances };
      }
    }
  }
  return rev;
}

export const FRYSK_TO_NL_NUANCE_INDEX: Record<string, FryskReverseNuanceEntry> =
  buildReverseNuanceIndex(FRYSK_NUANCE_DICT);

/**
 * 네덜란드어 또는 서프리슬란트어 단어 하나로 5,000단어 사전에서 네덜란드어 원형 + 1·2·3순위 뉘앙스를 즉시 조회
 */
export function lookupFryskNuanceAny(token: string): FryskReverseNuanceEntry | undefined {
  const low = token.toLowerCase().trim();
  if (!low) return undefined;
  const direct = FRYSK_NUANCE_DICT[low];
  if (direct) {
    return { nl: low, primary: direct.primary, nuances: direct.nuances };
  }
  const reverse = FRYSK_TO_NL_NUANCE_INDEX[low];
  if (reverse) return reverse;

  // 굴절형(-e, -en, -s) 완화 조회 (예: kâlde -> kâld, moaie -> moai)
  const strippedVariants = [
    low.replace(/en$/, ''),
    low.replace(/e$/, ''),
    low.replace(/s$/, ''),
  ].filter((v) => v.length >= 3 && v !== low);

  for (const stem of strippedVariants) {
    if (FRYSK_NUANCE_DICT[stem]) {
      const d = FRYSK_NUANCE_DICT[stem];
      return { nl: stem, primary: d.primary, nuances: d.nuances };
    }
    if (FRYSK_TO_NL_NUANCE_INDEX[stem]) {
      return FRYSK_TO_NL_NUANCE_INDEX[stem];
    }
  }
  return undefined;
}
