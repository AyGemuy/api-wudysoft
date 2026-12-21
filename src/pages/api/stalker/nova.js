
import net from "node:net";
import crypto from "node:crypto";
import axios from "axios";

const NOVA_SPACE = {
  packageName: "com.stone3.ig",
  version: "1.4.80",
  cdn: "https://v2cdn.novaempiregame.xyz/nova2/",
  serverConfig: "https://v2cdn.novaempiregame.xyz/nova2/server_config.xml",
  loginHost: "pcl.spacearmada.net",
  loginPort: 5672,
  chatHost: "chatpcl.spacearmada.net",
  chatPort: 5671,
  headerLength: 48,
};

const CMD = {
  reqLogin: 13, rspLogin: 14, reqHeart: 19, rspHeart: 20,
  reqGetUnionList: 94, rspGetUnionList: 95,
  reqGetUnionSimpleInfo: 105, rspGetUnionSimpleInfo: 106,
  reqGetUserSimpleInfo: 108, rspGetUserSimpleInfo: 109,
  reqUnionComplexInfo: 113, rspUnionComplexInfo: 114,
  reqRankInfo: 117, rspRankInfo: 118,
  reqGetMailSimpleInfo: 147, rspGetMailSimpleInfo: 148,
  reqGetMailDesc: 149, reqGetUnionLog: 180, rspGetUnionLog: 181,
  reqVersion: 241, rspVersion: 242,
  reqGetMoreRank: 468, rspGetMoreRank: 469,
  rspGetMailDescN: 1160, reqPUserInfo: 1161,
  reqNewLogin: 30002, rspNewLogin: 30003,
  reqRegist: 30004, rspRegist: 30005,
  reqCheckLogin: 30008, rspCheckLogin: 30009,
  reqGetVersion: 30010, rspGetVersion: 30011,
  reqGetAllRole: 30014, rspGetAllRole: 30015,
  reqCreateRole: 30016, rspCreateRole: 30017,
  reqSearchUser: 40002, rspSearchUser: 40003,
  reqSearchUnion: 40004, rspSearchUnion: 40005,
  reqSnsRankInfo: 66004, rspSnsRankInfo: 66005,
};

const CS_INFO_TAGS = {
  id: 1, cmd: 2, result: 3, reqLogin: 4, rspLogin: 5,
  reqCheckLogin: 8, rspCheckLogin: 9, reqRegist: 10, rspRegist: 11,
  reqHeart: 12, rspHeart: 13, reqSearchUnion: 74, rspSearchUnion: 75,
  reqSearchUser: 76, rspSearchUser: 77, reqGetUnionList: 94, rspGetUnionList: 95,
  reqGetUnionSimpleInfo: 106, rspGetUnionSimpleInfo: 107,
  reqGetUserSimpleInfo: 109, rspGetUserSimpleInfo: 110,
  extInfo: 114, extInfo1: 115, extInfo2: 116, extInfo3: 117,
  extInfo4: 118, extInfo5: 119, extInfo6: 120, extInfo7: 121,
  extInfo8: 122, extInfo9: 123, extInfo10: 124,
};

const RESULT_CODES = {
  0: "OK",
  "-1": "GENERIC_ERROR",
  101: "LOGIN_REJECTED_UNKNOWN_ACCOUNT",
  103: "REGIST_REJECTED",
};

const MAIL_TYPES = {
  0: "None", 1: "Player", 2: "Union", 3: "BattleReport", 4: "SystemReport",
  5: "Saved", 6: "Collect", 7: "Trade", 8: "Notice", 9: "Gift",
  10: "ArenaReport", 11: "BoardGameReport", 12: "BattleReportForPve",
  13: "UnionUser", 14: "CheckPowerReport", 15: "ArenaSnsReport",
  16: "ServerMsg", 100: "RingReport", 1100: "RingReportForPve", 1101: "PackageNotice",
};

const RANK_TYPES = {
  1: "ALLIANCE_POWER", 5: "ALLIANCE_GALAXY_UNKNOWN", 11: "PLAYER_POWER",
  12: "PLAYER_CUMULATIVE_12", 14: "PLAYER_CUMULATIVE_14", 15: "PLAYER_POINTS_15",
  17: "PLAYER_EVENT_17", 18: "PLAYER_EVENT_18", 20: "PLAYER_EVENT_20",
  31: "PLAYER_EVENT_31", 50: "ALLIANCE_POINTS_50", 51: "PLAYER_EVENT_51",
};

const PROFILE_FIELDS = {
  1: "uin", 2: "name", 3: "score", 4: "kill", 5: "unionId", 6: "vip",
  7: "serverId", 8: "titleId", 9: "bossTitleId", 10: "userPic",
  11: "lastLoginTime", 12: "unionRank", 13: "onlineFlag", 14: "userLevel",
  15: "deviceType", 16: "monthFlag", 17: "yearFlag", 19: "pushType",
  20: "level", 21: "jbsAchi", 22: "headCoreId", 23: "cuspic",
  24: "rankSubType", 25: "spaceSkin", 26: "playerQp", 27: "maxScore",
  28: "lastOfflineTime", 29: "curBeParkNum", 30: "selfDesc",
};

const SHIP_NAMES = {
  100002: "Scavenger Ship", 110001: "Comet", 110003: "Titan", 110004: "Titan", 110005: "Titan", 111001: "Buffalo",
  112001: "Osprey", 121001: "Monitor Lizard", 122001: "Hyena", 123001: "Revenant", 131001: "Haiogh-Yai",
  131002: "Poludnica", 131003: "Coatlicue", 131051: "Leiurus", 132001: "Domovoy", 132002: "Apocolothoth",
  132003: "Gurathnaka", 132051: "Koala", 133001: "Podaga", 133002: "Borewit", 133003: "Cthaat", 133051: "Griffon",
  133099: "Borewit", 134001: "Polevoy", 134002: "Gtuhanai", 134003: "Hastalyk", 134051: "Ursine", 135001: "Eihort",
  135002: "Belobog", 135003: "Cthugha", 135051: "Phoenix", 141001: "Ctoggha", 141002: "Byagoona", 141003: "Leshy",
  141004: "Noctua", 142001: "Chthonians", 142002: "Dogoda", 142003: "Koliada", 142004: "Inpesca",
  142005: "Delphinus", 143001: "Posvist", 143002: "Vida", 143003: "Kthaw'keth", 143004: "Gloon",
  143005: "Gloomy Thalia", 143006: "Lacerta", 144001: "Lam", 144002: "Dygra", 144003: "Ursa Major",
  145001: "Kaunuzoth", 145002: "Krang", 145003: "Scorpius", 151001: "Chamaeleon", 151002: "Puck", 151003: "Demeter",
  151004: "Desolate Nesoi", 151005: "Antlia", 151006: "Wolverine", 152001: "Caelum", 152002: "Antinous",
  152003: "Argo", 152004: "Pyxis", 152005: "Troy", 152006: "Ophion", 152007: "Fury Zelos", 152008: "Ursa Minor",
  152009: "Constellation", 152010: "Hellhound", 152011: "Gotina", 152012: "Wing of Aurora", 152013: "Apogee",
  153001: "Nebula", 153002: "Musca Borealis", 153003: "Mechanical", 153004: "Athena", 153005: "Undead Zeus",
  153006: "Dzta'madr", 153007: "Shadow Nox", 153008: "Labarum", 153009: "Equuleus", 153010: "Enterprise",
  153011: "Anansi", 153012: "Dark Raven", 153013: "Enia", 153014: "Yz", 153015: "Moon Chaser", 153016: "Lethe",
  153017: "Valakern", 153018: "Orokun", 154001: "Tigris", 154002: "Sceptrum", 154003: "Hunter", 154004: "Ares",
  154005: "Mycenae", 154006: "Antu'valu", 154007: "Agony Hecate", 154008: "Kadath", 154009: "Pacificator",
  154010: "Nubes Major", 154011: "Kadath", 154012: "Nero", 154013: "Star Patroller", 154014: "Sleigh of Joy",
  154015: "Ner", 154016: "Sek", 154017: "Provoker", 154018: "Infinity", 154019: "Grim Eclipse", 154020: "Crescent",
  154021: "Melinoe", 154022: "Ionia", 154023: "Song of Frost", 154024: "Crimson Thunder", 154025: "Starbreaker",
  154026: "Morvik", 154027: "Bright Moon", 155001: "Lura", 155002: "Honor", 155003: "Max", 155004: "Spectral Aether",
  155005: "Hercules", 155006: "Augustus", 155007: "Cepheus", 155008: "Xin", 155009: "Flame Peak",
  155010: "Eternal Night", 155011: "Vexora", 155012: "Twilight", 155013: "Heimdall", 155014: "Demiurge",
  155015: "Umbral Tide", 162001: "Apollo-Indus", 162002: "Hermes-Indus", 162003: "Blood Raven Industrial",
  163001: "Poseidon-Indus", 163002: "Hestia-Indus", 163003: "Reaper Industrial", 164011: "Vexora", 165011: "Vexora",
};

const SHIP_TYPE_NAMES = { 1: "Frigate", 2: "Destroyer", 3: "Cruiser", 4: "Battleship", 5: "Dreadnought" };

const SHIP_SKIN_NAMES = {
  1: "Fiery Cavalier", 2: "Inferno Attaché", 3: "Meteorite Contract", 4: "Elevated Sunrise 01",
  5: "Wrath of Colossus", 6: "Blinding Crown", 7: "Imperator", 8: "Neon Gravity", 9: "Neon Gravity",
  10: "Fiery Cavalier", 11: "Elevated Sunrise 01", 12: "Elevated Sunrise 01", 13: "Elevated Sunrise 01",
  14: "Elevated Sunrise 01", 15: "Blinding Crown", 16: "Radiance Vanguard", 17: "Wrath of Colossus", 18: "Imperator",
  19: "Neon Gravity", 20: "Neon Gravity", 21: "Crimson Reconstruction", 22: "Crimson Reconstruction",
  23: "Silk Cloud of Fortune", 24: "Silk Cloud of Fortune", 25: "Volt Hacker", 26: "Crimson Ranger",
  27: "Crimson Ranger", 28: "Gilded Oath", 29: "Glory Guard",
};

const WEAPON_NAMES = {
  311101: "Skylark", 311201: "Penguin", 312101: "Barbegazi", 312201: "Ouroboros", 312299: "Wight",
  313101: "Caterpillar", 313201: "Woodpecker", 321101: "Wrybill", 321199: "Wrybill", 321201: "Raven",
  321301: "Swordfish", 322101: "Leshak", 322201: "Wight", 322296: "Wight", 322297: "Wight", 322298: "Wight",
  322299: "Wight", 322301: "Thunderbird", 323101: "Ghost Owl", 323201: "Adder", 323301: "Cub", 324401: "Megalodon",
  324402: "Amphicoelias", 324403: "Glyptodon", 331101: "Kyresh", 331102: "Arwassa", 331151: "Serval",
  331201: "Erisvorsh", 331202: "Porevit", 331251: "Titmouse", 331301: "Ozwiena", 331302: "Karevit",
  331351: "Sturgeon", 332101: "Flins", 332102: "Byatis", 332151: "Evil Spirit", 332201: "Veliona", 332202: "Nemiza",
  332251: "Unicorn", 332301: "Ursula", 332302: "Kresnik", 332351: "Copper Snake", 333101: "Nesrecha", 333102: "Iod",
  333151: "Pangolin", 333201: "Dolya", 333202: "Moroz", 333251: "Sunbird", 333301: "Peklabog", 333302: "Zvezda",
  333351: "Sabertooth", 333399: "Sabertooth", 334399: "Sabertooth", 334401: "Ctoggha", 334402: "Hnarqu",
  334403: "Inpesca", 334451: "Kronosaurus", 334452: "Kinai Mountain Wolf", 334453: "T-Rex", 341101: "Enceladus",
  341102: "Dione", 341201: "Augsburg", 341202: "Ingolstadt", 341301: "Morskoy Tsar", 341302: "Chernobog",
  342101: "Hyperion", 342102: "Konstanz", 342201: "Svetovid", 342202: "Svarozhich", 342301: "Perun",
  342302: "Ognebog", 343101: "Perperuna", 343102: "Apus", 343201: "Devana", 343202: "Dodola", 343301: "Svarog",
  343302: "Ariel", 344401: "Itakka", 344402: "Kthorxa", 344403: "Carnigo", 351101: "Rhea", 351102: "Lyra",
  351108: "Zirconite", 351121: "Russolo", 351201: "Cancer", 351202: "Leo", 351203: "Pale Ripper", 351208: "Olivine",
  351209: "Kestrel", 351210: "Holly", 351211: "Mistletoe", 351212: "Golden Bough", 351214: "Vares I",
  351215: "Final Judgment", 351221: "Hofmann", 351222: "Kowal", 351301: "Tethys", 351302: "Corvus",
  351303: "Serpens", 351304: "Calamity Bringer", 351305: "Ophiuchus", 351306: "Basic Obliteration",
  351307: "Smasher", 351308: "Sphene", 351309: "Phlogopite", 351310: "Exact Rupture", 351311: "Egret",
  351312: "Steppe Eagle", 351313: "Nightingale", 351314: "Mass Projection", 351315: "Black Pomfret",
  351319: "Vares II", 351320: "Vector Projection", 351321: "Bettencourt", 351322: "Gabo",
  351323: "Corrosion Projection", 351401: "Advanced Projection", 351402: "Terminator IV", 351403: "Anomalocaris",
  351404: "Quatia", 351405: "Vares III", 351406: "Terminal Projection", 351407: "Overload Projection",
  352101: "Phoebe", 352102: "Monoceros", 352108: "Celestite", 352121: "Rouault", 352201: "Gemini",
  352202: "Capricornus", 352208: "Onyx", 352209: "Starburst", 352210: "Spilornis", 352211: "Fir", 352212: "Reindeer",
  352213: "Rainbow", 352214: "Kordak I", 352215: "Phase Transition Pulse", 352221: "Holzer", 352222: "Pollock",
  352301: "Iapetus", 352302: "Canes Venatici", 352303: "Castor", 352304: "Pollux", 352305: "Dying Breath",
  352307: "Rectifier", 352308: "Moonstone", 352309: "Clotho", 352310: "Lethal Fusion", 352311: "Biotite",
  352312: "Ion Recursion", 352313: "Hornbill", 352314: "Hobby", 352315: "Melting Strike", 352316: "Rooivalk",
  352317: "Bee-eater", 352318: "Ion Decomposer", 352319: "Kordak II", 352320: "Helium Flash Pulse", 352321: "Rothko",
  352322: "Tatlin", 352323: "Dissolution Pulse", 352324: "Refractive Crystal Prism", 352325: "Pulse Crystal Lance",
  352326: "Energy-Focusing Crystal Lance", 352401: "Snapper", 352402: "Annihilator IV", 352403: "Blue Shark",
  352404: "Agatha", 352405: "Kordak III", 352406: "Focused Devastation", 352407: "Matter Disintegration",
  353101: "Camelopardalis", 353102: "Fornax", 353108: "Fluorite", 353121: "Delvaux", 353201: "Columba",
  353202: "Eridanus", 353204: "Storm of Dread", 353208: "Garnet", 353209: "Gyrfalcon", 353210: "Sleet",
  353211: "Defroster", 353212: "Asterism", 353214: "Oshanta I", 353215: "Saturation Clearance", 353221: "Severini",
  353222: "Hicks", 353301: "Miranda", 353302: "Umbriel", 353303: "Typhoon", 353304: "Antaeus", 353306: "Anaconda",
  353307: "Verifier", 353308: "Zenith Force", 353309: "Frame Leap", 353310: "Lazurite", 353311: "Explosive Swarm",
  353312: "Chachalaca", 353313: "Golden Eagle", 353314: "Swiftlet", 353315: "Fregatidae", 353316: "Jaeger",
  353317: "Saturation Launcher", 353318: "Redfin", 353319: "Oshanta II", 353320: "Overlimit Guidance",
  353321: "Pevsner", 353322: "Schmidt", 353323: "Hive Guidance", 353324: "Tracking Crystal Shuttle",
  353325: "Breaching Bone Spike", 353326: "Mature Hunter", 353401: "Herring", 353402: "Stinger IV",
  353403: "Dusky Shark", 353404: "Castinus", 353405: "Oshanta III", 353406: "Extinction Proclamation",
  353407: "Crimson Storm", 354401: "Megalodon", 354402: "Ara", 354403: "Southern Crown",
};

