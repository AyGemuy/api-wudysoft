import axios from "axios";

const FRAG = {
  game: "FRAG",
  packageName: "com.ohbibi.fps",
  version: "5.8.1",
  versionCode: 17057,
  engine: "Unity 6 (6000.3.28f1) IL2CPP, arm64",
  protocol: "HTTPS POST, MessagePack string-key maps, ServiceResponse envelope { status, data }",
  functionsHost: "us-central1-ohbibi-meta-prod.cloudfunctions.net",
  functionsProxyHost: "funcs-prod.obb.cloud",
  gameApiHost: "ingress-prod.obb.cloud",
  env: "prod",
  applicationId: "2c33d7f1-4631-4dfd-a02f-2bf46d3a8a28",
  authScheme: "Authorization: obb <apiToken>",
  endpoints: {
    register: "https://us-central1-ohbibi-meta-prod.cloudfunctions.net/prod-auth-register",
    login: "https://us-central1-ohbibi-meta-prod.cloudfunctions.net/prod-auth-login",
    assumeRole: "https://us-central1-ohbibi-meta-prod.cloudfunctions.net/prod-auth-assume-role",
    uuid: "https://us-central1-ohbibi-meta-prod.cloudfunctions.net/prod-uuid",
    leaderboardRange: "https://ingress-prod.obb.cloud/api/leaderboardv2/getrange",
    leaderboardCount: "https://ingress-prod.obb.cloud/api/leaderboardv2/getcount",
    leaderboardByIds: "https://ingress-prod.obb.cloud/api/leaderboardv2/getranksbyids",
    leaderboardByScores: "https://ingress-prod.obb.cloud/api/leaderboardv2/getranksbyscore",
    fileBatch: "https://ingress-prod.obb.cloud/api/file-storage/batch",
    groupBatch: "https://ingress-prod.obb.cloud/api/group/batch",
    groupQuery: "https://ingress-prod.obb.cloud/api/group/query",
  },
  seasonAnchorUtc: "2022-12-15",
  seasonLengthDays: 28,
  leaderboardNameFormat: "trophyPoints-automaticSeason_<year>-<month>-<day>",
};

const RARITY = ["Common", "Rare", "Epic", "Legendary"];

const ARENAS = [
  { id: "trainingCamp", name: "Training", trophies: 0 },
  { id: "arena1", name: "Rio", trophies: 20 },
  { id: "arena2", name: "New York", trophies: 300 },
  { id: "arena3", name: "Tokyo", trophies: 600 },
  { id: "arena4", name: "Moscow", trophies: 1000 },
  { id: "arena5", name: "Nairobi", trophies: 1300 },
  { id: "arena6", name: "Wellington", trophies: 1900 },
  { id: "arena7", name: "Los Angeles", trophies: 2700 },
  { id: "arena8", name: "Paris", trophies: 3300 },
  { id: "arena9", name: "Cairo", trophies: 3900 },
  { id: "arena10", name: "Star Base", trophies: 4700 },
  { id: "arena11", name: "Kuzco 2.0", trophies: 5300 },
  { id: "arena12", name: "Atlantis", trophies: 5900 },
  { id: "arena13", name: "The Ultimate Arena", trophies: 6500 },
  { id: "League1", name: "Challenger I", trophies: 7700 },
  { id: "League2", name: "Challenger II", trophies: 8700 },
  { id: "League3", name: "Challenger III", trophies: 9700 },
  { id: "League4", name: "Master I", trophies: 10700 },
  { id: "League5", name: "Master II", trophies: 11950 },
  { id: "League6", name: "Master III", trophies: 13200 },
  { id: "League7", name: "Champion", trophies: 14450 },
  { id: "League8", name: "FRAG Champion", trophies: 15950 },
  { id: "League9", name: "Grand Champion", trophies: 17450 },
  { id: "League10", name: "Ultimate Champion", trophies: 20000 },
  { id: "League11", name: "Legend", trophies: 30000 },
  { id: "League12", name: "Absolute legend", trophies: 50000 },
];

const MAPS = [
  { id: "BridgesRework", name: "Bridges", scene: "Level_BridgesRework" },
  { id: "Original", name: "Bridges", scene: "Level_Bridges_163" },
  { id: "ThePit", name: "The Pit", scene: "Level_ThePit_196" },
  { id: "Outdoor", name: "Waterfalls", scene: "Level_Outdoor" },
  { id: "StreetFrag", name: "StreetFrag", scene: "Level_Turbo" },
  { id: "Payload", name: "Payload", scene: "Level_Payload_A" },
  { id: "Haigaden", name: "Haigaden", scene: "Level_Haigaden" },
  { id: "Pulse", name: "Pulse", scene: "Level_Pulse" },
  { id: "Atlantis", name: "Atlantis", scene: "Level_Atlantis" },
  { id: "EvilBridges", name: "Evil Bridges", scene: "Level_EvilBridges" },
  { id: "ThePitRework", name: "The Pit 2.0", scene: "Level_ThePitRework" },
  { id: "KhodexiaV2", name: "City", scene: "Level_KhodexiaV2" },
];

const GAME_MODES = [
  { id: "Normal", name: "1v1" },
  { id: "ClubDuel", name: "Duel Request" },
  { id: "2v2", name: "2v2" },
  { id: "Club2v2", name: "2v2" },
  { id: "StreetFrag", name: "Street Frag" },
  { id: "Payload", name: "Payload" },
  { id: "_Hunter", name: "Coming Soon!" },
  { id: "_10Cards", name: "10 CARDS" },
  { id: "_Creative", name: "Creative Mode" },
  { id: "ScenarioDriven", name: "Arcade" },
];

