/**
 * The Super League — Canonical Configuration & Asset Manifest (WebP)
 */

export const STARTING_PURSE = 2000;
export const SQUAD_SIZE = 15;
export const RESERVE_PER_SLOT = 65;

export const STADIUMS = Object.freeze([
  'Dorm Arena',
  'Hostel Nou Camp',
  'The Adda Dome',
  'Cadet Field Arena',
  'The Fortress',
  'Bunker Colosseum',
  'Parade Ground Stadium',
  'Curfew Park',
  'The Catwalk Arena',
  "The Old Lady's House"
]);

export const INITIAL_CLUBS = Object.freeze([
  { id: 'c1', name: 'ROYAL MADRID C.F.', crest: './images/club-crests/royal-madrid-cf.webp', coach: './images/coaches/coach-ancelotti.webp', icon: '👑', color: '#FFFFFF', accent: '#D4AF37', purse: 2000, squad: [], manager: 'Bot Carlo', stadium: 'The Fortress', isUser: false },
  { id: 'c2', name: 'FC BARCA', crest: './images/club-crests/fc-barca.webp', coach: './images/coaches/coach-flick.webp', icon: '🔵🔴', color: '#004D98', accent: '#A50044', purse: 2000, squad: [], manager: 'Bot Flick', stadium: 'Hostel Nou Camp', isUser: false },
  { id: 'c3', name: 'MANSISTER UNITED', crest: './images/club-crests/mansister-united.webp', coach: './images/coaches/coach-ferguson.webp', icon: '🔴⚫', color: '#DA291C', accent: '#000000', purse: 2000, squad: [], manager: 'Bot Fergie', stadium: 'The Adda Dome', isUser: false },
  { id: 'c4', name: 'MANSISTER CITY', crest: './images/club-crests/mansister-city.webp', coach: './images/coaches/coach-guardiola.webp', icon: '🩵⚪', color: '#6CABDD', accent: '#FFFFFF', purse: 2000, squad: [], manager: 'Bot Pep', stadium: 'Bunker Colosseum', isUser: false },
  { id: 'c5', name: 'LABOURPOOL FC', crest: './images/club-crests/labourpool-fc.webp', coach: './images/coaches/coach-klopp.webp', icon: '🔴⚪', color: '#C8102E', accent: '#FFFFFF', purse: 2000, squad: [], manager: 'Bot Klopp', stadium: 'Cadet Field Arena', isUser: false },
  { id: 'c6', name: 'ARSENUL', crest: './images/club-crests/arsenul.webp', coach: './images/coaches/coach-arteta.webp', icon: '🔴⚪', color: '#EF0107', accent: '#023474', purse: 2000, squad: [], manager: 'Bot Arteta', stadium: 'Parade Ground Stadium', isUser: false },
  { id: 'c7', name: 'CHILLSEA', crest: './images/club-crests/chillsea.webp', coach: './images/coaches/coach-maresca.webp', icon: '🔵⚪', color: '#034694', accent: '#FFFFFF', purse: 2000, squad: [], manager: 'Bot Maresca', stadium: 'Curfew Park', isUser: false },
  { id: 'c8', name: 'BAYERN MUNIKH', crest: './images/club-crests/bayern-munikh.webp', coach: './images/coaches/coach-kompany.webp', icon: '🔴⚪', color: '#DC052D', accent: '#FFFFFF', purse: 2000, squad: [], manager: 'Bot Kompany', stadium: 'Dorm Arena', isUser: false },
  { id: 'c9', name: 'PARIS SAINT GERMAN', crest: './images/club-crests/paris-saint-german.webp', coach: './images/coaches/coach-enrique.webp', icon: '🔵🔴', color: '#004170', accent: '#DA291C', purse: 2000, squad: [], manager: 'Bot Enrique', stadium: 'The Catwalk Arena', isUser: false },
  { id: 'c10', name: 'UVENTUS', crest: './images/club-crests/uventus.webp', coach: './images/coaches/coach-motta.webp', icon: '⚪⚫', color: '#000000', accent: '#FFFFFF', purse: 2000, squad: [], manager: 'Bot Motta', stadium: "The Old Lady's House", isUser: false }
]);

