import * as cfg from "@/config/api";
import axios from "axios";
import crypto from "node:crypto";

const GAME = "Magica.io";
const PACKAGE_NAME = "io.battleroyale.magicka";
const APP_VERSION = "2.5.9";
const VERSION_CODE = 212;

const PLAYFAB_TITLE_ID = "674EF";
const PLAYFAB_BASE = "https://674ef.playfabapi.com/Client";
const PLAYFAB_SDK = "UnitySDK-2.69.190625";
const DEFAULT_DEVICE_ID =
  cfg.MAGICAIO_DEVICE_ID ||
  crypto.createHash("md5").update("magicaio-guest-default-01").digest("hex");

const MAX_RECORD_FETCH_COUNT = 100;
const MAX_VISIBLE_ROWS = 10;

const PROFILE_CONSTRAINTS = {
  ShowDisplayName: true,
  ShowLastLogin: true,
  ShowLocations: true,
  ShowStatistics: true,
};

const BOARDS = {
  kills: { name: "Kills", period: "Total", statisticName: "Kills", populated: true },
  killsDaily: { name: "Kills", period: "Daily", statisticName: "KillsDaily", populated: false },
  killsWeekly: { name: "Kills", period: "Weekly", statisticName: "KillsWeekly", populated: true },
  maxKills: { name: "Max Kills", period: "Total", statisticName: "MaxKills", populated: true },
  maxKillsDaily: { name: "Max Kills", period: "Daily", statisticName: "MaxKillsDaily", populated: false },
  maxKillsWeekly: { name: "Max Kills", period: "Weekly", statisticName: "MaxKillsWeekly", populated: true },
  bestScore: { name: "Best Score", period: "Total", statisticName: "BestScore", populated: false },
  bestScoreDaily: { name: "Best Score", period: "Daily", statisticName: "BestScoreDaily", populated: false },
  bestScoreWeekly: { name: "Best Score", period: "Weekly", statisticName: "BestScoreWeekly", populated: false },
  playerLevel: { name: "Player Level", period: "Total", statisticName: "PlayerLevel", populated: false },
  weapon: { name: "Weapon", period: "Total", statisticName: "Weapon", populated: true },
};

const STATISTIC_NAMES = {
  Kills: "Kills Total",
  KillsWeekly: "Kills Weekly",
  MaxKills: "Max Kills Total",
  MaxKillsWeekly: "Max Kills Weekly",
  Weapon: "Weapon",
};

const SKINS = [
  { id: 1, name: "TRAMP", qualityId: 0, quality: "Common", price: { amount: 0, currency: "Soft" }, levelLock: 0, prefab: "01_Adventurer Male 01", damage: 50, health: 49, moveSpeed: 3.3, activePerkIds: [151, 154], passivePerkIds: [201, 209] },
  { id: 2, name: "FIGHTER", qualityId: 0, quality: "Common", price: { amount: 2000, currency: "Soft" }, levelLock: 0, prefab: "02_Barbarian Male 01", damage: 40, health: 64, moveSpeed: 3, activePerkIds: [155, 158], passivePerkIds: [202, 203] },
  { id: 3, name: "NIMBLE", qualityId: 0, quality: "Common", price: { amount: 2500, currency: "Soft" }, levelLock: 0, prefab: "03_Assassin Female 01", activePerkIds: [152, 156], passivePerkIds: [204, 205] },
  { id: 4, name: "AGILE LEE", qualityId: 0, quality: "Common", price: { amount: 3000, currency: "Soft" }, levelLock: 0, prefab: "04_Novice Female 03", damage: 55, health: 43, moveSpeed: 3.5, activePerkIds: [152, 156], passivePerkIds: [202, 208] },
  { id: 5, name: "COWBOY", qualityId: 0, quality: "Common", price: { amount: 3500, currency: "Soft" }, levelLock: 0, prefab: "05_Peasant Male 02", activePerkIds: [160, 161], passivePerkIds: [208, 209], bonusPerks: [{ id: 1, level: 1 }] },
  { id: 6, name: "DANGEROUS MADAM", qualityId: 0, quality: "Common", price: { amount: 4000, currency: "Soft" }, levelLock: 0, prefab: "06_Novice Female 02", activePerkIds: [162, 163], passivePerkIds: [209, 210], bonusPerks: [{ id: 17, level: 1 }] },
  { id: 7, name: "TRICKSTER", qualityId: 0, quality: "Common", price: { amount: 4500, currency: "Soft" }, levelLock: 2, prefab: "07_Barbarian Female 02", damage: 62, health: 40, moveSpeed: 3.1, activePerkIds: [159, 163], passivePerkIds: [200, 206], bonusPerks: [{ id: 16, level: 1 }] },
  { id: 8, name: "BARBARIAN", qualityId: 1, quality: "Uncommon", price: { amount: 5000, currency: "Soft" }, levelLock: 2, prefab: "08_Barbarian Female 01", activePerkIds: [162, 155], passivePerkIds: [213, 214], bonusPerks: [{ id: 24, level: 1 }, { id: 16, level: 1 }] },
  { id: 9, name: "CYCLOPS", qualityId: 1, quality: "Uncommon", price: { amount: 5500, currency: "Soft" }, levelLock: 4, prefab: "09_Barbarian Male 07", damage: 55, health: 45, moveSpeed: 3.5, activePerkIds: [153, 156], passivePerkIds: [204, 209], bonusPerks: [{ id: 16, level: 1 }, { id: 26, level: 1 }] },
  { id: 10, name: "KNIGHT", qualityId: 1, quality: "Uncommon", price: { amount: 6000, currency: "Soft" }, levelLock: 4, prefab: "10_Knight Female 05", damage: 40, health: 65, moveSpeed: 3, activePerkIds: [154, 158], passivePerkIds: [202, 213], bonusPerks: [{ id: 15, level: 2 }] },
  { id: 11, name: "SHAMAN", qualityId: 1, quality: "Uncommon", price: { amount: 6500, currency: "Soft" }, levelLock: 4, prefab: "11_Barbarian Male 05", damage: 64, health: 40, moveSpeed: 3.1, activePerkIds: [163, 164], passivePerkIds: [200, 214], bonusPerks: [{ id: 16, level: 1 }, { id: 28, level: 1 }] },
  { id: 12, name: "ARS IGNITER", qualityId: 1, quality: "Uncommon", price: { amount: 7000, currency: "Soft" }, levelLock: 4, prefab: "12_Guardian Male 01", damage: 50, health: 50, moveSpeed: 3.3, activePerkIds: [157, 162], passivePerkIds: [206, 216], bonusPerks: [{ id: 5, level: 1 }, { id: 16, level: 1 }] },
  { id: 13, name: "HEALER SHANI", qualityId: 2, quality: "Rare", price: { amount: 8500, currency: "Soft" }, levelLock: 8, prefab: "13_Angel Female 01", damage: 56, health: 48, moveSpeed: 3.1, activePerkIds: [157, 164], passivePerkIds: [213, 211], bonusPerks: [{ id: 15, level: 1 }, { id: 22, level: 2 }] },
  { id: 14, name: "ARENA CHAMPION", qualityId: 2, quality: "Rare", price: { amount: 8500, currency: "Soft" }, levelLock: 8, prefab: "14_Knight Male 04", damage: 55, health: 45, moveSpeed: 3.5, activePerkIds: [153, 158], passivePerkIds: [207, 203], bonusPerks: [{ id: 15, level: 1 }, { id: 16, level: 2 }] },
  { id: 15, name: "VENOM FAIRY", qualityId: 2, quality: "Rare", price: { amount: 12500, currency: "Soft" }, levelLock: 11, prefab: "15_Sorceress Female 04", bonusPerks: [{ id: 11, level: 2 }, { id: 17, level: 1 }] },
  { id: 16, name: "KARRIGUN OF THE SWAMP", qualityId: 2, quality: "Rare", price: { amount: 12500, currency: "Soft" }, levelLock: 11, prefab: "16_Witch Female 01", damage: 49, health: 53, moveSpeed: 3.5, activePerkIds: [159, 156], passivePerkIds: [205, 210], bonusPerks: [{ id: 16, level: 2 }, { id: 23, level: 1 }] },
  { id: 17, name: "ORC CRUSHER", qualityId: 2, quality: "Rare", price: { amount: 17500, currency: "Soft" }, levelLock: 14, prefab: "17_Demonic Fighter Male 01", damage: 41, health: 67, moveSpeed: 3, activePerkIds: [154, 160], passivePerkIds: [203, 212], bonusPerks: [{ id: 15, level: 2 }, { id: 18, level: 1 }] },
  { id: 18, name: "ENCHANTRESS", qualityId: 3, quality: "Heroic", price: { amount: 17500, currency: "Soft" }, levelLock: 14, prefab: "18_Sorceress Female 06", damage: 58, health: 47, moveSpeed: 3.2, activePerkIds: [161, 162], passivePerkIds: [206, 214], bonusPerks: [{ id: 18, level: 2 }, { id: 28, level: 1 }] },
  { id: 19, name: "MEDUSA", qualityId: 3, quality: "Heroic", price: { amount: 25000, currency: "Soft" }, levelLock: 16, prefab: "19_Sorceress Female 07", damage: 64, health: 43, moveSpeed: 3.1, activePerkIds: [155, 161], passivePerkIds: [204, 210], bonusPerks: [{ id: 25, level: 2 }, { id: 11, level: 1 }, { id: 15, level: 1 }] },
  { id: 20, name: "WINGED KILLER", qualityId: 3, quality: "Heroic", price: { amount: 25000, currency: "Soft" }, levelLock: 16, prefab: "20_Knight Mage Male 01", damage: 45, health: 60, moveSpeed: 3.2, activePerkIds: [152, 160], passivePerkIds: [202, 201], bonusPerks: [{ id: 17, level: 2 }, { id: 2, level: 2 }] },
  { id: 21, name: "HOLY TYRAELIS", qualityId: 4, quality: "Legendary", price: { amount: 45000, currency: "Soft" }, levelLock: 19, prefab: "21_Angel Male 01", damage: 53, health: 53, moveSpeed: 3.3, activePerkIds: [153, 160], passivePerkIds: [215, 211], bonusPerks: [{ id: 15, level: 2 }, { id: 5, level: 1 }, { id: 24, level: 1 }] },
  { id: 22, name: "WRATH OF THE LICH QUEEN", qualityId: 3, quality: "Heroic", price: { amount: 45000, currency: "Soft" }, levelLock: 19, prefab: "22_Guardian Female 01", damage: 58, health: 45, moveSpeed: 3.5, activePerkIds: [151, 161], passivePerkIds: [200, 209], bonusPerks: [{ id: 3, level: 2 }, { id: 2, level: 1 }, { id: 22, level: 1 }] },
  { id: 23, name: "THE DARK GRACE", qualityId: 4, quality: "Legendary", price: { amount: 75000, currency: "Soft" }, levelLock: 22, prefab: "23_Witch Female 02", damage: 63, health: 42, moveSpeed: 3.6, activePerkIds: [152, 164], passivePerkIds: [207, 208], bonusPerks: [{ id: 16, level: 2 }, { id: 3, level: 1 }, { id: 17, level: 1 }] },
  { id: 24, name: "THE KING", qualityId: 4, quality: "Legendary", price: { amount: 100000, currency: "Soft" }, levelLock: 22, prefab: "24_King 01", damage: 37, health: 79, moveSpeed: 3, activePerkIds: [153, 155], passivePerkIds: [203, 212], bonusPerks: [{ id: 15, level: 2 }, { id: 28, level: 2 }] },
  { id: 26, name: "IRON GUY", qualityId: 4, quality: "Legendary", price: { amount: 120, currency: "Hard" }, levelLock: 0, prefab: "26_IronMan", bonusPerks: [{ id: 16, level: 2 }, { id: 15, level: 2 }, { id: 28, level: 1 }] },
  { id: 27, name: "COPOROB", qualityId: 4, quality: "Legendary", price: { amount: 120, currency: "Hard" }, levelLock: 0, prefab: "27_CG_Robocop", bonusPerks: [{ id: 18, level: 2 }, { id: 26, level: 2 }, { id: 5, level: 1 }] },
  { id: 28, name: "REAPER", qualityId: 4, quality: "Legendary", price: { amount: 120, currency: "Hard" }, levelLock: 0, prefab: "28_CG_Reaper", damage: 72, health: 40, moveSpeed: 3.1, activePerkIds: [159, 163], passivePerkIds: [204, 207], bonusPerks: [{ id: 17, level: 2 }, { id: 16, level: 1 }, { id: 3, level: 1 }] },
  { id: 29, name: "Zombie", qualityId: 0, quality: "Common", price: { amount: 120, currency: "Hard" }, levelLock: 99999, prefab: "Zombie_1", kind: "summon", nameSource: "prefab (no localization name)" },
  { id: 30, name: "Elemental", qualityId: 0, quality: "Common", price: { amount: 120, currency: "Hard" }, levelLock: 99999, prefab: "Elemental_1", kind: "summon", nameSource: "prefab (no localization name)" },
];