const ENGINE_NAMES = {
  210101: "Bull", 210102: "Bull", 210201: "Hare", 210301: "Bear", 220101: "Camel", 220201: "Fox", 220301: "Badger",
  230101: "Posvist", 230151: "Flame Bird", 230201: "Dogoda", 230251: "Iron Hedgehog", 230301: "Sudenica",
  230351: "Storm Bat", 240101: "Mimas", 240201: "Aries", 240301: "Janus", 250101: "Grus", 250121: "Redbud",
  250123: "Humpback", 250201: "Coma", 250202: "Orion", 250203: "Impulse Propelling", 250221: "Feininger",
  250222: "Rhodiola Rosea", 250223: "Stachytarpheta", 250224: "Calamus", 250225: "Sturnus",
  250226: "Heavy Propeller I", 250227: "Array Thruster", 250228: "Kernel I", 250229: "Fusion Propelling",
  250230: "Triangulum Australe", 250231: "Vexar", 250232: "Resonant Propulsion", 250233: "Recursive Drive",
  250301: "Caelum", 250302: "Snow Finch", 250303: "Baseline Thruster", 250321: "Kassák", 250322: "Vertex Propeller",
  250323: "Ovata", 250324: "Honeysuckle", 250325: "Jackdaw", 250326: "Heavy Propeller II", 250327: "Micro Impetus",
  250328: "Kernel II", 250329: "Crimson Thruster", 250330: "Kavris", 250331: "Bazdon", 250332: "Annihilation Drive",
  250333: "Dyson Propulsion", 250334: "Propulsion Crystal Core", 250335: "Energy Surge Bone Chamber",
  250336: "Fissure Navigation Crystal Ring", 250401: "Supersymmetric Drive", 250402: "Baleen Whale",
  250403: "Sea Dragon", 250404: "Thalvek", 250405: "Drevos", 250406: "Zero-point Drive", 250407: "Warp Propulsion",
};

const UNIT_NAMES = {
  511101: "Bullock", 511102: "Bullock", 512101: "Gannet", 515101: "Monitor Lizard", 516101: "Cassowary",
  517101: "Ladybug", 518101: "Emu", 521101: "Chrysalis", 521201: "Salamander", 522101: "Locust", 522201: "Boa",
  525101: "Bullfrog", 525201: "Mellivora Capensis", 526101: "Basilosaurus", 526201: "Scarab", 526299: "Scarab",
  527101: "Doedicurus", 527201: "Sarco", 527299: "Sarco", 528101: "Mammoth", 528201: "Marmot", 531101: "Gerovit",
  531201: "Boginka", 531351: "Caiman", 532101: "Julius", 532201: "Srecha", 532351: "Goshawk", 535101: "Ipabog",
  535201: "Stribog", 535351: "Cobra", 536101: "Vodianoy", 536201: "Vesna", 536351: "Mosasaurus",
  536399: "Mosasaurus", 537101: "Ammutseba", 537201: "Pereplut", 537351: "Alligator", 537399: "Alligator",
  538101: "Alala", 538201: "Bereginia", 538351: "Turtle", 539101: "Armadillo", 539201: "Sloth", 539301: "Narwhal",
  541101: "Mokosh", 541201: "Uroda", 541301: "Kostroma", 542101: "Chislobog", 542201: "Karna", 542301: "Lada",
  545101: "Lynx", 545201: "Libra", 545301: "Amalthea", 546101: "Kerberos", 546201: "Mensa", 546301: "Thebe",
  547101: "Norma", 547201: "Pan", 547301: "Callisto", 548101: "Octans", 548201: "Pisces", 548301: "Ganymede",
  549101: "Ankylosaurus", 549102: "Ragnalla", 549201: "Thylacoleo", 549202: "Quyagen", 549301: "Trilobite",
  549302: "Poseidon", 551101: "Pavo", 551121: "Blue Oak", 551122: "Sapphire", 551201: "Virgo", 551221: "Naum",
  551222: "Amethyst", 551223: "Nipponia", 551224: "Close-in Defense Unit", 551225: "Missile Dissolver",
  551226: "Ixion I", 551227: "Defense Core I", 551228: "Defense Core II", 551229: "Defense Core III",
  551301: "Cetus", 551321: "Dvorak", 551322: "Turquoise", 551323: "Parrot", 551324: "Neutralized Force Field",
  551325: "Neutralizing Field", 551326: "Ixion II", 551401: "Mid-range Countermeasure Unit",
  551402: "Countermeasure Plugin III", 551403: "Hermit Crab", 551404: "Lysander", 551405: "Ixion III",
  552101: "Pegasus", 552121: "Jambul", 552122: "Flatfish", 552201: "Sagitta", 552221: "Ceiba", 552222: "Aetius",
  552223: "Margin Maneuver Unit", 552224: "Chaos Transducer", 552225: "Megalodon", 552226: "Barto I",
  552227: "Phase Deflection I", 552228: "Grid Defense", 552299: "Aetius", 552301: "Hydrus", 552302: "Fuentes",
  552321: "Aspen", 552322: "Caltrop", 552324: "Engagement Feedback", 552325: "Crimson Evasion Unit",
  552326: "Barnacle", 552327: "Radical", 552328: "Barto II", 552329: "Phase Deflection II",
  552330: "Evasion Bone Joint", 552331: "Attitude Crystal Fin", 552332: "Deflection Synapse",
  552401: "Trajectory Predictor Unit", 552402: "Lantern Shark", 552403: "Delasius", 552404: "Barto III",
  552405: "Phase Deflection III", 555101: "Pictor", 555121: "Red Maple", 555122: "Krill", 555201: "Lupus",
  555221: "Delonix", 555222: "Diokles", 555223: "Crimson Smart Link", 555224: "Battlefield Sensor",
  555225: "Pteropodidae", 555226: "Lutos I", 555227: "Situational Awareness I", 555228: "Fragment Protection",
  555301: "Dorado", 555321: "Cedar", 555322: "Calibration Processor", 555323: "Black Birch", 555325: "Scarlet Grip",
  555326: "Heron", 555327: "Omniscience", 555328: "Lutos II", 555329: "Situational Awareness II",
  555330: "Positioning Crystal Cluster", 555331: "Guidance Crystal Marrow", 555332: "Target-Locking Crystal Core",
  555401: "Aerosol Projector", 555402: "Anglerfish", 555403: "Diocles", 555404: "Lutos III",
  555405: "Situational Awareness III", 556101: "Triangulum", 556121: "Ficus", 556122: "Malachite",
  556201: "Cassiopeia", 556221: "White Birch", 556222: "Diamond", 556223: "Cuckoo", 556224: "Ozark I",
  556301: "Vulpecula", 556321: "Spruce", 556322: "Nepheline", 556323: "Barn Owl", 556325: "Multilayer",
  556326: "Ozark II", 556401: "Beluga", 556402: "Hipatos", 556403: "Ozark III", 557101: "Reticulum",
  557121: "Redwood", 557122: "Pyroxene", 557201: "Vela", 557221: "Fargesia", 557222: "Cordierite", 557223: "Peacock",
  557224: "Kaldoran I", 557301: "Crux", 557321: "Teak", 557322: "Dolomite", 557323: "Hoopoe", 557324: "Kaldoran II",
  557325: "Close Encounter", 557401: "Sperm Whale", 557402: "Ajax", 557403: "Kaldoran III", 558101: "Tucana",
  558121: "Beech", 558122: "Aragonite", 558201: "Styx", 558221: "Cycad", 558222: "Astrophyllite",
  558223: "Sparrowhawk", 558224: "Zekan I", 558301: "Aquila", 558302: "Helmand", 558321: "Bondar",
  558322: "Wavellite", 558323: "Black Kite", 558324: "Zekan II", 558325: "Tumult", 558401: "Orca",
  558402: "Elitrella", 558403: "Zekan III", 559101: "Nandina", 559201: "Hibiscus", 559301: "Solanum",
};