export const COACH_RENDERS = Object.freeze({
  c1: './images/coaches/coach-ancelotti.webp',
  c2: './images/coaches/coach-flick.webp',
  c3: './images/coaches/coach-ferguson.webp',
  c4: './images/coaches/coach-guardiola.webp',
  c5: './images/coaches/coach-klopp.webp',
  c6: './images/coaches/coach-arteta.webp',
  c7: './images/coaches/coach-maresca.webp',
  c8: './images/coaches/coach-kompany.webp',
  c9: './images/coaches/coach-enrique.webp',
  c10: './images/coaches/coach-motta.webp',
  'ROYAL MADRID C.F.': './images/coaches/coach-ancelotti.webp',
  'FC BARCA': './images/coaches/coach-flick.webp',
  'MANSISTER UNITED': './images/coaches/coach-ferguson.webp',
  'MANSISTER CITY': './images/coaches/coach-guardiola.webp',
  'LABOURPOOL FC': './images/coaches/coach-klopp.webp',
  'ARSENUL': './images/coaches/coach-arteta.webp',
  'CHILLSEA': './images/coaches/coach-maresca.webp',
  'BAYERN MUNIKH': './images/coaches/coach-kompany.webp',
  'PARIS SAINT GERMAN': './images/coaches/coach-enrique.webp',
  'UVENTUS': './images/coaches/coach-motta.webp',
  'Bot Carlo': './images/coaches/coach-ancelotti.webp',
  'Bot Flick': './images/coaches/coach-flick.webp',
  'Bot Fergie': './images/coaches/coach-ferguson.webp',
  'Bot Pep': './images/coaches/coach-guardiola.webp',
  'Bot Klopp': './images/coaches/coach-klopp.webp',
  'Bot Arteta': './images/coaches/coach-arteta.webp',
  'Bot Maresca': './images/coaches/coach-maresca.webp',
  'Bot Kompany': './images/coaches/coach-kompany.webp',
  'Bot Enrique': './images/coaches/coach-enrique.webp',
  'Bot Motta': './images/coaches/coach-motta.webp'
});

export const STADIUM_RENDERS = Object.freeze({
  'Dorm Arena': {
    exterior: './images/stadiums/stadium-dorm-arena.webp',
    interior: './images/stadiums/stadium-dorm-arena-interior.webp'
  },
  'Hostel Nou Camp': {
    exterior: './images/stadiums/stadium-hostel-nou-camp.webp',
    interior: './images/stadiums/stadium-hostel-nou-camp-interior.webp'
  },
  'The Adda Dome': {
    exterior: './images/stadiums/stadium-the-adda-dome.webp',
    interior: './images/stadiums/stadium-the-adda-dome-interior.webp'
  },
  'Cadet Field Arena': {
    exterior: './images/stadiums/stadium-cadet-field-arena.webp',
    interior: './images/stadiums/stadium-cadet-field-arena-interior.webp'
  },
  'The Fortress': {
    exterior: './images/stadiums/stadium-the-fortress.webp',
    interior: './images/stadiums/stadium-the-fortress.webp'
  },
  'Bunker Colosseum': {
    exterior: './images/stadiums/stadium-bunker-colosseum.webp',
    interior: './images/stadiums/stadium-bunker-colosseum.webp'
  },
  'Parade Ground Stadium': {
    exterior: './images/stadiums/stadium-parade-ground-stadium.webp',
    interior: './images/stadiums/stadium-parade-ground-stadium.webp'
  },
  'Curfew Park': {
    exterior: './images/stadiums/stadium-curfew-park.webp',
    interior: './images/stadiums/stadium-curfew-park.webp'
  },
  'The Catwalk Arena': {
    exterior: './images/stadiums/stadium-the-catwalk-arena.webp',
    interior: './images/stadiums/stadium-the-catwalk-arena.webp'
  },
  "The Old Lady's House": {
    exterior: './images/stadiums/stadium-the-old-ladys-house.webp',
    interior: './images/stadiums/stadium-the-old-ladys-house.webp'
  }
});