const WEAPONS = [
  { id: 1, name: null, qualityId: 0, quality: "Common", price: { amount: 5000, currency: "Soft" }, levelLock: 2, damage: 100, shotsPerSecond: 0.5, prefab: "1_weapon_q1" },
  { id: 2, name: null, qualityId: 0, quality: "Common", price: { amount: 6000, currency: "Soft" }, levelLock: 3, damage: 117, shotsPerSecond: 0.45, prefab: "2_weapon_q1" },
  { id: 3, name: null, qualityId: 0, quality: "Common", price: { amount: 8500, currency: "Soft" }, levelLock: 5, damage: 92, shotsPerSecond: 0.6, prefab: "3_weapon_q1" },
  { id: 4, name: null, qualityId: 0, quality: "Common", price: { amount: 11000, currency: "Soft" }, levelLock: 6, damage: 145, shotsPerSecond: 0.4, prefab: "4_weapon_q1" },
  { id: 5, name: null, qualityId: 1, quality: "Uncommon", price: { amount: 48000, currency: "Soft" }, levelLock: 14, damage: 152, shotsPerSecond: 0.5, prefab: "5_weapon_q2" },
  { id: 6, name: null, qualityId: 1, quality: "Uncommon", price: { amount: 60000, currency: "Soft" }, levelLock: 17, damage: 177, shotsPerSecond: 0.45, prefab: "6_weapon_q2" },
  { id: 7, name: null, qualityId: 4, quality: "Legendary", price: { amount: 75000, currency: "Soft" }, levelLock: 22, damage: 637, shotsPerSecond: 0.45, prefab: "7_weapon_q2" },
  { id: 8, name: null, qualityId: 4, quality: "Legendary", price: { amount: 75000, currency: "Soft" }, levelLock: 22, damage: 545, shotsPerSecond: 0.5, prefab: "8_weapon_q2" },
  { id: 9, name: null, qualityId: 3, quality: "Heroic", price: { amount: 3, currency: "Offer" }, levelLock: 22, damage: 520, shotsPerSecond: 0.4, prefab: "9_weapon_q3" },
  { id: 10, name: null, qualityId: 4, quality: "Legendary", price: { amount: 75000, currency: "Soft" }, levelLock: 22, damage: 501, shotsPerSecond: 0.6, prefab: "10_weapon_q3" },
  { id: 11, name: null, qualityId: 3, quality: "Heroic", price: { amount: 5, currency: "Offer" }, levelLock: 22, damage: 419, shotsPerSecond: 0.45, prefab: "11_weapon_q3" },
  { id: 12, name: null, qualityId: 2, quality: "Rare", price: { amount: 75000, currency: "Soft" }, levelLock: 22, damage: 259, shotsPerSecond: 0.45, prefab: "12_weapon_q3" },
  { id: 13, name: null, qualityId: 3, quality: "Heroic", price: { amount: 1, currency: "Offer" }, levelLock: 22, damage: 330, shotsPerSecond: 0.6, prefab: "13_weapon_q4" },
  { id: 14, name: null, qualityId: 2, quality: "Rare", price: { amount: 75000, currency: "Soft" }, levelLock: 22, damage: 204, shotsPerSecond: 0.6, prefab: "14_weapon_q4" },
  { id: 15, name: null, qualityId: 2, quality: "Rare", price: { amount: 75000, currency: "Soft" }, levelLock: 22, damage: 321, shotsPerSecond: 0.4, prefab: "15_weapon_q4" },
  { id: 16, name: null, qualityId: 2, quality: "Rare", price: { amount: 75000, currency: "Soft" }, levelLock: 22, damage: 220, shotsPerSecond: 0.5, prefab: "16_weapon_q4" },
  { id: 17, name: null, qualityId: 1, quality: "Uncommon", price: { amount: 2, currency: "Offer" }, levelLock: 22, damage: 140, shotsPerSecond: 0.4, prefab: "17_weapon_q5" },
  { id: 18, name: null, qualityId: 1, quality: "Uncommon", price: { amount: 75000, currency: "Soft" }, levelLock: 22, damage: 177, shotsPerSecond: 0.6, prefab: "18_weapon_q5" },
  { id: 19, name: null, qualityId: 3, quality: "Heroic", price: { amount: 75000, currency: "Soft" }, levelLock: 22, damage: 359, shotsPerSecond: 0.5, prefab: "19_weapon_q5" },
  { id: 20, name: null, qualityId: 4, quality: "Legendary", price: { amount: 4, currency: "Offer" }, levelLock: 22, damage: 790, shotsPerSecond: 0.4, prefab: "20_weapon_q5" },
  { id: 21, name: null, qualityId: 4, quality: "Legendary", price: { amount: 123, currency: "Soft" }, levelLock: 99999, damage: 10, shotsPerSecond: 1, prefab: "21_weapon_zombie", availableInGame: false },
];