const UNITS = [
  { id: "Rifle", name: "Dan", gun: "Double Gun", ability: "Regeneration", rarity: "Common", arena: 0, country: "us", hitPoints: 224, type: "Infantry", strongAgainst: "Building", aiMode: 1, playable: true, speed: 6.0, speedAlt: 4.23, skinCount: 17, fragPowers: ["Fan Medals", "Veteran Shot"] },
  { id: "GrafGirl", name: "Vandal", gun: "Spray Gun", ability: "Paint Bomb", rarity: "Common", arena: 0, country: "us", hitPoints: 224, type: "Digital", strongAgainst: "None", aiMode: 4, playable: true, speed: 7.0, speedAlt: 5.98, skinCount: 9, fragPowers: ["Fat Cap", "Speed Paint"] },
  { id: "Jetpack", name: "Jet", gun: "Plasma launcher", ability: "Jet Pack", rarity: "Rare", arena: 0, country: "it", hitPoints: 222, type: "Light", strongAgainst: "None", aiMode: 1, playable: true, speed: 6.5, speedAlt: 4.95, skinCount: 21, fragPowers: ["Bumper", "Enhanced Jetpack"] },
  { id: "Sniper", name: "Long Shot", gun: "Sniper rifle", ability: "Zoom", rarity: "Common", arena: 0, country: "gb", hitPoints: 171, type: "Infantry", strongAgainst: "Light", aiMode: 3, playable: true, speed: 6.0, speedAlt: 3.9, skinCount: 11, fragPowers: ["Sharp Shooter", "Hollow point bullets"] },
  { id: "Gladiator", name: "Hannibal", gun: "Liberty Shield", ability: "Elephant Stomp", rarity: "Rare", arena: 0, country: "tn", hitPoints: 448, type: "Heavy", strongAgainst: "Digital", aiMode: 1, playable: true, speed: 5.52, speedAlt: 5.0, skinCount: 11, fragPowers: ["Olympic Jump", "Iron Skin"] },
  { id: "IndianArcher", name: "PocaHunter", gun: "Energy Bow", ability: "Triple Frag", rarity: "Common", arena: 1, country: "us", hitPoints: 184, type: "Light", strongAgainst: "Building", aiMode: 2, playable: true, speed: 6.0, speedAlt: 5.0, skinCount: 8, fragPowers: ["Arrow Head", "Large Quiver"] },
  { id: "RobotKnight", name: "Mecha Knight", gun: "Rail Gun", ability: "Shield", rarity: "Common", arena: 1, country: "de", hitPoints: 370, type: "Mechanized", strongAgainst: "Building", aiMode: 2, playable: true, speed: 6.0, speedAlt: 5.01, skinCount: 8, fragPowers: ["Tazer Head", "Fullmetal Armor"] },
  { id: "BritishSilencer", name: "Jay B", gun: "Silent Pistol", ability: "Proxy Mine", rarity: "Common", arena: 1, country: "gb", hitPoints: 200, type: "Infantry", strongAgainst: "Building", aiMode: 5, playable: true, speed: 6.0, speedAlt: 6.0, skinCount: 11, fragPowers: ["Hitman", "Spy accuracy"] },
  { id: "ElectricRocker", name: "Rick Rock", gun: "Shocking Guitar", ability: "Sound Wall", rarity: "Rare", arena: 1, country: "gb", hitPoints: 226, type: "Infantry", strongAgainst: "Heavy", aiMode: 4, playable: true, speed: 6.5, speedAlt: 5.98, skinCount: 10, fragPowers: ["Electric Radius", "Continuous rock"] },
  { id: "FrenchGrappling", name: "Amelie", gun: "Assault Rifle", ability: "Grappling Hook", rarity: "Epic", arena: 1, country: "fr", hitPoints: 210, type: "Infantry", strongAgainst: "Light", aiMode: 4, playable: true, speed: 6.0, speedAlt: 3.6, skinCount: 15, fragPowers: ["Fast Grip", "Lightweight armor"] },
  { id: "Constructor", name: "Fidelio", gun: "Nailcannon", ability: "The Pain Machine!", rarity: "Common", arena: 2, country: "us", hitPoints: 259, type: "Heavy", strongAgainst: "Building", aiMode: 2, playable: true, speed: 5.5, speedAlt: 4.75, skinCount: 6, fragPowers: ["Hammer Time", "Rush Hour"] },
  { id: "RPG", name: "Big Paku", gun: "Rocket Launcher", ability: "Rocket Burst", rarity: "Common", arena: 2, country: "nz", hitPoints: 336, type: "Heavy", strongAgainst: "None", aiMode: 1, playable: true, speed: 5.5, speedAlt: 5.0, skinCount: 12, fragPowers: ["Rocket Boost", "Quick Loading"] },
  { id: "Daft", name: "DJ Equalizer", gun: "Electro-Cannon", ability: "Drop the Beat!", rarity: "Rare", arena: 2, country: "fr", hitPoints: 185, type: "Digital", strongAgainst: "Light", aiMode: 2, playable: true, speed: 6.5, speedAlt: 4.95, skinCount: 11, fragPowers: ["Equalize Up", "Bigger Stronger"] },
  { id: "VolcanoSkull", name: "Volcano", gun: "Lava launcher", ability: "Magma Ball", rarity: "Legendary", arena: 2, country: "cr", hitPoints: 244, type: "Infantry", strongAgainst: "Mechanized", aiMode: 1, playable: true, speed: 7.02, speedAlt: 4.8, skinCount: 9, fragPowers: ["Strong Suit", "Molten Core"] },
  { id: "Freezebee", name: "Freez-B", gun: "Disc launcher", ability: "Rush", rarity: "Epic", arena: 2, country: "br", hitPoints: 243, type: "Infantry", strongAgainst: "Mechanized", aiMode: 1, playable: true, speed: 6.5, speedAlt: 4.5, skinCount: 9, fragPowers: ["Faster Than Light", "Fleet footed"] },
  { id: "Shotgun", name: "Jack 'El Padre'", gun: "Shotgun", ability: "Grenade", rarity: "Rare", arena: 2, country: "mx", hitPoints: 254, type: "Infantry", strongAgainst: "Infantry", aiMode: 2, playable: true, speed: 6.35, speedAlt: 6.0, skinCount: 8, fragPowers: ["Tekila Blast", "Fast reload"] },
  { id: "CyborgJap", name: "Andrometa", gun: "Beam", ability: "Aerial Strike", rarity: "Common", arena: 3, country: "jp", hitPoints: 236, type: "Mechanized", strongAgainst: "None", aiMode: 1, playable: true, speed: 6.5, speedAlt: 5.48, skinCount: 13, fragPowers: ["Turbo Gun", "Enhanced Blaster"] },
  { id: "Valkyrie", name: "Valkia", gun: "Light Bringer", ability: "Ascend!", rarity: "Common", arena: 3, country: "fi", hitPoints: 205, type: "Mechanized", strongAgainst: "None", aiMode: 4, playable: true, speed: 6.5, speedAlt: 4.0, skinCount: 11, fragPowers: ["Fly High", "Valkyria Leap"] },
  { id: "MimeGirl", name: "Mimi", gun: "Mimic", ability: "A Real Fake Wall", rarity: "Rare", arena: 3, country: "fr", hitPoints: 200, type: "Infantry", strongAgainst: "Mechanized", aiMode: 2, playable: true, speed: 6.0, speedAlt: 6.0, skinCount: 9, fragPowers: ["Mime Head", "Mime Rifle"] },
  { id: "InvisibleGuy", name: "Mr. Doe", gun: "Tommy Gun", ability: "Invisibility", rarity: "Common", arena: 3, country: "us", hitPoints: 244, type: "Digital", strongAgainst: "None", aiMode: 1, playable: true, speed: 7.0, speedAlt: 5.47, skinCount: 7, fragPowers: ["Stealthier", "Fast Camouflage"] },
  { id: "Scout", name: "Scout & Nutty", gun: "Nut Pistol", ability: "Turret Spawn", rarity: "Epic", arena: 3, country: "us", hitPoints: 266, type: "Heavy", strongAgainst: "Light", aiMode: 2, playable: true, speed: 6.0, speedAlt: 5.16, skinCount: 6, fragPowers: ["Extra Nutty", "Exploding Nutty"] },
  { id: "CleopatraBlaster", name: "Cleo", gun: "Energy Blast", ability: "Cat Jump", rarity: "Common", arena: 4, country: "eg", hitPoints: 235, type: "Infantry", strongAgainst: "Building", aiMode: 5, playable: true, speed: 6.0, speedAlt: 6.0, skinCount: 7, fragPowers: ["Flying Cat", "Feline Speed"] },
  { id: "DesertCrossbow", name: "Eagle Eye", gun: "Explosive Arrow", ability: "Zoom", rarity: "Common", arena: 4, country: "sa", hitPoints: 196, type: "Light", strongAgainst: "Building", aiMode: 3, playable: true, speed: 5.0, speedAlt: 4.0, skinCount: 6, fragPowers: ["Crossbow Blast", "Dexterity"] },
  { id: "FootballGrenade", name: "Quarter-BK", gun: "Grenade Launcher", ability: "Tackle", rarity: "Epic", arena: 4, country: "us", hitPoints: 354, type: "Heavy", strongAgainst: "Light", aiMode: 5, playable: true, speed: 6.0, speedAlt: 5.5, skinCount: 15, fragPowers: ["Rapid Throw", "Quadriceps Training"] },
  { id: "RobotPolice", name: "Cyber Cop", gun: "Justice Gun", ability: "Jail", rarity: "Rare", arena: 4, country: "de", hitPoints: 282, type: "Mechanized", strongAgainst: "Digital", aiMode: 4, playable: true, speed: 6.0, speedAlt: 5.01, skinCount: 4, fragPowers: ["Powerful Cop", "Body Armor"] },
  { id: "Ollie", name: "Ollie", gun: "Retro Blasters", ability: "Hoverboard", rarity: "Legendary", arena: 5, country: "us", hitPoints: 223, type: "Digital", strongAgainst: "Infantry", aiMode: 1, playable: true, speed: 6.51, speedAlt: 4.5, skinCount: 11, fragPowers: ["Hover Ride", "Hover Shoes"] },
  { id: "IceMan", name: "Dr. Frost", gun: "Freezing Gun", ability: "Avalanche", rarity: "Common", arena: 5, country: "aq", hitPoints: 308, type: "Heavy", strongAgainst: "Building", aiMode: 2, playable: true, speed: 6.0, speedAlt: 4.45, skinCount: 9, fragPowers: ["Extra Frost", "Frostbite"] },
  { id: "BigFoot", name: "Avalanche", gun: "Icicle Blaster", ability: "Ice Prison!", rarity: "Rare", arena: 5, country: "ca", hitPoints: 238, type: "Heavy", strongAgainst: "Digital", aiMode: 2, playable: true, speed: 6.5, speedAlt: 4.95, skinCount: 7, fragPowers: ["Thick Ice", "Permafrost"] },
  { id: "ArcticRecon", name: "Captain Polar", gun: "Recon Rifle", ability: "Polar Freeze", rarity: "Epic", arena: 5, country: "aq", hitPoints: 221, type: "Light", strongAgainst: "Digital", aiMode: 3, playable: true, speed: 6.19, speedAlt: 5.16, skinCount: 7, fragPowers: ["Frozen Head", "Absolute focus"] },
  { id: "Smoker", name: "Smoker", gun: "Smoke Gun", ability: "Smoke Bike", rarity: "Epic", arena: 6, country: "au", hitPoints: 299, type: "Light", strongAgainst: "Heavy", aiMode: 4, playable: true, speed: 6.0, speedAlt: 6.0, skinCount: 5, fragPowers: ["Easy Rider", "Double Exhaust"] },
  { id: "Prisoner", name: "Prisoner-99", gun: "Sawgun", ability: "Saw", rarity: "Rare", arena: 6, country: "us", hitPoints: 246, type: "Heavy", strongAgainst: "Light", aiMode: 2, playable: true, speed: 6.35, speedAlt: 6.0, skinCount: 10, fragPowers: ["Escapist", "Prisoner toughness"] },
  { id: "BoomBoomChick", name: "Queen Boom", gun: "BoomBox", ability: "Noise Barrier Boost!", rarity: "Legendary", arena: 6, country: "us", hitPoints: 196, type: "Digital", strongAgainst: "Heavy", aiMode: 4, playable: true, speed: 6.51, speedAlt: 4.44, skinCount: 10, fragPowers: ["Long Wave", "Bass Booster"] },
  { id: "CactusPunk", name: "Cactarina", gun: "Prickler", ability: "Cact-trap", rarity: "Common", arena: 6, country: "mx", hitPoints: 187, type: "Light", strongAgainst: "None", aiMode: 5, playable: true, speed: 7.0, speedAlt: 6.24, skinCount: 7, fragPowers: ["Lock'n load", "Spikier"] },
  { id: "IncaGirl", name: "Quetza", gun: "Double SMG", ability: "Dodgeball", rarity: "Common", arena: 7, country: "pe", hitPoints: 222, type: "Infantry", strongAgainst: "None", aiMode: 4, playable: true, speed: 7.0, speedAlt: 5.45, skinCount: 9, fragPowers: ["Bouncing Ball", "Quick finger"] },
  { id: "Flubber", name: "GigaGoo", gun: "The Gooper", ability: "Ka-BOOM!", rarity: "Legendary", arena: 7, country: "rs", hitPoints: 403, type: "Heavy", strongAgainst: "Light", aiMode: 2, playable: true, speed: 5.55, speedAlt: 5.0, skinCount: 9, fragPowers: ["Big BOOM", "Immortal slime"] },
  { id: "Survivalist", name: "Buck", gun: "Nature's Fury", ability: "Log", rarity: "Rare", arena: 7, country: "ca", hitPoints: 260, type: "Infantry", strongAgainst: "Heavy", aiMode: 5, playable: true, speed: 7.0, speedAlt: 6.25, skinCount: 6, fragPowers: ["Back Packer", "Fast tap"] },
  { id: "TVBoy", name: "O.K.", gun: "Videobeam", ability: "Static Zone", rarity: "Epic", arena: 7, country: "jp", hitPoints: 233, type: "Digital", strongAgainst: "Digital", aiMode: 2, playable: true, speed: 5.5, speedAlt: 5.0, skinCount: 6, fragPowers: ["Streamer", "Concentrated Beam"] },
  { id: "Vampire", name: "Vlad", gun: "Sniper Rifle", ability: "Tornado", rarity: "Rare", arena: 8, country: "ro", hitPoints: 203, type: "Light", strongAgainst: "Infantry", aiMode: 3, playable: true, speed: 6.0, speedAlt: 4.0, skinCount: 7, fragPowers: ["Head Bite", "Transfusion"] },
  { id: "RobotStein", name: "Fraggenstein", gun: "Blunderbuster", ability: "IT'S ALIIIIIVE!!", rarity: "Epic", arena: 8, country: "de", hitPoints: 293, type: "Heavy", strongAgainst: "Light", aiMode: 4, playable: true, speed: 6.05, speedAlt: 5.4, skinCount: 5, fragPowers: ["Indestructible!!", "Pain Inhibitor"] },
  { id: "Boxer", name: "Jab", gun: "Cannon Punch", ability: "Block!", rarity: "Common", arena: 8, country: "fr", hitPoints: 230, type: "Mechanized", strongAgainst: "Building", aiMode: 1, playable: true, speed: 6.5, speedAlt: 4.5, skinCount: 8, fragPowers: ["High Guard", "Unbreakable Guard"] },
  { id: "CyberGirl", name: "Cyber Girl", gun: "Submachine Gun", ability: "Teleport", rarity: "Rare", arena: 8, country: "kr", hitPoints: 224, type: "Digital", strongAgainst: "Heavy", aiMode: 5, playable: true, speed: 6.5, speedAlt: 5.0, skinCount: 10, fragPowers: ["Tough Digital", "Cyber dexterity"] },
  { id: "TigerBusiness", name: "Mr. Tiger", gun: "Double 24k", ability: "Chopper call", rarity: "Legendary", arena: 9, country: "in", hitPoints: 283, type: "Heavy", strongAgainst: "Infantry", aiMode: 3, playable: true, speed: 6.19, speedAlt: 4.6, skinCount: 10, fragPowers: ["Fast Chopper", "Agile Management"] },
  { id: "Mascotte", name: "BiBi™", gun: "T-Shirt Cannon", ability: "Go BiBi Go!", rarity: "Epic", arena: 9, country: "us", hitPoints: 231, type: "Infantry", strongAgainst: "Digital", aiMode: 5, playable: true, speed: 6.5, speedAlt: 5.15, skinCount: 12, fragPowers: ["Mascot", "Bumper"] },
  { id: "DragonCanon", name: "Genkis", gun: "Powder Canon", ability: "Fire Grenade", rarity: "Rare", arena: 9, country: "cn", hitPoints: 250, type: "Heavy", strongAgainst: "Heavy", aiMode: 3, playable: true, speed: 6.0, speedAlt: 4.45, skinCount: 6, fragPowers: ["Golden Tank", "Fireworks madness"] },
  { id: "CaptainNemo", name: "Bøbbler", gun: "The Bubble Bobble", ability: "Ultimate Bubble!!", rarity: "Rare", arena: 9, country: "fi", hitPoints: 277, type: "Mechanized", strongAgainst: "Heavy", aiMode: 2, playable: true, speed: 6.0, speedAlt: 5.0, skinCount: 9, fragPowers: ["Bubble Fiesta", "Bubble Suit"] },
  { id: "Piper", name: "Piper Reese", gun: "Magic Mic", ability: "Somersault", rarity: "Rare", arena: 10, country: "us", hitPoints: 203, type: "Infantry", strongAgainst: "Digital", aiMode: 3, playable: true, speed: 6.0, speedAlt: 3.0, skinCount: 14, fragPowers: ["Glitter Frenzy", "Sparkle Avalanche"] },
  { id: "HackerMan", name: "Cipher", gun: "Dev Gun", ability: "Hack Wave", rarity: "Common", arena: 10, country: "es", hitPoints: 213, type: "Digital", strongAgainst: "Mechanized", aiMode: 1, playable: true, speed: 6.0, speedAlt: 4.0, skinCount: 11, fragPowers: ["Bullet Proof Hacker", "Long Hack"] },
  { id: "DivingJenny", name: "Nautica", gun: "Tech-Trident", ability: "Go Leviathan!!", rarity: "Legendary", arena: 10, country: "is", hitPoints: 230, type: "Infantry", strongAgainst: "Mechanized", aiMode: 5, playable: true, speed: 7.0, speedAlt: 6.0, skinCount: 9, fragPowers: ["Harpoon", "Orca Power"] },
  { id: "MarcoPollo", name: "Marco Pollo", gun: "The Meat Blaster", ability: "Pasta la Vista!", rarity: "Epic", arena: 10, country: "it", hitPoints: 224, type: "Heavy", strongAgainst: "Light", aiMode: 2, playable: true, speed: 6.0, speedAlt: 4.65, skinCount: 9, fragPowers: ["Stamina Bolognese", "Speedy Spaghetti"] },
  { id: "BeachBoy", name: "Rippin' Finn", gun: "Beach Blaster", ability: "Tidal Wave", rarity: "Legendary", arena: 11, country: "au", hitPoints: 233, type: "Light", strongAgainst: "Mechanized", aiMode: 4, playable: true, speed: 7.0, speedAlt: 4.0, skinCount: 12, fragPowers: ["Tsunami", "Long Ride"] },
  { id: "VRBoy", name: "Lord VR", gun: "Bit Phaser", ability: "Copy That!", rarity: "Epic", arena: 11, country: "us", hitPoints: 212, type: "Digital", strongAgainst: "Infantry", aiMode: 1, playable: true, speed: 6.5, speedAlt: 5.45, skinCount: 7, fragPowers: ["Shape Shifter", "VR Processor"] },
  { id: "Sombrero", name: "Sombrero", gun: "Revenge Rifle", ability: "Curse of the Dead", rarity: "Epic", arena: 11, country: "mx", hitPoints: 200, type: "Infantry", strongAgainst: "Digital", aiMode: 3, playable: true, speed: 6.0, speedAlt: 3.0, skinCount: 6, fragPowers: ["Skull Head", "Early Death"] },
  { id: "FootballGuy", name: "Darius", gun: "Soccer Ball Launcher", ability: "MVP Flash Tackle", rarity: "Common", arena: 11, country: "br", hitPoints: 277, type: "Infantry", strongAgainst: "None", aiMode: 4, playable: true, speed: 7.01, speedAlt: 5.47, skinCount: 10, fragPowers: ["Crampon", "Red Cards"] },
  { id: "Poison", name: "Virus", gun: "The Needle", ability: "Infection", rarity: "Common", arena: 12, country: "se", hitPoints: 185, type: "Digital", strongAgainst: "Building", aiMode: 3, playable: true, speed: 6.5, speedAlt: 4.0, skinCount: 13, fragPowers: ["Poison Head", "Blackwidow Poison"] },
  { id: "HazMat", name: "SlimeЯ", gun: "Slime Gun", ability: "Slime being", rarity: "Rare", arena: 12, country: "sk", hitPoints: 305, type: "Light", strongAgainst: "Infantry", aiMode: 2, playable: true, speed: 7.0, speedAlt: 6.0, skinCount: 6, fragPowers: ["Rapid Slime", "Extra Slime"] },
  { id: "PlagueDoctor", name: "Dr. Crow", gun: "Vials Launcher", ability: "Mode Switch", rarity: "Legendary", arena: 12, country: "it", hitPoints: 270, type: "Light", strongAgainst: "Heavy", aiMode: 5, playable: true, speed: 6.5, speedAlt: 6.0, skinCount: 11, fragPowers: ["Cluster", "Extra Seringues"] },
  { id: "Wave", name: "Wave", gun: "DJ Beam", ability: "Sound Blaster", rarity: "Epic", arena: 12, country: "us", hitPoints: 273, type: "Infantry", strongAgainst: "Infantry", aiMode: 4, playable: true, speed: 7.0, speedAlt: 6.0, skinCount: 13, fragPowers: ["Beats Up", "Heart Sound"] },
  { id: "SchoolSniper", name: "Sogeki-chan", gun: "Enkei", ability: "Orbital Strike!", rarity: "Rare", arena: 13, country: "jp", hitPoints: 213, type: "Digital", strongAgainst: "Heavy", aiMode: 3, playable: true, speed: 6.34, speedAlt: 4.0, skinCount: 10, fragPowers: ["Fast Positioning", "Fast Strike"] },
  { id: "DolB", name: "DolB", gun: "Lasertune", ability: "Bunker Beats", rarity: "Common", arena: 13, country: "ukn", hitPoints: 406, type: "Mechanized", strongAgainst: "Infantry", aiMode: 2, playable: true, speed: 5.5, speedAlt: 4.0, skinCount: 13, fragPowers: ["High tension", "Solid laser"] },
  { id: "BunnyGirl", name: "Miss Bunny", gun: "Carrot Blaster", ability: "Bunny Hop!", rarity: "Legendary", arena: 13, country: "ph", hitPoints: 213, type: "Light", strongAgainst: "Digital", aiMode: 1, playable: true, speed: 7.0, speedAlt: 4.02, skinCount: 11, fragPowers: ["Exploding Bunny", "Bunny Legs"] },
  { id: "Yakuza", name: "Hakuryu", gun: "Kuchiku", ability: "Unleash the Dragon!", rarity: "Epic", arena: 13, country: "jp", hitPoints: 221, type: "Digital", strongAgainst: "Mechanized", aiMode: 4, playable: true, speed: 6.0, speedAlt: 4.5, skinCount: 6, fragPowers: ["Dragon Speed", "Adrenaline"] },
  { id: "Skieur", name: "Snø", gun: "Gauntlet Blasters", ability: "Ski Free!", rarity: "Common", arena: 6, country: "no", hitPoints: 186, type: "Light", strongAgainst: "None", aiMode: 1, playable: true, speed: 6.5, speedAlt: 5.45, skinCount: 4, fragPowers: ["Sharp Ice", "Schuss"] },
  { id: "CowBot", name: "DesperaDOS", gun: "Mercy & Wrath", ability: "Bounty Lasso", rarity: "Rare", arena: 3, country: "mx", hitPoints: 220, type: "Mechanized", strongAgainst: "Heavy", aiMode: 5, playable: true, speed: 6.0, speedAlt: 5.5, skinCount: 10, fragPowers: ["Fast Trigger", "Long barrel"] },
  { id: "StrongXena", name: "Øksa", gun: "Skeggøxen", ability: "Maelstrøm", rarity: "Rare", arena: 3, country: "no", hitPoints: 413, type: "Heavy", strongAgainst: "Digital", aiMode: 1, playable: true, speed: 6.04, speedAlt: 6.04, skinCount: 7, fragPowers: ["Coriolis impulsion", "Legacy of Neo-Midgard"] },
  { id: "Laika", name: "Laika", gun: "Rocket Launcher", ability: "Thrusters", rarity: "Legendary", arena: 4, country: "ru", hitPoints: 385, type: "Mechanized", strongAgainst: "Mechanized", aiMode: 4, playable: true, speed: 5.99, speedAlt: 5.5, skinCount: 12, fragPowers: ["Missile Impact", "Justice From Above"] },
  { id: "Engineer", name: "Bot MaMa", gun: "Nail Gun", ability: "Bot Spawn", rarity: "Epic", arena: 3, country: "ca", hitPoints: 233, type: "Mechanized", strongAgainst: "Infantry", aiMode: 2, playable: true, speed: 6.5, speedAlt: 4.0, skinCount: 8, fragPowers: ["Little Brother", "Engineer's tenacity"] },
  { id: "DigitalVoodoo", name: "Baron VoodooM", gun: "Death Stick", ability: "Resurrection", rarity: "Legendary", arena: 3, country: "tg", hitPoints: 213, type: "Digital", strongAgainst: "Mechanized", aiMode: 4, playable: true, speed: 7.01, speedAlt: 4.95, skinCount: 11, fragPowers: ["Fast Revive", "Voodoo "] },
  { id: "Zombie", name: "Lucha Muerta", gun: "Chainsaw", ability: "Pounce", rarity: "Epic", arena: 3, country: "mx", hitPoints: 499, type: "Heavy", strongAgainst: "Light", aiMode: 1, playable: true, speed: 6.03, speedAlt: 6.03, skinCount: 13, fragPowers: ["Tough Biscuit", "Large Chainsaw"] },
  { id: "Medusa", name: "MeduZa", gun: "Death Ray", ability: "Petrification", rarity: "Epic", arena: 3, country: "gr", hitPoints: 185, type: "Light", strongAgainst: "Mechanized", aiMode: 2, playable: true, speed: 6.0, speedAlt: 5.0, skinCount: 9, fragPowers: ["Crocodile Skin", "Adamant Form"] },
  { id: "Ninja", name: "Shino-B", gun: "Kunai  Gun", ability: "Sidestep", rarity: "Legendary", arena: 3, country: "jp", hitPoints: 296, type: "Heavy", strongAgainst: "Digital", aiMode: 4, playable: true, speed: 6.15, speedAlt: 4.95, skinCount: 7, fragPowers: ["Tough Stealth", "Ninja Diet"] },
  { id: "KoreanExo", name: "APE-SUIT", gun: "Gatling", ability: "Shredder", rarity: "Rare", arena: 2, country: "kr", hitPoints: 320, type: "Mechanized", strongAgainst: "Digital", aiMode: 1, playable: true, speed: 6.0, speedAlt: 5.15, skinCount: 13, fragPowers: ["Rapid Gunner", "Upgraded gattling"] },
  { id: "DemonLord", name: "Inferno", gun: "Iron Fang", ability: "Claws of Hell", rarity: "Legendary", arena: 4, country: "ukn", hitPoints: 280, type: "Infantry", strongAgainst: "Digital", aiMode: 4, playable: true, speed: 6.0, speedAlt: 4.0, skinCount: 10, fragPowers: ["Demon Head", "Demonic Strength"] },
  { id: "BaseballMan", name: "Striker", gun: "Power Balls", ability: "Home Run", rarity: "Legendary", arena: 4, country: "us", hitPoints: 202, type: "Mechanized", strongAgainst: "Mechanized", aiMode: 5, playable: true, speed: 8.0, speedAlt: 6.0, skinCount: 9, fragPowers: ["Home Run", "Strong Bat"] },
  { id: "Viking", name: "Rolaf", gun: "Neo-Mjölnir", ability: "Thunderstrike!", rarity: "Legendary", arena: 4, country: "no", hitPoints: 448, type: "Heavy", strongAgainst: "Digital", aiMode: 4, playable: true, speed: 5.8, speedAlt: 5.8, skinCount: 10, fragPowers: ["Valhalla ", "Viking's Heart"] },
  { id: "DigitalDeath", name: "Hades5.1", gun: "Holo Scythe", ability: "TROJAN.EXE", rarity: "Legendary", arena: 5, country: "ukn", hitPoints: 223, type: "Digital", strongAgainst: "Infantry", aiMode: 5, playable: true, speed: 6.35, speedAlt: 6.0, skinCount: 10, fragPowers: ["Rapid Scythe", "No Escape"] },
  { id: "Sentai", name: "FRAGMAN", gun: "Justice Gun!", ability: "Super Ultra Power Blaster!", rarity: "Epic", arena: 5, country: "jp", hitPoints: 235, type: "Digital", strongAgainst: "Light", aiMode: 5, playable: true, speed: 7.02, speedAlt: 6.5, skinCount: 14, fragPowers: ["Overclocked Blast", "Rapid Fire"] },
  { id: "RogueBot", name: "Scrapper", gun: "Scrap Dispenser", ability: "Fix It Up!", rarity: "Rare", arena: 7, country: "ukn", hitPoints: 196, type: "Mechanized", strongAgainst: "Infantry", aiMode: 2, playable: true, speed: 6.0, speedAlt: 3.0, skinCount: 9, fragPowers: [] },
  { id: "Werewolf", name: "Wolfson", gun: "Digital Claws", ability: "Bloodthirst", rarity: "Legendary", arena: 7, country: "us", hitPoints: 230, type: "Infantry", strongAgainst: "Mechanized", aiMode: 5, playable: true, speed: 7.0, speedAlt: 6.04, skinCount: 11, fragPowers: ["Wolf health", "Fast Wolf"] },
  { id: "Sharknador", name: "Mekkalodon", gun: "Holo-Harpoon", ability: "Shark Storm!", rarity: "Legendary", arena: 7, country: "bs", hitPoints: 284, type: "Mechanized", strongAgainst: "Building", aiMode: 3, playable: true, speed: 6.5, speedAlt: 4.02, skinCount: 11, fragPowers: ["Shark Head", "Push Harpoon"] },
  { id: "CandyGirl", name: "Lolly Pop", gun: "Magicandy Rod", ability: "Jelly Spring", rarity: "Common", arena: 8, country: "ch", hitPoints: 201, type: "Light", strongAgainst: "None", aiMode: 4, playable: true, speed: 6.5, speedAlt: 5.0, skinCount: 12, fragPowers: ["Jelly Pop!", "Sugar Blast"] },
  { id: "NutCracker", name: "Soldatron", gun: "Pneumatic Blaster", ability: "Ready! Aim! FIRE!", rarity: "Epic", arena: 8, country: "ru", hitPoints: 232, type: "Mechanized", strongAgainst: "Heavy", aiMode: 3, playable: true, speed: 6.05, speedAlt: 3.6, skinCount: 7, fragPowers: ["Extratron", "Wide Mortar"] },
  { id: "ShadowInk", name: "Blot", gun: "Symbiotic Hand", ability: "Slime-coming!", rarity: "Rare", arena: 8, country: "nl", hitPoints: 301, type: "Heavy", strongAgainst: "Digital", aiMode: 5, playable: true, speed: 5.8, speedAlt: 4.5, skinCount: 12, fragPowers: ["Ink Cartridge", "Dense Ink"] },
  { id: "Commando", name: "General Mekk", gun: "Mekk-chine Gun", ability: "Deploy Drone", rarity: "Epic", arena: 8, country: "gb", hitPoints: 238, type: "Light", strongAgainst: "Infantry", aiMode: 1, playable: true, speed: 6.0, speedAlt: 5.06, skinCount: 13, fragPowers: ["Commando", "Extra Drone"] },
  { id: "StanLee", name: "THE BOSS", gun: "Money Gun", ability: "Rainin' Bullets!", rarity: "Legendary", arena: 8, country: "us", hitPoints: 210, type: "Infantry", strongAgainst: "Light", aiMode: 2, playable: true, speed: 6.0, speedAlt: 5.45, skinCount: 12, fragPowers: ["Old Runner", "Spray and Pray"] },
  { id: "VampHunter", name: "Hunter", gun: "Slice & Dice", ability: "Dark Storm", rarity: "Rare", arena: 9, country: "gh", hitPoints: 245, type: "Digital", strongAgainst: "Heavy", aiMode: 1, playable: true, speed: 7.01, speedAlt: 6.5, skinCount: 10, fragPowers: ["Hurricane", "Silver Bullets"] },
  { id: "R0N1N", name: "R0N1N", gun: "Hakai no Ken", ability: "Swift Strike", rarity: "Epic", arena: 9, country: "jp", hitPoints: 302, type: "Mechanized", strongAgainst: "Mechanized", aiMode: 5, playable: true, speed: 8.0, speedAlt: 8.0, skinCount: 12, fragPowers: ["Long Blade", "Swordsmanship"] },
  { id: "Unicorn", name: "Queen Unicorn", gun: "Dazzle Gun", ability: "Twinkle Force", rarity: "Common", arena: 9, country: "ca", hitPoints: 203, type: "Digital", strongAgainst: "Building", aiMode: 2, playable: true, speed: 6.5, speedAlt: 5.45, skinCount: 11, fragPowers: ["Fast Glitter", "Sparkles Blast"] },
  { id: "Zombasket", name: "Dunkan", gun: "Fire Throw", ability: "Slam Dunk", rarity: "Rare", arena: 9, country: "ht", hitPoints: 248, type: "Infantry", strongAgainst: "Infantry", aiMode: 1, playable: true, speed: 7.0, speedAlt: 6.5, skinCount: 8, fragPowers: ["Double Shot", "Rebounce"] },
  { id: "Transmorpher", name: "T4NKB0T", gun: "Registered B0T-113 Ammo", ability: "T4NK Mode", rarity: "Epic", arena: 9, country: "us", hitPoints: 277, type: "Mechanized", strongAgainst: "Light", aiMode: 4, playable: true, speed: 6.0, speedAlt: 4.5, skinCount: 9, fragPowers: ["Tankier", "Morphing Boost"] },
  { id: "Duality", name: "Duality", gun: "The Money-Maker", ability: "Demonic Marking", rarity: "Legendary", arena: 10, country: "us", hitPoints: 220, type: "Infantry", strongAgainst: "None", aiMode: 4, playable: true, speed: 6.5, speedAlt: 4.5, skinCount: 10, fragPowers: ["Demonic Boost", "Targeting Matrix"] },
  { id: "VideoBot", name: "Takeshi", gun: "RCSP-4", ability: "Overclock", rarity: "Common", arena: 10, country: "jp", hitPoints: 308, type: "Heavy", strongAgainst: "Building", aiMode: 5, playable: true, speed: 6.0, speedAlt: 4.95, skinCount: 8, fragPowers: ["Insert More ROM!", "Overclocked!"] },
  { id: "Stella", name: "Stella", gun: "Witch Broom 2.0", ability: "Ascending Star", rarity: "Rare", arena: 10, country: "us", hitPoints: 220, type: "Digital", strongAgainst: "Infantry", aiMode: 5, playable: true, speed: 6.8, speedAlt: 6.0, skinCount: 15, fragPowers: ["Long Trail", "Star Shower"] },
  { id: "ZapGirl", name: "Zap Girl", gun: "The Zapper!", ability: "Zap Girl's Tower", rarity: "Legendary", arena: 10, country: "us", hitPoints: 179, type: "Infantry", strongAgainst: "Heavy", aiMode: 3, playable: true, speed: 6.0, speedAlt: 3.0, skinCount: 13, fragPowers: ["The Thunderstorm", "The Flash Zap"] },
  { id: "ArkOn", name: "Ark-On", gun: "Power Charge", ability: "Wrath of Ark-On", rarity: "Legendary", arena: 11, country: "ukn", hitPoints: 217, type: "Digital", strongAgainst: "Infantry", aiMode: 5, playable: true, speed: 6.19, speedAlt: 5.06, skinCount: 13, fragPowers: ["Bouncing Shock", "Power Unleashed"] },
  { id: "SaberKnight", name: "RedShadow", gun: "Double Laser Sword", ability: "Red Star", rarity: "Epic", arena: 8, country: "gb", hitPoints: 252, type: "Mechanized", strongAgainst: "Digital", aiMode: 1, playable: true, speed: 7.23, speedAlt: 7.23, skinCount: 13, fragPowers: ["Laser Speed", "Titanium Armor"] },
  { id: "Succubus", name: "Lilli", gun: "Hell of a Stick", ability: "Cyber Rage", rarity: "Legendary", arena: 8, country: "ukn", hitPoints: 231, type: "Light", strongAgainst: "Infantry", aiMode: 2, playable: true, speed: 7.0, speedAlt: 6.0, skinCount: 10, fragPowers: ["Volcanic Rock", "Hell Fire"] },
  { id: "Oni", name: "Ao", gun: "Rengoku", ability: "Ground Slam", rarity: "Rare", arena: 8, country: "jp", hitPoints: 322, type: "Heavy", strongAgainst: "Infantry", aiMode: 4, playable: true, speed: 5.98, speedAlt: 4.44, skinCount: 10, fragPowers: ["Hell Warden", "Ogre Skin"] },
  { id: "Tengu", name: "Izuna", gun: "Karasu no yumi", ability: "Yama no seigi", rarity: "Rare", arena: 8, country: "jp", hitPoints: 200, type: "Light", strongAgainst: "Light", aiMode: 4, playable: true, speed: 6.0, speedAlt: 5.52, skinCount: 11, fragPowers: ["Carbon Fiber Prothesis", "Light Bird"] },
  { id: "MonkeyKing", name: "Sunny", gun: "Double Uzis", ability: "Clone Army Trap", rarity: "Epic", arena: 8, country: "cn", hitPoints: 272, type: "Infantry", strongAgainst: "Heavy", aiMode: 5, playable: true, speed: 7.02, speedAlt: 5.01, skinCount: 14, fragPowers: ["Additional traps"] },
  { id: "WinterAngel", name: "Krystal", gun: "Ice Hand", ability: "Stalactite Dive", rarity: "Legendary", arena: 8, country: "ukn", hitPoints: 204, type: "Mechanized", strongAgainst: "Mechanized", aiMode: 1, playable: true, speed: 6.5, speedAlt: 4.5, skinCount: 13, fragPowers: ["Frosty Head", "Icy Veins"] },
  { id: "MonsterHunter", name: "Jäger", gun: "Ectoplasma Bolter", ability: "Release the Specters!", rarity: "Legendary", arena: 8, country: "de", hitPoints: 284, type: "Infantry", strongAgainst: "Light", aiMode: 5, playable: true, speed: 7.02, speedAlt: 6.0, skinCount: 10, fragPowers: ["Spectral Defense", "Restless"] },
  { id: "EvilPiper", name: "Evil Piper", gun: "Evilaser", ability: "Hello Darkness", rarity: "Common", arena: 10, country: "us", hitPoints: 224, type: "Infantry", strongAgainst: "None", aiMode: 1, playable: true, speed: 6.0, speedAlt: 5.0, skinCount: 10, fragPowers: ["50 shades of Dark", "Black Magic"] },
  { id: "Astronaut", name: "Hubble", gun: "TurboLazer 1.9.9", ability: "Apollo 9000", rarity: "Rare", arena: 8, country: "us", hitPoints: 252, type: "Mechanized", strongAgainst: "Heavy", aiMode: 2, playable: true, speed: 6.0, speedAlt: 5.0, skinCount: 12, fragPowers: ["Death Star", "Special Relativity Skip"] },
  { id: "LegionShield", name: "LegionShield", gun: null, ability: null, rarity: "Epic", arena: 12, country: "it", hitPoints: 100, type: "Digital", strongAgainst: "Mechanized", aiMode: 3, playable: true, speed: 6.0, speedAlt: 3.0, skinCount: 3, fragPowers: [] },
  { id: "Owlman", name: "Strix", gun: "Dark claws", ability: "Frozen mist", rarity: "Epic", arena: 6, country: "aq", hitPoints: 231, type: "Infantry", strongAgainst: "Digital", aiMode: 4, playable: true, speed: 6.5, speedAlt: 5.55, skinCount: 11, fragPowers: ["Frostbite", "Super charge"] },
  { id: "WaspSoldier", name: "Mayra", gun: "Killer bees", ability: "Api-harmony", rarity: "Legendary", arena: 8, country: "tr", hitPoints: 169, type: "Light", strongAgainst: "None", aiMode: 3, playable: true, speed: 5.99, speedAlt: 5.0, skinCount: 9, fragPowers: ["Poisoned stings", "New BaBee"] },
  { id: "CyberAgent", name: "Cyber Agent", gun: "The Bugs Killer", ability: "Pulsar Shield", rarity: "Rare", arena: 4, country: "us", hitPoints: 224, type: "Digital", strongAgainst: "Infantry", aiMode: 1, playable: true, speed: 6.5, speedAlt: 4.95, skinCount: 10, fragPowers: ["Reload.Bypass.Mod", "Skill.Enhance.Mod"] },
  { id: "Skeletor", name: "Kaz'oolu", gun: "Relic Staff", ability: "Octotems Field", rarity: "Epic", arena: 8, country: "ukn", hitPoints: 294, type: "Infantry", strongAgainst: "Light", aiMode: 2, playable: true, speed: 6.5, speedAlt: 5.68, skinCount: 7, fragPowers: ["Wide swamp", "Stiff scales"] },
  { id: "DetectiveGizmo", name: "Detective Guizmo", gun: "Not-so-regular gun", ability: "Trick master", rarity: "Legendary", arena: 13, country: "gb", hitPoints: 275, type: "Mechanized", strongAgainst: "Infantry", aiMode: 5, playable: true, speed: 6.0, speedAlt: 5.06, skinCount: 7, fragPowers: ["Gadget Master", "Pew-pew"] },
  { id: "MechaPingu", name: "Noot", gun: "Snowball Canons", ability: "South Pole Blizzard", rarity: "Common", arena: 6, country: "aq", hitPoints: 406, type: "Heavy", strongAgainst: "Building", aiMode: 4, playable: true, speed: 5.0, speedAlt: 4.0, skinCount: 10, fragPowers: ["Stuffed Plush", "Mega Snow Charge"] },
  { id: "Nad", name: "Nad", gun: "Pulse blasters", ability: "Blink of an eye", rarity: "Legendary", arena: 8, country: "us", hitPoints: 224, type: "Digital", strongAgainst: "Building", aiMode: 1, playable: true, speed: 7.02, speedAlt: 5.47, skinCount: 8, fragPowers: ["Fast reload", "Tireless"] },
  { id: "PigeonAviator", name: "MacDyver", gun: "Fluger FLY-44", ability: "Brrrrrrrrr", rarity: "Epic", arena: 14, country: "_Scotland", hitPoints: 332, type: "Heavy", strongAgainst: "Light", aiMode: 4, playable: true, speed: 6.5, speedAlt: 5.7, skinCount: 7, fragPowers: ["Wingbeat Reload", "Tactical Plumage"] },
  { id: "Jock", name: "Jack & Timmy", gun: "The Truancy Gun", ability: "Sling-Swing Surprise", rarity: "Epic", arena: 14, country: "us", hitPoints: 405, type: "Infantry", strongAgainst: "Heavy", aiMode: 1, playable: true, speed: 5.0, speedAlt: 5.0, skinCount: 6, fragPowers: ["Bullies’ Bane", "Top athlete"] },
  { id: "Rockabilly", name: "Cheryl", gun: "Rock and Roll", ability: "Showtime", rarity: "Common", arena: 14, country: "us", hitPoints: 200, type: "Mechanized", strongAgainst: "Infantry", aiMode: 4, playable: true, speed: 6.0, speedAlt: 5.55, skinCount: 9, fragPowers: ["Pocket grenades", "Pyromania"] },
  { id: "Sharko", name: "Jaw Jaw", gun: "Rescue board", ability: "Reef break", rarity: "Rare", arena: 14, country: "au", hitPoints: 418, type: "Heavy", strongAgainst: "Mechanized", aiMode: 4, playable: true, speed: 6.0, speedAlt: 5.95, skinCount: 6, fragPowers: ["Shark Skin", "King of the reef"] },
  { id: "Pumpkin", name: "Pumpkin Pete", gun: "Lantern Laser", ability: "Hallow Hush", rarity: "Legendary", arena: 14, country: "us", hitPoints: 248, type: "Light", strongAgainst: "Digital", aiMode: 5, playable: true, speed: 7.0, speedAlt: 6.5, skinCount: 12, fragPowers: ["Destructive Shadow", "High-Power Silence"] },
  { id: "Sparky", name: "Sparky", gun: "Elderwood Wand", ability: "Children of the Forest", rarity: "Rare", arena: 14, country: "ph", hitPoints: 238, type: "Light", strongAgainst: "Heavy", aiMode: 4, playable: true, speed: 6.5, speedAlt: 5.4, skinCount: 11, fragPowers: ["Equilibrium", "Ascend"] },
  { id: "CameraGuy", name: "CameraGuy", gun: null, ability: null, rarity: "Common", arena: 14, country: "UnitData.ID:CameraGuy.countryCode", hitPoints: 100, type: "Infantry", strongAgainst: "Building", aiMode: 2, playable: false, speed: 6.0, speedAlt: 3.0, skinCount: 7, fragPowers: [] },
  { id: "Inuit", name: "Siku", gun: "Atlatl Harpoon", ability: "Glacial Pillar", rarity: "Common", arena: 14, country: "gl", hitPoints: 246, type: "Infantry", strongAgainst: "Digital", aiMode: 3, playable: true, speed: 6.5, speedAlt: 4.95, skinCount: 6, fragPowers: ["Icy Winds", "Snowstorm"] },
  { id: "BoomGuy", name: "K. Boom", gun: "Adaptarsenal", ability: "Quick Swap", rarity: "Rare", arena: 14, country: "us", hitPoints: 242, type: "Infantry", strongAgainst: "Digital", aiMode: 1, playable: true, speed: 5.52, speedAlt: 5.52, skinCount: 4, fragPowers: ["Survival Instinct", "Demonic Fury"] },
  { id: "ChineseHoody", name: "Mei Lóng", gun: "Precision Palette", ability: "Chain of Color", rarity: "Epic", arena: 14, country: "cn", hitPoints: 238, type: "Digital", strongAgainst: "Light", aiMode: 2, playable: true, speed: 6.5, speedAlt: 5.5, skinCount: 7, fragPowers: ["Hypnotic Chain", "Chromatic Burst"] },
  { id: "Shroomy", name: "Shroomy", gun: "Spore Sprayer", ability: "Creeping Mold", rarity: "Common", arena: 15, country: "ukn", hitPoints: 368, type: "Heavy", strongAgainst: "Infantry", aiMode: 5, playable: true, speed: 6.8, speedAlt: 6.0, skinCount: 5, fragPowers: ["Bio Ammo", "Toxic Boost"] },
  { id: "ArkRival", name: "Imperius", gun: "Obscure Charge", ability: "Divine Storm", rarity: "Legendary", arena: 15, country: "ukn", hitPoints: 230, type: "Digital", strongAgainst: "Infantry", aiMode: 4, playable: true, speed: 5.6, speedAlt: 5.05, skinCount: 6, fragPowers: ["Burst of Genius", "Eclipse Expansion"] },
  { id: "AlienJersey", name: "Bob", gun: "Cosmic Blaster", ability: "Stellar Attraction", rarity: "Rare", arena: 15, country: "ukn", hitPoints: 320, type: "Light", strongAgainst: "Infantry", aiMode: 2, playable: true, speed: 6.5, speedAlt: 6.0, skinCount: 7, fragPowers: ["Destructive Ascent", "Advanced Vortex"] },
  { id: "WaterElemental", name: "Splashy", gun: "Hydro Pulse", ability: "Tactical Sublimation", rarity: "Epic", arena: 15, country: "ph", hitPoints: 200, type: "Infantry", strongAgainst: "None", aiMode: 4, playable: true, speed: 7.0, speedAlt: 5.0, skinCount: 8, fragPowers: ["Superior Vaporisation", "Sailor Gift"] },
  { id: "OlympicSniper", name: "Blaise", gun: "Pyro-Gun", ability: "Explosive Fire", rarity: "Rare", arena: 15, country: "fr", hitPoints: 200, type: "Digital", strongAgainst: "Heavy", aiMode: 3, playable: true, speed: 5.0, speedAlt: 4.0, skinCount: 9, fragPowers: ["The floor is lava", "Explosive Boost"] },
  { id: "Paralympics", name: "Didi", gun: "Bouncing Ball Cannon", ability: "Mega-Smash", rarity: "Rare", arena: 15, country: "de", hitPoints: 234, type: "Mechanized", strongAgainst: "Infantry", aiMode: 1, playable: true, speed: 6.5, speedAlt: 4.5, skinCount: 8, fragPowers: ["Athletic Speed", "Rage Shot"] },
  { id: "Aldric", name: "Aldric", gun: "Enchanted Grimoire", ability: "Arcane Mastery", rarity: "Common", arena: 15, country: "ng", hitPoints: 280, type: "Mechanized", strongAgainst: "Infantry", aiMode: 1, playable: true, speed: 7.0, speedAlt: 6.04, skinCount: 5, fragPowers: ["Arcane Accelerator", "Mindbreaker"] },
  { id: "MissJ", name: "Miss J", gun: "Plasma Launcher MKII", ability: "Turbo Glider", rarity: "Legendary", arena: 15, country: "it", hitPoints: 220, type: "Building", strongAgainst: "Building", aiMode: 5, playable: true, speed: 7.2, speedAlt: 5.5, skinCount: 9, fragPowers: ["Extra Fuel Cell", "Overload Chamber"] },
  { id: "EvilClown", name: "Bonk", gun: "Bonk?", ability: "Bonk!", rarity: "Epic", arena: 15, country: "us", hitPoints: 231, type: "Infantry", strongAgainst: "Building", aiMode: 4, playable: true, speed: 7.02, speedAlt: 5.16, skinCount: 8, fragPowers: ["Extra “Oomph”", "More little presents!"] },
  { id: "GunGirl", name: "Ellen", gun: "Fury", ability: "Clearshot", rarity: "Common", arena: 15, country: "us", hitPoints: 282, type: "Mechanized", strongAgainst: "Digital", aiMode: 4, playable: true, speed: 6.5, speedAlt: 4.5, skinCount: 9, fragPowers: ["Pre-heating", "Pin them down!"] },
  { id: "CowboyUs", name: "Wyatt", gun: "Cyber colt.44", ability: "Yee-Haw!", rarity: "Rare", arena: 15, country: "us", hitPoints: 209, type: "Light", strongAgainst: "Digital", aiMode: 1, playable: true, speed: 6.5, speedAlt: 6.0, skinCount: 11, fragPowers: ["Quick reload", "Aim for the head"] },
  { id: "Gangsta", name: "BlueMaw", gun: "Harpuzi", ability: "Marine Crash", rarity: "Epic", arena: 15, country: "za", hitPoints: 280, type: "Infantry", strongAgainst: "Digital", aiMode: 5, playable: true, speed: 7.02, speedAlt: 6.5, skinCount: 11, fragPowers: ["Street Resilience", "Road rage"] },
  { id: "TankGirl", name: "Gabie & Peanut", gun: "Tidepiercer", ability: "Peanut’s Pew Pew Perch", rarity: "Legendary", arena: 15, country: "br", hitPoints: 320, type: "Infantry", strongAgainst: "Digital", aiMode: 2, playable: true, speed: 7.0, speedAlt: 6.0, skinCount: 12, fragPowers: ["Titan’s Drop", "Peanuts goes BANANA"] },
  { id: "SmallSoldier", name: "Ripper", gun: "Blade Barrage", ability: "Maniac Dance", rarity: "Rare", arena: 15, country: "us", hitPoints: 220, type: "Infantry", strongAgainst: "Digital", aiMode: 1, playable: true, speed: 7.0, speedAlt: 7.0, skinCount: 8, fragPowers: ["Bloodthirst", "Protein Boost"] },
  { id: "CobraGirl", name: "C.O.B.R.A.", gun: "Viper fangs", ability: "Tactical Tumble", rarity: "Epic", arena: 15, country: "ph", hitPoints: 200, type: "Infantry", strongAgainst: "Digital", aiMode: 5, playable: true, speed: 7.55, speedAlt: 6.0, skinCount: 10, fragPowers: ["Swift as a Snake", "Special Gear"] },
  { id: "ArmorMan", name: "Crimson Guardian", gun: "Sentinel Beam", ability: "Missile Storm", rarity: "Common", arena: 15, country: "us", hitPoints: 320, type: "Infantry", strongAgainst: "Digital", aiMode: 4, playable: true, speed: 7.02, speedAlt: 5.68, skinCount: 7, fragPowers: ["Stronger Storm", "Energy shield"] },
  { id: "Shade", name: "Shade", gun: "Raptor Rifle", ability: "Owl Eye", rarity: "Epic", arena: 15, country: "in", hitPoints: 180, type: "Infantry", strongAgainst: "Digital", aiMode: 3, playable: true, speed: 6.2, speedAlt: 4.0, skinCount: 9, fragPowers: ["Angry Bird", "Owl-some shot"] },
  { id: "BigTank", name: "Sergeant Crusher", gun: "Plasma Flail", ability: "Selenite Shield", rarity: "Epic", arena: 15, country: "us", hitPoints: 420, type: "Infantry", strongAgainst: "Digital", aiMode: 4, playable: true, speed: 5.25, speedAlt: 4.75, skinCount: 6, fragPowers: ["Shield Streak", "Speed Stomper"] },
  { id: "Boomi", name: "Boomi", gun: "Bubblegum Bomber", ability: "Sticky Mine", rarity: "Legendary", arena: 15, country: "ar", hitPoints: 200, type: "Infantry", strongAgainst: "Infantry", aiMode: 5, playable: true, speed: 6.25, speedAlt: 5.33, skinCount: 8, fragPowers: ["Sugar rush", "Pocketfuls of treats"] },
  { id: "ElectricScout", name: "Jaguar", gun: "Thunderbolt Thrower", ability: "Power-Pop!", rarity: "Common", arena: 15, country: "br", hitPoints: 210, type: "Infantry", strongAgainst: "Infantry", aiMode: 1, playable: true, speed: 7.25, speedAlt: 6.25, skinCount: 7, fragPowers: ["Extra Caffeine", "Iron Constitution"] },
  { id: "RollerGirl", name: "Debby", gun: "Gravity Gloves", ability: "They see me rolling", rarity: "Rare", arena: 15, country: "us", hitPoints: 160, type: "Infantry", strongAgainst: "Infantry", aiMode: 5, playable: true, speed: 7.0, speedAlt: 5.75, skinCount: 8, fragPowers: ["Reinforced rollers", "Tireless"] },
  { id: "CarMechanic", name: "Ken Drift", gun: "Screw-Gun", ability: "Rolling Blaze", rarity: "Rare", arena: 15, country: "gb", hitPoints: 260, type: "Infantry", strongAgainst: "Infantry", aiMode: 4, playable: true, speed: 6.75, speedAlt: 5.875, skinCount: 8, fragPowers: ["Pit stop pro", "Reinforced bolts"] },
  { id: "SuperFragger", name: "Laser Boy", gun: "Holo-Ray-Gun ", ability: "Piercing Gaze", rarity: "Epic", arena: 15, country: "us", hitPoints: 250, type: "Infantry", strongAgainst: "Infantry", aiMode: 4, playable: true, speed: 6.5, speedAlt: 5.5, skinCount: 7, fragPowers: ["Holo-Discharge", "Burning Piercing Gaze!"] },
  { id: "Trapper", name: "Mick", gun: "Croc Carbine", ability: "Glue Trap", rarity: "Rare", arena: 15, country: "au", hitPoints: 270, type: "Building", strongAgainst: "Building", aiMode: 4, playable: true, speed: 7.02, speedAlt: 6.19, skinCount: 6, fragPowers: ["Bushman's Stash", "Flat out!"] },
  { id: "Syra", name: "Syra", gun: "Melting Love", ability: null, rarity: "Legendary", arena: 15, country: "fr", hitPoints: 200, type: "Infantry", strongAgainst: "Infantry", aiMode: 5, playable: true, speed: 6.5, speedAlt: 5.33, skinCount: 7, fragPowers: ["Eyes on me", "Don't leave me"] },
  { id: "EngineerBot", name: "Engineer Bot", gun: null, ability: null, rarity: "Epic", arena: 1, country: null, hitPoints: 254, type: "Infantry", strongAgainst: "Infantry", aiMode: 2, playable: false, speed: 7.0, speedAlt: 5.0, skinCount: 0, fragPowers: [] },
  { id: "HazmatSlimeBot", name: "Slime being", gun: null, ability: null, rarity: "Rare", arena: 1, country: null, hitPoints: 133, type: "Infantry", strongAgainst: "Light", aiMode: 0, playable: false, speed: 8.0, speedAlt: 0.0, skinCount: 0, fragPowers: [] },
  { id: "SparkyMinionBot", name: "Spirit Of The Forest", gun: null, ability: null, rarity: "Rare", arena: 1, country: null, hitPoints: 119, type: "Infantry", strongAgainst: "Light", aiMode: 0, playable: false, speed: 11.5, speedAlt: 10.0, skinCount: 0, fragPowers: [] },
  { id: "TutoBot", name: "Tuto Bot", gun: null, ability: null, rarity: "Common", arena: 1, country: null, hitPoints: 60, type: "Infantry", strongAgainst: "Infantry", aiMode: 2, playable: false, speed: 4.0, speedAlt: 3.0, skinCount: 0, fragPowers: [] },
  { id: "TutoBotShooting", name: "Tuto Bot", gun: null, ability: null, rarity: "Common", arena: 1, country: null, hitPoints: 80, type: "Infantry", strongAgainst: "Infantry", aiMode: 5, playable: false, speed: 4.0, speedAlt: 2.0, skinCount: 0, fragPowers: [] },
  { id: "TutoBotShooting_2", name: "Tuto Bot", gun: null, ability: null, rarity: "Common", arena: 1, country: null, hitPoints: 150, type: "Infantry", strongAgainst: "Infantry", aiMode: 5, playable: false, speed: 4.0, speedAlt: 2.0, skinCount: 0, fragPowers: [] },
  { id: "ScoutTurret", name: "ScoutTurret", gun: null, ability: null, rarity: "Epic", arena: 1, country: null, hitPoints: 242, type: "Infantry", strongAgainst: "Infantry", aiMode: 0, playable: false, speed: 0.0, speedAlt: 0.0, skinCount: 0, fragPowers: [] },
  { id: "TankGirlTurret", name: "Peanut", gun: null, ability: null, rarity: "Legendary", arena: 1, country: null, hitPoints: 300, type: "Infantry", strongAgainst: "Infantry", aiMode: 0, playable: false, speed: 0.0, speedAlt: 0.0, skinCount: 8, fragPowers: [] },
  { id: "ConstructorTurret", name: "The Pain Machine", gun: null, ability: null, rarity: "Common", arena: 1, country: "us", hitPoints: 300, type: "Infantry", strongAgainst: "Infantry", aiMode: 0, playable: false, speed: 0.0, speedAlt: 0.0, skinCount: 0, fragPowers: [] },
  { id: "CommandoDrone", name: "Combat Drone", gun: null, ability: null, rarity: "Epic", arena: 1, country: null, hitPoints: 50, type: "Infantry", strongAgainst: "Infantry", aiMode: 1, playable: false, speed: 10.0, speedAlt: 5.0, skinCount: 0, fragPowers: [] },
  { id: "NoDelete", name: "Ashley Meka", gun: null, ability: null, rarity: "Epic", arena: 1, country: null, hitPoints: 100, type: "Mechanized", strongAgainst: "Infantry", aiMode: 2, playable: false, speed: 6.0, speedAlt: 3.0, skinCount: 0, fragPowers: [] },
  { id: "KamikazeBot", name: "KamikazeBot", gun: null, ability: null, rarity: "Epic", arena: 1, country: null, hitPoints: 86, type: "Infantry", strongAgainst: "None", aiMode: 0, playable: false, speed: 8.0, speedAlt: 8.0, skinCount: 0, fragPowers: [] },
  { id: "AstronautTurret", name: "Satellite", gun: null, ability: null, rarity: "Rare", arena: 1, country: null, hitPoints: 80, type: "Mechanized", strongAgainst: "Heavy", aiMode: 0, playable: false, speed: 0.0, speedAlt: 0.0, skinCount: 0, fragPowers: [] },
  { id: "AprilFoolsTutoBot", name: "Tuto Bot", gun: null, ability: null, rarity: "Epic", arena: 1, country: null, hitPoints: 850, type: "Infantry", strongAgainst: "Infantry", aiMode: 5, playable: true, speed: 12.0, speedAlt: 9.0, skinCount: 0, fragPowers: [] },
];