export const PLAYER_RENDERS = Object.freeze({
  'Gianluigi Buffon': 'gianluigi-buffon.webp',
  'Manuel Neuer': 'manuel-neuer.webp',
  'Lev Yashin': 'lev-yashin.webp',
  'Iker Casillas': 'iker-casillas.webp',
  'Oliver Kahn': 'oliver-kahn.webp',
  'Peter Schmeichel': 'peter-schmeichel.webp',
  'Thibaut Courtois': 'thibaut-courtois.webp',
  'Alisson Becker': 'alisson-becker.webp',
  'Gianluigi Donnarumma': 'gianluigi-donnarumma.webp',
  'Edwin van der Sar': 'edwin-van-der-sar.webp',
  'Petr Cech': 'petr-cech.webp',
  'Jan Oblak': 'jan-oblak.webp',
  'Marc-Andre ter Stegen': 'marcandre-ter-stegen.webp',
  'Ederson': 'ederson.webp',
  'Emiliano Martinez': 'emiliano-martinez.webp',
  'Mike Maignan': 'mike-maignan.webp',
  'Hugo Lloris': 'hugo-lloris.webp',
  'David Raya': 'david-raya.webp',
  'Wojciech Szczesny': 'wojciech-szczesny.webp',
  'Jordan Pickford': 'jordan-pickford.webp',
  'Paolo Maldini': 'paolo-maldini.webp',
  'Franco Baresi': 'franco-baresi.webp',
  'Franz Beckenbauer': 'franz-beckenbauer.webp',
  'Bobby Moore': 'bobby-moore.webp',
  'Alessandro Nesta': 'alessandro-nesta.webp',
  'Roberto Carlos': 'roberto-carlos.webp',
  'Cafu': 'cafu.webp',
  'Fabio Cannavaro': 'fabio-cannavaro.webp',
  'Sergio Ramos': 'sergio-ramos.webp',
  'Carles Puyol': 'carles-puyol.webp',
  'Carlos Alberto': 'carlos-alberto.webp',
  'Giacinto Facchetti': 'giacinto-facchetti.webp',
  'Virgil van Dijk': 'virgil-van-dijk.webp',
  'Philipp Lahm': 'philipp-lahm.webp',
  'Dani Alves': 'dani-alves.webp',
  'Paul Breitner': 'paul-breitner.webp',
  'Djalma Santos': 'djalma-santos.webp',
  'Rio Ferdinand': 'rio-ferdinand.webp',
  'Nemanja Vidic': 'nemanja-vidic.webp',
  'Marcel Desailly': 'marcel-desailly.webp',
  'Gerard Pique': 'gerard-pique.webp',
  'John Terry': 'john-terry.webp',
  'Marcelo': 'marcelo.webp',
  'Achraf Hakimi': 'achraf-hakimi.webp',
  'Tony Adams': 'tony-adams.webp',
  'William Saliba': 'william-saliba.webp',
  'Ruben Dias': 'ruben-dias.webp',
  'Trent Alexander-Arnold': 'trent-alexanderarnold.webp',
  'Alessandro Bastoni': 'alessandro-bastoni.webp',
  'Gabriel Magalhaes': 'gabriel-magalhaes.webp',
  'Josko Gvardiol': 'josko-gvardiol.webp',
  'Theo Hernandez': 'theo-hernandez.webp',
  'Marquinhos': 'marquinhos.webp',
  'Alphonso Davies': 'alphonso-davies.webp',
  'Eder Militao': 'eder-militao.webp',
  'Jules Kounde': 'jules-kounde.webp',
  'Ronald Araujo': 'ronald-araujo.webp',
  'Antonio Rudiger': 'antonio-rudiger.webp',
  'Nuno Mendes': 'nuno-mendes.webp',
  'Ben White': 'ben-white.webp',
  'Andy Robertson': 'andy-robertson.webp',
  'Dayot Upamecano': 'dayot-upamecano.webp',
  'Ibrahima Konate': 'ibrahima-konate.webp',
  'Joao Cancelo': 'joao-cancelo.webp',
  'Jeremie Frimpong': 'jeremie-frimpong.webp',
  'Kyle Walker': 'kyle-walker.webp',
  'Reece James': 'reece-james.webp',
  'Jurrien Timber': 'jurrien-timber.webp',
  'Marc Cucurella': 'marc-cucurella.webp',
  'Pau Cubarsi': 'pau-cubarsi.webp',
  'Dean Huijsen': 'dean-huijsen.webp',
  'Leny Yoro': 'leny-yoro.webp',
  'Malo Gusto': 'malo-gusto.webp',
  'Tino Livramento': 'tino-livramento.webp',
  'Myles Lewis-Skelly': 'myles-lewisskelly.webp',
  'Diego Maradona': 'diego-maradona.webp',
  'Zinedine Zidane': 'zinedine-zidane.webp',
  'Ronaldinho': 'ronaldinho.webp',
  'Xavi Hernandez': 'xavi-hernandez.webp',
  'Andres Iniesta': 'andres-iniesta.webp',
  'Michel Platini': 'michel-platini.webp',
  'Andrea Pirlo': 'andrea-pirlo.webp',
  'Lothar Matthaus': 'lothar-matthaus.webp',
  'Zico': 'zico.webp',
  'Luka Modric': 'luka-modric.webp',
  'Toni Kroos': 'toni-kroos.webp',
  'Kaka': 'kaka.webp',
  'Ruud Gullit': 'ruud-gullit.webp',
  'Socrates': 'socrates.webp',
  'Rodri': 'rodri.webp',
  'Steven Gerrard': 'steven-gerrard.webp',
  'Patrick Vieira': 'patrick-vieira.webp',
  'Frank Rijkaard': 'frank-rijkaard.webp',
  'Johan Neeskens': 'johan-neeskens.webp',
  'Frank Lampard': 'frank-lampard.webp',
  'Paul Scholes': 'paul-scholes.webp',
  'Jude Bellingham': 'jude-bellingham.webp',
  'Fernando Redondo': 'fernando-redondo.webp',
  'Xabi Alonso': 'xabi-alonso.webp',
  'Clarence Seedorf': 'clarence-seedorf.webp',
  'Kevin De Bruyne': 'kevin-de-bruyne.webp',
  'Jamal Musiala': 'jamal-musiala.webp',
  'Florian Wirtz': 'florian-wirtz.webp',
  'Federico Valverde': 'federico-valverde.webp',
  'Cesc Fabregas': 'cesc-fabregas.webp',
  'Bastian Schweinsteiger': 'bastian-schweinsteiger.webp',
  'Pedri': 'pedri.webp',
  'Declan Rice': 'declan-rice.webp',
  'Martin Odegaard': 'martin-odegaard.webp',
  'Vitinha': 'vitinha.webp',
  'Cole Palmer': 'cole-palmer.webp',
  'Nicolo Barella': 'nicolo-barella.webp',
  'Phil Foden': 'phil-foden.webp',
  'Bernardo Silva': 'bernardo-silva.webp',
  'Alexis Mac Allister': 'alexis-macallister.webp',
  'Bruno Fernandes': 'bruno-fernandes.webp',
  'Dominik Szoboszlai': 'dominik-szoboszlai.webp',
  'Enzo Fernandez': 'enzo-fernandez.webp',
  'Ryan Gravenberch': 'ryan-gravenberch.webp',
  'Sandro Tonali': 'sandro-tonali.webp',
  'Gavi': 'gavi.webp',
  'Eduardo Camavinga': 'eduardo-camavinga.webp',
  'Aurelien Tchouameni': 'aurelien-tchouameni.webp',
  'Martin Zubimendi': 'martin-zubimendi.webp',
  'Tijjani Reijnders': 'tijjani-reijnders.webp',
  'Xavi Simons': 'xavi-simons.webp',
  'Joao Neves': 'joao-neves.webp',
  'Desire Doue': 'desire-doue.webp',
  'Arda Guler': 'arda-guler.webp',
  'Warren Zaire-Emery': 'warren-zaireemery.webp',
  'Nico Paz': 'nico-paz.webp',
  'Kobbie Mainoo': 'kobbie-mainoo.webp',
  'Adam Wharton': 'adam-wharton.webp',
  'Elliot Anderson': 'elliot-anderson.webp',
  'Franco Mastantuono': 'franco-mastantuono.webp',
  'Pele': 'pele.webp',
  'Lionel Messi': 'lionel-messi.webp',
  'Ronaldo Nazario': 'ronaldo-nazario.webp',
  'Cristiano Ronaldo': 'cristiano-ronaldo.webp',
  'Gerd Muller': 'gerd-muller.webp',
  'Johan Cruyff': 'johan-cruyff.webp',
  'Marco van Basten': 'marco-van-basten.webp',
  'Eusebio': 'eusebio.webp',
  'Ferenc Puskas': 'ferenc-puskas.webp',
  'Thierry Henry': 'thierry-henry.webp',
  'Romario': 'romario.webp',
  'George Best': 'george-best.webp',
  'Zlatan Ibrahimovic': 'zlatan-ibrahimovic.webp',
  'Kylian Mbappe': 'kylian-mbappe.webp',
  'Gabriel Batistuta': 'gabriel-batistuta.webp',
  'Andriy Shevchenko': 'andriy-shevchenko.webp',
  'Kenny Dalglish': 'kenny-dalglish.webp',
  'Erling Haaland': 'erling-haaland.webp',
  "Samuel Eto'o": 'samuel-etoo.webp',
  'Didier Drogba': 'didier-drogba.webp',
  'Raul': 'raul.webp',
  'Lamine Yamal': 'lamine-yamal.webp',
  'Vinicius Junior': 'vinicius-junior.webp',
  'Harry Kane': 'harry-kane.webp',
  'Mohamed Salah': 'mohamed-salah.webp',
  'Robert Lewandowski': 'robert-lewandowski.webp',
  'Ousmane Dembele': 'ousmane-dembele.webp',
  'Bukayo Saka': 'bukayo-saka.webp',
  'Raphinha': 'raphinha.webp',
  'Julian Alvarez': 'julian-alvarez.webp',
  'Lautaro Martinez': 'lautaro-martinez.webp',
  'Antoine Griezmann': 'antoine-griezmann.webp',
  'Rafael Leao': 'rafael-leao.webp',
  'Alexander Isak': 'alexander-isak.webp',
  'Viktor Gyokeres': 'viktor-gyokeres.webp',
  'Cody Gakpo': 'cody-gakpo.webp',
  'Bryan Mbeumo': 'bryan-mbeumo.webp',
  'Anthony Gordon': 'anthony-gordon.webp',
  'Antoine Semenyo': 'antoine-semenyo.webp',
  'Hugo Ekitike': 'hugo-ekitike.webp',
  'Marcus Rashford': 'marcus-rashford.webp',
  'Benjamin Sesko': 'benjamin-sesko.webp',
  'Nick Woltemade': 'nick-woltemade.webp',
  'Estevao': 'estevao.webp',
  'Endrick': 'endrick.webp'
});