const EQUIP_WEAPONS = [
  { id: 1, name: "FAIRY TWIG", price: { amount: 8500, currency: "Soft" }, levelLock: 5, rotationSpeed: 900, abilities: [{ name: "BonusReward", value: 0.25 }, { name: "PoisonAttack", value: 0 }] },
  { id: 2, name: "ELDER SCROLL", price: { amount: 11000, currency: "Soft" }, levelLock: 6, rotationSpeed: 900, abilities: [{ name: "DistanceBonus", value: 1.5 }] },
  { id: 3, name: "MAGICIAN'S ROD", price: { amount: 75000, currency: "Soft" }, levelLock: 22, rotationSpeed: 900, abilities: [{ name: "SpeedBonus", value: 1.8 }, { name: "DistanceBonus", value: 2 }] },
  { id: 4, name: "CASTER NOTES", price: { amount: 60000, currency: "Soft" }, levelLock: 17, rotationSpeed: 900, abilities: [{ name: "LiveChanceBonus", value: 0 }, { name: "PoisonAttack", value: 0 }] },
  { id: 5, name: "MASTER BONE", price: { amount: 5000, currency: "Soft" }, levelLock: 2, rotationSpeed: 1000, abilities: [{ name: "GoesThroughTheEnemies", value: 0 }] },
  { id: 6, name: "PHOENIX FEATHER", price: { amount: 6000, currency: "Soft" }, levelLock: 3, rotationSpeed: 1500, abilities: [{ name: "SpeedBonus", value: 1.3 }] },
  { id: 7, name: "FORK OF POWER", price: { amount: 48000, currency: "Soft" }, levelLock: 14, rotationSpeed: 1500, abilities: [{ name: "SpeedBonus", value: 1.8 }] },
  { id: 8, name: "MIRACLE HERB", price: { amount: 90000, currency: "Soft" }, levelLock: 24, rotationSpeed: 1500, abilities: [{ name: "SpeedBonus", value: 1.8 }, { name: "PoisonAttack", value: 0 }] },
  { id: 9, name: "OLD STAFF", price: { amount: 17000, currency: "Soft" }, levelLock: 9, rotationSpeed: 1500, abilities: [{ name: "SpeedBonus", value: 1.8 }, { name: "PoisonAttack", value: 0 }] },
  { id: 10, name: "EXPLOSIVE STICK", price: { amount: 1500, currency: "Soft" }, levelLock: 0, rotationSpeed: 1500, abilities: [{ name: "SpeedBonus", value: 1.2 }] },
  { id: 11, name: "ABOMINATION STAFF", price: { amount: 12000, currency: "Soft" }, levelLock: 7, rotationSpeed: 1500, abilities: [{ name: "SpeedBonus", value: 1.5 }] },
  { id: 12, name: "FOLIO OF FROST", price: { amount: 70000, currency: "Soft" }, levelLock: 20, rotationSpeed: 1500, abilities: [{ name: "SpeedBonus", value: 1.8 }, { name: "PoisonAttack", value: 0 }] },
  { id: 13, name: "FIRE WAND", price: { amount: 14000, currency: "Soft" }, levelLock: 8, rotationSpeed: 1500, abilities: [{ name: "SpeedBonus", value: 1.5 }], specialBullet: "DoubleTogether" },
  { id: 14, name: "MANUSCRIPT OF FLAMES", price: { amount: 57000, currency: "Soft" }, levelLock: 16, rotationSpeed: 1500, abilities: [{ name: "SpeedBonus", value: 1.5 }, { name: "DistanceBonus", value: 1.5 }], specialBullet: "DoubleOneByOne" },
  { id: 15, name: "ICE WAND", price: { amount: 9500, currency: "Soft" }, levelLock: 11, rotationSpeed: 1500, abilities: [{ name: "PoisonAttack", value: 0 }], specialBullet: "TrippleCone" },
  { id: 16, name: "VOLCANO RHAPSODY", price: { amount: 28000, currency: "Soft" }, levelLock: 11, rotationSpeed: 1500, abilities: [{ name: "GoesThroughTheEnemies", value: 0 }, { name: "SpeedBonus", value: 1.5 }], specialBullet: "TrippleRightLeft" },
  { id: 17, name: "RUBY STAFF", price: { amount: 21000, currency: "Soft" }, levelLock: 10, rotationSpeed: 1500, abilities: [{ name: "PoisonAttack", value: 0 }, { name: "SpeedBonus", value: 1.5 }], specialBullet: "DoubleTogether" },
  { id: 18, name: "NECRONOMICON", price: { amount: 37000, currency: "Soft" }, levelLock: 13, rotationSpeed: 1500, abilities: [{ name: "SpeedBonus", value: 1.5 }, { name: "PoisonAttack", value: 0 }], specialBullet: "DoubleOneByOne" },
  { id: 19, name: "FAIRY LOG", price: { amount: 120000, currency: "Soft" }, levelLock: 26, rotationSpeed: 1500, abilities: [{ name: "SpeedBonus", value: 1.5 }, { name: "PoisonAttack", value: 0 }], specialBullet: "TrippleCone" },
  { id: 20, name: "DIVINE POEM", price: { amount: 26000, currency: "Soft" }, levelLock: 24, rotationSpeed: 1500, abilities: [{ name: "PoisonAttack", value: 0 }, { name: "SpeedBonus", value: 1.5 }], specialBullet: "TrippleRightLeft" },
  { id: 21, name: "NZAPPA-ZAP", price: { amount: 31000, currency: "Soft" }, levelLock: 12, rotationSpeed: 700, abilities: [{ name: "BonusReward", value: 0.7 }] },
  { id: 22, name: "DISINTEGRATOR", price: { amount: 34000, currency: "Soft" }, levelLock: 12, rotationSpeed: 900, abilities: [{ name: "GoesThroughTheEnemies", value: 0 }, { name: "DistanceBonus", value: 1.5 }] },
  { id: 23, name: "TOMAHAWK", price: { amount: 23000, currency: "Soft" }, levelLock: 10, rotationSpeed: 900, abilities: [{ name: "GoesThroughTheEnemies", value: 0 }, { name: "LiveChanceBonus", value: 0 }] },
  { id: 24, name: "AXE", price: { amount: 0, currency: "Soft" }, levelLock: 0, rotationSpeed: 900, abilities: [{ name: "BonusReward", value: 0.2 }] },
  { id: 25, name: "CUTTER", price: { amount: 2500, currency: "Soft" }, levelLock: 0, rotationSpeed: 900, abilities: [{ name: "PoisonAttack", value: 0 }] },
  { id: 26, name: "PICKAXE", price: { amount: 16000, currency: "Soft" }, levelLock: 8, rotationSpeed: 800, abilities: [{ name: "BonusReward", value: 0.35 }, { name: "SpeedBonus", value: 1.3 }] },
  { id: 27, name: "AXE OF INFINITY", price: { amount: 52000, currency: "Soft" }, levelLock: 15, rotationSpeed: 750, abilities: [{ name: "SpeedBonus", value: 1.3 }] },
  { id: 28, name: "FLAMINGO", price: { amount: 55000, currency: "Soft" }, levelLock: 15, rotationSpeed: 900, abilities: [{ name: "LiveChanceBonus", value: 0 }] },
  { id: 29, name: "SHORT BLADE", price: { amount: 65000, currency: "Soft" }, levelLock: 18, rotationSpeed: 800, abilities: [{ name: "BonusReward", value: 0.75 }, { name: "SpeedBonus", value: 1.5 }] },
  { id: 30, name: "STING", price: { amount: 3500, currency: "Soft" }, levelLock: 1, rotationSpeed: 900, abilities: [{ name: "DistanceBonus", value: 1.5 }] },
  { id: 31, name: "SWORD BREAKER", price: { amount: 110000, currency: "Soft" }, levelLock: 26, rotationSpeed: 900, abilities: [{ name: "SpeedBonus", value: 1.3 }, { name: "PoisonAttack", value: 0 }] },
  { id: 32, name: "REAPER", price: { amount: 7500, currency: "Soft" }, levelLock: 4, rotationSpeed: 900, abilities: [{ name: "LiveChanceBonus", value: 0 }] },
  { id: 33, name: "SNAKE FANG", price: { amount: 68000, currency: "Soft" }, levelLock: 20, rotationSpeed: 800, abilities: [{ name: "SpeedBonus", value: 1.5 }, { name: "PoisonAttack", value: 0 }] },
  { id: 34, name: "BLOODSTONE", price: { amount: 13000, currency: "Soft" }, levelLock: 7, rotationSpeed: 900, abilities: [{ name: "GoesThroughTheEnemies", value: 0 }] },
  { id: 35, name: "SPIDER SWORD", price: { amount: 44000, currency: "Soft" }, levelLock: 14, rotationSpeed: 900, abilities: [{ name: "SpeedBonus", value: 1.3 }, { name: "DistanceBonus", value: 1.3 }] },
  { id: 36, name: "DEVIL'S DAGGER", price: { amount: 80000, currency: "Soft" }, levelLock: 22, rotationSpeed: 800, abilities: [{ name: "BonusReward", value: 1 }, { name: "PoisonAttack", value: 0 }] },
  { id: 37, name: "GHOST KNIFE", price: { amount: 41000, currency: "Soft" }, levelLock: 13, rotationSpeed: 900, abilities: [{ name: "BonusReward", value: 0.5 }, { name: "SpeedBonus", value: 1.3 }] },
  { id: 38, name: "DEMON CALLER", price: { amount: 100000, currency: "Soft" }, levelLock: 26, rotationSpeed: 900, abilities: [{ name: "SpeedBonus", value: 1.5 }, { name: "LiveChanceBonus", value: 0 }] },
  { id: 39, name: "DEADLY SIN", price: { amount: 62000, currency: "Soft" }, levelLock: 18, rotationSpeed: 800, abilities: [{ name: "SpeedBonus", value: 1.5 }, { name: "BonusReward", value: 0.75 }] },
  { id: 40, name: "CHOPPER", price: { amount: 19000, currency: "Soft" }, levelLock: 9, rotationSpeed: 900, abilities: [{ name: "GoesThroughTheEnemies", value: 0 }, { name: "DistanceBonus", value: 1.5 }] },
  { id: 41, name: "GIFT!", price: { amount: 1, currency: "Offer" }, levelLock: 0, rotationSpeed: 900, abilities: [{ name: "SpeedBonus", value: 1.5 }, { name: "GiftToEveryone", value: 0 }] },
  { id: 42, name: "CANDY", price: { amount: 1, currency: "Offer" }, levelLock: 0, rotationSpeed: 900, abilities: [{ name: "SpeedBonus", value: 1.7 }, { name: "CandyPoison", value: 0 }] },
];