const UNIT_TYPES = ["Infantry", "Light", "Heavy", "Mechanized", "Digital", "None", "Building"];
const AI_MODES = ["none", "Attack", "Defense?", "Camp", "Wildcard?", "Center?"];
const AUGMENTS = ["Assassin", "Controller", "Execute", "HealthOrbs", "Invoker", "Leadership", "Material", "Overheat", "PostMortem", "Sniper", "SuperHeroLanding", "Tank", "UndyingRage"];
const EQUIPMENT = [
  { id: "none", name: "Empty" },
  { id: "dmgBoostCommon", name: "Power Surge Amplifier" }, { id: "dmgBoostRare", name: "Power Surge Amplifier" }, { id: "dmgBoostEpic", name: "Power Surge Amplifier" }, { id: "dmgBoostLegendary", name: "Power Surge Amplifier" },
  { id: "fireRateCommon", name: "Rapidfire Mechanism" }, { id: "fireRateRare", name: "Rapidfire Mechanism" }, { id: "fireRateEpic", name: "Rapidfire Mechanism" }, { id: "fireRateLegendary", name: "Rapidfire Mechanism" },
  { id: "reducedDMGCommon", name: "Impact Resistance Suit" }, { id: "reducedDMGRare", name: "Impact Resistance Suit" }, { id: "reducedDMGEpic", name: "Impact Resistance Suit" }, { id: "reducedDMGLegendary", name: "Impact Resistance Suit" },
  { id: "maxHPCommon", name: "Vitality Enhancer Armor" }, { id: "maxHPRare", name: "Vitality Enhancer Armor" }, { id: "maxHPEpic", name: "Vitality Enhancer Armor" }, { id: "maxHPLegendary", name: "Vitality Enhancer Armor" },
  { id: "engagingSpeedCommon", name: "Assault Accelerators" }, { id: "engagingSpeedRare", name: "Assault Accelerators" }, { id: "engagingSpeedEpic", name: "Assault Accelerators" }, { id: "engagingSpeedLegendary", name: "Assault Accelerators" },
  { id: "walkSpeedCommon", name: "Swiftstride Treads" }, { id: "walkSpeedRare", name: "Swiftstride Treads" }, { id: "walkSpeedEpic", name: "Swiftstride Treads" }, { id: "walkSpeedLegendary", name: "Swiftstride Treads" },
  { id: "abilityCooldownCommon", name: "Cooldown Reduction Link" }, { id: "abilityCooldownRare", name: "Cooldown Reduction Link" }, { id: "abilityCooldownEpic", name: "Cooldown Reduction Link" }, { id: "abilityCooldownLegendary", name: "Cooldown Reduction Link" },
  { id: "abilityDurationCommon", name: "Extended Operation Relay" }, { id: "abilityDurationRare", name: "Extended Operation Relay" }, { id: "abilityDurationEpic", name: "Extended Operation Relay" }, { id: "abilityDurationLegendary", name: "Extended Operation Relay" },
  { id: "SlowEffectCommon", name: "Stasis Field Stompers" }, { id: "SlowEffectRare", name: "Stasis Field Stompers" }, { id: "SlowEffectEpic", name: "Stasis Field Stompers" }, { id: "SlowEffectLegendary", name: "Stasis Field Stompers" },
  { id: "HealthRegenCommon", name: "Regenerative Plating" }, { id: "HealthRegenRare", name: "Regenerative Plating" }, { id: "HealthRegenEpic", name: "Regenerative Plating" }, { id: "HealthRegenLegendary", name: "Regenerative Plating" },
  { id: "RespawnTimeCommon", name: "Rapid Deployment Transmitter" }, { id: "RespawnTimeRare", name: "Rapid Deployment Transmitter" }, { id: "RespawnTimeEpic", name: "Rapid Deployment Transmitter" }, { id: "RespawnTimeLegendary", name: "Rapid Deployment Transmitter" },
  { id: "FireEffectCommon", name: "Incendiary Coating" }, { id: "FireEffectRare", name: "Incendiary Coating" }, { id: "FireEffectEpic", name: "Incendiary Coating" }, { id: "FireEffectLegendary", name: "Incendiary Coating" },
];
const SYNERGIES = [
  { id: "FrightfulNight", name: "Frightful Night", units: ["MonsterHunter (Jäger)", "Skeletor (Kaz'oolu)"] },
  { id: "JapaneseLegends", name: "Yōkai", units: ["Tengu (Izuna)", "Oni (Ao)"] },
  { id: "SoundBeats", name: "Sound Beats", units: ["Wave", "DolB"] },
];
const CLUB_RANKS = { 0: "leader", 1: "co-leader", 10: "member" };
const STATIC_COUNTS = { units: 160, playableUnits: 146, unitsWithGunAndAbility: 144, unitsWithFragPowers: 143, skins: 1371, distinctSkinIds: 481, augments: 13, equipment: 49, synergies: 3, maps: 12, arenas: 26, gameModes: 10 };