const SKILL_NAMES = {
  1: "Domination Tactics", 2: "Strategic Camouflage", 3: "Defense Interception", 4: "Special Forces",
  5: "Quick Control", 6: "Resilent Safeguard", 910162: "Projectile Snowball", 910163: "Accelerated Snowflake",
  910171: "Multidimensional Flash", 910173: "Golden Glimmer", 910181: "Grand Present", 910182: "Gingerbread Strike",
  910183: "Xmas Sock Attack", 910191: "Puffy Ice", 910192: "Stellar Fantasy", 910193: "Xmas Sock Attack",
  910201: "Puffy Ice", 910202: "Stellar Fantasy", 910211: "Puffy Ice", 910213: "Xmas Sock Attack",
  910221: "Multidimensional Flash", 910222: "Stellar Fantasy", 910223: "Xmas Sock Attack", 910231: "Puffy Ice",
  910233: "Golden Glimmer", 910241: "Puffy Ice", 910242: "Stellar Fantasy", 910243: "Xmas Sock Attack",
  910251: "Collaborative Defense", 910566: "Damage Augmentation", 910567: "Damage Augmentation",
  910568: "Damage Augmentation", 910569: "Damage Augmentation", 910570: "Damage Augmentation",
  910571: "Damage Augmentation", 910572: "Damage Augmentation", 910573: "Damage Augmentation",
  910574: "Damage Augmentation", 910575: "Damage Augmentation", 910576: "Damage Augmentation",
  910577: "Damage Augmentation", 910578: "Damage Augmentation", 910579: "Damage Augmentation",
  910580: "Damage Augmentation", 910581: "Induced Force Field", 910582: "Induced Force Field",
  910583: "Induced Force Field", 910584: "Induced Force Field", 910585: "Induced Force Field",
  910586: "Induced Force Field", 910587: "Induced Force Field", 910588: "Firepower Matrix",
  910589: "Firepower Matrix", 910590: "Firepower Matrix", 910591: "Firepower Matrix", 910592: "Firepower Matrix",
  910593: "Firepower Matrix", 910594: "Firepower Matrix", 910595: "Firepower Matrix", 910596: "Firepower Matrix",
  910597: "Firepower Matrix", 910598: "Armor Matrix", 910599: "Armor Matrix", 910600: "Armor Matrix",
  910601: "Armor Matrix", 910602: "Armor Matrix", 910603: "Armor Matrix", 910604: "Armor Matrix",
  910605: "Armor Matrix", 910606: "Armor Matrix", 910607: "Armor Matrix", 910608: "Resistance Matrix",
  910609: "Resistance Matrix", 910610: "Resistance Matrix", 910611: "Resistance Matrix", 910612: "Resistance Matrix",
  910613: "Resistance Matrix", 910614: "Resistance Matrix", 910615: "Resistance Matrix", 910616: "Resistance Matrix",
  910617: "Resistance Matrix", 910618: "Accuracy Matrix", 910619: "Accuracy Matrix", 910620: "Accuracy Matrix",
  910621: "Accuracy Matrix", 910622: "Accuracy Matrix", 910623: "Accuracy Matrix", 910624: "Accuracy Matrix",
  910625: "Accuracy Matrix", 910626: "Accuracy Matrix", 910627: "Accuracy Matrix", 910628: "Evasion Matrix",
  910629: "Evasion Matrix", 910630: "Evasion Matrix", 910631: "Evasion Matrix", 910632: "Evasion Matrix",
  910633: "Evasion Matrix", 910634: "Evasion Matrix", 910635: "Evasion Matrix", 910636: "Evasion Matrix",
  910637: "Evasion Matrix", 910638: "Unbreakable", 910639: "Impaling Force", 910640: "Impaling Force",
  910641: "Impaling Force", 910642: "Impaling Force", 910643: "Impaling Force", 910644: "Impaling Force",
  910645: "Impaling Force", 910646: "Impaling Force", 910647: "Impaling Force", 910648: "Impaling Force",
  910649: "Impaling Force", 910650: "Impaling Force", 910651: "Impaling Force", 910652: "Impaling Force",
  910653: "Impaling Force", 910654: "Smart Fire Control", 910655: "Smart Fire Control", 910656: "Smart Fire Control",
  910657: "Smart Fire Control", 910658: "Smart Fire Control", 910659: "Smart Fire Control",
  910660: "Smart Fire Control", 910661: "Smart Fire Control", 910662: "Smart Fire Control",
  910663: "Smart Fire Control", 910664: "Smart Fire Control", 910665: "Smart Fire Control",
  910666: "Smart Fire Control", 910667: "Smart Fire Control", 910668: "Smart Fire Control",
  910697: "Induced Force Field", 910698: "Induced Force Field", 910699: "Induced Force Field",
  910700: "Induced Force Field", 910701: "Induced Force Field", 1210017: "Rallied Firepower",
  1220017: "Rallied Firepower", 1230017: "Rallied Firepower", 1310011: "Guidance System", 1310017: "Group Ambush",
  1310021: "Advanced Ship Hull", 1310027: "Rapid Response", 1310031: "Enhanced Firepower",
  1310037: "Rallied Firepower", 1310511: "Calculated Interception", 1310517: "Rallied Firepower",
  1320011: "Guidance System", 1320017: "Rallied Firepower", 1320021: "Advanced Ship Hull",
  1320027: "Force Deflection", 1320031: "Enhanced Firepower", 1320037: "Group Ambush",
  1320511: "Calculated Interception", 1320517: "Group Ambush", 1330011: "Guidance System", 1330017: "Group Ambush",
  1330021: "Advanced Ship Hull", 1330027: "Rapid Response", 1330031: "Enhanced Firepower",
  1330037: "Rallied Firepower", 1330511: "Calculated Interception", 1330517: "Rallied Firepower",
  1340011: "Guidance System", 1340017: "Rallied Firepower", 1340021: "Advanced Ship Hull",
  1340027: "Force Deflection", 1340031: "Enhanced Firepower", 1340037: "Group Ambush",
  1340511: "Calculated Interception", 1340517: "Group Ambush", 1350011: "Guidance System", 1350017: "Group Ambush",
  1350021: "Advanced Ship Hull", 1350027: "Rapid Response", 1350031: "Enhanced Firepower",
  1350037: "Rallied Firepower", 1350511: "Calculated Interception", 1350517: "Rallied Firepower",
  1400011: "Enhanced Armor I", 1400012: "Output Extension I", 1400013: "Enhanced Armor II",
  1400014: "Output Extension II", 1400015: "Output Extension III", 1400016: "Output Extension IV",
  1400017: "Enhanced Armor III", 1400018: "Output Extension V", 1400019: "Enhanced Armor III",
  1400020: "Output Extension III", 1410011: "Enhanced Firepower", 1410012: "Calculated Interception",
  1410017: "Kinetic Supercharge", 1410021: "Advanced Ship Hull", 1410022: "Guidance System",
  1410027: "Force Deflection", 1410031: "Synced Volley", 1410032: "Guidance System", 1410037: "Armed Nucleus",
  1410041: "Missile Followup", 1410042: "Targeted Impulse", 1410047: "Engine Preload", 1420011: "Enhanced Firepower",
  1420012: "Calculated Interception", 1420017: "Energy Counteraction", 1420021: "Advanced Ship Hull",
  1420022: "Guidance System", 1420027: "Frigate Dissection", 1420031: "Advanced Ship Hull",
  1420032: "Fortified Shield", 1420037: "Destroyer Dissection", 1420041: "Advanced Ship Hull",
  1420042: "Parallel Gunforce", 1420047: "Phase Thruster", 1420051: "Kinetic Entanglement",
  1420052: "Guidance System", 1420057: "Group Ambush", 1430011: "Enhanced Firepower",
  1430012: "Calculated Interception", 1430017: "Visualized Trajectory", 1430021: "Advanced Ship Hull",
  1430022: "Guidance System", 1430027: "Rapid Response", 1430031: "Tripled Firepower", 1430032: "Entirety Shield",
  1430037: "Cruiser Dissection", 1430041: "Advanced Ship Hull", 1430042: "Combined Powder",
  1430047: "Directed Attack", 1430051: "Synced Volley", 1430052: "Energy Track", 1430053: "Bidirection Restraint",
  1430057: "Speeding Strike", 1430061: "Enhanced Firepower", 1430062: "Calculated Interception",
  1430067: "Rapid Response", 1440011: "Enhanced Firepower", 1440012: "Calculated Interception",
  1440017: "Destroyer Dissection", 1440021: "Advanced Ship Hull", 1440022: "Guidance System",
  1440027: "Improved Structure", 1440031: "Enhanced Firepower", 1440032: "Self-adaptive Shield",
  1440037: "Advanced Defense", 1450011: "Enhanced Firepower", 1450012: "Calculated Interception",
  1450017: "Group Ambush", 1450021: "Advanced Ship Hull", 1450022: "Guidance System", 1450027: "Engine Preload",
  1450031: "Energy Amplification", 1450032: "Advanced Ship Hull", 1450037: "Force Deflection",
  1500011: "Self-adaptive Armor I", 1500012: "Profound Firepower I", 1500013: "Self-adaptive Armor II",
  1500014: "Profound Firepower II", 1500015: "Profound Firepower III", 1500016: "Profound Firepower IV",
  1500017: "Self-adaptive Armor III", 1500018: "Profound Firepower V", 1500019: "Self-adaptive Armor III",
  1500020: "Profound Firepower III", 1510011: "Enhanced Firepower", 1510012: "Calculated Interception",
  1510017: "Rapid Response", 1510021: "Advanced Ship Hull", 1510022: "Guidance System", 1510027: "Group Ambush",
  1510031: "Enhanced Firepower", 1510032: "Safety Sanctuary", 1510037: "Rallied Firepower",
  1510041: "Enhanced Firepower", 1510042: "Weakness Assault", 1510043: "Agile Maneuver",
  1510047: "Gunforce Dominance", 1510051: "Enhanced Firepower", 1510052: "Weakness Assault",
  1510057: "Rallied Firepower", 1510061: "Destroyer Resonance", 1510062: "Safety Sanctuary",
  1510067: "Rapid Response", 1520011: "Enhanced Firepower", 1520012: "Calculated Interception",
  1520017: "Kinetic Supercharge", 1520021: "Advanced Ship Hull", 1520022: "Guidance System",
  1520027: "Drive Lubricant", 1520031: "Laser Subcannon", 1520032: "Neutron Ray", 1520033: "Gritted Control",
  1520034: "Laser Subcannon", 1520037: "Improved Structure", 1520041: "Enhanced Firepower",
  1520042: "Advanced Ship Hull", 1520043: "Solidified Shield", 1520047: "Directed Attack",
  1520051: "Missile Subcannon", 1520052: "Interference Overdrive", 1520053: "Missile Sanction",
  1520057: "Battleship Dissection", 1520061: "Advanced Ship Hull", 1520062: "Guidance System",
  1520067: "Interconnected Matrix", 1520071: "Kinetic Subcannon", 1520072: "Smart Fire Control",
  1520073: "Specialized Defense", 1520077: "Transition Repeater", 1520081: "Energy Amplification",
  1520082: "Advanced Ship Hull", 1520087: "Photon Guidance", 1520091: "Missile Followup",
  1520092: "Guided Penetration", 1520093: "Massive Firepower", 1520097: "Collective Penetration",
  1520101: "Tangible Layer", 1520102: "Comprehensive Defense", 1520107: "Improved Structure",
  1520111: "Kinetic Entanglement", 1520112: "Advanced Ship Hull", 1520113: "Bidirection Restraint",
  1520117: "Kinetic Supercharge", 1520121: "Kinetic Subcannon", 1520122: "Kinetic Entanglement",
  1520123: "Skillful Assault", 1520127: "Kinetic Supercharge", 1520131: "Missile Followup",
  1520132: "Calculated Interception", 1520133: "Missile Saturation Strike", 1520137: "Force Deflection",
  1530011: "Enhanced Firepower", 1530012: "Tangible Layer", 1530017: "Photon Guidance",
  1530021: "Advanced Ship Hull", 1530022: "Guidance System", 1530027: "Engine Preload", 1530031: "Solidified Shield",
  1530032: "Calculated Interception", 1530033: "Forced Invasion: Frigate", 1530037: "Destroyer Dissection",
  1530041: "Enhanced Firepower", 1530042: "Armor Render", 1530043: "Guidance System", 1530047: "Cruiser Dissection",
  1530051: "Synced Volley", 1530052: "Energy Track", 1530053: "Bidirection Restraint", 1530057: "Speeding Strike",
  1530061: "Directed Attack", 1530062: "System Coordination", 1530063: "Protection Force", 1530067: "Group Ambush",
  1530071: "Moderate Firepower", 1530072: "Bidirection Restraint", 1530073: "Targeted Impulse",
  1530077: "Pivot Forcefield", 1530081: "Enhanced Firepower", 1530082: "Damage Focus", 1530083: "Quick Load",
  1530087: "Multi-task FCS", 1530091: "Advanced Ship Hull", 1530092: "Calculated Interception",
  1530097: "Improved Structure", 1530101: "Energy Amplification", 1530102: "Laser Array",
  1530103: "Weakness Assault", 1530107: "Photon Guidance", 1530111: "Kinetic Subcannon",
  1530112: "Moderate Firepower", 1530113: "Kinetic Augmentation", 1530117: "Gunforce Dominance",
  1530121: "Ultra-defense Protocol", 1530122: "Self-adaptive Shield", 1530127: "Force Deflection",
  1530131: "Agile Main Row", 1530132: "Evasion Algorithm", 1530133: "Solid Front Row", 1530137: "Improved Structure",
  1530141: "Energy Amplification", 1530142: "Impaling Force", 1530143: "Comprehensive Protection",
  1530147: "Force Deflection", 1530151: "Extensive Penetration", 1530152: "Cruiser Defense Tactic",
  1530153: "Cruiser Guerrilla Algorithm", 1530157: "Rallied Firepower", 1530161: "Bidirection Restraint",
  1530162: "System Coordination", 1530163: "Ultra-defense Protocol", 1530167: "Collaborative Defense",
  1530171: "Comprehensive Protection Tactics", 1530172: "Dreadnought Calibration Algorithm",
  1530173: "Final Battle Strategy", 1530177: "Rapid Response", 1530181: "Kinetic Subcannon",
  1530182: "Huge Firepower", 1530183: "Weakness Assault", 1530187: "Gunforce Dominance",
  1540011: "Enhanced Firepower", 1540012: "Tangible Layer", 1540017: "Interconnected Matrix",
  1540021: "Advanced Ship Hull", 1540022: "Guidance System", 1540027: "Improved Structure",
  1540031: "Tangible Layer", 1540032: "Calculated Interception", 1540033: "Forced Invasion: Destroyer",
  1540037: "Cruiser Dissection", 1540041: "Missile Followup", 1540042: "Tangible Layer",
  1540043: "Missile Circulator", 1540047: "Improved Structure", 1540051: "Kinetic Entanglement",
  1540052: "Ultra-defense Protocol", 1540053: "Mega Cannon", 1540057: "Force Deflection", 1540061: "Huge Firepower",
  1540062: "Advanced Ship Hull", 1540063: "Hardened Bullet", 1540067: "Gunforce Dominance",
  1540071: "Energy Amplification", 1540072: "Weakness Assault", 1540073: "Self-adaptive Shield",
  1540077: "Advanced Defense", 1540081: "Enhanced Firepower", 1540082: "Flexible Targeting",
  1540083: "Calculated Interception", 1540087: "Rapid Response", 1540091: "Energy Amplification",
  1540092: "Reflective Armor", 1540093: "Battleship Consolidation", 1540097: "Collaborative Defense",
  1540101: "Kinetic Entanglement", 1540102: "Precise Trajectory", 1540107: "Kinetic Supercharge",
  1540111: "Defense Alignment", 1540112: "Resistance Alignment", 1540113: "Tangible Layer",
  1540117: "Force Deflection", 1540121: "Missile Subcannon", 1540122: "Heavy Fleet", 1540123: "Tangible Layer",
  1540127: "Guidance Acceleration", 1540131: "Laser Subcannon", 1540132: "Solid Defense",
  1540133: "Supportive Fire Control", 1540137: "Photon Guidance", 1540141: "Energy Amplification",
  1540142: "Armor Smasher", 1540143: "Deadly Precision", 1540147: "Multi-task FCS", 1540151: "Energy Amplification",
  1540152: "Battleship Cooperation", 1540153: "Guidance System", 1540157: "Photon Guidance",
  1540161: "Forced Invasion: Battleship", 1540162: "Enhanced Firepower", 1540163: "Battleship Coordination",
  1540167: "Kinetic Supercharge", 1540171: "Tangible Layer", 1540172: "Calculated Interception",
  1540177: "Rapid Response", 1540181: "Laser Subcannon", 1540182: "Secure Fortress",
  1540183: "Ultra-defense Protocol", 1540187: "Solidified Shield", 1540191: "Missile Followup",
  1540192: "Dominating Guidance", 1540193: "Advanced Ship Hull", 1540197: "Rallied Firepower",
  1540201: "Enhanced Firepower", 1540202: "Strategic Maneuver", 1540203: "Tangible Layer",
  1540207: "Improved Structure", 1540211: "Forced Assault", 1540212: "Collaborative Strike",
  1540213: "Interconnected Force", 1540217: "Interconnected Matrix", 1540221: "Kinetic Entanglement",
  1540222: "Row Configuration", 1540223: "Kinetic Supercharge", 1540227: "Group Ambush",
  1540231: "Enhanced Firepower", 1540232: "Phase Armor", 1540233: "Subship Combat Synchronization",
  1540241: "Main Row Firepower Deployment", 1540242: "Battleline Firepower Suppression",
  1540243: "Dreadnought Dual-Point Fire Control", 1540247: "Improved Structure", 1540251: "Heavy Firepower",
  1540252: "Kinetic Assault Module", 1540253: "Row Augmentation", 1540257: "Kinetic Synergy Cluster",
  1540261: "Offense-Defense Synchronization", 1540262: "Shield Support", 1540263: "Cyclic Recharge Algorithm",
  1540267: "Collaborative Defense", 1540271: "Battleship Laser Coordination",
  1540272: "Rear Row Resistance Penetration", 1540273: "Accuracy Conversion Algorithm", 1540277: "Photon Guidance",
  1550011: "Enhanced Firepower", 1550012: "Tangible Layer", 1550017: "Group Barrier", 1550021: "Advanced Ship Hull",
  1550022: "Guidance System", 1550027: "Force Deflection", 1550031: "Ultra-defense Protocol",
  1550032: "Calculated Interception", 1550033: "Forced Invasion: Cruiser", 1550037: "Battleship Dissection",
  1550041: "Massive Firepower", 1550042: "Overall Suppression", 1550043: "Dread Protection",
  1550047: "Warship Boost", 1550051: "Calculated Interception", 1550052: "Tangible Layer",
  1550057: "Interconnected Matrix", 1550061: "Enhanced Firepower", 1550062: "Resilient Formation",
  1550063: "Adroit Formation", 1550067: "Rallied Firepower", 1550071: "Huge Firepower",
  1550072: "Armed Augmentation", 1550073: "Defense of Convoy", 1550077: "Gunforce Dominance",
  1550081: "Tangible Layer", 1550082: "Armed Suppression", 1550083: "Battle Escalation",
  1550087: "Rallied Firepower", 1550091: "Dreadnought Synergy", 1550092: "Energy Amplification",
  1550093: "Firepower Conversion", 1550097: "Photon Guidance", 1550101: "Kinetic Entanglement",
  1550102: "Tangible Layer", 1550103: "Rear Armor Breaker", 1550107: "Rallied Firepower",
  1550111: "Ark Fire Control", 1550112: "Ultra-defense Protocol", 1550113: "Joint Defense",
  1550121: "Energy Amplification", 1550122: "Energy Track", 1550127: "Photon Guidance",
  1550131: "Enhanced Firepower", 1550132: "Capital Ship Firepower Tuning", 1550133: "Subship Fire Control Guidance",
  1550141: "Missile Followup", 1550142: "Rear Row Resistance Penetration", 1550143: "Tangible Layer",
  1550147: "Rallied Firepower", 1550151: "Synced Volley", 1550152: "Dreadnought Missile Protocol",
  1550153: "Adaptive Protection", 1550157: "All-domain Salvo", 1620011: "Enhanced Firepower", 1620012: "Damage Link",
  1620013: "Specialized Defense", 1620017: "Group Ambush", 1620021: "Energy Amplification",
  1620022: "Capacitance Tuning", 1620023: "Pursuing Strike", 1620027: "Collective Penetration",
  1620031: "Forced Assault", 1620032: "Comprehensive Defense", 1620033: "Guerrilla Synchronization",
  1620037: "Collaborative Defense", 1630011: "Enhanced Firepower", 1630012: "Cruiser Damage Matrix",
  1630013: "Supportive Fire Control", 1630017: "Rallied Firepower", 1630021: "Shield Vanguard",
  1630022: "Ultra-defense Protocol", 1630023: "Battle Escalation", 1630027: "Improved Structure",
  1630031: "Missile Followup", 1630032: "Guidance System", 1630033: "Targeted Impulse", 1630037: "Group Ambush",
  2502021: "Supreme Structure", 2502022: "Supreme Structure", 2502023: "Supreme Structure",
  2502024: "Supreme Structure", 2503271: "Power Consolidation", 2503272: "Power Consolidation",
  2503273: "Power Consolidation", 2503274: "Power Consolidation", 2503341: "Shield Power Supply",
  2503342: "Shield Power Supply", 2503343: "Shield Power Supply", 2504061: "Power Consolidation",
  2504071: "Supreme Structure", 3512031: "Penetrating Strike", 3523041: "Battle Rending",
  3523241: "Shield Break Energy Focus", 3523242: "Shield Break Energy Focus", 3523243: "Shield Break Energy Focus",
  3523244: "Barrier Resonance", 3523245: "Barrier Resonance", 3523246: "Barrier Resonance",
  14100119: "Enhanced Firepower", 14100219: "Advanced Ship Hull", 14100319: "Synced Volley",
  14100419: "Missile Followup", 14100429: "Targeted Impulse", 14200119: "Enhanced Firepower",
  14200219: "Advanced Ship Hull", 14200319: "Advanced Ship Hull", 14200419: "Advanced Ship Hull",
  14200519: "Kinetic Entanglement", 14200529: "Guidance System", 14300119: "Enhanced Firepower",
  14300219: "Advanced Ship Hull", 14300319: "Tripled Firepower", 14300419: "Advanced Ship Hull",
  14300519: "Synced Volley", 14300619: "Enhanced Firepower", 14300629: "Calculated Interception",
  14400119: "Enhanced Firepower", 14400219: "Advanced Ship Hull", 14400319: "Enhanced Firepower",
  14400329: "Self-adaptive Shield", 14500119: "Enhanced Firepower", 14500219: "Advanced Ship Hull",
  14500319: "Energy Amplification", 14500329: "Advanced Ship Hull", 15100119: "Enhanced Firepower",
  15100129: "Calculated Interception", 15100219: "Advanced Ship Hull", 15100229: "Guidance System",
  15100319: "Enhanced Firepower", 15100329: "Safety Sanctuary", 15100419: "Enhanced Firepower",
  15100429: "Weakness Assault", 15100519: "Enhanced Firepower", 15100529: "Weakness Assault",
  15100619: "Destroyer Resonance", 15100629: "Safety Sanctuary", 15200119: "Enhanced Firepower",
  15200129: "Calculated Interception", 15200219: "Advanced Ship Hull", 15200229: "Guidance System",
  15200319: "Laser Subcannon", 15200329: "Neutron Ray", 15200349: "Laser Subcannon", 15200419: "Enhanced Firepower",
  15200429: "Advanced Ship Hull", 15200519: "Missile Subcannon", 15200529: "Interference Overdrive",
  15200619: "Advanced Ship Hull", 15200629: "Guidance System", 15200719: "Kinetic Subcannon",
  15200729: "Smart Fire Control", 15200819: "Energy Amplification", 15200829: "Advanced Ship Hull",
  15200919: "Missile Followup", 15200929: "Guided Penetration", 15201019: "Tangible Layer",
  15201029: "Comprehensive Defense", 15201119: "Kinetic Entanglement", 15201129: "Advanced Ship Hull",
  15201219: "Kinetic Subcannon", 15201229: "Kinetic Entanglement", 15201319: "Missile Followup",
  15201329: "Calculated Interception", 15300119: "Enhanced Firepower", 15300129: "Tangible Layer",
  15300219: "Advanced Ship Hull", 15300229: "Guidance System", 15300319: "Solidified Shield",
  15300329: "Calculated Interception", 15300419: "Enhanced Firepower", 15300429: "Armor Render",
  15300519: "Synced Volley", 15300579: "Speeding Strike", 15300619: "Directed Attack",
  15300629: "System Coordination", 15300719: "Moderate Firepower", 15300779: "Pivot Forcefield",
  15300819: "Enhanced Firepower", 15300879: "Multi-task FCS", 15300919: "Advanced Ship Hull",
  15300929: "Calculated Interception", 15301019: "Energy Amplification", 15301029: "Laser Array",
  15301119: "Kinetic Subcannon", 15301129: "Moderate Firepower", 15301219: "Ultra-defense Protocol",
  15301229: "Self-adaptive Shield", 15301319: "Agile Main Row", 15301329: "Evasion Algorithm",
  15301419: "Energy Amplification", 15301429: "Impaling Force", 15301519: "Extensive Penetration",
  15301529: "Cruiser Defense Tactic", 15301619: "Bidirection Restraint", 15301629: "System Coordination",
  15301719: "Comprehensive Protection Tactics", 15301729: "Dreadnought Calibration Algorithm",
  15301819: "Kinetic Subcannon", 15301829: "Huge Firepower", 15400119: "Enhanced Firepower",
  15400129: "Tangible Layer", 15400219: "Advanced Ship Hull", 15400229: "Guidance System",
  15400319: "Tangible Layer", 15400329: "Calculated Interception", 15400419: "Missile Followup",
  15400429: "Tangible Layer", 15400519: "Kinetic Entanglement", 15400529: "Ultra-defense Protocol",
  15400619: "Huge Firepower", 15400629: "Advanced Ship Hull", 15400719: "Energy Amplification",
  15400729: "Weakness Assault", 15400819: "Enhanced Firepower", 15400829: "Damage Focus",
  15400919: "Energy Amplification", 15400929: "Reflective Armor", 15401019: "Kinetic Entanglement",
  15401029: "Precise Trajectory", 15401119: "Defense Alignment", 15401129: "Resistance Alignment",
  15401219: "Missile Subcannon", 15401229: "Heavy Fleet", 15401279: "Guidance Acceleration",
  15401319: "Laser Subcannon", 15401329: "Solid Defense", 15401419: "Energy Amplification",
  15401479: "Multi-task FCS", 15401519: "Energy Amplification", 15401529: "Energy Amplification",
  15401611: "Battleship Consolidation", 15401612: "Battleship Consolidation",
  15401619: "Forced Invasion: Battleship", 15401629: "Enhanced Firepower", 15401719: "Tangible Layer",
  15401729: "Calculated Interception", 15401819: "Laser Subcannon", 15401829: "Secure Fortress",
  15401919: "Missile Followup", 15401929: "Dominating Guidance", 15402019: "Enhanced Firepower",
  15402029: "Strategic Maneuver", 15402119: "Forced Assault", 15402129: "Collaborative Strike",
  15402219: "Kinetic Entanglement", 15402221: "Row Configuration", 15402222: "Row Configuration",
  15402229: "Row Configuration", 15402319: "Enhanced Firepower", 15402329: "Phase Armor",
  15402419: "Main Row Firepower Deployment", 15402429: "Battleline Firepower Suppression",
  15402519: "Heavy Firepower", 15402529: "Kinetic Assault Module", 15402579: "Kinetic Synergy Cluster",
  15402619: "Offense-Defense Synchronization", 15402629: "Shield Support", 15402719: "Battleship Laser Coordination",
  15402729: "Rear Row Resistance Penetration", 15500119: "Enhanced Firepower", 15500129: "Tangible Layer",
  15500219: "Advanced Ship Hull", 15500229: "Guidance System", 15500319: "Ultra-defense Protocol",
  15500329: "Calculated Interception", 15500419: "Massive Firepower", 15500429: "Overall Suppression",
  15500519: "Calculated Interception", 15500529: "Tangible Layer", 15500619: "Enhanced Firepower",
  15500621: "Resilient Formation", 15500622: "Resilient Formation", 15500629: "Resilient Formation",
  15500631: "Adroit Formation", 15500632: "Adroit Formation", 15500719: "Huge Firepower",
  15500779: "Gunforce Dominance", 15500819: "Tangible Layer", 15500829: "Armed Suppression",
  15500919: "Dreadnought Synergy", 15500929: "Energy Amplification", 15501019: "Kinetic Entanglement",
  15501029: "Tangible Layer", 15501119: "Ark Fire Control", 15501129: "Ultra-defense Protocol",
  15501219: "Energy Amplification", 15501229: "Energy Track", 15501319: "Enhanced Firepower",
  15501329: "Capital Ship Firepower Tuning", 15501419: "Missile Followup",
  15501429: "Rear Row Resistance Penetration", 15501519: "Synced Volley", 15501529: "Dreadnought Missile Protocol",
  15501579: "All-domain Salvo", 16200119: "Enhanced Firepower", 16200129: "Battleship Cohort",
  16200219: "Energy Amplification", 16200229: "Capacitance Tuning", 16200319: "Forced Assault",
  16200329: "Comprehensive Defense", 16300119: "Enhanced Firepower", 16300129: "Cruiser Damage Matrix",
  16300219: "Shield Vanguard", 16300229: "Ultra-defense Protocol", 16300319: "Missile Followup",
  16300329: "Guidance System", 154016119: "Battleship Consolidation", 154016129: "Battleship Consolidation",
  154022291: "Row Configuration", 154022292: "Row Configuration", 155006291: "Resilient Formation",
  155006292: "Resilient Formation",
};