const EQUIP_ITEMS = [
  { kind: "armor", id: 1, name: "RAGS", qualityId: 0, quality: "Common", bonusDamage: 0, bonusHealth: 100, bonusMoveSpeed: 0.25 },
  { kind: "armor", id: 2, name: "SHIRT", qualityId: 0, quality: "Common", bonusDamage: 0, bonusHealth: 110 },
  { kind: "armor", id: 3, name: "CAPE", qualityId: 0, quality: "Common", bonusDamage: 0, bonusHealth: 102, bonusMoveSpeed: 0.75 },
  { kind: "armor", id: 4, name: "RIPPED PONCHO", qualityId: 0, quality: "Common", bonusDamage: 0, bonusHealth: 112, bonusMoveSpeed: 0.5 },
  { kind: "armor", id: 5, name: "CLOAK", qualityId: 1, quality: "Uncommon", bonusDamage: 0, bonusHealth: 150, bonusMoveSpeed: 0.25, perks: [{ id: 27, level: 1 }] },
  { kind: "armor", id: 6, name: "VEST", qualityId: 1, quality: "Uncommon", bonusDamage: 0, bonusHealth: 167, perks: [{ id: 22, level: 1 }] },
  { kind: "armor", id: 7, name: "ROBE", qualityId: 1, quality: "Uncommon", bonusDamage: 0, bonusHealth: 156, bonusMoveSpeed: 0.75, perks: [{ id: 15, level: 1 }] },
  { kind: "armor", id: 8, name: "MANTLE", qualityId: 1, quality: "Uncommon", bonusDamage: 0, bonusHealth: 170, bonusMoveSpeed: 0.5, perks: [{ id: 17, level: 1 }] },
  { kind: "armor", id: 9, name: "SAKURA", qualityId: 2, quality: "Rare", bonusDamage: 0, bonusHealth: 223, bonusMoveSpeed: 0.25, perks: [{ id: 1, level: 1 }, { id: 23, level: 1 }] },
  { kind: "armor", id: 10, name: "VAMPIRE CLOAK", qualityId: 2, quality: "Rare", bonusDamage: 0, bonusHealth: 242, perks: [{ id: 18, level: 1 }, { id: 26, level: 1 }] },
  { kind: "armor", id: 11, name: "SNOWY ROBE", qualityId: 2, quality: "Rare", bonusDamage: 0, bonusHealth: 228, bonusMoveSpeed: 0.75, perks: [{ id: 28, level: 1 }, { id: 24, level: 1 }] },
  { kind: "armor", id: 12, name: "BUG ARMOR", qualityId: 2, quality: "Rare", bonusDamage: 0, bonusHealth: 248, bonusMoveSpeed: 0.5, perks: [{ id: 16, level: 1 }, { id: 27, level: 1 }] },
  { kind: "armor", id: 13, name: "DRAGON CHEST", qualityId: 3, quality: "Heroic", bonusDamage: 0, bonusHealth: 360, bonusMoveSpeed: 0.25, perks: [{ id: 2, level: 2 }, { id: 25, level: 1 }] },
  { kind: "armor", id: 14, name: "ASTRAL ARMOR", qualityId: 3, quality: "Heroic", bonusDamage: 0, bonusHealth: 394, perks: [{ id: 16, level: 2 }, { id: 1, level: 1 }] },
  { kind: "armor", id: 15, name: "ICE ARMOR", qualityId: 3, quality: "Heroic", bonusDamage: 0, bonusHealth: 369, bonusMoveSpeed: 0.75, perks: [{ id: 15, level: 2 }, { id: 17, level: 1 }] },
  { kind: "armor", id: 16, name: "PATRIARCH'S GUARDIAN", qualityId: 3, quality: "Heroic", bonusDamage: 0, bonusHealth: 402, bonusMoveSpeed: 0.5, perks: [{ id: 18, level: 2 }, { id: 24, level: 1 }] },
  { kind: "armor", id: 17, name: "WIND CUIRASS", qualityId: 4, quality: "Legendary", bonusDamage: 0, bonusHealth: 548, bonusMoveSpeed: 0.25, perks: [{ id: 24, level: 2 }, { id: 15, level: 1 }, { id: 28, level: 1 }] },
  { kind: "armor", id: 18, name: "ABOMINATION CUIRASS", qualityId: 4, quality: "Legendary", bonusDamage: 0, bonusHealth: 600, perks: [{ id: 1, level: 2 }, { id: 16, level: 1 }, { id: 15, level: 1 }] },
  { kind: "armor", id: 19, name: "FLAME CUIRASS", qualityId: 4, quality: "Legendary", bonusDamage: 0, bonusHealth: 561, bonusMoveSpeed: 0.75, perks: [{ id: 28, level: 2 }, { id: 18, level: 1 }, { id: 15, level: 1 }] },
  { kind: "armor", id: 20, name: "LIGHTNING ARMOR", qualityId: 4, quality: "Legendary", bonusDamage: 0, bonusHealth: 611, bonusMoveSpeed: 0.5, perks: [{ id: 17, level: 2 }, { id: 16, level: 1 }, { id: 5, level: 1 }] },
  { kind: "ring", id: 1, name: "SILVER RING", qualityId: 0, quality: "Common", bonusDamage: 7, bonusHealth: 15 },
  { kind: "ring", id: 2, name: "RING OF LIFE", qualityId: 0, quality: "Common", bonusDamage: 0, bonusHealth: 30 },
  { kind: "ring", id: 3, name: "RING OF POWER", qualityId: 0, quality: "Common", bonusDamage: 15, bonusHealth: 0 },
  { kind: "ring", id: 4, name: "RING OF TELEKINESIS", qualityId: 0, quality: "Common", bonusDamage: 2, bonusHealth: 5, perks: [{ id: 1, level: 1 }] },
  { kind: "ring", id: 5, name: "RING OF SPEED", qualityId: 1, quality: "Uncommon", bonusDamage: 15, bonusHealth: 30, perks: [{ id: 5, level: 1 }] },
  { kind: "ring", id: 6, name: "SNAKE RING", qualityId: 1, quality: "Uncommon", bonusDamage: 0, bonusHealth: 60, perks: [{ id: 3, level: 1 }] },
  { kind: "ring", id: 7, name: "RING OF MIGHT", qualityId: 1, quality: "Uncommon", bonusDamage: 30, bonusHealth: 0, perks: [{ id: 16, level: 1 }] },
  { kind: "ring", id: 8, name: "RING OF AGILITY", qualityId: 1, quality: "Uncommon", bonusDamage: 7, bonusHealth: 15, perks: [{ id: 27, level: 1 }, { id: 3, level: 1 }] },
  { kind: "ring", id: 9, name: "DOUBLE-CHARGED RING", qualityId: 2, quality: "Rare", bonusDamage: 22, bonusHealth: 45, perks: [{ id: 17, level: 1 }, { id: 2, level: 1 }] },
  { kind: "ring", id: 10, name: "RING OF POISONOUS TENTACLES", qualityId: 2, quality: "Rare", bonusDamage: 0, bonusHealth: 90, perks: [{ id: 15, level: 1 }, { id: 28, level: 1 }] },
  { kind: "ring", id: 11, name: "RING OF FALCON'S EYES", qualityId: 2, quality: "Rare", bonusDamage: 45, bonusHealth: 0, perks: [{ id: 1, level: 2 }] },
  { kind: "ring", id: 12, name: "RING OF MUTILATION", qualityId: 2, quality: "Rare", bonusDamage: 15, bonusHealth: 30, perks: [{ id: 3, level: 2 }, { id: 16, level: 1 }] },
  { kind: "ring", id: 13, name: "RING OF GIANTS' POWER", qualityId: 3, quality: "Heroic", bonusDamage: 30, bonusHealth: 60, perks: [{ id: 2, level: 2 }, { id: 16, level: 1 }] },
  { kind: "ring", id: 14, name: "RING OF ABSOLUTE PROTECTION", qualityId: 3, quality: "Heroic", bonusDamage: 0, bonusHealth: 120, perks: [{ id: 15, level: 2 }, { id: 24, level: 1 }] },
  { kind: "ring", id: 15, name: "RING OF THE DEATH CALL", qualityId: 3, quality: "Heroic", bonusDamage: 60, bonusHealth: 0, perks: [{ id: 17, level: 2 }, { id: 16, level: 1 }] },
  { kind: "ring", id: 16, name: "KUNG FU STYLE RING", qualityId: 3, quality: "Heroic", bonusDamage: 22, bonusHealth: 45, perks: [{ id: 18, level: 2 }, { id: 5, level: 1 }, { id: 15, level: 1 }] },
  { kind: "ring", id: 17, name: "TIME RULER'S RING", qualityId: 4, quality: "Legendary", bonusDamage: 30, bonusHealth: 75, perks: [{ id: 5, level: 2 }, { id: 2, level: 1 }, { id: 3, level: 1 }] },
  { kind: "ring", id: 18, name: "RELICT OF MASS DESTRUCTION", qualityId: 4, quality: "Legendary", bonusDamage: 0, bonusHealth: 150, perks: [{ id: 5, level: 2 }, { id: 1, level: 1 }, { id: 3, level: 1 }] },
  { kind: "ring", id: 19, name: "RING OF THOUSAND MISSILES", qualityId: 4, quality: "Legendary", bonusDamage: 75, bonusHealth: 0, perks: [{ id: 2, level: 2 }, { id: 16, level: 3 }, { id: 17, level: 3 }] },
  { kind: "ring", id: 20, name: "RING OF GHOSTS", qualityId: 4, quality: "Legendary", bonusDamage: 30, bonusHealth: 60, perks: [{ id: 15, level: 3 }, { id: 18, level: 3 }, { id: 17, level: 2 }] },
];