export const BOT_DIFFICULTIES = Object.freeze({
  chill: Object.freeze({ label: 'CHILL', ceilingMult: 0.65, snipeProb: 0.15, cadenceMs: [1200, 2600] }),
  rival: Object.freeze({ label: 'RIVAL', ceilingMult: 1.0, snipeProb: 0.35, cadenceMs: [800, 2200] }),
  ruthless: Object.freeze({ label: 'RUTHLESS', ceilingMult: 1.32, snipeProb: 0.65, cadenceMs: [550, 1500] })
});

export const PACE_PRESETS = Object.freeze({
  standard: Object.freeze({
    label: 'STANDARD',
    openSec: 12,
    marqueeOpenSec: 18,
    benchOpenSec: 8,
    resetSec: 8,
    antiSnipeThresholdSec: 4,
    hardCapSec: 35
  }),
  turbo: Object.freeze({
    label: 'TURBO',
    openSec: 7,
    marqueeOpenSec: 10,
    benchOpenSec: 5,
    resetSec: 5,
    antiSnipeThresholdSec: 3,
    hardCapSec: 22
  })
});

export const LEGAL_FORMATIONS = Object.freeze([
  { name: '4-3-3', d: 4, m: 3, f: 3 },
  { name: '4-4-2', d: 4, m: 4, f: 2 },
  { name: '3-5-2', d: 3, m: 5, f: 2 },
  { name: '3-4-3', d: 3, m: 4, f: 3 },
  { name: '4-5-1', d: 4, m: 5, f: 1 },
  { name: '5-3-2', d: 5, m: 3, f: 2 },
  { name: '5-4-1', d: 5, m: 4, f: 1 },
  { name: '5-2-3', d: 5, m: 2, f: 3 },
  { name: '4-2-4', d: 4, m: 2, f: 4 },
  { name: '3-3-4', d: 3, m: 3, f: 4 }
]);