const ITEM_NAMES = {
  5: "Dark Matter", 9: "{d0} Alloys", 10: "{d0} Alloys", 11: "{d0} Alloys", 13: "{d0} Crystals", 14: "{d0} Crystals",
  15: "{d0} Crystals", 17: "{t0} Common Speed Up", 18: "{t0} Common Speed Up", 19: "{t0} Common Speed Up",
  20: "{t0} Common Speed Up", 21: "{t0} Common Speed Up", 22: "{t0} Common Speed Up", 23: "{t0} Common Speed Up",
  24: "{t0} Common Speed Up", 25: "{t0} Common Speed Up", 26: "{p0}% Fleet Acceleration",
  27: "{p0}% Fleet Acceleration", 28: "{p0}% Fleet Acceleration", 29: "{d0} Station Jump Charge",
  30: "{d0} Station Jump Charge", 31: "{d0} Station Jump Charge", 32: "{d0} Station Jump Charge",
  35: "{d0} Admiral EXP", 37: "{d0} Admiral EXP", 39: "{d0} Admiral EXP", 40: "{d0} Admiral EXP",
  41: "{t0} Quantum Shield", 42: "{t0} Quantum Shield", 43: "{t0} Quantum Shield", 48: "Collection Speed Increase",
  49: "Collection Speed Increase", 52: "Alliance Construction Speed Increase",
  53: "Alliance Construction Speed Increase", 54: "Research Speed Increase", 55: "Research Speed Increase",
  60: "Station Jump Charge Recovery Speed Increase", 61: "Station Jump Charge Recovery Speed Increase",
  62: "Jump Supercharge Increase", 63: "Jump Supercharge Increase", 67: "Jump Cooldown Speed Increase",
  68: "{t0} Defense Shield", 69: "Wormhole Generator", 70: "ID Change Code", 160: "{t0} Research Speed Up",
  161: "{t0} Research Speed Up", 162: "{t0} Research Speed Up", 163: "{t0} Research Speed Up",
  164: "{t0} Research Speed Up", 165: "{t0} Research Speed Up", 166: "{t0} Research Speed Up",
  167: "{t0} Research Speed Up", 168: "{t0} Research Speed Up", 192: "{t0} Component Speed Up",
  193: "{t0} Component Speed Up", 194: "{t0} Component Speed Up", 195: "{t0} Component Speed Up",
  196: "{t0} Component Speed Up", 197: "{t0} Component Speed Up", 198: "{t0} Component Speed Up",
  199: "{t0} Component Speed Up", 200: "{t0} Component Speed Up", 291: "Elena Skodova Memory Expansion Pack",
  292: "Morpheus Fishburne Memory Expansion Pack", 293: "Mary Shelley Memory Expansion Pack",
  294: "Nicolas Sergeyev Memory Expansion Pack", 295: "Sophia Ednak Memory Expansion Pack",
  296: "Jonathan Power Memory Expansion Pack", 297: "Sho Wu Memory Expansion Pack",
  298: "Philip Kindred Memory Expansion Pack", 299: "Jane Memory Expansion Pack",
  300: "Ivan Krupski Memory Expansion Pack", 301: "Nerve Implant", 304: "Radar Energy", 308: "Nerve Extractor",
  309: "Hyperspace Beacon", 310: "Frigate Black Market Nameplate", 311: "Hypercube Fiber", 312: "Cube Fiber",
  313: "Hyperfluid Layer", 314: "Fluid Layer", 315: "Formatted Circuit", 316: "Destroyer Black Market Nameplate",
  317: "Cruiser Black Market Nameplate", 318: "Battleship Black Market Nameplate",
  319: "Dreadnought Black Market Nameplate", 401: "Frigate Battle Chip", 402: "Destroyer Battle Chip",
  403: "Cruiser Battle Chip", 404: "Battleship Battle Chip", 405: "Dreadnought Battle Chip",
  406: "Frigate Battle Computer", 407: "Destroyer Battle Computer", 408: "Cruiser Battle Computer",
  409: "Battleship Battle Computer", 410: "Dreadnought Battle Computer", 411: "Neuron Battle System",
  412: "Neuron Battle System", 413: "Neuron Battle System", 414: "Neuron Battle System", 415: "Neuron Battle System",
  416: "Neuron Battle System", 417: "Neuron Battle System", 418: "Neuron Battle System", 419: "Neuron Battle System",
  420: "Neuron Battle System", 421: "Neuron Battle System", 431: "Demeter Battle Computer",
  432: "Puck Battle Computer", 433: "Caelum Battle Computer", 434: "Ophion Battle Computer",
  435: "Nebula Battle Computer", 436: "Musca Borealis Battle Computer", 437: "Tigris Battle Computer",
  438: "Sceptrum Battle Computer", 439: "Lura Battle Computer", 440: "Honor Battle Computer",
  441: "Mechanical Battle Computer", 442: "Hunter Battle Computer", 443: "Max Battle Computer",
  444: "Argo Battle Computer", 445: "Pyxis Battle Computer", 446: "Ctoggha Battle Chip", 447: "Byagoona Battle Chip",
  448: "Chthonians Battle Chip", 449: "Dogoda Battle Chip", 450: "Posvist Battle Chip", 451: "Vida Battle Chip",
  452: "Lam Battle Chip", 453: "Dygra Battle Chip", 454: "Kaunuzoth Battle Chip", 455: "Krang Battle Chip",
  456: "Leshy Battle Chip", 457: "Koliada Battle Chip", 458: "Kthaw'keth Battle Chip", 459: "Inpesca Battle Chip",
  460: "Gloon Battle Chip", 461: "Fused Gamma Core", 462: "{t0} Optimized Mineral Smelter",
  466: "Athena Battle Computer", 467: "Ares Battle Computer", 468: "{t0} Optimized Mineral Smelter",
  469: "{t0} Optimized Mineral Smelter", 470: "Firework", 471: "Gikka Black Market Nameplate",
  472: "{t0} Quantum Shield", 473: "Hyper Capsule -10", 474: "Undead Zeus Battle Computer",
  477: "Ares Battle Computer", 478: "Troy Battle Computer", 479: "Mycenae Battle Computer",
  480: "Geryon Black Market Nameplate", 481: "Cacus Black Market Nameplate", 482: "Stray Shard",
  483: "Hyper Capsule (1000)", 484: "Enceladus Black Market Nameplate", 485: "Antaeus Black Market Nameplate",
  486: "Dzta'madr Battle Computer", 487: "Antu'valu Battle Computer", 488: "Shadow Nox Battle Computer",
  489: "Cursed Artifact of Spirits", 490: "Theia Black Market Nameplate", 491: "Talos Black Market Nameplate",
  492: "Merodach Black Market Nameplate", 493: "Ararat Black Market Nameplate", 494: "Fury Zelos Battle Computer",
  495: "Agony Hecate Battle Computer", 496: "Kadath Battle Computer", 497: "Labarum Battle Computer",
  498: "Gloomy Thalia Battle Computer", 499: "Breakthrough Energy", 500: "Breakthrough Mass",
  501: "Pacificator Battle Computer", 502: "Promotion Trainer", 503: "Planetary Probe",
  504: "Commanding Configurator", 505: "Molten Alloy-Engine", 506: "Molten Alloy-Weapon", 507: "Molten Alloy-Armor",
  508: "Molten Alloy-Unit", 509: "Treasure Coupon", 510: "Enlil Black Market Nameplate", 511: "Molten Alloy-Common",
  512: "Impulse Sensor", 513: "Pure Lily", 514: "Holo Easter Egg", 515: "Perception Driver",
  516: "Spectral Aether Battle Computer", 517: "Desolate Nesoi Battle Computer", 518: "Hyperspace Sensor",
  519: "Minerva Black Market Nameplate", 520: "Emergency Repair Core", 521: "{t0} Defensive Mobilization",
  522: "{t0} Garrison Fire Control I", 523: "{t0} Garrison Defense I", 524: "{t0} Collateral Attack I",
  525: "{t0} Collateral Defense I", 526: "Ares Black Market Nameplate", 527: "Anniversary Candle",
  528: "Luminous Balloon", 529: "Enigmatic UFO", 530: "Capsule Toy", 531: "Starry Coupon",
  532: "Special Frigate Black Market Nameplate", 533: "Special Destroyer Black Market Nameplate",
  534: "Special Cruiser Black Market Nameplate", 535: "Special Battleship Black Market Nameplate",
  536: "Special Dreadnought Black Market Nameplate", 537: "Antlia Bio-Computer", 538: "Ursa Minor Bio-Computer",
  539: "Equuleus Bio-Computer", 540: "Nubes Major Bio-Computer", 541: "Hercules Bio-Computer",
  542: "Noctua Bio-Chip", 543: "Delphinus Bio-Chip", 544: "Lacerta Bio-Chip", 545: "Ursa Major Bio-Chip",
  546: "Scorpius Bio-Chip", 547: "Constellation Bio-Computer", 548: "Enterprise Bio-Computer",
  549: "Kadath Bio-Computer", 550: "Ann Dickinson Memory Expansion Pack", 551: "Frigate Bio-Chip",
  552: "Destroyer Bio-Chip", 553: "Cruiser Bio-Chip", 554: "Battleship Bio-Chip", 555: "Dreadnought Bio-Chip",
  556: "Frigate Bio-Computer", 557: "Destroyer Bio-Computer", 558: "Cruiser Bio-Computer",
  559: "Battleship Bio-Computer", 560: "Dreadnought Bio-Computer", 561: "Scarlet Crystal", 562: "Coconut",
  563: "Bright Surfboard", 564: "Anansi Bio-Computer", 565: "Nero Bio-Computer", 566: "Augustus Bio-Computer",
  567: "Cepheus Bio-Computer", 568: "{t0} Quantum Shield", 569: "{t0} Quantum Shield",
  570: "Star Patroller Bio-Computer", 571: "Discount Certificate 80% Off", 572: "Discount Certificate 70% Off",
  573: "Discount Certificate 50% Off", 574: "Discount Certificate 30% Off", 575: "Discount Certificate 20% Off",
  576: "Mutilation Unit", 577: "Omni-orb", 578: "Memory Expansion Pack for Charles Willis",
  579: "Sleigh of Joy Bio-Computer", 580: "{t0} Quantum Shield", 581: "Crystal Snowflake", 582: "Republic Coupon",
  583: "{t0} Garrison Defense II", 584: "Navigation Key-card", 585: "Festival Frigate Black Market Nameplate",
  586: "Festival Destroyer Black Market Nameplate", 587: "Festival Cruiser Black Market Nameplate",
  588: "Festival Battleship Black Market Nameplate", 589: "Festival Dreadnought Black Market Nameplate",
  590: "{t0} Garrison Fire Control II", 591: "{t0} Collateral Attack II", 592: "{t0} Collateral Defense II",
  593: "Kalak Memory Expansion Pack", 594: "Ner Black Market Nameplate", 595: "Xin Black Market Nameplate",
  596: "Ner Battle Computer", 597: "Xin Battle Computer", 598: "Golden Candelabrum",
  602: "United Research Acceleration", 603: "Production Line Cooperation", 604: "United Product Optimization",
  605: "United Order Expansion", 606: "Backup Energy", 607: "Sek Bio-Computer", 608: "Twinkling Chocolate",
  609: "CosmoTycoon Bead", 610: "Republic Coin", 611: "Coterminal Obelisk", 612: "Yz Battle Computer",
  613: "Grim Eclipse Battle Computer", 614: "Charmed Starfish", 615: "Sunny Lottery", 616: "Challenge Trophy",
  617: "Hell's Veil Wager Ticket", 618: "100% Fleet Hyper Acceleration", 619: "200% Fleet Hyper Acceleration",
  620: "Natural Flour", 621: "Compound Oil", 622: "Quantum Stuffing", 623: "Crescent Battle Computer",
  624: "Moon Chaser Bio-Computer", 625: "Moon Emblem", 626: "Amplification Cell", 627: "Elevation Cell",
  628: "Energy Crystal", 629: "Apocalypse Token", 630: "Melinoe Bio-Computer", 631: "Entropy Key",
  632: "Pumpkin Candy", 633: "Titanium Alloy", 634: "Fiery Cavalier-Dzta'madr", 635: "Inferno Attaché-Aether",
  636: "Meteorite Contract-Labarum", 637: "Snowflake Token", 638: "Satellite of Fortune", 639: "{t0} Quantum Shield",
  640: "Elevated Sunrise 01-Zeus", 641: "Wrath of Colossus-Kadath", 642: "Blinding Crown-Constellation",
  643: "Imperator-Augustus", 644: "Neon Gravity-Xin", 645: "Neon Gravity-Yz", 646: "Fiery Cavalier-Antu'valu",
  647: "Elevated Sunrise 01-Nesoi", 648: "Elevated Sunrise 01-Zelos", 649: "Elevated Sunrise 01-Hecate",
  650: "Elevated Sunrise 01-Aether", 651: "Blinding Crown-Enterprise", 652: "Radiance Vanguard-Nox",
  653: "Wrath of Colossus-Anansi", 654: "Imperator-Nero", 655: "Neon Gravity-Ner", 656: "Neon Gravity-Sek",
  657: "Crimson Reconstruction-Troy", 658: "Crimson Reconstruction-Mycenae", 659: "Nova Discount Coupon I",
  660: "Nova Discount Coupon II", 661: "Nova Discount Coupon III", 662: "Flame Peak Battle Computer",
  663: "Wing of Aurora Bio-Computer", 664: "Serena Memory Expansion Pack", 665: "Kalak Memory Expansion Pack",
  666: "Seal of Wish", 667: "Pendant of Jubilation", 668: "Ticket of Bliss", 669: "Ticket of Fortune",
  670: "Ticket of Luck", 671: "{t0} Quantum Shield", 672: "Quantum Counpon", 673: "Silk Cloud of Fortune-Athena",
  674: "Silk Cloud of Fortune-Ares", 675: "Energy Rocket", 678: "Polycord Mesh", 679: "Verdant Sprig",
  680: "Volt Hacker - Sleigh of Joy", 681: "Reorganization Module", 682: "Anniversary Coin",
  683: "Key of Cooperation", 684: "Key of Unification", 685: "Key of Solidarity", 686: "Vexora Bio-computer",
  687: "Frigate Singularity Computer", 688: "Destroyer Singularity Computer", 689: "Cruiser Singularity Computer",
  690: "Battleship Singularity Computer", 691: "Dreadnought Singularity Computer",
  692: "Wolverine Singularity Computer", 693: "Hellhound Singularity Computer",
  694: "Dark Raven Singularity Computer", 695: "Provoker Singularity Computer", 696: "Twilight Singularity Computer",
  697: "Gotina Singularity Computer", 698: "Enia Singularity Computer", 699: "Infinity Singularity Computer",
  700: "Eternal Night Singularity Computer", 701: "Primordial Relics", 702: "Crimson Ranger - Star Patroller",
  703: "Crimson Ranger - Pacificator", 704: "Ultimate Warzone Challenge Card", 705: "Omni-lens",
  706: "80% Off Limited Time Voucher", 707: "50% Off Limited Time Voucher", 708: "20% Off Limited Time Voucher",
  709: "Heimdall Battle Computer", 710: "Ionia Singularity Computer", 711: "Song of Frost Singularity Computer",
  713: "Zephy Serra Memory Expansion Pack", 714: "Ragna RA-S10 Memory Expansion Pack",
  715: "Gilded Oath - Song of Frost", 716: "Lethe Singularity Battle Computer",
  717: "Apogee Singularity Battle Computer", 718: "Starbreaker Singularity Battle Computer",
  719: "Demiurge Singularity Battle Computer", 720: "Crimson Thunder Bio-Computer", 721: "100% Titan Acceleration",
  722: "200% Titan Acceleration", 723: "Standard Wafer Calibrator", 724: "Rare Wafer Calibrator", 725: "Wafer Alloy",
  726: "Starcore Energy Coin", 727: "Glory Guard-Heimdall", 728: "Commerce Permit", 729: "Lucky Star Ticket",
  730: "Reorganization Module", 731: "Anniversary Coin", 732: "Key of Cooperation", 733: "Key of Unification",
  734: "Key of Solidarity", 735: "Simulation Dispatch Ticket", 736: "Valakern Bio-Computer",
  737: "Orokun Singularity Computer", 738: "Morvik Bio-Computer", 739: "Bright Moon Singularity Computer",
  740: "Umbral Tide Singularity Computer", 741: "Carrot", 1002: "Dola Black Market Nameplate",
  3001: "Primary Welfare", 3002: "Advanced Welfare", 3003: "Medium Welfare", 3004: "Elite Welfare",
  3005: "Luxury Welfare", 3006: "Exclusive Welfare", 3007: "Ultimate Welfare", 3009: "Liberator Crate",
  3010: "Space Knight Crate", 3011: "Universal Fortress Crate", 3012: "Mechanical Enlightment Crate",
  3013: "L Component Supreme Crate", 3014: "M Component Supreme Crate", 3015: "S Component Supreme Crate",
  3016: "L Component Excellent Crate", 3017: "M Component Excellent Crate", 3018: "S Component Excellent Crate",
  3019: "Republican Crate of Excellence I", 3020: "Republican Crate of Excellence II",
  3021: "Republican Crate of Excellence III", 3022: "Black Market Nameplate Crate", 3023: "Enhance Material Crate",
  3024: "1000 Fluid Layer Crate", 3025: "1000 Cube Fiber Crate", 3026: "1000 Maintenance Robots Crate",
  3027: "100 Hyperfluid Layer Crate", 3028: "100 Hypercube Fiber Crate", 3029: "Faction Crate I",
  3030: "Faction Crate II", 3031: "Faction Crate III", 3032: "Faction Crate IV", 3033: "Faction Crate V",
  3034: "Legendary Armor Crate", 3035: "Legendary Component Crate", 3036: "500 Fluid Layer Crate",
  3037: "500 Cube Fiber Crate", 3038: "200 Fluid Layer Crate", 3039: "200 Cube Fiber Crate",
  3040: "Legendary Hull Fragment Crate I", 3041: "Legendary Hull Fragment Crate II",
  3042: "Legendary Component Fragment Crate I", 3043: "Legendary Hull Fragment Crate III",
  3044: "200 Maintenance Robots Crate", 3045: "500 Maintenance Robots Crate", 3046: "Republic Crate",
  3047: "Legendary Weapon Crate", 3048: "Admiral Skill Crate I", 3049: "Cruiser Battle Computer Crate",
  3050: "Enhance Material Crate", 3051: "Battleship Nameplate Crate", 3052: "Feast Crate",
  3053: "Alliance Wage Crate I", 3054: "Alliance Wage Crate II", 3055: "Alliance Wage Crate III",
  3056: "Alliance Wage Crate IV", 3057: "Active Crate I", 3058: "Active Crate II", 3059: "Active Crate III",
  3060: "Active Crate IV", 3061: "Active Crate V", 3062: "Material Crate", 3063: "Weapon Crate",
  3064: "Admiral Skill Crate II", 3065: "Black Market Nameplate Crate I", 3066: "Black Market Nameplate Crate II",
  3067: "Black Market Nameplate Crate III", 3068: "Black Market Nameplate Crate IV",
  3069: "Legendary Weapon Crate L", 3070: "Legendary Component Crate M", 3071: "Legendary Component Crate L",
  3072: "Legendary Ship Hull Fragment Crate IV", 3073: "Cruiser Battle Computer Crate",
  3074: "Advanced Component Crate", 3075: "Legendary Weapon Crate", 3076: "Black Market Nameplate Crate IV",
  3077: "Cruiser Battle Computer Crate", 3078: "Battleship Battle Computer Crate", 3079: "M Component Supreme Crate",
  3080: "200 Hyperfluid Layer Crate", 3081: "200 Hypercube Fiber Crate", 3082: "Admiral Skill Crate III",
  3083: "Rare Legendary Weapon Crate (L)", 3084: "Rare Legendary Weapon Crate (M)",
  3085: "Legendary Weapon Crate (L)", 3086: "Legendary Weapon Crate (M)", 3087: "Rare Legendary Component Crate (L)",
  3088: "Legendary Component Crate (L)", 3089: "Legendary Component Crate (M)",
  3090: "Legendary Component Crate (S)", 3091: "Legendary Armor Crate (L)", 3092: "Legendary Armor Crate (M)",
  3093: "Excellent Supply Crate", 3094: "Legendary Hull Fragment Crate", 3095: "Legendary Fragment Crate",
  3096: "Exquisite Component Crate", 3097: "Exquisite Component Crate",
  3098: "Legendary Component Fragment Crate II", 3099: "Divine Legendary Weapon Crate (L)",
  3100: "Divine Legendary Weapon Crate (M)", 3101: "Divine Legendary Weapon Crate (S)",
  3102: "Divine Legendary Unit Crate (L)", 3103: "Divine Legendary Unit Crate (M)",
  3104: "Divine Legendary Unit Crate (S)", 3105: "Divine Legendary Armor Crate (L)",
  3106: "Divine Legendary Armor Crate (M)", 3107: "Divine Legendary Armor Crate (S)", 3108: "Universe Jackpot Pack",
  3109: "Legendary Armor Crate (S)", 3110: "Extraordinary Weapon Crate (M)", 3111: "Extraordinary Weapon Crate (S)",
  3112: "Divine Weapon Crate (M)", 3113: "Divine Weapon Crate (S)", 3114: "Legendary Weapon Crate (M)",
  3115: "Legendary Weapon Crate (S)", 3116: "Republic Crate I", 3117: "Republic Crate II",
  3118: "Destroyer Battle Computer Crate", 3119: "Legendary Ship Hull Fragment Crate V",
  3120: "Extraordinary Weapon Crate (M)", 3121: "Extraordinary Weapon Crate (S)", 3122: "Divine Weapon Crate (M)",
  3123: "Divine Weapon Crate (S)", 3124: "Legendary Weapon Crate (M)", 3125: "Legendary Weapon Crate (S)",
  3126: "Legendary Weapon Crate (L)", 3127: "Legendary Cruiser Crate", 3128: "Legendary Destroyer Crate",
  3129: "Divine Weapon Crate (L)", 3130: "Admiral Skill Crate IV", 3131: "Friendly Crate",
  3132: "10,000 Response Units", 3133: "10,000 Analysis Units", 3134: "1000 Hyperfluid Layer Crate",
  3135: "Title Selection Crate", 3136: "Legendary Hull Fragment Crate", 3137: "Delux Festival Box",
  3138: "Legendary Battleship Fragments Crate", 3139: "Legendary Cruiser Fragments Crate",
  3140: "Christmas Weapon Selection Crate", 3141: "Christmas Weapon Selection Crate",
  3142: "Christmas Weapon Selection Crate", 3143: "Delux Festival Box",
  3144: "Festival Celebration Weapon Selection Crate", 3145: "Festival Celebration Weapon Selection Crate",
  3146: "Festival Celebration Weapon Selection Crate", 3147: "Scavenger Overlord Wreckage Reward",
  3148: "Scavenger Overlord Wreckage Reward", 3149: "Scavenger Overlord Wreckage Reward",
  3150: "Scavenger Overlord Wreckage Reward", 3151: "Scavenger Overlord Wreckage Reward",
  3152: "Scavenger Overlord Wreckage Reward", 3153: "Scavenger Overlord Wreckage Reward",
  3154: "Legendary Ship Selection Crate", 3155: "Matrix Legendary Battleship Fragments Crate",
  3158: "Legendary Ship Hull Fragment Crate VI", 3159: "Welfare Supply Crate",
  3160: "Legendary Cruiser Fragments Crate", 3161: "Legendary Battleship Fragments Crate",
  3162: "Legendary Dreadnought Ship Fragment Crate", 3163: "Legendary Cruiser Fragments Crate",
  3164: "Legendary Battleship Fragments Crate", 3165: "Legendary Dreadnought Ship Fragment Crate",
  3166: "Title Selection Crate", 3167: "Apocalypse Weapon Selection Crate II",
  3168: "Apocalypse Weapon Selection Crate III", 3169: "Apocalypse Weapon Selection Crate IV",
  3170: "Apocalypse Weapon Selection Crate V", 4001: "{t0} Stealth Dome", 4002: "{t0} Point Defense Unit",
  4003: "{t0} Stealth Scanner", 4004: "Jump Beacon", 4005: "Lv.1 Immobilization Trap", 4006: "Lv.1 Armed Outpost",
  4007: "Lv.1 Power Surge Outpost", 4008: "{t0} Deep Stealth Dome", 4009: "{t0} Deep Stealth Dome",
  4010: "{t0} Plane Defense Unit", 4011: "{t0} Plane Defense Unit", 4012: "{t0} Expanded Stealth Scanner",
  4013: "{t0} Expanded Stealth Scanner", 4014: "Lv.2 Immobilization Trap", 4015: "Lv.3 Immobilization Trap",
  4016: "Lv.2 Armed Outpost", 4017: "Lv.3 Armed Outpost", 4018: "Lv.2 Power Surge Outpost",
  4019: "Lv.3 Power Surge Outpost", 4020: "Lv.1 Hullbreaker Outpost", 4021: "Lv.2 Hullbreaker Outpost",
  4022: "Lv.3 Hullbreaker Outpost", 4023: "Power Surge Outpost", 4024: "Hullbreaker Outpost",
  4025: "Faction Crate VI", 4026: "Faction Crate VII", 4027: "{t0} Collateral Attack I",
  4028: "{t0} Collateral Defense I", 4029: "Quick Response Outpost", 4030: "Quick Response Outpost III",
  4031: "Quick Response Outpost II", 4032: "Quick Action Outpost II", 4033: "Quick Action Outpost I",
  4034: "Hyper Jump Beacon", 4035: "Quick Response Outpost IV", 4036: "Quick Response Outpost V",
  4037: "Quick Action Outpost III", 4038: "Quick Action Outpost IV", 4039: "Quick Action Outpost V",
  4040: "Lv.4 Armed Outpost", 4041: "Lv.5 Armed Outpost", 4042: "Lv.6 Armed Outpost", 4043: "Lv.7 Armed Outpost",
  4044: "Lv.8 Armed Outpost", 4045: "Lv.2 Power Surge Outpost", 4046: "Lv.2 Hullbreaker Outpost",
  10001: "Nerve Implant Slot", 10002: "Order PCBA", 10004: "Wager Ticket", 10005: "Grinning Candy",
  10006: "Skull Coin", 10007: "Jingle Bells", 10008: "Candy Cane", 10009: "Lucky Carrot", 10010: "Premium Turkey",
  10011: "New Year Lantern", 10012: "Holographic Rose", 10013: "Loving Chocolate", 20001: "Goliath Nameplate",
  20002: "United Force", 20003: "Improved Structure", 20004: "Alpha Defense Protocol", 20005: "Synced Volley",
  20006: "Group Ambush", 20007: "Rapid Response", 20008: "Effective Collecting", 20009: "Navigation",
  20010: "Mega-engine", 20011: "Quickened Cooldown", 20012: "Power: Dreadnought", 20013: "Power: Battleship",
  20014: "Power: Cruiser", 20015: "Power: Destroyer", 20016: "Power: Frigate", 20017: "Advanced Ship Hull",
  30001: "Plane Black Market Nameplate", 40002: "United Force", 40003: "Improved Structure",
  40004: "Alpha Defense Protocol", 40005: "Group Ambush", 40006: "Rapid Response", 40007: "Effective Collecting",
  40008: "Improved Fire Control", 40009: "Upgraded Ship Hull", 40010: "Augmented Defense", 40011: "Nano Repair",
};