const PERKS = [
  { id: 1, name: "Throw distance", kind: "perk", typeId: 1, type: "ThrowDistance", inPerksData: true, weight: 10, upgrades: [1, 1.5, 1.7, 1.9, 2] },
  { id: 2, name: "Projectile speed", kind: "perk", typeId: 2, type: "BulletSpeed", inPerksData: true, minLevel: 2, weight: 10, upgrades: [1, 1.2, 1.27, 1.35, 1.4] },
  { id: 3, name: "Reload speed", kind: "perk", typeId: 3, type: "ReloadSpeed", inPerksData: true, weight: 10, upgrades: [1, 0.7, 0.5, 0.45, 0.4] },
  { id: 4, name: "Projectile size", kind: "perk", typeId: 4, type: "BulletSize", inPerksData: true, minLevel: 2, weight: 10, upgrades: [1, 1.3, 1.5, 1.7, 1.85, 2] },
  { id: 5, name: "Move speed", kind: "perk", typeId: 5, type: "MoveSpeed", inPerksData: true, weight: 10, upgrades: [0, 0.4, 0.7, 0.9, 1.1, 1.2, 1.3, 1.4] },
  { id: 7, name: "Enemy penetration", kind: "perk", typeId: 7, type: "BulletPlayersPenetration", inPerksData: true, minLevel: 2, weight: 20, upgrades: [0] },
  { id: 8, name: "Wall penetration", kind: "perk", typeId: 8, type: "BulletObstaclesPenetration", inPerksData: true, minLevel: 2, weight: 20, upgrades: [0] },
  { id: 10, name: "Rebound from walls", kind: "perk", typeId: 10, type: "BulletObstaclesRebound", inPerksData: true, minLevel: 3, weight: 20, upgrades: [0] },
  { id: 11, name: "Poison", kind: "perk", typeId: 15, type: "BulletPoison", inPerksData: true, weight: 30, upgrades: [0, 30, 60, 90, 120, 150, 180, 210, 240, 270] },
  { id: 12, name: "New throwing style", kind: "perk", typeId: 12, type: "FiremodeSides", inPerksData: true, minLevel: 4, weight: 40, upgrades: [0.5, 0.6, 0.7, 0.8, 0.9, 1] },
  { id: 13, name: "New throwing style", kind: "perk", typeId: 13, type: "FiremodeBack", inPerksData: true, minLevel: 4, weight: 40, upgrades: [0.5, 0.6, 0.7, 0.8, 0.9, 1] },
  { id: 14, name: "Extra projectile", kind: "perk", typeId: 11, type: "ExtraBullet", inPerksData: true, minLevel: 3, weight: 10, upgrades: [0.6, 0.5, 0.4] },
  { id: 15, name: "Increased max health", kind: "perk", typeId: 17, type: "MaxHealth", inPerksData: true, weight: 10, upgrades: [1, 1.25, 1.25, 1.25, 1.25, 1.25, 1.25, 1.25, 1.25, 1.25] },
  { id: 16, name: "Increased damage", kind: "perk", typeId: 18, type: "Damage", inPerksData: true, weight: 10, upgrades: [1, 1.15, 1.15, 1.15, 1.15, 1.15, 1.15, 1.15, 1.15, 1.15] },
  { id: 17, name: "Increased crit chance", kind: "perk", typeId: 19, type: "CritChance", inPerksData: true, weight: 10, upgrades: [1, 1.05, 1.05, 1.05, 1.05, 1.05, 1.05, 1.05, 1.05, 1.05] },
  { id: 18, name: "Punch damage", kind: "perk", typeId: 20, type: "Punch", inPerksData: true, weight: 15, upgrades: [0, 100, 250, 400, 500] },
  { id: 19, name: "Spinning sword", kind: "perk", typeId: 21, type: "RotatingWeapon1", inPerksData: true, minLevel: 2, weight: 15, upgrades: [0, 1, 2, 3, 4] },
  { id: 21, name: "Exp bonus", kind: "perk", typeId: 24, type: "BonusExp", inPerksData: true, upgrades: [1, 1.15, 1.3, 1.4, 1.5] },
  { id: 22, name: "Coins bonus", kind: "perk", typeId: 23, type: "BonusGold", inPerksData: true, upgrades: [1, 1.15, 1.3, 1.4, 1.5] },
  { id: 23, name: "Battle exp bonus", kind: "perk", typeId: 25, type: "BonusInGameExp", inPerksData: true, upgrades: [1, 1.15, 1.3, 1.4, 1.5] },
  { id: 24, name: "Regeneration", kind: "perk", typeId: 26, type: "HealOverTime", inPerksData: true, weight: 15, upgrades: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18] },
  { id: 25, name: "Poison protection", kind: "perk", typeId: 30, type: "LowerDamageFromPoison", inPerksData: true, upgrades: [1, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1] },
  { id: 26, name: "Protection from punches", kind: "perk", typeId: 28, type: "LowerDamageFromPunches", inPerksData: true, upgrades: [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2] },
  { id: 27, name: "Protection from traps", kind: "perk", typeId: 29, type: "LowerDamageFromTraps", inPerksData: true, upgrades: [1, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1] },
  { id: 28, name: "Thick Skin", kind: "perk", typeId: 27, type: "LowerDamageFromWeapons", inPerksData: true, upgrades: [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2] },
  { id: 29, name: "Sweet poison", kind: "perk", typeId: 31, type: "CandyPoison", inPerksData: true, upgrades: [1] },
  { id: 30, name: "Gifts for everyone!", kind: "perk", typeId: 32, type: "GiftForEveryone", inPerksData: true, upgrades: [1] },
  { id: 31, name: "Fire Area", kind: "perk", typeId: 33, type: "FireArea", inPerksData: true, nameSource: "type name", upgrades: [1, 1, 1, 1, 1] },
  { id: 32, name: "Split Bullet", kind: "perk", typeId: 34, type: "SplitBullet", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 33, name: "Lightning", kind: "perk", typeId: 35, type: "Lightning", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 34, name: "Auto Aim", kind: "perk", typeId: 36, type: "AutoAim", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 35, name: "Frost", kind: "perk", typeId: 37, type: "Frost", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 36, name: "Fire Dot", kind: "perk", typeId: 42, type: "FireDot", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 37, name: "Lifesteal", kind: "perk", typeId: 43, type: "Lifesteal", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 38, name: "Dirt", kind: "perk", typeId: 44, type: "Dirt", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 39, name: "Bonus Damage", kind: "perk", typeId: 45, type: "BonusDamage", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 40, name: "AoE Damage", kind: "perk", typeId: 46, type: "AoeDamage", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 41, name: "Players Penetration", kind: "perk", typeId: 47, type: "PlayersPenetration", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 42, name: "Change Damage After Hit", kind: "perk", typeId: 48, type: "ChangeDamageAfterHit", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 43, name: "Push", kind: "perk", typeId: 49, type: "Push", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 44, name: "Stun", kind: "perk", typeId: 50, type: "Stun", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 45, name: "Obstacles Penetration", kind: "perk", typeId: 51, type: "ObstaclesPenetration", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 46, name: "Shotgun", kind: "perk", typeId: 52, type: "Shotgun", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 47, name: "Icicle Split", kind: "perk", typeId: 53, type: "IcicleSplit", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 48, name: "Fire Trail", kind: "perk", typeId: 54, type: "FireTrail", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 49, name: "Snowball", kind: "perk", typeId: 55, type: "Snowball", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 50, name: "Heal Drop", kind: "perk", typeId: 56, type: "HealDrop", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 51, name: "Insta Bullet", kind: "perk", typeId: 57, type: "InstaBullet", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 52, name: "Burn In Radius", kind: "perk", typeId: 58, type: "BurnInRadius", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 53, name: "Lightning In Radius", kind: "perk", typeId: 59, type: "LightningInRadius", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 54, name: "Stone Form", kind: "perk", typeId: 60, type: "StoneForm", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 55, name: "Whirl", kind: "perk", typeId: 61, type: "Whirl", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 56, name: "Wave", kind: "perk", typeId: 62, type: "Wave", inPerksData: true, nameSource: "type name", upgrades: [1] },
  { id: 100, name: "Fire", kind: "element", typeId: 38, type: "ElementFire", inPerksData: true, upgrades: [0, 0, 0] },
  { id: 101, name: "Water", kind: "element", typeId: 39, type: "ElementWater", inPerksData: true, upgrades: [0, 0, 0] },
  { id: 102, name: "Earth", kind: "element", typeId: 40, type: "ElementEarth", inPerksData: true, upgrades: [0, 0, 0] },
  { id: 151, name: "Dash", kind: "active", typeId: 63, type: "Dash", inPerksData: true, reloadTime: 3, upgrades: [3] },
  { id: 152, name: "Shadow Dash", kind: "active", typeId: 64, type: "ShadowDash", inPerksData: true, reloadTime: 5, upgrades: [3] },
  { id: 153, name: "Attack Dash", kind: "active", typeId: 65, type: "AttackDash", inPerksData: true, reloadTime: 6, upgrades: [1] },
  { id: 154, name: "Barrier", kind: "active", typeId: 66, type: "Wall", inPerksData: false, reloadTime: 8, upgrades: [3] },
  { id: 155, name: "Shield", kind: "active", typeId: 67, type: "Shield", inPerksData: false, reloadTime: 8, upgrades: [3] },
  { id: 156, name: "Invisibility", kind: "active", typeId: 68, type: "Invisiable", inPerksData: false, reloadTime: 10, upgrades: [5] },
  { id: 157, name: "Astral Form", kind: "active", typeId: 69, type: "AstralForm", inPerksData: false, reloadTime: 10, upgrades: [5] },
  { id: 158, name: "Onslaught", kind: "active", typeId: 70, type: "MeleeAttack", inPerksData: false, reloadTime: 5, upgrades: [1] },
  { id: 159, name: "Stun", kind: "active", typeId: 71, type: "MeleeStun", inPerksData: false, reloadTime: 6, upgrades: [1] },
  { id: 160, name: "Whirlwind", kind: "active", typeId: 72, type: "CircleAttack", inPerksData: false, reloadTime: 5, upgrades: [0.7] },
  { id: 161, name: "Frostbite", kind: "active", typeId: 73, type: "Frostbite", inPerksData: false, reloadTime: 8, upgrades: [1] },
  { id: 162, name: "Overcharge", kind: "active", typeId: 75, type: "Rage", inPerksData: false, reloadTime: 15, upgrades: [6] },
  { id: 163, name: "Summon Zombie", kind: "active", typeId: 76, type: "SummonZombie", inPerksData: false, reloadTime: 10, upgrades: [0.5, 0.5, 5] },
  { id: 164, name: "Summon Elemental", kind: "active", typeId: 77, type: "SummonElemental", inPerksData: false, reloadTime: 10, upgrades: [3, 0.5, 0] },
  { id: 200, name: "Vampirism", kind: "passive", typeId: 78, type: "pVampiric", inPerksData: false, upgrades: [0.1] },
  { id: 201, name: "Passion", kind: "passive", typeId: 79, type: "pPassion", inPerksData: false, reloadTime: 5, upgrades: [1.5] },
  { id: 202, name: "Pursuit", kind: "passive", typeId: 80, type: "pPursuit", inPerksData: false, reloadTime: 5, upgrades: [1.15] },
  { id: 203, name: "Adrenaline", kind: "passive", typeId: 81, type: "pAdrenalin", inPerksData: false, reloadTime: 3, upgrades: [0.8] },
  { id: 204, name: "Absorption", kind: "passive", typeId: 82, type: "pAbsorption", inPerksData: false, upgrades: [40] },
  { id: 205, name: "Blood Lust", kind: "passive", typeId: 83, type: "pBloodLust", inPerksData: false, reloadTime: 5, upgrades: [1.2] },
  { id: 206, name: "Excitement", kind: "passive", typeId: 84, type: "pExcitement", inPerksData: false, reloadTime: 5, upgrades: [1.3] },
  { id: 207, name: "Murderer", kind: "passive", typeId: 85, type: "pMurderer", inPerksData: false, upgrades: [1.05] },
  { id: 208, name: "Evasion", kind: "passive", typeId: 86, type: "pEvasion", inPerksData: false, upgrades: [0.1] },
  { id: 209, name: "Revenge", kind: "passive", typeId: 87, type: "pRevenge", inPerksData: false, upgrades: [0.5] },
  { id: 210, name: "Curse", kind: "passive", typeId: 88, type: "pCurse", inPerksData: false, reloadTime: 2, upgrades: [0.6] },
  { id: 211, name: "Immortality", kind: "passive", typeId: 89, type: "pImmortality", inPerksData: false, reloadTime: 60 },
  { id: 212, name: "Berserk", kind: "passive", typeId: 90, type: "pBerserk", inPerksData: false },
  { id: 213, name: "Collector", kind: "passive", typeId: 91, type: "pCollector", inPerksData: false, upgrades: [10] },
  { id: 214, name: "Alchemist", kind: "passive", typeId: 92, type: "pAlchemist", inPerksData: false, upgrades: [2] },
  { id: 215, name: "Flame Aura", kind: "passive", typeId: 93, type: "pFlameAura", inPerksData: false, upgrades: [20] },
  { id: 216, name: "Flame Footprints", kind: "passive", typeId: 94, type: "pFieryFootprints", inPerksData: false },
];

const SPELLS = [
  { key: "additional spell stone peace", stringId: "a", name: null, elements: [], perks: [{ id: 40, value: 0.5 }] },
  { key: "earth earth earth", stringId: "a", name: "Stone ram", elements: ["earth", "earth", "earth"], perks: [{ id: 44, value: 2 }, { id: 54, value: 0.25 }, { id: 41, value: 0 }] },
  { key: "additional spell icicle", stringId: "b", name: null, elements: [], perks: [{ id: 35, value: 3 }] },
  { key: "earth earth water", stringId: "b", name: "Ice crystal", elements: ["water", "earth", "earth"], perks: [{ id: 44, value: 2 }, { id: 47, value: 0 }] },
  { key: "earth earth", stringId: "c", name: "Boulder", elements: ["earth", "earth"], perks: [{ id: 44, value: 2 }, { id: 43, value: 10 }] },
  { key: "earth water water", stringId: "d", name: "Avalanche", elements: ["water", "water", "earth"], perks: [{ id: 49, value: 0 }, { id: 50, value: 1 }] },
  { key: "earth water", stringId: "e", name: "Ice lance", elements: ["water", "earth"], perks: [{ id: 41, value: 0 }, { id: 35, value: 2 }] },
  { key: "earth", stringId: "f", name: "Lump of dirt", elements: ["earth"], perks: [{ id: 38, value: 3 }] },
  { key: "fire earth earth", stringId: "g", name: "Eruption", elements: ["fire", "earth", "earth"], perks: [{ id: 44, value: 2 }, { id: 48, value: 5 }] },
  { key: "fire earth water", stringId: "h", name: "Elemental storm", elements: ["fire", "water", "earth"], perks: [{ id: 41, value: 0 }, { id: 55, value: 0.25 }, { id: 37, value: 0.1 }, { id: 10, value: 0 }] },
  { key: "fire earth", stringId: "i", name: "Meteor", elements: ["fire", "earth"], perks: [{ id: 36, value: 0.2 }, { id: 31, value: 5 }] },
  { key: "fire fire earth", stringId: "k", name: "Cluster bomb", elements: ["fire", "fire", "earth"], perks: [{ id: 36, value: 0.2 }, { id: 31, value: 5 }, { id: 32, value: 0 }, { id: 40, value: 0.5 }] },
  { key: "fire fire fire", stringId: "l", name: "Supernova", elements: ["fire", "fire", "fire"], perks: [{ id: 41, value: 0 }, { id: 40, value: 1 }, { id: 52, value: 0.05 }] },
  { key: "fire fire water", stringId: "m", name: "Storm front", elements: ["fire", "fire", "water"], perks: [{ id: 41, value: 0 }, { id: 53, value: 5 }] },
  { key: "fire fire", stringId: "n", name: "Explosive salvo", elements: ["fire", "fire"], perks: [{ id: 36, value: 0.2 }, { id: 39, value: 1.2 }, { id: 40, value: 0.5 }] },
  { key: "fire water water", stringId: "o", name: "Thunderbolt", elements: ["fire", "water", "water"], perks: [{ id: 51, value: 0 }, { id: 44, value: 1 }, { id: 41, value: 0 }] },
  { key: "fire water", stringId: "p", name: "Lightning ball", elements: ["fire", "water"], perks: [{ id: 34, value: 0.05 }, { id: 41, value: 0 }, { id: 42, value: 0.5 }] },
  { key: "fire", stringId: "q", name: "Fire ball", elements: ["fire"], perks: [{ id: 36, value: 0.2 }] },
  { key: "water water water", stringId: "r", name: "Tsunami", elements: ["water", "water", "water"], perks: [{ id: 37, value: 0.1 }, { id: 41, value: 0 }, { id: 43, value: 10 }, { id: 56, value: 4 }] },
  { key: "water water", stringId: "s", name: "Spray", elements: ["water", "water"], perks: [{ id: 37, value: 0.02 }, { id: 46, value: 7 }] },
  { key: "water", stringId: "t", name: "Blob of water", elements: ["water"], perks: [{ id: 37, value: 0.1 }] },
  { key: "default", stringId: "u", name: "Magic ball", elements: [], perks: [] },
];