export const FINISH_HUMOUR = Object.freeze({
  1: 'Champions of the realm. Lap of honour booked.',
  2: 'Always the bridesmaid. A glorious, heartbreaking season.',
  3: 'Podium secured. Continental flights booked for next year.',
  4: 'Squeaked into Europe. The accountant is dancing.',
  5: 'Thursday night football awaits. Joy.',
  6: 'Upper mid-table obscurity. Neither glory nor catastrophe.',
  7: 'A season that will be remembered by absolutely nobody.',
  8: 'Mathematical survival celebrated like a trophy.',
  9: 'The board has given you the dreaded vote of confidence.',
  10: 'Relegated into local mythology. Sack the gaffer.'
});

export const CLUB_SHORT_NAMES = Object.freeze({
  c1: 'R. MADRID',
  c2: 'BARCA',
  c3: 'MAN UTD',
  c4: 'MAN CITY',
  c5: 'LABOURPOOL',
  c6: 'ARSENUL',
  c7: 'CHILLSEA',
  c8: 'BAYERN',
  c9: 'PSG',
  c10: 'UVENTUS'
});

export function getClubShortName(club) {
  if (!club) return '';
  return CLUB_SHORT_NAMES[club.id] || String(club.name || '').slice(0, 10);
}

export function cloneInitialClubs() {
  return INITIAL_CLUBS.map((c) => ({ ...c, squad: [] }));
}