const BUILDING_TYPE_NAMES = {
  1: "Space Station", 2: "Factory", 4: "Research Lab", 5: "Ship Center", 6: "Defense Terminal",
  7: "Ore Storage Station", 8: "Smelter", 9: "Radar Station", 10: "Defense Terminal", 11: "Defense Terminal", 12: "Combat Lab",
};

const buildingNameById = (id) => {
  const n = Number(id);
  if (n >= 101 && n <= 160) return "Space Station";
  if (n >= 201 && n <= 260) return "Factory";
  if (n >= 401 && n <= 460) return "Research Lab";
  if (n >= 501 && n <= 560) return "Ship Center";
  if (n >= 601 && n <= 660) return "Defense Terminal";
  if (n >= 701 && n <= 760) return "Ore Storage Station";
  if (n >= 801 && n <= 860) return "Smelter";
  if (n >= 901 && n <= 960) return "Radar Station";
  if (n >= 1001 && n <= 1060) return "Defense Terminal";
  if (n >= 1101 && n <= 1160) return "Defense Terminal";
  if (n >= 1201 && n <= 1260) return "Combat Lab";
  return null;
};

const OFFICER_NAMES = {
  10001: "Elena Skodova", 10002: "Morpheus Fishburne", 10003: "Mary Shelley", 10004: "Nicolas Sergeyev",
  10005: "Sophia Ednak", 10006: "Jonathan Power", 10007: "Sho Wu", 10008: "Philip Kindred", 10009: "Jane",
  10010: "Ivan Krupski", 10011: "Ann Dickinson", 10012: "Charles Willis", 10013: "Kalak", 10014: "Serena",
  10015: "Zephy Serra", 10016: "Ragna RA-S10", 10017: "Ragna RA-S10",
};