const LEAGUES = [
  {
    index: 0, name: "Bronze league", nameInferred: true,
    worlds: [
      { id: 1, name: "TIR NA NOG", expModifier: 0.7, arenas: [{ id: 1, scene: "MagicaMap1-1", bots: 15, unlockArenaId: 0 }, { id: 2, scene: "MagicaMap1-2", bots: 20, unlockArenaId: 0 }, { id: 3, scene: "MagicaMap1-3", bots: 25, unlockArenaId: 0 }] },
      { id: 2, name: "TAKAMAGAHARA", expModifier: 0.8, arenas: [{ id: 11, scene: "MagicaMap2-1", bots: 20, unlockArenaId: 3 }, { id: 12, scene: "MagicaMap2-2", bots: 25, unlockArenaId: 0 }, { id: 13, scene: "MagicaMap2-3", bots: 30, unlockArenaId: 0 }] },
      { id: 3, name: "TARTARUS", expModifier: 1, arenas: [{ id: 21, scene: "MagicaMap3-1", bots: 20, unlockArenaId: 13 }, { id: 22, scene: "MagicaMap3-2", bots: 25, unlockArenaId: 0 }, { id: 23, scene: "MagicaMap3-3", bots: 30, unlockArenaId: 0 }] },
      { id: 4, name: "ANTILLIA", expModifier: 1, arenas: [{ id: 25, scene: "MagicaMap4-1", bots: 20, unlockArenaId: 23 }, { id: 26, scene: "MagicaMap4-2", bots: 25, unlockArenaId: 0 }, { id: 27, scene: "MagicaMap4-3", bots: 30, unlockArenaId: 0 }] },
      { id: 5, name: "NIFLHEIM", expModifier: 1.2, arenas: [{ id: 31, scene: "World4_Arena0", bots: 20, unlockArenaId: 27 }, { id: 32, scene: "World4_Arena1", bots: 25, unlockArenaId: 0 }, { id: 33, scene: "World4_Arena2", bots: 30, unlockArenaId: 0 }, { id: 34, scene: "World4_Arena3", bots: 35, unlockArenaId: 0 }] },
      { id: 6, name: "IRAM", expModifier: 1.2, arenas: [{ id: 41, scene: "World5_Arena0", bots: 20, unlockArenaId: 34 }, { id: 42, scene: "World5_Arena1", bots: 25, unlockArenaId: 0 }, { id: 43, scene: "World5_Arena2", bots: 30, unlockArenaId: 0 }, { id: 44, scene: "World5_Arena3", bots: 40, unlockArenaId: 0 }] },
    ],
  },
  {
    index: 1, name: "Silver league", nameInferred: true,
    worlds: [
      { id: 1, name: "TIR NA NOG", expModifier: 1, arenas: [{ id: 1, scene: "MagicaMap1-1", bots: 20, unlockArenaId: 0 }, { id: 2, scene: "MagicaMap1-2", bots: 25, unlockArenaId: 0 }, { id: 3, scene: "MagicaMap1-3", bots: 30, unlockArenaId: 0 }] },
      { id: 2, name: "TAKAMAGAHARA", expModifier: 1, arenas: [{ id: 11, scene: "MagicaMap2-1", bots: 20, unlockArenaId: 3 }, { id: 12, scene: "MagicaMap2-2", bots: 25, unlockArenaId: 0 }, { id: 13, scene: "MagicaMap2-3", bots: 30, unlockArenaId: 0 }] },
      { id: 3, name: "TARTARUS", expModifier: 1, arenas: [{ id: 21, scene: "MagicaMap3-1", bots: 20, unlockArenaId: 13 }, { id: 22, scene: "MagicaMap3-2", bots: 30, unlockArenaId: 0 }, { id: 23, scene: "MagicaMap3-3", bots: 40, unlockArenaId: 0 }] },
      { id: 4, name: "ANTILLIA", expModifier: 1, arenas: [{ id: 25, scene: "MagicaMap4-1", bots: 25, unlockArenaId: 23 }, { id: 26, scene: "MagicaMap4-2", bots: 30, unlockArenaId: 0 }, { id: 27, scene: "MagicaMap4-3", bots: 30, unlockArenaId: 0 }] },
      { id: 5, name: "NIFLHEIM", expModifier: 1, arenas: [{ id: 31, scene: "World4_Arena0", bots: 25, unlockArenaId: 27 }, { id: 32, scene: "World4_Arena1", bots: 30, unlockArenaId: 0 }, { id: 33, scene: "World4_Arena2", bots: 30, unlockArenaId: 0 }, { id: 34, scene: "World4_Arena3", bots: 40, unlockArenaId: 0 }] },
      { id: 6, name: "IRAM", expModifier: 1, arenas: [{ id: 41, scene: "World5_Arena0", bots: 30, unlockArenaId: 34 }, { id: 42, scene: "World5_Arena1", bots: 30, unlockArenaId: 0 }, { id: 43, scene: "World5_Arena2", bots: 40, unlockArenaId: 0 }, { id: 44, scene: "World5_Arena3", bots: 50, unlockArenaId: 0 }] },
    ],
  },
  {
    index: 2, name: "Gold league", nameInferred: true,
    worlds: [
      { id: 1, name: "TIR NA NOG", expModifier: 1, arenas: [{ id: 1, scene: "MagicaMap1-1", bots: 15, unlockArenaId: 0 }, { id: 2, scene: "MagicaMap1-2", bots: 20, unlockArenaId: 0 }, { id: 3, scene: "MagicaMap1-3", bots: 25, unlockArenaId: 0 }] },
      { id: 2, name: "TAKAMAGAHARA", expModifier: 1, arenas: [{ id: 11, scene: "MagicaMap2-1", bots: 20, unlockArenaId: 3 }, { id: 12, scene: "MagicaMap2-2", bots: 25, unlockArenaId: 0 }, { id: 13, scene: "MagicaMap2-3", bots: 30, unlockArenaId: 0 }] },
      { id: 3, name: "TARTARUS", expModifier: 1, arenas: [{ id: 21, scene: "MagicaMap3-1", bots: 20, unlockArenaId: 13 }, { id: 22, scene: "MagicaMap3-2", bots: 30, unlockArenaId: 0 }, { id: 23, scene: "MagicaMap3-3", bots: 40, unlockArenaId: 0 }] },
      { id: 4, name: "ANTILLIA", expModifier: 1, arenas: [{ id: 25, scene: "MagicaMap4-1", bots: 20, unlockArenaId: 23 }, { id: 26, scene: "MagicaMap4-2", bots: 30, unlockArenaId: 0 }, { id: 27, scene: "MagicaMap4-3", bots: 50, unlockArenaId: 0 }] },
      { id: 5, name: "NIFLHEIM", expModifier: 1, arenas: [{ id: 41, scene: "World4_Arena0", bots: 30, unlockArenaId: 27 }, { id: 42, scene: "World4_Arena1", bots: 50, unlockArenaId: 0 }, { id: 43, scene: "World4_Arena2", bots: 70, unlockArenaId: 0 }, { id: 44, scene: "World4_Arena3", bots: 100, unlockArenaId: 0 }] },
      { id: 6, name: "IRAM", expModifier: 1, arenas: [{ id: 41, scene: "World5_Arena0", bots: 30, unlockArenaId: 34 }, { id: 42, scene: "World5_Arena1", bots: 50, unlockArenaId: 0 }, { id: 43, scene: "World5_Arena2", bots: 70, unlockArenaId: 0 }, { id: 44, scene: "World5_Arena3", bots: 100, unlockArenaId: 0 }] },
    ],
  },
];

const WORLDS = [
  { id: 1, name: "TIR NA NOG", arenaIds: [1, 2, 3], scenes: ["MagicaMap1-1", "MagicaMap1-2", "MagicaMap1-3"] },
  { id: 2, name: "TAKAMAGAHARA", arenaIds: [11, 12, 13], scenes: ["MagicaMap2-1", "MagicaMap2-2", "MagicaMap2-3"] },
  { id: 3, name: "TARTARUS", arenaIds: [21, 22, 23], scenes: ["MagicaMap3-1", "MagicaMap3-2", "MagicaMap3-3"] },
  { id: 4, name: "ANTILLIA", arenaIds: [25, 26, 27], scenes: ["MagicaMap4-1", "MagicaMap4-2", "MagicaMap4-3"] },
  { id: 5, name: "NIFLHEIM", arenaIds: [31, 32, 33, 34], scenes: ["World4_Arena0", "World4_Arena1", "World4_Arena2", "World4_Arena3"] },
  { id: 6, name: "IRAM", arenaIds: [41, 42, 43, 44], scenes: ["World5_Arena0", "World5_Arena1", "World5_Arena2", "World5_Arena3"] },
];