const SENSITIVE_KEYS = new Set([
  "coins", "diamonds", "dollarSpent", "spent", "advertisingID", "obfuscatedGoogleID",
  "GoogleID", "blockedUsers", "og", "forbidenNotifications", "report",
  "shadowbanV1", "shadowbanV2", "welcomeMessage",
]);

const UNIT_BY_ID = new Map(UNITS.map((unit) => [unit.id, unit]));

let cachedSession = null;

class FragStalker {
  constructor() {
    this.client = axios.create({
      timeout: 30_000,
      responseType: "arraybuffer",
      transformRequest: [(data) => data],
      validateStatus: () => true,
    });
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

  _parseBool(val, def = false) {
    if (val === undefined || val === null || val === "") return def;
    if (typeof val === "boolean") return val;
    const s = String(val).trim().toLowerCase();
    return s !== "false" && s !== "0" && s !== "no";
  }

  _parseIds(input) {
    if (Array.isArray(input)) return input.map((v) => String(v).trim()).filter(Boolean);
    return String(input || "")
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);
  }

  _encodeMsgpack(value) {
    const chunks = [];
    const push = (bytes) => chunks.push(Uint8Array.from(bytes));

    const writeString = (text) => {
      const bytes = new TextEncoder().encode(text);
      if (bytes.length < 32) push([0xa0 | bytes.length]);
      else if (bytes.length < 256) push([0xd9, bytes.length]);
      else if (bytes.length < 65536) push([0xda, bytes.length >> 8, bytes.length & 0xff]);
      else throw new Error("FRAG msgpack string too large");
      chunks.push(bytes);
    };

    const write = (item) => {
      if (item === null || item === undefined) return push([0xc0]);
      if (item === false) return push([0xc2]);
      if (item === true) return push([0xc3]);

      if (typeof item === "number") {
        if (!Number.isInteger(item)) {
          const buffer = new ArrayBuffer(9);
          const view = new DataView(buffer);
          view.setUint8(0, 0xcb);
          view.setFloat64(1, item);
          return chunks.push(new Uint8Array(buffer));
        }
        if (item >= 0 && item < 128) return push([item]);
        if (item >= 0 && item < 256) return push([0xcc, item]);
        if (item >= 0 && item < 65536) return push([0xcd, item >> 8, item & 0xff]);
        if (item >= 0 && item < 4294967296) {
          return push([0xce, item >>> 24, (item >>> 16) & 0xff, (item >>> 8) & 0xff, item & 0xff]);
        }
        if (item >= -32 && item < 0) return push([item + 256]);
        if (item >= -128 && item < 0) return push([0xd0, item & 0xff]);
        if (item >= -32768 && item < 0) return push([0xd1, (item >> 8) & 0xff, item & 0xff]);
        return push([0xd2, (item >> 24) & 0xff, (item >> 16) & 0xff, (item >> 8) & 0xff, item & 0xff]);
      }

      if (typeof item === "string") return writeString(item);

      if (item instanceof Uint8Array) {
        if (item.length < 256) push([0xc4, item.length]);
        else if (item.length < 65536) push([0xc5, item.length >> 8, item.length & 0xff]);
        else throw new Error("FRAG msgpack binary too large");
        return chunks.push(item);
      }

      if (Array.isArray(item)) {
        if (item.length < 16) push([0x90 | item.length]);
        else push([0xdc, item.length >> 8, item.length & 0xff]);
        for (const entry of item) write(entry);
        return;
      }

      if (typeof item === "object") {
        const entries = Object.entries(item);
        if (entries.length < 16) push([0x80 | entries.length]);
        else push([0xde, entries.length >> 8, entries.length & 0xff]);
        for (const [key, entry] of entries) {
          writeString(key);
          write(entry);
        }
        return;
      }

      throw new TypeError(`FRAG msgpack cannot encode ${typeof item}`);
    };

    write(value);
    const size = chunks.reduce((total, chunk) => total + chunk.length, 0);
    const out = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      out.set(chunk, offset);
      offset += chunk.length;
    }
    return out;
  }

  _decodeMsgpack(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let pos = 0;

    const readString = (length) => {
      const text = new TextDecoder().decode(bytes.subarray(pos, pos + length));
      pos += length;
      return text;
    };

    const readArray = (length) => {
      const out = [];
      for (let i = 0; i < length; i += 1) out.push(read());
      return out;
    };

    const readMap = (length) => {
      const out = {};
      for (let i = 0; i < length; i += 1) {
        const key = read();
        out[String(key)] = read();
      }
      return out;
    };

    const readExt = (length) => {
      const type = view.getInt8(pos);
      pos += 1;
      const data = bytes.subarray(pos, pos + length);
      pos += length;
      if (type === -1 && length === 4) {
        return new Date(new DataView(data.buffer, data.byteOffset, 4).getUint32(0) * 1000).toISOString();
      }
      if (type === -1 && length === 8) {
        const high = new DataView(data.buffer, data.byteOffset, 8).getUint32(0);
        const low = new DataView(data.buffer, data.byteOffset, 8).getUint32(4);
        const seconds = (high & 0x00000003) * 4294967296 + low;
        return new Date(seconds * 1000).toISOString();
      }
      return { extType: type, data: Array.from(data) };
    };

    const read = () => {
      const byte = bytes[pos];
      pos += 1;

      if (byte < 0x80) return byte;
      if (byte >= 0xe0) return byte - 256;
      if (byte >= 0x80 && byte < 0x90) return readMap(byte & 0x0f);
      if (byte >= 0x90 && byte < 0xa0) return readArray(byte & 0x0f);
      if (byte >= 0xa0 && byte < 0xc0) return readString(byte & 0x1f);

      switch (byte) {
        case 0xc0: return null;
        case 0xc2: return false;
        case 0xc3: return true;
        case 0xc4: { const len = bytes[pos++]; const d = bytes.slice(pos, pos + len); pos += len; return d; }
        case 0xc5: { const len = view.getUint16(pos); pos += 2; const d = bytes.slice(pos, pos + len); pos += len; return d; }
        case 0xc6: { const len = view.getUint32(pos); pos += 4; const d = bytes.slice(pos, pos + len); pos += len; return d; }
        case 0xc7: { const len = bytes[pos++]; return readExt(len); }
        case 0xc8: { const len = view.getUint16(pos); pos += 2; return readExt(len); }
        case 0xc9: { const len = view.getUint32(pos); pos += 4; return readExt(len); }
        case 0xca: { const v = view.getFloat32(pos); pos += 4; return v; }
        case 0xcb: { const v = view.getFloat64(pos); pos += 8; return v; }
        case 0xcc: return bytes[pos++];
        case 0xcd: { const v = view.getUint16(pos); pos += 2; return v; }
        case 0xce: { const v = view.getUint32(pos); pos += 4; return v; }
        case 0xcf: { const v = Number(view.getBigUint64(pos)); pos += 8; return v; }
        case 0xd0: return view.getInt8(pos++);
        case 0xd1: { const v = view.getInt16(pos); pos += 2; return v; }
        case 0xd2: { const v = view.getInt32(pos); pos += 4; return v; }
        case 0xd3: { const v = Number(view.getBigInt64(pos)); pos += 8; return v; }
        case 0xd4: return readExt(1);
        case 0xd5: return readExt(2);
        case 0xd6: return readExt(4);
        case 0xd7: return readExt(8);
        case 0xd8: return readExt(16);
        case 0xd9: { const len = bytes[pos++]; return readString(len); }
        case 0xda: { const len = view.getUint16(pos); pos += 2; return readString(len); }
        case 0xdb: { const len = view.getUint32(pos); pos += 4; return readString(len); }
        case 0xdc: { const len = view.getUint16(pos); pos += 2; return readArray(len); }
        case 0xdd: { const len = view.getUint32(pos); pos += 4; return readArray(len); }
        case 0xde: { const len = view.getUint16(pos); pos += 2; return readMap(len); }
        case 0xdf: { const len = view.getUint32(pos); pos += 4; return readMap(len); }
        default:
          throw new Error(`FRAG msgpack bad byte 0x${byte.toString(16)} at ${pos - 1}`);
      }
    };

    return read();
  }

  _dropSensitive(value) {
    if (Array.isArray(value)) return value.map((v) => this._dropSensitive(v));
    if (value instanceof Uint8Array) return this._parseMaybeJson(value);
    if (value && typeof value === "object") {
      const out = {};
      for (const [key, entry] of Object.entries(value)) {
        if (SENSITIVE_KEYS.has(key)) continue;
        out[key] = this._dropSensitive(entry);
      }
      return out;
    }
    return value;
  }

  _parseMaybeJson(value) {
    let text = null;
    if (value instanceof Uint8Array) text = new TextDecoder().decode(value);
    else if (typeof value === "string") text = value;
    if (text === null) return this._dropSensitive(value);

    const trimmed = text.trim();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        return this._dropSensitive(JSON.parse(trimmed));
      } catch {
        return text;
      }
    }
    return text;
  }

  _headers(session) {
    const out = {
      "Content-Type": "application/x-msgpack",
      Accept: "application/x-msgpack",
      "User-Agent": `Frag/${FRAG.version}/Android`,
      "X-BB-AppId": FRAG.applicationId,
      "obb-build-version": FRAG.version,
      "obb-build-number": String(FRAG.versionCode),
      "obb-platform": "Android",
      "obb-game-env": FRAG.env,
    };
    if (session?.profileId) out["X-BB-ProfileId"] = session.profileId;
    if (session?.apiToken) out.Authorization = `obb ${session.apiToken}`;
    return out;
  }

  async _postMsgpack(url, body, session = null) {
    const res = await this.client.post(
      url,
      Buffer.from(this._encodeMsgpack(body === undefined ? {} : body)),
      { headers: this._headers(session) }
    );

    const bytes = new Uint8Array(res.data);
    let parsed = null;
    if (bytes.length > 0) {
      const text = new TextDecoder().decode(bytes).trim();
      if (text.startsWith("{") || text.startsWith("[")) {
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = text;
        }
      } else {
        try {
          parsed = this._decodeMsgpack(bytes);
        } catch {
          parsed = text;
        }
      }
    }

    if (res.status >= 400) {
      const detail = typeof parsed === "string" ? parsed : JSON.stringify(parsed);
      throw new Error(`FRAG HTTP ${res.status} from ${url}${detail ? `: ${detail.slice(0, 300)}` : ""}`);
    }

    if (parsed && typeof parsed === "object" && "status" in parsed && "data" in parsed) {
      if (parsed.status !== 200) {
        throw new Error(`FRAG service status ${parsed.status}: ${JSON.stringify(parsed.data).slice(0, 300)}`);
      }
      return parsed.data;
    }

    return parsed;
  }

  async _ensureSession(options = {}) {
    if (options.api_token && options.profile_id) {
      cachedSession = { profileId: String(options.profile_id), apiToken: String(options.api_token) };
      return cachedSession;
    }
    if (options.profile_id && options.account_token) {
      const res = await this.loginGuest({
        profileId: String(options.profile_id),
        accountToken: String(options.account_token),
      });
      if (!res.status) throw new Error(res.result);
      return cachedSession;
    }
    if (cachedSession?.apiToken) return cachedSession;

    const reg = await this.registerGuest();
    if (!reg.status) throw new Error(reg.result);
    const login = await this.loginGuest({
      profileId: reg.result.profile_id,
      accountToken: reg.result.account_token,
    });
    if (!login.status) throw new Error(login.result);
    return cachedSession;
  }

  _currentSeasonStart(date = new Date()) {
    const anchor = Date.UTC(2022, 11, 15);
    const dayMs = 24 * 60 * 60 * 1000;
    const elapsedDays = Math.floor((date.getTime() - anchor) / dayMs);
    const seasonIndex = Math.floor(elapsedDays / FRAG.seasonLengthDays);
    return new Date(anchor + seasonIndex * FRAG.seasonLengthDays * dayMs);
  }

  _leaderboardNameForSeasonOffset(seasonsAgo = 0, date = new Date()) {
    const start = this._currentSeasonStart(date);
    start.setUTCDate(start.getUTCDate() - Number(seasonsAgo) * FRAG.seasonLengthDays);
    return `trophyPoints-automaticSeason_${start.getUTCFullYear()}-${start.getUTCMonth() + 1}-${String(
      start.getUTCDate()
    ).padStart(2, "0")}`;
  }

  _cleanUsername(name) {
    return String(name || "").replace(/\[[^\]]*\]/g, "").trim();
  }

  _arenaForTrophies(trophies) {
    let current = ARENAS[0];
    for (const arena of ARENAS) {
      if (trophies >= arena.trophies) current = arena;
    }
    return current;
  }

  _cleanProfile(profile) {
    const clean = this._dropSensitive(this._parseMaybeJson(profile));
    if (clean && typeof clean === "object") {
      if (typeof clean.trophy === "number") clean.arena = this._arenaForTrophies(clean.trophy);
      if (clean.seasonRank !== undefined) clean.seasonPassTier = clean.seasonRank;
      if (typeof clean.userName === "string") clean.cleanUserName = this._cleanUsername(clean.userName);
      if (Array.isArray(clean.lastDeck)) {
        clean.lastDeck = clean.lastDeck.map((slot) => {
          const unitId = slot?.unit ? slot.unit.RefID || slot.unit.refID || slot.unit.id : null;
          const unit = unitId ? UNIT_BY_ID.get(unitId) || null : null;
          return unit ? { ...slot, unitInfo: unit } : slot;
        });
      }
    }
    return clean;
  }

  _cleanRankEntry(entry) {
    const meta = this._dropSensitive(this._parseMaybeJson(entry.meta || entry.metadata || entry.Metadata || null));
    const cleanMeta = meta && typeof meta === "object" ? meta : {};
    return {
      rank: entry.rank !== undefined ? entry.rank : entry.Rank,
      score: entry.score !== undefined ? entry.score : entry.Score,
      profileId: entry.id || entry.EntityId || entry.entityId,
      time: entry.Time || entry.time || null,
      username: cleanMeta.u || null,
      cleanUsername: cleanMeta.u ? this._cleanUsername(cleanMeta.u) : null,
      level: cleanMeta.l !== undefined ? cleanMeta.l : null,
      country: cleanMeta.c || null,
      avatar: cleanMeta.a || null,
      avatarUnit: cleanMeta.a ? UNIT_BY_ID.get(cleanMeta.a) || null : null,
      version: cleanMeta.v || null,
      club: cleanMeta.ico || null,
      arena: typeof entry.score === "number" ? this._arenaForTrophies(entry.score) : null,
    };
  }

  _clubSeasonHistory(metadata) {
    const variables = metadata?.variables?.variables || {};
    return Object.entries(variables)
      .filter(([key]) => key.startsWith("lastRank_automaticSeason"))
      .map(([key, rank]) => ({ season: key.replace(/^lastRank_automaticSeason(_d\d+)?_/, ""), rank }))
      .sort((a, b) => a.season.localeCompare(b.season));
  }

  _cleanGroup(group) {
    if (!group || typeof group !== "object") return group;
    const metadata = this._dropSensitive(this._parseMaybeJson(group.metadata || group.Metadata || null));
    const members = Array.isArray(group.members || group.Members) ? group.members || group.Members : [];
    const rawScore = group.score !== undefined ? group.score : group.ReferencedLeaderboardScore;
    return this._dropSensitive({
      groupId: group.gid || group.GroupId || group.groupId,
      name: group.name || group.Name,
      cheater: group.cheater !== undefined ? group.cheater : group.Cheater,
      metadata,
      seasonRankHistory: this._clubSeasonHistory(metadata),
      memberCount: members.length,
      members: members.map((member) => ({
        profileId: member.pid || member.ProfileId || member.profileId,
        groupId: member.gid || member.GroupId || member.groupId,
        rank: member.rank !== undefined ? member.rank : member.Rank,
        role: CLUB_RANKS[member.rank] || "unknown",
        metadata: this._parseMaybeJson(member.metadata || member.Metadata || null),
      })),
      seasonScore: rawScore === "" || rawScore === undefined || rawScore === null ? null : Number(rawScore),
    });
  }

  async registerGuest() {
    console.log("[FRAG] Menjalankan 'register'...");
    try {
      const data = await this._postMsgpack(FRAG.endpoints.register, {}, null);
      return {
        status: true,
        result: this._snake({
          profileId: data.profileId || data.ProfileId,
          accountToken: data.accountToken || data.AccountToken,
        }),
      };
    } catch (e) {
      console.error("[FRAG][ERR] register:", e.message);
      return { status: false, result: e.message };
    }
  }

  async loginGuest({ profileId = "", profile_id = "", accountToken = "", account_token = "" } = {}) {
    console.log("[FRAG] Menjalankan 'login'...");
    try {
      const pid = String(profile_id || profileId || "").trim();
      const accTok = String(account_token || accountToken || "").trim();
      if (!pid || !accTok) {
        throw new Error("Parameter 'profile_id' dan 'account_token' wajib diisi.");
      }

      const data = await this._postMsgpack(
        FRAG.endpoints.login,
        { profileId: pid, accountToken: accTok },
        null
      );
      cachedSession = {
        profileId: data.profileId || data.ProfileId || pid,
        apiToken: data.apiToken || data.ApiToken,
      };
      return { status: true, result: this._snake(cachedSession) };
    } catch (e) {
      console.error("[FRAG][ERR] login:", e.message);
      return { status: false, result: e.message };
    }
  }

  async serverInfo(params = {}) {
    console.log("[FRAG] Menjalankan 'server_info'...");
    try {
      const currentLeaderboard = this._leaderboardNameForSeasonOffset(0);
      const info = {
        ...FRAG,
        currentSeasonStart: this._currentSeasonStart().toISOString().slice(0, 10),
        currentLeaderboard,
        counts: {
          units: UNITS.length,
          maps: MAPS.length,
          arenas: ARENAS.length,
          gameModes: GAME_MODES.length,
          playableUnits: STATIC_COUNTS.playableUnits,
          skins: STATIC_COUNTS.skins,
        },
      };

      if (this._parseBool(params.with_count, false)) {
        const session = await this._ensureSession(params);
        const count = await this._postMsgpack(
          FRAG.endpoints.leaderboardCount,
          { ldb_name: currentLeaderboard, country: null },
          session
        );
        info.currentLeaderboardCount = count && typeof count === "object" ? count.count : count;
      }

      return { status: true, result: this._snake(info) };
    } catch (e) {
      console.error("[FRAG][ERR] server_info:", e.message);
      return { status: false, result: e.message };
    }
  }

  async stalkBatch({ profile_ids = "", profileIds = "", ids = "", ...rest } = {}) {
    console.log("[FRAG] Menjalankan 'stalk_batch'...");
    try {
      const idList = this._parseIds(profile_ids || profileIds || ids);
      if (!idList.length) throw new Error("Parameter 'profile_ids' (atau 'ids') wajib diisi.");
      const session = await this._ensureSession(rest);
      const data = await this._postMsgpack(
        FRAG.endpoints.fileBatch,
        { names: idList.map((id) => `${id}/profile`) },
        session
      );
      const files = data?.files || {};
      const rows = idList.map((profileId) => {
        const blob = files[`${profileId}/profile`];
        return blob ? { profileId, profile: this._cleanProfile(blob) } : { profileId, profile: null };
      });
      return { status: true, result: this._snake(rows) };
    } catch (e) {
      console.error("[FRAG][ERR] stalk_batch:", e.message);
      return { status: false, result: e.message };
    }
  }

  async stalkAccount({ profile_id = "", profileId = "", id = "", ...rest } = {}) {
    console.log("[FRAG] Menjalankan 'stalk'...");
    try {
      const pid = String(profile_id || profileId || id || "").trim();
      if (!pid) throw new Error("Parameter 'profile_id' (atau 'id') wajib diisi.");
      const res = await this.stalkBatch({ profile_ids: [pid], ...rest });
      if (!res.status) return res;
      const row = res.result?.[0];
      if (!row?.profile) throw new Error(`FRAG profile tidak ditemukan untuk ${pid}`);
      return { status: true, result: row.profile };
    } catch (e) {
      console.error("[FRAG][ERR] stalk:", e.message);
      return { status: false, result: e.message };
    }
  }

  async rankList({
    board = "",
    leaderboard_name = "",
    seasons_ago = 0,
    count = 10,
    offset = 0,
    country = "",
    ascending,
    ...rest
  } = {}) {
    console.log("[FRAG] Menjalankan 'rank'...");
    try {
      const session = await this._ensureSession(rest);
      const targetBoard =
        board || leaderboard_name || this._leaderboardNameForSeasonOffset(Number(seasons_ago) || 0);
      const lim = Math.max(1, Math.min(Number(count) || 10, 200));
      const off = Math.max(0, Number(offset) || 0);
      const body = { ldb_name: targetBoard, count: lim, offset: off };
      if (country) body.country = String(country).toUpperCase();
      if (ascending !== undefined && ascending !== "") body.ascending = this._parseBool(ascending, false);

      const [entries, total] = await Promise.all([
        this._postMsgpack(FRAG.endpoints.leaderboardRange, body, session),
        this._postMsgpack(
          FRAG.endpoints.leaderboardCount,
          { ldb_name: targetBoard, country: body.country || null },
          session
        ).catch(() => null),
      ]);

      const rows = Array.isArray(entries) ? entries : [];
      return {
        status: true,
        result: this._snake({
          board: targetBoard,
          country: body.country || null,
          total: total && typeof total === "object" ? total.count : total,
          count: rows.length,
          offset: off,
          entries: rows.map((e) => this._cleanRankEntry(e)),
        }),
      };
    } catch (e) {
      console.error("[FRAG][ERR] rank:", e.message);
      return { status: false, result: e.message };
    }
  }

  async searchByName({
    nickname = "",
    name = "",
    q = "",
    query = "",
    board = "",
    max_rank = 1000,
    country = "",
    exact = true,
    first_only = false,
    ...rest
  } = {}) {
    console.log("[FRAG] Menjalankan 'search_player'...");
    try {
      const target = String(nickname || name || q || query || "").trim();
      if (!target) throw new Error("Parameter 'nickname' (atau 'q') wajib diisi.");

      const session = await this._ensureSession(rest);
      const targetBoard = board || this._leaderboardNameForSeasonOffset(0);
      const maxRank = Math.max(1, Math.min(Number(max_rank) || 1000, 500000));
      const isExact = this._parseBool(exact, true);
      const firstOnly = this._parseBool(first_only, false);
      const wanted = this._cleanUsername(target).toLowerCase();

      const matches = [];
      let scanned = 0;
      for (let offset = 0; offset < maxRank; offset += 200) {
        const pageRes = await this.rankList({
          ...rest,
          api_token: session.apiToken,
          profile_id: session.profileId,
          board: targetBoard,
          offset,
          count: Math.min(200, maxRank - offset),
          country,
        });
        if (!pageRes.status) throw new Error(pageRes.result);
        const entries = pageRes.result?.entries || [];
        scanned += entries.length;

        for (const entry of entries) {
          const clean = this._cleanUsername(entry.username).toLowerCase();
          if (isExact ? clean === wanted : clean.includes(wanted)) {
            matches.push({ ...entry, clean_username: this._cleanUsername(entry.username) });
          }
        }
        if (entries.length === 0) break;
        if (isExact && matches.length > 0 && firstOnly) break;
      }

      return {
        status: true,
        result: this._snake({
          query: target,
          board: targetBoard,
          country: country || null,
          exact: isExact,
          maxRank,
          scanned,
          matches,
        }),
      };
    } catch (e) {
      console.error("[FRAG][ERR] search_player:", e.message);
      return { status: false, result: e.message };
    }
  }

  async rankByIds({ profile_ids = "", profileIds = "", ids = "", board = "", seasons_ago = 0, country = "", ...rest } = {}) {
    console.log("[FRAG] Menjalankan 'rank_ids'...");
    try {
      const idList = this._parseIds(profile_ids || profileIds || ids);
      if (!idList.length) throw new Error("Parameter 'profile_ids' wajib diisi.");
      const session = await this._ensureSession(rest);
      const targetBoard = board || this._leaderboardNameForSeasonOffset(Number(seasons_ago) || 0);
      const data = await this._postMsgpack(
        FRAG.endpoints.leaderboardByIds,
        { ldb_name: targetBoard, ids: idList, country: country || null },
        session
      );
      const rows = Array.isArray(data) ? data.map((e) => this._cleanRankEntry(e)) : [];
      rows.sort((a, b) => a.rank - b.rank);
      return {
        status: true,
        result: this._snake({ board: targetBoard, country: country || null, entries: rows }),
      };
    } catch (e) {
      console.error("[FRAG][ERR] rank_ids:", e.message);
      return { status: false, result: e.message };
    }
  }

  async rankByScore({ score = "", board = "", seasons_ago = 0, country = "", ...rest } = {}) {
    console.log("[FRAG] Menjalankan 'rank_score'...");
    try {
      const numScore = Number(score);
      if (score === "" || Number.isNaN(numScore)) throw new Error("Parameter 'score' (angka) wajib diisi.");
      const session = await this._ensureSession(rest);
      const targetBoard = board || this._leaderboardNameForSeasonOffset(Number(seasons_ago) || 0);
      const data = await this._postMsgpack(
        FRAG.endpoints.leaderboardByScores,
        { ldb_name: targetBoard, scores: [numScore], country: country || null },
        session
      );
      const ranks = data?.ranks || {};
      return {
        status: true,
        result: this._snake({
          board: targetBoard,
          country: country || null,
          score: numScore,
          rank: ranks[String(numScore)] !== undefined ? ranks[String(numScore)] : null,
        }),
      };
    } catch (e) {
      console.error("[FRAG][ERR] rank_score:", e.message);
      return { status: false, result: e.message };
    }
  }

  async rankAround({ profile_id = "", profileId = "", id = "", radius = 3, ...rest } = {}) {
    console.log("[FRAG] Menjalankan 'rank_around'...");
    try {
      const pid = String(profile_id || profileId || id || "").trim();
      if (!pid) throw new Error("Parameter 'profile_id' wajib diisi.");
      const session = await this._ensureSession(rest);
      const mine = await this.rankByIds({
        ...rest,
        profile_ids: [pid],
        api_token: session.apiToken,
        profile_id: session.profileId,
      });
      if (!mine.status) return mine;
      if (!mine.result.entries.length) {
        return {
          status: true,
          result: this._snake({ board: mine.result.board, profileId: pid, rank: null, entries: [] }),
        };
      }
      const rank = mine.result.entries[0].rank;
      const rad = Number(radius) || 3;
      const page = await this.rankList({
        ...rest,
        api_token: session.apiToken,
        profile_id: session.profileId,
        board: mine.result.board,
        offset: Math.max(0, rank - rad - 1),
        count: rad * 2 + 1,
      });
      if (!page.status) return page;
      return {
        status: true,
        result: this._snake({ board: mine.result.board, profileId: pid, rank, entries: page.result.entries }),
      };
    } catch (e) {
      console.error("[FRAG][ERR] rank_around:", e.message);
      return { status: false, result: e.message };
    }
  }

  async seasonHistory({ profile_id = "", profileId = "", id = "", seasons = 9, ...rest } = {}) {
    console.log("[FRAG] Menjalankan 'season_history'...");
    try {
      const pid = String(profile_id || profileId || id || "").trim();
      if (!pid) throw new Error("Parameter 'profile_id' wajib diisi.");
      const session = await this._ensureSession(rest);
      const count = Math.max(1, Math.min(Number(seasons) || 9, 60));
      const history = [];

      for (let seasonsAgo = 0; seasonsAgo < count; seasonsAgo += 1) {
        const board = this._leaderboardNameForSeasonOffset(seasonsAgo);
        const res = await this.rankByIds({
          profile_ids: [pid],
          board,
          api_token: session.apiToken,
          profile_id: session.profileId,
        });
        const entry = res.status && res.result?.entries?.[0] ? res.result.entries[0] : null;
        history.push({
          seasonsAgo,
          board,
          rank: entry ? entry.rank : null,
          score: entry ? entry.score : null,
          username: entry ? entry.clean_username : null,
          club: entry ? entry.club : null,
        });
      }

      return { status: true, result: this._snake({ profileId: pid, seasons: history }) };
    } catch (e) {
      console.error("[FRAG][ERR] season_history:", e.message);
      return { status: false, result: e.message };
    }
  }

  async clubSearch({ q = "", query = "", country = "", exact = false, limit = 20, board = "", ...rest } = {}) {
    console.log("[FRAG] Menjalankan 'club_search'...");
    try {
      const kw = String(q || query || "").trim();
      if (!kw && !country) throw new Error("Parameter 'q' (atau 'country') wajib diisi.");
      const session = await this._ensureSession(rest);
      const lim = Math.min(Number(limit) || 20, 50);
      const isExact = this._parseBool(exact, false);
      const filters = [];
      if (kw) filters.push({ field: "Name", operator: isExact ? "=" : "LIKE", value: kw });
      if (country) filters.push({ field: "Country", operator: "=", value: String(country) });

      const targetBoard = board || this._leaderboardNameForSeasonOffset(0);
      const data = await this._postMsgpack(
        FRAG.endpoints.groupQuery,
        { filters, mainLdbRef: targetBoard, isV2: true },
        session
      );
      const groups = Array.isArray(data?.groups) ? data.groups : [];
      return {
        status: true,
        result: this._snake({
          query: kw || null,
          exact: isExact,
          board: targetBoard,
          totalReturned: groups.length,
          limit: lim,
          groups: groups.slice(0, lim).map((g) => this._cleanGroup(g)),
        }),
      };
    } catch (e) {
      console.error("[FRAG][ERR] club_search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async clubDetail({ group_id = "", groupId = "", club_id = "", id = "", with_score = true, board = "", ...rest } = {}) {
    console.log("[FRAG] Menjalankan 'club_detail'...");
    try {
      const gid = String(group_id || groupId || club_id || id || "").trim();
      if (!gid) throw new Error("Parameter 'group_id' (atau 'id') wajib diisi.");
      const session = await this._ensureSession(rest);
      const targetBoard = board || this._leaderboardNameForSeasonOffset(0);

      const data = await this._postMsgpack(
        FRAG.endpoints.groupBatch,
        { names: [gid], mainLdbRef: targetBoard, v2: true, ict: false },
        session
      );
      const groups = Array.isArray(data?.groups) ? data.groups : [];
      if (!groups.length) throw new Error(`FRAG club tidak ditemukan untuk ${gid}`);

      const detail = this._cleanGroup(groups[0]);
      if (this._parseBool(with_score, true)) {
        const scored = await this._postMsgpack(
          FRAG.endpoints.groupQuery,
          { filters: [{ field: "gid", operator: "=", value: gid }], mainLdbRef: targetBoard, isV2: true },
          session
        ).catch(() => null);
        const row = Array.isArray(scored?.groups) ? scored.groups[0] : null;
        if (row) detail.seasonScore = this._cleanGroup(row).seasonScore;
      }
      detail.board = targetBoard;
      return { status: true, result: this._snake(detail) };
    } catch (e) {
      console.error("[FRAG][ERR] club_detail:", e.message);
      return { status: false, result: e.message };
    }
  }

  async clubmates({ group_id = "", groupId = "", club_id = "", id = "", with_profiles = false, ...rest } = {}) {
    console.log("[FRAG] Menjalankan 'clubmates'...");
    try {
      const detailRes = await this.clubDetail({ group_id, groupId, club_id, id, ...rest });
      if (!detailRes.status) return detailRes;
      const detail = detailRes.result;
      if (!this._parseBool(with_profiles, false)) {
        return { status: true, result: detail };
      }
      const memberIds = (detail.members || []).map((m) => m.profile_id).filter(Boolean);
      const batchRes = await this.stalkBatch({ profile_ids: memberIds, ...rest });
      if (!batchRes.status) return batchRes;

      const byId = new Map((batchRes.result || []).map((r) => [r.profile_id, r.profile]));
      detail.members = (detail.members || []).map((m) => ({
        ...m,
        profile: byId.get(m.profile_id) || null,
      }));
      return { status: true, result: detail };
    } catch (e) {
      console.error("[FRAG][ERR] clubmates:", e.message);
      return { status: false, result: e.message };
    }
  }

  units({ q = "", keyword = "", playable_only = false } = {}) {
    const kw = String(q || keyword || "").trim().toLowerCase();
    let list = UNITS;
    if (this._parseBool(playable_only, false)) list = list.filter((u) => u.playable);
    if (kw) list = list.filter((u) => u.name.toLowerCase().includes(kw) || u.id.toLowerCase().includes(kw));
    return { status: true, result: this._snake({ total: list.length, units: list }) };
  }

  staticData() {
    return {
      status: true,
      result: this._snake({
        rarity: RARITY,
        arenas: ARENAS,
        maps: MAPS,
        gameModes: GAME_MODES,
        unitTypes: UNIT_TYPES,
        aiModes: AI_MODES,
        augments: AUGMENTS,
        equipment: EQUIPMENT,
        synergies: SYNERGIES,
      }),
    };
  }
}

export default {
  name: "frag",
  aliases: ["/api/game/frag","/api/stalker/frag_fps","/api/stalker/ohbibi"],
  description: "FRAG Pro Shooter Account & Club Stalker API (sumber: ingress-prod.obb.cloud)",
  category: "stalker",
  example: "/api/stalker/frag?action=rank&count=10",
  required: ["action"],
  options: {
    action: [
      "stalk",
      "stalk_batch",
      "search_player",
      "rank",
      "rank_ids",
      "rank_score",
      "rank_around",
      "season_history",
      "club_search",
      "club_detail",
      "clubmates",
      "units",
      "static_data",
      "server_info",
      "register",
      "login",
    ],
  },
  methods: ["GET", "POST"],
  path: "/api/stalker/frag",
  async execute({ action, req, res, ...params }) {
    const valid = [
      "stalk",
      "stalk_batch",
      "search_player",
      "rank",
      "rank_ids",
      "rank_score",
      "rank_around",
      "season_history",
      "club_search",
      "club_detail",
      "clubmates",
      "units",
      "static_data",
      "server_info",
      "register",
      "login",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new FragStalker();
    try {
      let response;
      switch (action) {
        case "stalk":
          response = await api.stalkAccount(params);
          break;
        case "stalk_batch":
          response = await api.stalkBatch(params);
          break;
        case "search_player":
        case "search":
          response = await api.searchByName(params);
          break;
        case "rank":
        case "leaderboard":
          response = await api.rankList(params);
          break;
        case "rank_ids":
          response = await api.rankByIds(params);
          break;
        case "rank_score":
          response = await api.rankByScore(params);
          break;
        case "rank_around":
          response = await api.rankAround(params);
          break;
        case "season_history":
          response = await api.seasonHistory(params);
          break;
        case "club_search":
        case "clubs":
          response = await api.clubSearch(params);
          break;
        case "club_detail":
        case "club":
          response = await api.clubDetail(params);
          break;
        case "clubmates":
          response = await api.clubmates(params);
          break;
        case "units":
          response = api.units(params);
          break;
        case "static_data":
          response = api.staticData();
          break;
        case "server_info":
          response = await api.serverInfo(params);
          break;
        case "register":
          response = await api.registerGuest();
          break;
        case "login":
          response = await api.loginGuest(params);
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