const TITLE_NAMES = {
  104: "Top Scientist", 105: "Miner", 111: "Strategist", 114: "Alliance Patriot", 115: "Sector Patriarch",
  116: "Galaxy Commander", 117: "Balance Founder", 118: "Top Commander", 119: "Galactic Explorer",
  120: "Defense Master", 121: "Nether Navigator", 122: "Nether Watcher", 123: "Nether Purifier",
  201: "Warrior of Heaven's Veil", 202: "Republican Foregoer", 203: "Dawn Explorer", 204: "Hand of the Republic",
  205: "Triumphal Lion", 206: "Eternal Dynasty", 207: "Defender of the Stars", 208: "Unbreakable Guardian",
  209: "Master Strategist", 210: "Shrewd Tactician", 211: "Warzone Elite", 212: "Elysium Elite", 213: "Elysium King",
  214: "Shroud Hunter", 215: "Hell's Veil Vanguard", 216: "One on the Top", 217: "Paramount Challenger",
  218: "Paramount Commander", 219: "Zenith Strategist", 220: "Zenith Conquerer", 221: "Starfield Guardian",
  222: "Ultimate Warzone Ever-Victor", 223: "United Guardian", 224: "Inferno Elite", 225: "Dominator Executioner",
  226: "Blazing Flame Extinguisher",
};

const UNION_TITLE_NAMES = { 119: "Republic Pioneer" };

const FACTION_NAMES = { 101: "Minos", 102: "Rhadamanthus", 103: "Aeacus" };

const RESOURCE_NAMES = { 1: "Lean Ore", 2: "Rich Ore", 3: "Crystals", 4: "Alloys", 5: "Rare Ore" };

const GALAXY_CLUSTER_NAMES = {
  1: "Virgo", 2: "Hydra-Centaurus", 3: "Pavo-Indus", 4: "Coma", 5: "Saraswati", 6: "Hercules", 7: "Leo",
  8: "Microscopium", 9: "Lynx", 10: "Horologium", 11: "Ophiuchus", 12: "Ven", 13: "Ursa Supercluster",
  14: "Vela Supercluster", 15: "Lyra Verge", 16: "Indus Halo", 17: "Thyra Veil", 18: "Tirion",
  100: "Pillars Of Creation", 101: "Filament of Sloan",
};

let cachedAccount = null;

function encodeVarint(value) {
  let remaining = BigInt(value);
  if (remaining < 0n) remaining += 1n << 64n;
  const bytes = [];
  do {
    let byte = Number(remaining & 0x7fn);
    remaining >>= 7n;
    if (remaining) byte |= 0x80;
    bytes.push(byte);
  } while (remaining);
  return Buffer.from(bytes);
}

const fieldVarint = (tag, value) => Buffer.concat([encodeVarint(tag * 8), encodeVarint(value)]);
const fieldString = (tag, value) => {
  const data = Buffer.from(String(value), "utf8");
  return Buffer.concat([encodeVarint(tag * 8 + 2), encodeVarint(data.length), data]);
};
const fieldMessage = (tag, body) => Buffer.concat([encodeVarint(tag * 8 + 2), encodeVarint(body.length), body]);

function decodeProtobuf(buffer) {
  const fields = [];
  let position = 0;
  const readVarint = () => {
    let shift = 0n;
    let value = 0n;
    while (position < buffer.length) {
      const byte = buffer[position++];
      value |= BigInt(byte & 0x7f) << shift;
      shift += 7n;
      if (!(byte & 0x80)) break;
    }
    return value;
  };
  while (position < buffer.length) {
    const key = readVarint();
    const tag = Number(key >> 3n);
    const wire = Number(key & 7n);
    if (wire === 0) {
      let value = readVarint();
      if (value > 1n << 63n) value -= 1n << 64n;
      fields.push({ tag, wire, value: Number(value) });
    } else if (wire === 2) {
      const length = Number(readVarint());
      const data = buffer.subarray(position, position + length);
      position += length;
      fields.push({ tag, wire, data, text: data.toString("utf8") });
    } else {
      fields.push({ tag, wire });
      break;
    }
  }
  return fields;
}

function encodeFrame(command, body = Buffer.alloc(0), header = {}) {
  const buffer = Buffer.alloc(NOVA_SPACE.headerLength);
  buffer.writeUInt32BE(NOVA_SPACE.headerLength + body.length, 0);
  buffer.writeUInt32BE(header.frameOption || 0, 4);
  buffer.writeUInt32BE(command, 8);
  buffer.writeUInt32BE(header.frameId || 0, 12);
  buffer.writeUInt16BE(header.sendServiceType || 0, 16);
  buffer.writeUInt16BE(header.sendServiceId || 0, 18);
  buffer.writeUInt16BE(header.recvServiceType || 0, 20);
  buffer.writeUInt16BE(header.recvServiceId || 0, 22);
  buffer.writeUInt16BE(header.proxyServiceType || 0, 24);
  buffer.writeUInt16BE(header.proxyServiceId || 0, 26);
  buffer.writeUInt32BE(header.transactionId || 0, 28);
  buffer.writeUInt32BE(header.sessionId || 0, 32);
  buffer.writeUInt32BE(header.sendIpAddress || 0, 36);
  buffer.writeUInt32BE(header.clientInstId || 0, 40);
  buffer.writeUInt32BE(header.clientUseCount || 0, 44);
  return Buffer.concat([buffer, body]);
}

function decodeFrame(buffer) {
  if (buffer.length < NOVA_SPACE.headerLength) {
    throw new Error("NOVASPACE_FRAME: frame lebih pendek dari header 48 byte");
  }
  const body = buffer.subarray(NOVA_SPACE.headerLength, buffer.readUInt32BE(0));
  return {
    frameCommand: buffer.readUInt32BE(8),
    fields: decodeProtobuf(body),
  };
}

function encodeCsInfo(id, command, tag, body) {
  return Buffer.concat([fieldVarint(CS_INFO_TAGS.id, id), fieldVarint(CS_INFO_TAGS.cmd, command), fieldMessage(tag, body)]);
}

class NovaSession {
  constructor(options = {}) {
    this.host = options.host || NOVA_SPACE.loginHost;
    this.port = options.port || NOVA_SPACE.loginPort;
    this.timeout = options.timeout || 20_000;
    this.sequence = 0;
    this.uin = 0;
    this.version = null;
    this.buffer = Buffer.alloc(0);
    this.waiters = [];
    this.socket = null;
  }

  connect() {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.close();
        reject(new Error("NOVASPACE_CONNECT_TIMEOUT: gagal konek ke login server"));
      }, this.timeout);

      this.socket = net.createConnection({ host: this.host, port: this.port });
      this.socket.once("connect", () => {
        clearTimeout(timer);
        resolve();
      });
      this.socket.once("error", (err) => {
        clearTimeout(timer);
        reject(err);
      });
      this.socket.on("data", (chunk) => {
        this.buffer = Buffer.concat([this.buffer, chunk]);
        while (this.buffer.length >= 4 && this.buffer.length >= this.buffer.readUInt32BE(0)) {
          const length = this.buffer.readUInt32BE(0);
          const raw = this.buffer.subarray(0, length);
          this.buffer = this.buffer.subarray(length);
          const waiter = this.waiters.shift();
          if (waiter) waiter(decodeFrame(raw));
        }
      });
    });
  }

  request(command, tag, body, options = {}) {
    this.sequence += 1;
    const csId = options.csId ?? this.uin ?? this.sequence;
    const payload = encodeCsInfo(csId, command, tag, body);
    const wantCommand = options.wantCommand ?? command + 1;

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter((item) => item !== waiter);
        reject(new Error(`NOVASPACE_TIMEOUT: login server tidak membalas cmd ${command}`));
      }, this.timeout);
      const waiter = (frame) => {
        if (frame.frameCommand === wantCommand) {
          clearTimeout(timer);
          resolve(frame);
        } else {
          this.waiters.push(waiter);
        }
      };
      this.waiters.push(waiter);
      this.socket.write(encodeFrame(command, payload, { frameId: csId }));
    });
  }

  close() {
    if (this.socket) {
      this.socket.destroy();
      this.socket = null;
    }
  }
}