const MODES = [
  { id: 0, name: "IO", enum: "IO", source: "GameMode enum" },
  { id: 1, name: "Battle Royale", enum: "BattleRoyale", source: "GameMode enum + localization" },
  { id: 2, name: "Boss Fight", enum: "BossFight", source: "GameMode enum" },
  { id: 3, name: "Arena", enum: "Arena", source: "GameMode enum" },
  { id: null, name: "Deathmatch", source: "localization only (gamemode_deathmatch)" },
  { id: null, name: "Championship", source: "localization only (gamemode_campain)" },
  { id: null, name: "Zombie Mode", source: "localization only (zombie_mode)" },
];

const sessionCache = new Map();

class MagicaIo {
  constructor({ deviceId = DEFAULT_DEVICE_ID } = {}) {
    this.base = PLAYFAB_BASE;
    this.deviceId = String(deviceId || DEFAULT_DEVICE_ID).trim();
    this.client = axios.create({
      baseURL: this.base,
      timeout: 30_000,
      headers: {
        "content-type": "application/json",
        "x-playfabsdk": PLAYFAB_SDK,
      },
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
    return s === "true" || s === "1" || s === "yes";
  }

  _cleanDisplayName(rawDisplayName) {
    const raw = typeof rawDisplayName === "string" ? rawDisplayName : "";
    return raw.replace(/<[^>]*>/g, "").trim() || null;
  }

  _searchRows(rows, keyword) {
    const needle = String(keyword || "").trim().toLowerCase();
    if (!needle) return rows.map((row) => ({ ...row }));
    return rows
      .filter((row) => JSON.stringify(row).toLowerCase().includes(needle))
      .map((row) => ({ ...row }));
  }

  async _playFabRaw(method, body, ticket = null) {
    const res = await this.client.post(`/${method}`, body, {
      headers: ticket ? { "x-authorization": ticket } : {},
    });
    return { status: res.status, json: res.data && typeof res.data === "object" ? res.data : null };
  }

  async _playFabCall(method, body, ticket = null) {
    const { status, json } = await this._playFabRaw(method, body, ticket);
    if (!json?.data) {
      throw new Error(`${GAME} PlayFab ${method} failed: ${json?.error || status} ${json?.errorMessage || ""}`.trim());
    }
    return json.data;
  }

  async _guestSession(deviceId = this.deviceId, force = false) {
    const did = String(deviceId || this.deviceId).trim();
    if (!force && sessionCache.has(did)) {
      return sessionCache.get(did);
    }

    console.log("[MagicaIo] Login guest PlayFab (AndroidDeviceID)...");
    const data = await this._playFabCall("LoginWithAndroidDeviceID", {
      TitleId: PLAYFAB_TITLE_ID,
      AndroidDeviceId: did,
      CreateAccount: true,
    });
    const session = {
      ticket: data.SessionTicket,
      playFabId: data.PlayFabId,
      newlyCreated: data.NewlyCreated,
      reused: !data.NewlyCreated,
    };
    sessionCache.set(did, session);
    return session;
  }

  _resolveBoard(board = "kills") {
    const key = board || "kills";
    const definition = BOARDS[key];
    if (!definition) {
      throw new Error(`${GAME} unknown board ${key}; use one of ${Object.keys(BOARDS).join(", ")}`);
    }
    return { id: key, ...definition };
  }

  _mapStatistics(statistics) {
    return (statistics || []).map((row) => ({
      name: row.Name,
      label: STATISTIC_NAMES[row.Name] || row.Name,
      value: row.Value,
      version: row.Version ?? null,
    }));
  }

  _mapLocation(locations) {
    const location = (locations || [])[0];
    if (!location) return null;
    return {
      countryCode: location.CountryCode ?? null,
      continentCode: location.ContinentCode ?? null,
    };
  }

  _mapLeaderboardEntry(entry) {
    return {
      position: entry.Position + 1,
      playFabId: entry.PlayFabId,
      username: this._cleanDisplayName(entry.DisplayName || entry.Profile?.DisplayName || ""),
      displayName: entry.DisplayName || entry.Profile?.DisplayName || null,
      score: entry.StatValue,
      lastLogin: entry.Profile?.LastLogin ?? null,
      location: this._mapLocation(entry.Profile?.Locations),
      statistics: this._mapStatistics(entry.Profile?.Statistics),
    };
  }

  async serverInfo() {
    console.log("[MagicaIo] Menjalankan 'server_info'...");
    try {
      const oracle = await this._playFabRaw("LoginWithCustomID", {
        TitleId: PLAYFAB_TITLE_ID,
        CustomId: "magicaio-oracle-000",
        CreateAccount: false,
      });
      return {
        status: true,
        result: this._snake({
          game: GAME,
          packageName: PACKAGE_NAME,
          version: APP_VERSION,
          versionCode: VERSION_CODE,
          playFabTitleId: PLAYFAB_TITLE_ID,
          playFabBase: PLAYFAB_BASE,
          boards: Object.keys(BOARDS),
          titleOracle: {
            method: "LoginWithCustomID",
            createAccount: false,
            status: oracle.status,
            error: oracle.json?.error || null,
            errorCode: oracle.json?.errorCode || null,
            titleLive: oracle.json?.errorCode === 1001,
          },
          staticCounts: {
            skins: SKINS.length,
            weapons: WEAPONS.length,
            equipWeapons: EQUIP_WEAPONS.length,
            equipItems: EQUIP_ITEMS.length,
            perks: PERKS.length,
            spells: SPELLS.length,
            leagues: LEAGUES.length,
            worlds: WORLDS.length,
            modes: MODES.length,
          },
        }),
      };
    } catch (e) {
      console.error("[MagicaIo][ERR] server_info:", e.message);
      return { status: false, result: e.message };
    }
  }

  async loginGuest({ device_id = "", deviceId = "", force = false } = {}) {
    console.log("[MagicaIo] Menjalankan 'login'...");
    try {
      const session = await this._guestSession(device_id || deviceId || this.deviceId, this._parseBool(force, false));
      return {
        status: true,
        result: this._snake({
          playFabId: session.playFabId,
          newlyCreated: session.newlyCreated,
          reusedIdentity: session.reused,
        }),
      };
    } catch (e) {
      console.error("[MagicaIo][ERR] login:", e.message);
      return { status: false, result: e.message };
    }
  }

  async rankList({ board = "kills", start = 0, limit = 50, device_id = "" } = {}) {
    console.log("[MagicaIo] Menjalankan 'rank'...");
    try {
      const resolved = this._resolveBoard(board);
      const session = await this._guestSession(device_id || this.deviceId);
      const lim = Math.min(Math.max(Number(limit) || 50, 1), MAX_RECORD_FETCH_COUNT);
      const st = Math.max(Number(start) || 0, 0);

      const data = await this._playFabCall(
        "GetLeaderboard",
        {
          StatisticName: resolved.statisticName,
          StartPosition: st,
          MaxResultsCount: lim,
          ProfileConstraints: PROFILE_CONSTRAINTS,
        },
        session.ticket
      );

      return {
        status: true,
        result: this._snake({
          board: resolved.id,
          boardName: resolved.name,
          period: resolved.period,
          statisticName: resolved.statisticName,
          populated: resolved.populated,
          version: data.Version ?? null,
          nextReset: data.NextReset ?? null,
          entries: (data.Leaderboard || []).map((e) => this._mapLeaderboardEntry(e)),
        }),
      };
    } catch (e) {
      console.error("[MagicaIo][ERR] rank:", e.message);
      return { status: false, result: e.message };
    }
  }

  async playerRank({ id = "", playfab_id = "", playFabId = "", board = "kills", limit = MAX_VISIBLE_ROWS, device_id = "" } = {}) {
    console.log("[MagicaIo] Menjalankan 'player_rank'...");
    try {
      const pid = String(playfab_id || playFabId || id || "").trim();
      if (!pid) throw new Error("Parameter 'playfab_id' (atau 'id') wajib diisi.");

      const resolved = this._resolveBoard(board);
      const session = await this._guestSession(device_id || this.deviceId);
      const lim = Number(limit) || MAX_VISIBLE_ROWS;

      const data = await this._playFabCall(
        "GetLeaderboardAroundPlayer",
        {
          StatisticName: resolved.statisticName,
          PlayFabId: pid,
          MaxResultsCount: lim,
          ProfileConstraints: PROFILE_CONSTRAINTS,
        },
        session.ticket
      );

      return {
        status: true,
        result: this._snake({
          board: resolved.id,
          boardName: resolved.name,
          period: resolved.period,
          statisticName: resolved.statisticName,
          populated: resolved.populated,
          version: data.Version ?? null,
          nextReset: data.NextReset ?? null,
          entries: (data.Leaderboard || []).map((e) => this._mapLeaderboardEntry(e)),
        }),
      };
    } catch (e) {
      console.error("[MagicaIo][ERR] player_rank:", e.message);
      return { status: false, result: e.message };
    }
  }

  async stalkAccount({ id = "", playfab_id = "", playFabId = "", device_id = "" } = {}) {
    console.log("[MagicaIo] Menjalankan 'stalk'...");
    try {
      const pid = String(playfab_id || playFabId || id || "").trim();
      if (!pid) throw new Error("Parameter 'playfab_id' (atau 'id') wajib diisi.");

      const session = await this._guestSession(device_id || this.deviceId);
      const profileData = await this._playFabCall(
        "GetPlayerProfile",
        { PlayFabId: pid, ProfileConstraints: PROFILE_CONSTRAINTS },
        session.ticket
      );
      const accountData = await this._playFabCall("GetAccountInfo", { PlayFabId: pid }, session.ticket).catch(
        () => null
      );

      const profile = profileData.PlayerProfile || {};
      const info = accountData?.AccountInfo || {};
      return {
        status: true,
        result: this._snake({
          playFabId: profile.PlayerId || pid,
          username: this._cleanDisplayName(profile.DisplayName || ""),
          displayName: profile.DisplayName || null,
          created: info.Created ?? info.TitleInfo?.Created ?? null,
          lastLogin: profile.LastLogin ?? null,
          location: this._mapLocation(profile.Locations),
          statistics: this._mapStatistics(profile.Statistics),
        }),
      };
    } catch (e) {
      console.error("[MagicaIo][ERR] stalk:", e.message);
      return { status: false, result: e.message };
    }
  }

  async searchByName({ name = "", display_name = "", displayName = "", q = "", device_id = "" } = {}) {
    console.log("[MagicaIo] Menjalankan 'search'...");
    try {
      const target = String(display_name || displayName || name || q || "").trim();
      if (!target) throw new Error("Parameter 'display_name' (atau 'name'/'q') wajib diisi.");

      const session = await this._guestSession(device_id || this.deviceId);
      const data = await this._playFabCall("GetAccountInfo", { TitleDisplayName: target }, session.ticket);
      const info = data.AccountInfo || {};
      const stalkRes = info.PlayFabId
        ? await this.stalkAccount({ playfab_id: info.PlayFabId, device_id }).catch(() => null)
        : null;
      const stalk = stalkRes?.status ? stalkRes.result : null;

      return {
        status: true,
        result: this._snake({
          playFabId: info.PlayFabId ?? null,
          username: this._cleanDisplayName(info.TitleInfo?.DisplayName || ""),
          displayName: info.TitleInfo?.DisplayName || null,
          created: info.Created ?? info.TitleInfo?.Created ?? null,
          lastLogin: stalk?.last_login ?? null,
          location: stalk?.location ?? null,
          statistics: stalk?.statistics ?? [],
        }),
      };
    } catch (e) {
      console.error("[MagicaIo][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async searchLeaderboard({ q = "", keyword = "", board = "kills", pages = 1, device_id = "" } = {}) {
    console.log("[MagicaIo] Menjalankan 'search_leaderboard'...");
    try {
      const needle = String(q || keyword || "").trim().toLowerCase();
      if (!needle) throw new Error("Parameter 'q' (atau 'keyword') wajib diisi.");

      const scanPages = Math.min(Math.max(Number(pages) || 1, 1), 10);
      const matches = [];
      for (let page = 0; page < scanPages; page += 1) {
        const res = await this.rankList({
          board,
          start: page * MAX_RECORD_FETCH_COUNT,
          limit: MAX_RECORD_FETCH_COUNT,
          device_id,
        });
        if (!res.status) return res;

        const entries = res.result?.entries || [];
        matches.push(
          ...entries.filter(
            (entry) =>
              (entry.username || "").toLowerCase().includes(needle) ||
              (entry.display_name || "").toLowerCase().includes(needle)
          )
        );
        if (entries.length < MAX_RECORD_FETCH_COUNT) break;
      }

      return {
        status: true,
        result: this._snake({ board, keyword: needle, scannedPages: scanPages, matches }),
      };
    } catch (e) {
      console.error("[MagicaIo][ERR] search_leaderboard:", e.message);
      return { status: false, result: e.message };
    }
  }

  async titleData({ device_id = "" } = {}) {
    console.log("[MagicaIo] Menjalankan 'title_data'...");
    try {
      const session = await this._guestSession(device_id || this.deviceId);
      const data = await this._playFabCall("GetTitleData", {}, session.ticket);
      return { status: true, result: this._snake(data.Data || {}) };
    } catch (e) {
      console.error("[MagicaIo][ERR] title_data:", e.message);
      return { status: false, result: e.message };
    }
  }

  async titleNews({ count = 10, device_id = "" } = {}) {
    console.log("[MagicaIo] Menjalankan 'title_news'...");
    try {
      const session = await this._guestSession(device_id || this.deviceId);
      const data = await this._playFabCall("GetTitleNews", { Count: Number(count) || 10 }, session.ticket);
      const news = (data.News || []).map((row) => ({
        title: row.Title ?? null,
        body: row.Body ?? null,
        timestamp: row.Timestamp ?? null,
      }));
      return { status: true, result: this._snake(news) };
    } catch (e) {
      console.error("[MagicaIo][ERR] title_news:", e.message);
      return { status: false, result: e.message };
    }
  }

  async catalogItems({ device_id = "" } = {}) {
    console.log("[MagicaIo] Menjalankan 'catalog'...");
    try {
      const session = await this._guestSession(device_id || this.deviceId);
      const data = await this._playFabCall("GetCatalogItems", {}, session.ticket);
      const items = (data.Catalog || []).map((item) => ({
        id: item.ItemId,
        name: item.DisplayName || null,
        description: item.Description || null,
        catalogVersion: item.CatalogVersion ?? null,
      }));
      return { status: true, result: this._snake(items) };
    } catch (e) {
      console.error("[MagicaIo][ERR] catalog:", e.message);
      return { status: false, result: e.message };
    }
  }

  async statisticVersions({ device_id = "" } = {}) {
    console.log("[MagicaIo] Menjalankan 'statistic_versions'...");
    try {
      const session = await this._guestSession(device_id || this.deviceId);
      const names = ["Kills", "MaxKills", "KillsWeekly", "MaxKillsWeekly", "Weapon"];
      const rows = [];
      for (const name of names) {
        const result = await this._playFabRaw("GetPlayerStatisticVersions", { StatisticName: name }, session.ticket);
        const versions = result.json?.data?.StatisticVersions || [];
        rows.push({
          name,
          label: STATISTIC_NAMES[name] || name,
          exists: versions.length > 0,
          versionCount: versions.length,
          currentVersion: versions.length ? Math.max(...versions.map((r) => r.Version)) : null,
          errorCode: result.json?.errorCode ?? null,
        });
      }
      return { status: true, result: this._snake(rows) };
    } catch (e) {
      console.error("[MagicaIo][ERR] statistic_versions:", e.message);
      return { status: false, result: e.message };
    }
  }

  async friendsList({ device_id = "" } = {}) {
    console.log("[MagicaIo] Menjalankan 'friends'...");
    try {
      const session = await this._guestSession(device_id || this.deviceId);
      const data = await this._playFabCall("GetFriendsList", { ProfileConstraints: PROFILE_CONSTRAINTS }, session.ticket);
      const friends = (data.Friends || []).map((row) => ({
        playFabId: row.FriendPlayFabId,
        username: this._cleanDisplayName(row.TitleDisplayName || row.Profile?.DisplayName || ""),
        displayName: row.TitleDisplayName || row.Profile?.DisplayName || null,
        lastLogin: row.Profile?.LastLogin ?? null,
        location: this._mapLocation(row.Profile?.Locations),
        statistics: this._mapStatistics(row.Profile?.Statistics),
      }));
      return { status: true, result: this._snake(friends) };
    } catch (e) {
      console.error("[MagicaIo][ERR] friends:", e.message);
      return { status: false, result: e.message };
    }
  }

  skins({ q = "", keyword = "" } = {}) {
    const list = this._searchRows(SKINS, q || keyword);
    return { status: true, result: this._snake({ total: list.length, skins: list }) };
  }

  weapons({ q = "", keyword = "" } = {}) {
    const list = this._searchRows(WEAPONS, q || keyword);
    return { status: true, result: this._snake({ total: list.length, weapons: list }) };
  }

  equipWeapons({ q = "", keyword = "" } = {}) {
    const list = this._searchRows(EQUIP_WEAPONS, q || keyword);
    return { status: true, result: this._snake({ total: list.length, equipWeapons: list }) };
  }

  equipItems({ q = "", keyword = "" } = {}) {
    const list = this._searchRows(EQUIP_ITEMS, q || keyword);
    return { status: true, result: this._snake({ total: list.length, equipItems: list }) };
  }

  perks({ q = "", keyword = "" } = {}) {
    const list = this._searchRows(PERKS, q || keyword);
    return { status: true, result: this._snake({ total: list.length, perks: list }) };
  }

  spells({ q = "", keyword = "" } = {}) {
    const list = this._searchRows(SPELLS, q || keyword);
    return { status: true, result: this._snake({ total: list.length, spells: list }) };
  }

  leagues() {
    return { status: true, result: this._snake(JSON.parse(JSON.stringify(LEAGUES))) };
  }

  worlds({ q = "", keyword = "" } = {}) {
    const list = this._searchRows(WORLDS, q || keyword);
    return { status: true, result: this._snake({ total: list.length, worlds: list }) };
  }

  modes({ q = "", keyword = "" } = {}) {
    const list = this._searchRows(MODES, q || keyword);
    return { status: true, result: this._snake({ total: list.length, modes: list }) };
  }

  boards() {
    return {
      status: true,
      result: this._snake(Object.entries(BOARDS).map(([id, b]) => ({ id, ...b }))),
    };
  }
}

export default {
  name: "magic-aio",
  aliases: ["/api/game/magicaio","/api/stalker/magica","/api/stalker/magicaio","/api/stalker/magicka"],
  description: "Magica.io Account & Leaderboard Stalker API (sumber: 674ef.playfabapi.com)",
  category: "stalker",
  example: "/api/stalker/magic-aio?action=rank&board=kills&limit=20",
  required: ["action"],
  options: {
    action: [
      "rank",
      "player_rank",
      "stalk",
      "search",
      "search_leaderboard",
      "statistic_versions",
      "friends",
      "title_data",
      "title_news",
      "catalog",
      "server_info",
      "login",
      "skins",
      "weapons",
      "equip_weapons",
      "equip_items",
      "perks",
      "spells",
      "leagues",
      "worlds",
      "modes",
      "boards",
    ],
  },
  methods: ["GET", "POST"],
  path: "/api/stalker/magic-aio",
  async execute({ action, req, res, ...params }) {
    const valid = [
      "rank",
      "player_rank",
      "stalk",
      "search",
      "search_leaderboard",
      "statistic_versions",
      "friends",
      "title_data",
      "title_news",
      "catalog",
      "server_info",
      "login",
      "skins",
      "weapons",
      "equip_weapons",
      "equip_items",
      "perks",
      "spells",
      "leagues",
      "worlds",
      "modes",
      "boards",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new MagicaIo({
      deviceId: params.device_id || params.deviceId || DEFAULT_DEVICE_ID,
    });

    try {
      let response;
      switch (action) {
        case "rank":
        case "leaderboard":
          response = await api.rankList(params);
          break;
        case "player_rank":
          response = await api.playerRank(params);
          break;
        case "stalk":
          response = await api.stalkAccount(params);
          break;
        case "search":
          response = await api.searchByName(params);
          break;
        case "search_leaderboard":
          response = await api.searchLeaderboard(params);
          break;
        case "statistic_versions":
          response = await api.statisticVersions(params);
          break;
        case "friends":
          response = await api.friendsList(params);
          break;
        case "title_data":
          response = await api.titleData(params);
          break;
        case "title_news":
          response = await api.titleNews(params);
          break;
        case "catalog":
          response = await api.catalogItems(params);
          break;
        case "server_info":
          response = await api.serverInfo();
          break;
        case "login":
          response = await api.loginGuest(params);
          break;
        case "skins":
          response = api.skins(params);
          break;
        case "weapons":
          response = api.weapons(params);
          break;
        case "equip_weapons":
          response = api.equipWeapons(params);
          break;
        case "equip_items":
          response = api.equipItems(params);
          break;
        case "perks":
          response = api.perks(params);
          break;
        case "spells":
          response = api.spells(params);
          break;
        case "leagues":
          response = api.leagues();
          break;
        case "worlds":
          response = api.worlds(params);
          break;
        case "modes":
          response = api.modes(params);
          break;
        case "boards":
          response = api.boards();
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