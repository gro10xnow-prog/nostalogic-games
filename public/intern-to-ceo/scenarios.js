/* Intern to CEO — Bangladesh Edition: Ranks & 14 Narrative Chapters */
(function (global) {
  var RANKS = [
    'Intern',
    'Junior Executive',
    'Executive',
    'Senior Executive',
    'Assistant Manager',
    'Manager',
    'Head of Department',
    'Director',
    'CEO',
  ];

  var RANK_AFTER = [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 7, 8];

  var SCENARIOS = [
    {
      ch: 'Chapter 1 • Prothom Din',
      t: 'Lift-e Atka, Pashe MD Sir!',
      s: 'Sokal 9:47. <b>Farmgate theke jam thele</b> office pouchaila. Lift-e uthtei current gelo — ar pashe dariye <b>MD Sir nije!</b> Ghame bhije geso, file ulta dhore acho. Ki korba?',
      c: [
        { t: 'Sir-ke salam diye chupchap dariye thako', d: 'Safe khela. Kono vul na, kono golpo-o na.', o: 'Lift chalu holo. Sir ekbar takalen — “Notun?” Matha narla. Bass. Prothom din survive.', k: 5, tl: 0, pp: 0, pt: -5, b: 'Survivor' },
        { t: '“Sir, apnar goto meeting-er idea-ta khub valo chilo” — jeta tumi shononi', d: 'Sahas ache. Ektu tel, ektu risk.', o: 'Sir khushi! “Tumi kheyal koro dekhi.” Lift kholar agei Sir tomar naam jene gelen. Office-e naam jana manei ordhek kaj.', k: 0, tl: 15, pp: 5, pt: -5, b: 'Tel Master' },
        { t: 'Nijer ekta chhoto idea bole felo company niye', d: 'Intern hoye idea? Onno ra hashbe… na sir shunbe?', o: 'Sir purotta shunlen. “Kal 10 tay amar room-e esho.” Cabin-er baire shobai obak — intern-er direct MD meeting!', k: 15, tl: 5, pp: 0, pt: -10, b: 'Bold Intern' },
      ],
    },
    {
      ch: 'Chapter 2 • Cha Duty',
      t: 'Boss-er Cha-te Chini Beshi!',
      s: 'Tumi cha niye gele. Ek chumuk diye boss bollen — <b>“Eto chini! Ami ki muri khacchi?”</b> Asle cha baniyeche peon Karim chacha, tumi shudhu niye geso. Dosh kar ghare?',
      c: [
        { t: '“Sorry Sir, amar-i vul” — dosh nijer ghare nao', d: 'Karim chacha beche jabe, boss-o thanda hobe.', o: 'Boss thanda. Pore Karim chacha kanna-kanna golay bollo, “Baba, tumi manush valo.” Office-er shob cha ekhon theke perfect paba.', k: 0, tl: 5, pp: 15, pt: -5, b: 'Manusher Priyo' },
        { t: 'Satya bolo — “Sir, Karim chacha baniyeche”', d: 'Satya kotha, kintu timing…', o: 'Karim chacha bokha khailo. Boss khushi na — “Team-er dosh team-er gharei rakhe.” Lesson shikhla.', k: 5, tl: -5, pp: -10, pt: 0, b: 'Satya Badi' },
        { t: 'Turant notun cha baniye ano, chini chara', d: 'Kotha na, action.', o: '5 minute-e perfect cha. Boss: “Ei to chai! Kaj jane cheleta.” Ek cup cha, ekta reputation.', k: 10, tl: 5, pp: 5, pt: -10, b: 'Cha Champion' },
      ],
    },
    {
      ch: 'Chapter 3 • Photocopy Battle',
      t: '5:55 PM — Photocopy Machine Jam!',
      s: 'Kal sokal 9 tay board meeting. <b>200 page-er file</b> lagbe. Machine jam, technician chhuti-te, baire brishti. Shobai tomar dike takiye — karon tumi shobcheye junior.',
      c: [
        { t: 'YouTube dekhe nijei machine khule thik koro', d: 'Hat kalo hobe, kintu file ber hobe.', o: 'Raat 8 tay file ready! Haat-e kali, mone shanti. Director jete jete bollo — “Ei cheleta resourceful.”', k: 15, tl: 0, pp: 10, pt: -15, b: 'Jugaad King' },
        { t: 'Baire dokan theke photocopy koriye ano, nijer takay', d: 'Taka jabe, somoy bachbe.', o: 'Bill 400 taka gelo. Pore office theke ferot pete 3 mash laglo — 3 ta form, 2 ta sign. System shikhla.', k: 5, tl: 0, pp: 5, pt: -10, b: 'Pocket Faka' },
        { t: 'Boss-ke bolo machine nosto, kal hobe na', d: 'Satya, kintu shobcheye kharap khobor.', o: 'Meeting pichiye gelo. Boss-er mukh kalo. Bujhla — khobor kharap hole, solution shoho jete hoy.', k: 0, tl: -10, pp: -5, pt: 5, b: 'Khobor Data' },
      ],
    },
    {
      ch: 'Chapter 4 • Load Shedding',
      t: 'Presentation-er Majhe Current Gelo!',
      s: 'Client-er samne boro presentation. Slide 3-te <b>load shedding!</b> UPS 10 minute tikbe. Client birokto, boss ghamchen. Microphone tomar hate.',
      c: [
        { t: 'Dark room-ei golpo diye presentation chaliye jao', d: 'Slide nai, kintu golpo ache.', o: 'Golpo eto valo holo client bollo — “Slide lagbe na, apnara manush-i impressive.” Deal pray pakka.', k: 15, tl: 5, pp: 10, pt: -10, b: 'Golpo Baj' },
        { t: 'Cha-snacks aniye shobaike busy rakho jotokkhon current ashe', d: 'Crisis management = cha management.', o: 'Singara-cha khete khete current elo. Client-er mood ghure gelo. Boss fisfis — “Buddhi ache.”', k: 5, tl: 15, pp: 10, pt: -5, b: 'Crisis Manager' },
        { t: 'Chupchap dariye thako, current-er opekkha', d: 'Kichu na kora-o ekta siddhanto.', o: '10 minute nirobota. Khub lomba 10 minute. Client phone ghatchilo. Ekta boro sujog halka hoye gelo.', k: -5, tl: 0, pp: -5, pt: 5, b: 'Nirob Dorshok' },
      ],
    },
    {
      ch: 'Chapter 5 • Office Cricket',
      t: 'Office Cricket — Last Over-e 12 Run Lage!',
      s: 'Annual picnic-er cricket. <b>Tomar team = Boss-er team.</b> Tumi batting-e. Boss non-striker end-e dariye “pressure nio na” bolchen — mane full pressure. Ball asche…',
      c: [
        { t: 'Chhakka marar chesta — ya boro shot, ya out', d: 'Sahos na bevkuf — ball-i bolbe.', o: 'BALL HAWAY! Chhakka! Boss douriye eshe joriye dhorlo. Shei chhakka diye tumi 1 bochor office-e porichito thakla.', k: 0, tl: 10, pp: 20, pt: -5, b: 'Chhakka Hero' },
        { t: 'Single niye boss-ke strike dao', d: 'Team player. Boss hero hok.', o: 'Boss 4 mere match jitlo. Shob credit boss-er, kintu boss jane asol buddhi kar chilo. “Tumi team manush.”', k: 5, tl: 15, pp: 10, pt: 0, b: 'Team Player' },
        { t: 'Nervous hoye prothom ball-ei out', d: 'Hoy, manush matroi vul.', o: 'Out! Kintu hashi mukhe “sorry sir” bole dressing room-e shobaike cha khawala. Manush out mone rakhe na, byabohar rakhe.', k: 0, tl: 0, pp: 10, pt: -5, b: 'Hashi Mukh' },
      ],
    },
    {
      ch: 'Chapter 6 • Biryani Diplomacy',
      t: 'Client-er Kacchi — Ke Boss-er Pashe Bosbe?',
      s: 'Boro client lunch dise — <b>kacchi biryani!</b> Table-e boss-er pasher seat khali. Senior colleague-o takiye ache oi seat-er dike. 3 second-e siddhanto.',
      c: [
        { t: 'Senior-ke age bosote diye tumi client-er pashe boso', d: 'Senior khushi, client-o tomar hate.', o: 'Master move! Senior mone mone number dilo, client tomar sathe golpo jomiye felo. Lunch sheshe client bollo — “Or sathei kotha bolbo.”', k: 10, tl: 15, pp: 10, pt: 0, b: 'Biryani Diplomat' },
        { t: 'Nijei boss-er pasher seat-e bose poro', d: 'Bold. Senior-er chokh chhoto hoye gelo.', o: 'Boss-er kachakachi bosla thik-i, kintu senior-er mone ekta dag porlo. Sei dag appraisal-e dekha jete pare…', k: 0, tl: 10, pp: -10, pt: 0, b: 'Seat Dokhol' },
        { t: 'Shobar sheshe boso, khawa-te mon dao', d: 'Kacchi thanda hole cholbe na.', o: 'Mon diye kacchi khaila — shera kacchi! Kintu table-er politics-e tumi chila na. Pet vorlo, network khali.', k: 5, tl: -5, pp: 0, pt: 10, b: 'Kacchi Lover' },
      ],
    },
    {
      ch: 'Chapter 7 • Brishtir Din',
      t: 'Dhaka Doob Gelo — Office Jete Hobe!',
      s: 'Sokal theke <b>musholdhare brishti</b>. Rasta-e hantu pani, rickshaw nai, CNG double vara. Boss already office-e (uni office-er pashei thaken). Attendance 10 tay bondho.',
      c: [
        { t: 'Pani thele, vije, office pouchhao 9:58-te', d: 'Koshto hobe. Kintu boss dekhbe.', o: 'Vija shirt-e office dhukla. Boss takiye bollo — “Ei commitment-i chai.” Shei din theke tumi “reliable” list-e.', k: 15, tl: 10, pp: 10, pt: -15, b: 'Brishti Soinik' },
        { t: '“Sir, Mirpur doob geche, WFH kori?” — message dao', d: 'Jukti ache, kintu boss-er mood…', o: 'Boss reply: “Ok.” Chhoto ‘Ok’ — mane bujhe nao. Bari bose kaj korla thik-i, kintu drishyoman hola na.', k: 10, tl: -5, pp: 0, pt: 5, b: 'WFH Warrior' },
        { t: 'Chhuti niye nao — “family problem”', d: 'Ekdin aram, kintu golpo hobe.', o: 'Bari-te aram-e ghumaila. Porer din shunla — shei din-i boss notun project-er team baniyeche. Tumar naam nai.', k: -10, tl: -5, pp: -5, pt: 20, b: 'Ghum Priyo' },
      ],
    },
    {
      ch: 'Chapter 8 • Iftar Party',
      t: 'Office Iftar — Tumi Organizer!',
      s: 'Ramadan-e office iftar-er dayitto porlo tomar upor. <b>Budget kom, lok beshi, shobar alada pochondo.</b> Keu bole muri kom, keu bole jilapi chai-i chai.',
      c: [
        { t: 'Shobar kach theke chhoto kore shune menu sajao', d: 'Somoy lagbe, kintu shobai khushi.', o: 'Iftar-e shobai bollo — “Onek din por eto gochano iftar!” Peon theke Director, shobar mon joy korla ek bela-te.', k: 10, tl: 5, pp: 20, pt: -10, b: 'Iftar Hero' },
        { t: 'Boss ja pochondo kore, shei menu-i final', d: 'Ekjon khushi holei cholbe — tai na?', o: 'Boss khushi. Kintu bakira fisfis — “Shob boss-er jonnoi.” Ekjon-ke khushi kore 40 jon-ke harano buddhi na.', k: 0, tl: 15, pp: -10, pt: -5, b: 'Ekjon Khushi' },
        { t: 'Vendor-er upor shob chhere dao', d: 'Dayitto gelo, control-o gelo.', o: 'Khawa aslo deri kore, muri norom. Organizer hishebe dosh tomar-i holo. Dayitto dile, follow-up-o lage.', k: -5, tl: 0, pp: -10, pt: 5, b: 'Vendor Bhorsha' },
      ],
    },
    {
      ch: 'Chapter 9 • Appraisal',
      t: 'Appraisal Meeting — Boss Bollo “Nijer Kotha Bolo”',
      s: 'Bochor shesh. Boss: <b>“Tumi ki emon korso jeta onno keu pare nai?”</b> 30 second-e nijer bochor bikri korte hobe. File-e tomar kajer list ache — ar mone ache shob adda.',
      c: [
        { t: 'Shudhu number ar result diye bolo — deal, file, deadline', d: 'Data kotha bolbe.', o: 'Boss note nilo. “Clear.” Increment-er list-e tomar naam uporer dike. Kaj kokhono hariye jay na — jodi record thako.', k: 20, tl: 0, pp: 0, pt: -5, b: 'Data Malik' },
        { t: 'Boss-er shahajjo ar team-er kotha bole nijeke halka rakho', d: 'Binoy valo, kintu appraisal-e…', o: 'Boss haslo — “Tumi valo manush, kintu nijer kajer malikana nao.” Binoy ghore, appraisal-e na.', k: 0, tl: 10, pp: 10, pt: 0, b: 'Biniyi' },
        { t: 'Bochorer shob kajer ekta sundor summary age thekei baniye rakhsila — seta dao', d: 'Preparation-i asol khela.', o: 'Boss obak — “Keu emon summary dey nai age.” Shei summary-i HR porjonto gelo. Promotion-er file khule gelo.', k: 15, tl: 10, pp: 5, pt: -10, b: 'Summary Master' },
      ],
    },
    {
      ch: 'Chapter 10 • Gossip Test',
      t: 'Cha-er Dokane Boro Khobor!',
      s: 'Office-er niche cha-er dokane shunla — <b>Director resign korbe, tar jaygay vitore thekei lok neya hobe.</b> Khobor ta ekhono keu jane na. Eta ekta khobor, na ekta porikkha?',
      c: [
        { t: 'Khobor ta nijer kache rakho, nijer file aro shokto koro', d: 'Chup thaka-o ekta kaushol.', o: '2 soptaho pore khobor satya holo. Shobai jokhon doradori korche, tomar file already ready. Shanto manush-i race jete.', k: 15, tl: 10, pp: 0, pt: -5, b: 'Shanto Khiladi' },
        { t: 'Boss-ke “kane kane” khobor ta diye dao', d: 'Information = tel-er notun roop.', o: 'Boss takiye thaklo — “Tumi kivabe janla?” Khobor diye khushi korla, kintu ‘gossip source’ tag-o laglo.', k: 0, tl: 10, pp: -5, pt: 0, b: 'Khobor Data' },
        { t: 'Office-e shobaike bole dao — tumi-i prothom janaila', d: '5 minute-er fame!', o: 'Shobai janlo, shobai khushi — kintu management janlo khobor leak kotha theke holo. Fame elo, trust gelo.', k: -5, tl: -5, pp: 10, pt: 0, b: 'Breaking News' },
      ],
    },
    {
      ch: 'Chapter 11 • Picnic-er Bus',
      t: 'Office Picnic — Bus-er Samner Seat Kar?',
      s: 'Gazipur picnic. Bus-e <b>samner seat niye</b> dui senior-er halka mon kharap. Tumi junior hishebe majhkhane. Ekta seat tomar jonno-o rakha chilo — janalar pashe, shera seat.',
      c: [
        { t: 'Nijer sera seat ta ek senior-ke chhere diye pichone adda-te boso', d: 'Seat gelo, kintu mon joy holo.', o: 'Pichoner adda-tei asol moja holo — gaan, golpo, shobar sathe bondhutto. Senior mone rakhlo teyag ta.', k: 0, tl: 5, pp: 20, pt: 5, b: 'Adda King' },
        { t: 'Duijon senior-ke-i bolo ghuriye ghuriye bosuk', d: 'Solution dao, jhamela metao.', o: 'Dui senior-i haslo — “Cheletar buddhi ache.” Problem solver hishebe tomar ekta alada porichoy toiri holo.', k: 10, tl: 10, pp: 10, pt: -5, b: 'Problem Solver' },
        { t: 'Nijer seat-e chupchap bose thako, karo dike takao na', d: 'Amar seat, amar haq.', o: 'Seat pelo thik-i, kintu bus-er adda miss korla. Picnic-er chobi-te tumi acho, golpo-te nai.', k: 0, tl: -5, pp: -5, pt: 5, b: 'Window Seat' },
      ],
    },
    {
      ch: 'Chapter 12 • Crisis Night',
      t: 'Raat 11 Ta — Boro Client Rago Koreche!',
      s: 'Client WhatsApp-e likheche — <b>“Kal theke apnader sathe kaj korbo na.”</b> Boss phone dhorche na, team ghumiye. Client tomar purono porichito — biryani lunch-e number diyechilo.',
      c: [
        { t: 'Nijei client-ke call diye shanto koro, shokale boss-ke janao', d: 'Risk ache — kintu client bachbe.', o: 'Client thanda holo, kaj bachlo! Shokale boss shune bollo — “Tumi ekhon theke boro client handle korba.” Dayitto-i promotion.', k: 20, tl: 10, pp: 5, pt: -15, b: 'Client Bachano' },
        { t: 'Boss-ke bar bar call dao jotokkhon na dhore', d: 'Protocol manai buddhi.', o: 'Boss dhorlo raat 1 tay — birokto, kintu kaj holo. Client bachlo, kintu “nijer buddhi khatay na” tag roilo.', k: 5, tl: 5, pp: 0, pt: -10, b: 'Protocol Manush' },
        { t: '“Kal office-e dekha jabe” — ghumiye poro', d: 'Raat-er tension kal-er hate.', o: 'Shokale uthe dekhla client onno agency-te chole geche. Ekta ghum, ekta boro khoti. Crisis opekkha kore na.', k: -15, tl: -10, pp: -5, pt: 15, b: 'Ghum Feroshta' },
      ],
    },
    {
      ch: 'Chapter 13 • Director-er Chair',
      t: 'Notun Director Hobe — Dui Candidate!',
      s: 'Director-er post khali. Ek candidate <b>shudhu kaj-e sera</b>, ekjon <b>shobar priyo, network shokto</b>. Chairman tomar motamot chaichen — karon tumi ekhon team lead, shobai tomake biswas kore. Ki bolba?',
      c: [
        { t: '“Sir, kaj jane emon lok-i lage” — sposto bolo', d: 'Nijer biswas-e dariye jao.', o: 'Chairman matha narlo. Kajer candidate holo Director — ar tar prothom siddhanto: tomake tar right-hand banano.', k: 15, tl: 5, pp: 5, pt: -5, b: 'Sposto Badi' },
        { t: '“Sir, dujoner gun-i lage — team-e balance chai” — kutnaitik uttor', d: 'Kauke na ragiye, asol kotha bolo.', o: 'Chairman haslo — “Tumi to dekhi nijjei director material.” Shei ek line tomar file-e likha roilo.', k: 10, tl: 15, pp: 10, pt: -5, b: 'Kutnaitik' },
        { t: '“Sir ja valo mone koren” — motamot na diye sore jao', d: 'Safe, kintu mone rakhar moto na.', o: 'Siddhanto holo tomar chhara-i. Bujhla — motamot na deya mane nijer jayga chhere deya.', k: 0, tl: 5, pp: 0, pt: 5, b: 'Nirapod' },
      ],
    },
    {
      ch: 'Chapter 14 • Final • Board Room',
      t: 'Shesh Porikkha — “Apni CEO Hole Prothom Kaj Ki?”',
      s: 'Onek bochor por. Board room-e 7 jon. Chairman: <b>“Apnake CEO banale, prothom 30 dine ki korben?”</b> Eta-i shesh proshno. Tomar puro career ekhon ei uttor-e.',
      c: [
        { t: '“Prothome shobar kotha shunbo — peon theke director, tarpor siddhanto”', d: 'Manush diye shuru.', o: 'Board khushi — “Manush chene je, company chalate pare shei.” Ekjon matha nere bollo, “Amar vote gelo.”', k: 10, tl: 5, pp: 20, pt: 0, b: 'Manusher CEO' },
        { t: '“Number thik korbo — khoroch, bikri, file-er jam shob clear”', d: 'System diye shuru.', o: 'CFO khub khushi. Chairman bollo — “Company-r ekhon ekjon shokto hat dorkar.” Kajer joy holo.', k: 20, tl: 0, pp: 5, pt: 0, b: 'System CEO' },
        { t: '“Shobar jonno cha ar ekta boro adda — tarpor kaj” 😄', d: 'Hasir majhei asol darshon.', o: 'Puro board hese felo! Chairman dariye bollo — “Je lok hasiye shuru korte pare, shei lok diyei notun jug shuru hok.”', k: 5, tl: 15, pp: 15, pt: 0, b: 'Adda CEO' },
      ],
    },
  ];

  global.INTERN_DATA = {
    RANKS: RANKS,
    RANK_AFTER: RANK_AFTER,
    SCENARIOS: SCENARIOS,
  };
})(window);