const fieldValue = (fields, tag) => fields.find((item) => item.tag === tag)?.value;
const fieldText = (fields, tag) => fields.find((item) => item.tag === tag)?.text;
const nestedFields = (fields, tag) => {
  const f = fields.find((item) => item.tag === tag);
  return f && f.data ? decodeProtobuf(f.data) : [];
};

class NovaSpace {
  constructor() {
    this.meta = NOVA_SPACE;
  }

  _snake(obj) {
    if (obj === null || obj === undefined) return obj;
    if (Array.isArray(obj)) {
      return obj.map((item) => this._snake(item));
    }
    if (typeof obj === "object" && obj.constructor === Object) {
      const result = {};
      for (const key of Object.keys(obj)) {
        const snakeKey = key
          .replace(/([a-z])([A-Z])/g, "$1_$2")
          .replace(/@/g, "at_")
          .toLowerCase();
        result[snakeKey] = this._snake(obj[key]);
      }
      return result;
    }
    return obj;
  }

  _parseIds(input) {
    if (Array.isArray(input)) return input.map((v) => String(v).trim()).filter(Boolean);
    return String(input || "")
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);
  }

  _xorSign(text, key) {
    let result = "";
    for (let i = 0; i < text.length; i++) {
      result += String.fromCharCode(text.charCodeAt(i) ^ key.charCodeAt(i % key.length));
    }
    return result;
  }

  _generateAccount() {
    const suffix = crypto.randomBytes(4).toString("hex");
    return {
      userName: `taka${suffix}`,
      password: `Taka${suffix}x9`,
      deviceUid: crypto.randomBytes(8).toString("hex"),
    };
  }

  _validateKeyword(keyword) {
    if (typeof keyword !== "string" || keyword.length < 3 || keyword.length > 25) {
      throw new Error("NOVASPACE_KEYWORD: keyword harus 3-25 karakter.");
    }
  }

  _parseProfile(info) {
    const profile = {};
    for (const item of info) {
      const name = PROFILE_FIELDS[item.tag];
      if (name) profile[name] = item.wire === 2 ? item.text : item.value;
    }
    if (!(profile.maxScore >= profile.score && profile.maxScore < 1e13)) profile.maxScore = null;
    profile.commanderName = profile.name;
    profile.titleName = TITLE_NAMES[profile.titleId] || null;
    profile.online = profile.onlineFlag === 1;
    return profile;
  }

  _rankEntries(fields, tag) {
    return fields
      .filter((field) => field.tag === tag)
      .map((field) => {
        const entry = decodeProtobuf(field.data);
        return {
          id: fieldValue(entry, 1),
          score: fieldValue(entry, 2),
          rank: fieldValue(entry, 3),
        };
      });
  }

  _unionIcon(fields) {
    const icon = nestedFields(fields, 9);
    return icon.length
      ? {
          color1: fieldValue(icon, 1),
          color2: fieldValue(icon, 2),
          color3: fieldValue(icon, 3),
          iconId: fieldValue(icon, 4),
          frameId: fieldValue(icon, 5),
        }
      : null;
  }

  async _getVersion(session) {
    const body = Buffer.concat([fieldVarint(1, 1), fieldString(2, NOVA_SPACE.version), fieldVarint(3, 1)]);
    const frame = await session.request(CMD.reqGetVersion, CS_INFO_TAGS.extInfo1, fieldMessage(59, body));
    const rsp = nestedFields(nestedFields(frame.fields, CS_INFO_TAGS.extInfo1), 60);
    const version = {
      result: fieldValue(frame.fields, CS_INFO_TAGS.result),
      clientVersion: fieldText(rsp, 1),
      resVersion: fieldText(rsp, 2),
      checkVersion: fieldText(rsp, 3),
      plaId: fieldValue(rsp, 4),
      keyId: fieldValue(rsp, 12),
      key: fieldText(rsp, 13),
      ctrVersion: fieldText(rsp, 14),
    };
    session.version = version;
    return version;
  }

  async _login(session, account, { registFlag = 0 } = {}) {
    if (!session.version) await this._getVersion(session);
    const signStr = this._xorSign(account.userName, session.version.key);
    const body = Buffer.concat([
      fieldString(1, account.userName),
      fieldString(2, account.password),
      fieldVarint(3, 0),
      fieldString(4, "en"),
      fieldVarint(5, 11),
      fieldString(6, session.version.resVersion || "0.0.1"),
      fieldString(7, NOVA_SPACE.version),
      ...(registFlag ? [fieldString(9, `${account.userName}@gmail.com`)] : []),
      fieldVarint(10, 1),
      fieldString(11, account.deviceUid),
      fieldString(12, account.deviceUid),
      fieldVarint(13, registFlag),
      fieldVarint(15, 0),
      fieldString(16, signStr),
      fieldVarint(17, session.version.keyId ?? 0),
    ]);

    const frame = await session.request(CMD.reqNewLogin, CS_INFO_TAGS.reqLogin, body, { csId: 0 });
    const result = fieldValue(frame.fields, CS_INFO_TAGS.result);
    const rspLogin = nestedFields(frame.fields, CS_INFO_TAGS.rspLogin);
    const homeUserData = nestedFields(rspLogin, 1);
    const baseInfo = nestedFields(homeUserData, 1);
    const uin = fieldValue(frame.fields, CS_INFO_TAGS.id) || fieldValue(baseInfo, 1);
    if (result === 0 && uin) session.uin = uin;

    return {
      result,
      resultName: RESULT_CODES[result] || "UNKNOWN",
      uin,
      commanderName: fieldText(baseInfo, 2),
      galaxyId: fieldValue(baseInfo, 6),
      serverId: fieldValue(baseInfo, 18),
      loginName: fieldText(rspLogin, 3),
      registFlag: fieldValue(rspLogin, 15),
    };
  }

  async _withSession(params = {}, fn) {
    const session = new NovaSession();
    await session.connect();
    try {
      let loginInfo;
      if (params.user_name && params.password && params.device_uid) {
        const customAcc = {
          userName: String(params.user_name),
          password: String(params.password),
          deviceUid: String(params.device_uid),
        };
        loginInfo = await this._login(session, customAcc, { registFlag: 0 });
        if (loginInfo.result !== 0) {
          throw new Error(`Login akun gagal [${loginInfo.result}]: ${loginInfo.resultName}`);
        }
      } else {
        if (!cachedAccount) {
          console.log("[NovaSpace] Membuat & mendaftarkan akun guest baru...");
          cachedAccount = this._generateAccount();
          loginInfo = await this._login(session, cachedAccount, { registFlag: 1 });
        } else {
          loginInfo = await this._login(session, cachedAccount, { registFlag: 0 });
          if (loginInfo.result === 101) {
            cachedAccount = this._generateAccount();
            loginInfo = await this._login(session, cachedAccount, { registFlag: 1 });
          }
        }
        if (loginInfo.result !== 0) {
          cachedAccount = null;
          throw new Error(`Login gagal [${loginInfo.result}]: ${loginInfo.resultName}`);
        }
      }

      return await fn(session, loginInfo);
    } finally {
      session.close();
    }
  }

  async serverInfo() {
    console.log("[NovaSpace] Menjalankan 'server_info'...");
    try {
      const res = await axios.get(NOVA_SPACE.serverConfig, { timeout: 20_000, responseType: "text" });
      const xml = String(res.data || "");
      const section = (name) => {
        const match = xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
        if (!match) return [];
        return [...match[1].matchAll(/<ip>([^<]+)<\/ip>/g)].map((item) => {
          const [host, port] = item[1].split(":");
          return { host, port: Number(port) };
        });
      };
      return {
        status: true,
        result: this._snake({ login: section("login"), chat: section("chat") }),
      };
    } catch (e) {
      console.error("[NovaSpace][ERR] server_info:", e.message);
      return { status: false, result: e.message };
    }
  }

  async register() {
    console.log("[NovaSpace] Menjalankan 'register'...");
    const session = new NovaSession();
    try {
      await session.connect();
      const account = this._generateAccount();
      const loginInfo = await this._login(session, account, { registFlag: 1 });
      if (loginInfo.result !== 0) {
        throw new Error(`Registrasi gagal [${loginInfo.result}]: ${loginInfo.resultName}`);
      }
      cachedAccount = account;
      return {
        status: true,
        result: this._snake({
          ...account,
          ...loginInfo,
        }),
      };
    } catch (e) {
      console.error("[NovaSpace][ERR] register:", e.message);
      return { status: false, result: e.message };
    } finally {
      session.close();
    }
  }

  async stalkAccount({ uin = "", id = "", ...rest } = {}) {
    console.log("[NovaSpace] Menjalankan 'stalk'...");
    try {
      const target = String(uin || id || "").trim();
      if (!target) throw new Error("Parameter 'uin' (atau 'id') wajib diisi.");
      const data = await this._withSession(rest, async (session) => {
        const body = Buffer.concat([fieldVarint(1, BigInt(target)), fieldVarint(2, 1)]);
        const frame = await session.request(CMD.reqGetUserSimpleInfo, CS_INFO_TAGS.reqGetUserSimpleInfo, body);
        const rsp = nestedFields(frame.fields, CS_INFO_TAGS.rspGetUserSimpleInfo);
        const info = nestedFields(rsp, 1);
        const result = fieldValue(frame.fields, CS_INFO_TAGS.result);
        return {
          result,
          resultName: RESULT_CODES[result] || "UNKNOWN",
          ...this._parseProfile(info),
        };
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[NovaSpace][ERR] stalk:", e.message);
      return { status: false, result: e.message };
    }
  }

  async stalkMany({ uins = "", ids = "", ...rest } = {}) {
    console.log("[NovaSpace] Menjalankan 'stalk_many'...");
    try {
      const list = this._parseIds(uins || ids);
      if (!list.length) throw new Error("Parameter 'uins' (atau 'ids') wajib diisi.");
      const data = await this._withSession(rest, async (session) => {
        const body = Buffer.concat([...list.map((u) => fieldVarint(1, BigInt(u))), fieldVarint(2, 1)]);
        const frame = await session.request(CMD.reqGetUserSimpleInfo, CS_INFO_TAGS.reqGetUserSimpleInfo, body);
        const rsp = nestedFields(frame.fields, CS_INFO_TAGS.rspGetUserSimpleInfo);
        const result = fieldValue(frame.fields, CS_INFO_TAGS.result);
        return {
          result,
          resultName: RESULT_CODES[result] || "UNKNOWN",
          profiles: rsp.filter((f) => f.tag === 1).map((f) => this._parseProfile(decodeProtobuf(f.data))),
        };
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[NovaSpace][ERR] stalk_many:", e.message);
      return { status: false, result: e.message };
    }
  }

  async searchByName({ keyword = "", q = "", name = "", ...rest } = {}) {
    console.log("[NovaSpace] Menjalankan 'search_player'...");
    try {
      const kw = String(keyword || q || name || "").trim();
      this._validateKeyword(kw);
      const data = await this._withSession(rest, async (session) => {
        const frame = await session.request(CMD.reqSearchUser, CS_INFO_TAGS.reqSearchUser, fieldString(1, kw));
        const rsp = nestedFields(frame.fields, CS_INFO_TAGS.rspSearchUser);
        const result = fieldValue(frame.fields, CS_INFO_TAGS.result);
        return {
          result,
          resultName: RESULT_CODES[result] || "UNKNOWN",
          keyword: kw,
          uinList: rsp.filter((f) => f.tag === 1).map((f) => f.value),
        };
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[NovaSpace][ERR] search_player:", e.message);
      return { status: false, result: e.message };
    }
  }

  async searchUnion({ keyword = "", q = "", name = "", ...rest } = {}) {
    console.log("[NovaSpace] Menjalankan 'search_union'...");
    try {
      const kw = String(keyword || q || name || "").trim();
      this._validateKeyword(kw);
      const data = await this._withSession(rest, async (session) => {
        const frame = await session.request(CMD.reqSearchUnion, CS_INFO_TAGS.reqSearchUnion, fieldString(1, kw));
        const rsp = nestedFields(frame.fields, CS_INFO_TAGS.rspSearchUnion);
        const result = fieldValue(frame.fields, CS_INFO_TAGS.result);
        return {
          result,
          resultName: RESULT_CODES[result] || "UNKNOWN",
          keyword: fieldText(rsp, 2) || kw,
          unionIdList: rsp.filter((f) => f.tag === 1).map((f) => f.value),
        };
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[NovaSpace][ERR] search_union:", e.message);
      return { status: false, result: e.message };
    }
  }

  async playerRank({ server_id = "", serverId = "", rank_id = 11, rankId, rank_num = 100, rankNum, ...rest } = {}) {
    console.log("[NovaSpace] Menjalankan 'player_rank'...");
    try {
      const rId = Number(rankId ?? rank_id) || 11;
      const rNum = Number(rankNum ?? rank_num) || 100;
      const data = await this._withSession(rest, async (session, loginInfo) => {
        const sid = Number(serverId || server_id || loginInfo.serverId);
        const body = fieldMessage(36, Buffer.concat([fieldVarint(1, sid), fieldVarint(2, rId), fieldVarint(3, rNum)]));
        const frame = await session.request(CMD.reqGetMoreRank, CS_INFO_TAGS.extInfo3, body);
        const rsp = nestedFields(nestedFields(frame.fields, CS_INFO_TAGS.extInfo3), 37);
        const result = fieldValue(frame.fields, CS_INFO_TAGS.result);
        return {
          result,
          resultName: RESULT_CODES[result] || "UNKNOWN",
          serverId: sid,
          rankId: fieldValue(rsp, 2) ?? rId,
          rankType: RANK_TYPES[rId] || "UNKNOWN",
          entries: this._rankEntries(rsp, 1),
        };
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[NovaSpace][ERR] player_rank:", e.message);
      return { status: false, result: e.message };
    }
  }

  async rankList({ server_id = "", serverId = "", rank_id = 1, rank_ids = "", rank_num = 10, ...rest } = {}) {
    console.log("[NovaSpace] Menjalankan 'rank_list'...");
    try {
      const rIds = rank_ids ? this._parseIds(rank_ids).map(Number) : [Number(rank_id) || 1];
      const rNum = Number(rank_num) || 10;
      const data = await this._withSession(rest, async (session, loginInfo) => {
        const sid = Number(serverId || server_id || loginInfo.serverId);
        const body = fieldMessage(
          3,
          Buffer.concat([
            fieldVarint(1, sid),
            ...rIds.map((id) => fieldVarint(2, id)),
            fieldVarint(3, rNum),
            fieldVarint(4, 0),
          ])
        );
        const frame = await session.request(CMD.reqRankInfo, CS_INFO_TAGS.extInfo, body);
        const rsp = nestedFields(nestedFields(frame.fields, CS_INFO_TAGS.extInfo), 4);
        const lists = rsp
          .filter((f) => f.tag === 1)
          .map((f) => {
            const list = decodeProtobuf(f.data);
            const rid = fieldValue(list, 1);
            return {
              rankId: rid,
              rankType: RANK_TYPES[rid] || "UNKNOWN",
              entries: this._rankEntries(list, 2).map((entry) => ({ unionId: entry.id, ...entry })),
            };
          });
        const result = fieldValue(frame.fields, CS_INFO_TAGS.result);
        return {
          result,
          resultName: RESULT_CODES[result] || "UNKNOWN",
          serverId: fieldValue(rsp, 2) ?? sid,
          rankType: fieldValue(rsp, 3),
          entries: lists.length ? lists[0].entries : [],
          lists,
        };
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[NovaSpace][ERR] rank_list:", e.message);
      return { status: false, result: e.message };
    }
  }

  async allianceList({ server_id = "", serverId = "", ...rest } = {}) {
    console.log("[NovaSpace] Menjalankan 'alliance_list'...");
    try {
      const data = await this._withSession(rest, async (session, loginInfo) => {
        const sid = Number(serverId || server_id || loginInfo.serverId);
        const body = Buffer.concat([fieldVarint(1, sid), fieldVarint(2, 1)]);
        const frame = await session.request(CMD.reqGetUnionList, CS_INFO_TAGS.reqGetUnionList, body);
        const rsp = nestedFields(frame.fields, CS_INFO_TAGS.rspGetUnionList);
        const ids = rsp.filter((f) => f.tag === 1).map((f) => f.value);
        const scores = rsp.filter((f) => f.tag === 3).map((f) => f.value);
        const result = fieldValue(frame.fields, CS_INFO_TAGS.result);
        return {
          result,
          resultName: RESULT_CODES[result] || "UNKNOWN",
          serverId: sid,
          entries: ids.map((unionId, index) => ({ unionId, score: scores[index], rank: index + 1 })),
        };
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[NovaSpace][ERR] alliance_list:", e.message);
      return { status: false, result: e.message };
    }
  }

  async allianceProfile({ union_ids = "", unionIds = "", ids = "", ...rest } = {}) {
    console.log("[NovaSpace] Menjalankan 'alliance_profile'...");
    try {
      const list = this._parseIds(union_ids || unionIds || ids);
      if (!list.length) throw new Error("Parameter 'union_ids' (atau 'ids') wajib diisi.");
      const data = await this._withSession(rest, async (session) => {
        const body = Buffer.concat(list.map((uid) => fieldVarint(1, BigInt(uid))));
        const frame = await session.request(CMD.reqGetUnionSimpleInfo, CS_INFO_TAGS.reqGetUnionSimpleInfo, body);
        const rsp = nestedFields(frame.fields, CS_INFO_TAGS.rspGetUnionSimpleInfo);
        const result = fieldValue(frame.fields, CS_INFO_TAGS.result);
        return {
          result,
          resultName: RESULT_CODES[result] || "UNKNOWN",
          alliances: rsp
            .filter((f) => f.tag === 1)
            .map((f) => {
              const info = decodeProtobuf(f.data);
              return {
                unionId: fieldValue(info, 1),
                name: fieldText(info, 2),
                tag: fieldText(info, 3),
                leaderName: fieldText(info, 4),
                memberNum: fieldValue(info, 5),
                score: fieldValue(info, 6),
                exp: fieldValue(info, 7),
                notice: fieldText(info, 8),
                icon: this._unionIcon(info),
                word: fieldValue(info, 10),
                killNum: fieldValue(info, 11),
                leaderId: fieldValue(info, 12),
                serverId: fieldValue(info, 13),
                joinPower: fieldValue(info, 14),
                joinFlag: fieldValue(info, 15),
                avoidWarTime: fieldValue(info, 16),
                buildNum: fieldValue(info, 17),
                titleId: fieldValue(info, 18),
                titleName: UNION_TITLE_NAMES[fieldValue(info, 18)] || null,
                onlineNum: fieldValue(info, 19),
                preUnionFlag: fieldValue(info, 22),
              };
            }),
        };
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[NovaSpace][ERR] alliance_profile:", e.message);
      return { status: false, result: e.message };
    }
  }

  async allianceDetail({ union_id = "", unionId = "", id = "", ...rest } = {}) {
    console.log("[NovaSpace] Menjalankan 'alliance_detail'...");
    try {
      const target = String(union_id || unionId || id || "").trim();
      if (!target) throw new Error("Parameter 'union_id' (atau 'id') wajib diisi.");
      const data = await this._withSession(rest, async (session) => {
        const frame = await session.request(
          CMD.reqUnionComplexInfo,
          CS_INFO_TAGS.extInfo,
          fieldMessage(1, fieldVarint(1, BigInt(target)))
        );
        const rsp = nestedFields(nestedFields(frame.fields, CS_INFO_TAGS.extInfo), 2);
        const info = nestedFields(rsp, 1);
        const result = fieldValue(frame.fields, CS_INFO_TAGS.result);
        return {
          result,
          resultName: RESULT_CODES[result] || "UNKNOWN",
          unionId: fieldValue(info, 1),
          name: fieldText(info, 2),
          tag: fieldText(info, 3),
          leaderId: fieldValue(info, 4),
          members: info
            .filter((f) => f.tag === 5)
            .map((f) => {
              const member = decodeProtobuf(f.data);
              return {
                uin: fieldValue(member, 1),
                power: fieldValue(member, 2),
                rank: fieldValue(member, 3),
                killNum: fieldValue(member, 4),
                contribution: fieldValue(member, 5),
                usedContribution: fieldValue(member, 6),
                online: fieldValue(member, 7) === 1,
                title: fieldValue(member, 8),
                activity: fieldValue(member, 9),
                category: fieldValue(member, 10),
                lastOnlineTime: fieldValue(member, 12),
              };
            }),
          noticeLong: fieldText(info, 6),
          score: fieldValue(info, 7),
          notice: fieldText(info, 8),
          icon: this._unionIcon(info),
          word: fieldValue(info, 10),
          memberCount: fieldValue(info, 11),
          exp: fieldValue(info, 12),
          warPoint: fieldValue(info, 14),
        };
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[NovaSpace][ERR] alliance_detail:", e.message);
      return { status: false, result: e.message };
    }
  }

  async unionWarHistory({ union_id = "", unionId = "", id = "", ...rest } = {}) {
    console.log("[NovaSpace] Menjalankan 'union_war'...");
    try {
      const target = String(union_id || unionId || id || "").trim();
      if (!target) throw new Error("Parameter 'union_id' (atau 'id') wajib diisi.");
      const data = await this._withSession(rest, async (session) => {
        const frame = await session.request(
          CMD.reqGetUnionLog,
          CS_INFO_TAGS.extInfo,
          fieldMessage(73, fieldVarint(1, BigInt(target)))
        );
        const rsp = nestedFields(nestedFields(frame.fields, CS_INFO_TAGS.extInfo), 74);
        const logs = rsp
          .filter((f) => f.tag === 2)
          .map((f) => {
            const log = decodeProtobuf(f.data);
            return {
              inst: fieldValue(log, 1),
              index: fieldValue(log, 2),
              createTime: fieldValue(log, 3),
              type: fieldValue(log, 4),
              params: log.filter((item) => item.tag === 5).map((item) => item.text),
              users: log
                .filter((item) => item.tag === 6)
                .map((item) => {
                  const user = decodeProtobuf(item.data);
                  const buildId = fieldValue(user, 9);
                  return {
                    uin: fieldValue(user, 1),
                    unionNick: fieldText(user, 2),
                    userName: fieldText(user, 3),
                    unionId: fieldValue(user, 4),
                    totalFightPower: fieldValue(user, 6),
                    leftFightPower: fieldValue(user, 7),
                    destroyFightPower: fieldValue(user, 8),
                    buildId,
                    buildName: buildingNameById(buildId),
                  };
                }),
            };
          });
        const result = fieldValue(frame.fields, CS_INFO_TAGS.result);
        return {
          result,
          resultName: RESULT_CODES[result] || "UNKNOWN",
          unionId: fieldValue(rsp, 1),
          logs,
        };
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[NovaSpace][ERR] union_war:", e.message);
      return { status: false, result: e.message };
    }
  }

  async battleHistory({ type = 3, begin = 0, end = 20, ...rest } = {}) {
    console.log("[NovaSpace] Menjalankan 'battle_history'...");
    try {
      const data = await this._withSession(rest, async (session) => {
        const body = Buffer.concat([
          fieldVarint(1, Number(type) || 3),
          fieldVarint(2, Number(begin) || 0),
          fieldVarint(3, Number(end) || 20),
        ]);
        const frame = await session.request(CMD.reqGetMailSimpleInfo, CS_INFO_TAGS.extInfo, fieldMessage(51, body));
        const rsp = nestedFields(nestedFields(frame.fields, CS_INFO_TAGS.extInfo), 52);
        const groups = rsp
          .filter((f) => f.tag === 1)
          .map((f) => {
            const simple = decodeProtobuf(f.data);
            return {
              type: fieldValue(simple, 2),
              typeName: MAIL_TYPES[fieldValue(simple, 2)] || "UNKNOWN",
              havingNum: fieldValue(simple, 3),
              begin: fieldValue(simple, 4),
              end: fieldValue(simple, 5),
              mails: simple
                .filter((item) => item.tag === 1)
                .map((item) => {
                  const mail = decodeProtobuf(item.data);
                  return {
                    instId: fieldValue(mail, 1),
                    fromUin: fieldValue(mail, 2),
                    toUin: fieldValue(mail, 3),
                    wordId: fieldValue(mail, 4),
                    index: fieldValue(mail, 6),
                    saveFlag: fieldValue(mail, 7),
                    createTime: fieldValue(mail, 8),
                    readFlag: fieldValue(mail, 9),
                    battleReportType: fieldValue(mail, 11),
                    winFlag: fieldValue(mail, 12),
                    type: fieldValue(mail, 13),
                    typeName: MAIL_TYPES[fieldValue(mail, 13)] || "UNKNOWN",
                  };
                }),
            };
          });
        const result = fieldValue(frame.fields, CS_INFO_TAGS.result);
        return { result, resultName: RESULT_CODES[result] || "UNKNOWN", groups };
      });
      return { status: true, result: this._snake(data) };
    } catch (e) {
      console.error("[NovaSpace][ERR] battle_history:", e.message);
      return { status: false, result: e.message };
    }
  }

  lookupName({ category = "all", id = "", q = "" } = {}) {
    const tables = {
      ship: SHIP_NAMES,
      ship_type: SHIP_TYPE_NAMES,
      ship_skin: SHIP_SKIN_NAMES,
      weapon: WEAPON_NAMES,
      engine: ENGINE_NAMES,
      unit: UNIT_NAMES,
      skill: SKILL_NAMES,
      item: ITEM_NAMES,
      building_type: BUILDING_TYPE_NAMES,
      officer: OFFICER_NAMES,
      title: TITLE_NAMES,
      union_title: UNION_TITLE_NAMES,
      faction: FACTION_NAMES,
      resource: RESOURCE_NAMES,
      galaxy_cluster: GALAXY_CLUSTER_NAMES,
    };

    if (id !== "") {
      const n = Number(id);
      if (category !== "all" && tables[category]) {
        return { status: true, result: { id: n, category, name: tables[category][n] || null } };
      }
      const matches = {};
      for (const [cat, map] of Object.entries(tables)) {
        if (map[n]) matches[cat] = map[n];
      }
      const bName = buildingNameById(n);
      if (bName) matches.building = bName;
      return { status: true, result: { id: n, matches } };
    }

    const kw = String(q || "").trim().toLowerCase();
    if (!kw) {
      return {
        status: true,
        result: {
          categories: Object.keys(tables),
          rank_types: RANK_TYPES,
          mail_types: MAIL_TYPES,
        },
      };
    }

    const found = [];
    for (const [cat, map] of Object.entries(tables)) {
      if (category !== "all" && category !== cat) continue;
      for (const [entryId, entryName] of Object.entries(map)) {
        if (entryName.toLowerCase().includes(kw)) {
          found.push({ category: cat, id: Number(entryId), name: entryName });
        }
      }
    }
    return { status: true, result: { query: kw, total: found.length, items: found.slice(0, 100) } };
  }
}

export default {
  name: "novaspace",
  aliases: ["/api/game/nova","/api/stalker/nova_armada","/api/stalker/novaspace","/api/stalker/spacearmada"],
  description: "Nova Space Armada Account & Alliance Stalker API (sumber: pcl.spacearmada.net)",
  category: "stalker",
  example: "/api/stalker/nova?action=stalk&uin=26004994",
  required: ["action"],
  options: {
    action: [
      "stalk",
      "stalk_many",
      "search_player",
      "search_union",
      "player_rank",
      "rank_list",
      "alliance_list",
      "alliance_profile",
      "alliance_detail",
      "union_war",
      "battle_history",
      "server_info",
      "lookup_name",
      "register",
    ],
  },
  methods: ["GET", "POST"],
  path: "/api/stalker/nova",
  async execute({ action, req, res, ...params }) {
    const valid = [
      "stalk",
      "stalk_many",
      "search_player",
      "search_union",
      "player_rank",
      "rank_list",
      "alliance_list",
      "alliance_profile",
      "alliance_detail",
      "union_war",
      "battle_history",
      "server_info",
      "lookup_name",
      "register",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new NovaSpace();
    try {
      let response;
      switch (action) {
        case "stalk":
          response = await api.stalkAccount(params);
          break;
        case "stalk_many":
          response = await api.stalkMany(params);
          break;
        case "search_player":
        case "search":
          response = await api.searchByName(params);
          break;
        case "search_union":
          response = await api.searchUnion(params);
          break;
        case "player_rank":
        case "rank":
          response = await api.playerRank(params);
          break;
        case "rank_list":
          response = await api.rankList(params);
          break;
        case "alliance_list":
          response = await api.allianceList(params);
          break;
        case "alliance_profile":
          response = await api.allianceProfile(params);
          break;
        case "alliance_detail":
        case "alliance":
          response = await api.allianceDetail(params);
          break;
        case "union_war":
        case "war_history":
          response = await api.unionWarHistory(params);
          break;
        case "battle_history":
          response = await api.battleHistory(params);
          break;
        case "server_info":
          response = await api.serverInfo();
          break;
        case "lookup_name":
          response = api.lookupName(params);
          break;
        case "register":
          response = await api.register();
          break;
        default:
          return res.status(400).json({
            status: false,
            error: `Action tidak valid: ${action}`,
            valid_actions: valid,
          });
      }

      return res.status(200).json({
        action,
        ...response,
      });
    } catch (error) {
      console.error(`[FATAL ERROR] Gagal pada action '${action}':`, error);
      return res.status(500).json({
        status: false,
        message: "Terjadi kesalahan internal.",
        error: error.message || "Unknown Error",
      });
    }
  },
};