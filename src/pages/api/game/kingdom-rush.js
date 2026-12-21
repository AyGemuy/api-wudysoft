import axios from "axios";
import * as cheerio from "cheerio";

const SITE = "https://www.ironhidegames.com";
const SUPPORT = "https://support.ironhidegames.com";
const GUIDE = "https://www.kingdomrush.com/kingdom-rush-strategy-guide";
const WIKI = "https://kingdomrushtd.fandom.com/api.php";
const PROMO_NEWS = "https://news.ironhidegames.com/api/v1/PromoNews";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 kingdomrush-scraper/1.0";
const OFFICIAL = "Ironhide Game Studio (official)";
const WIKI_LABEL = "Kingdom Rush Wiki on Fandom (third-party, CC-BY-SA)";
const KR_SUPPORT_CATEGORY = 4000009555;

const NEWS_CATEGORIES = [
  { slug: "announcements", name: "Announcements" },
  { slug: "company", name: "Company" },
  { slug: "events", name: "Events" },
  { slug: "extras", name: "Extras" },
  { slug: "iron-marines", name: "Iron Marines" },
  { slug: "junkworld", name: "Junkworld" },
  { slug: "kingdom-rush", name: "Kingdom Rush" },
  { slug: "kingdom-rush-alliance", name: "Kingdom Rush Alliance" },
  { slug: "kingdom-rush-battles", name: "Kingdom Rush Battles" },
  { slug: "kingdom-rush-genesis", name: "Kingdom Rush Genesis" },
  { slug: "press", name: "Press" },
];

const HEROES = [
  { id: "hero_gerald", name: "Sir Gerald", string_key: "HERO_PALADIN", special: "Courage, Retribution", description: "Defender of the righteous, punisher of the dark, Lightseeker is the uncanny of Linirea's finest!", portrait: "hero_portraits_0002" },
  { id: "hero_alleria", name: "Alleria", string_key: "HERO_ARCHER", special: "Multishot, Call of the Wild", description: "Silent as the night, and deadly beautiful. Many have fallen for her charms but many more to her aim.", portrait: "hero_portraits_0004" },
  { id: "hero_malik", name: "Hammerfury", string_key: "HERO_REINFORCEMENT", special: "Hammer Smash, Earthquake", description: "A Hero with unmatched strength and unbroken will. A destructive force with an attitude!", portrait: "hero_portraits_0001" },
  { id: "hero_bolin", name: "Bolin", string_key: "HERO_RIFLEMAN", special: "Mine Layer, Tar Bomb", description: "Let loose a hail of bullets, and make your enemies fear every step with his arsenal of weapons!", portrait: "hero_portraits_0003" },
  { id: "hero_magnus", name: "Magnus", string_key: "HERO_MAGE", special: "Mirage, Arcane Storm", description: "Unleash the arcane forces of Linirea, let loose a mystical storm, and spellbind your enemies!", portrait: "hero_portraits_0005" },
  { id: "hero_ignus", name: "Ignus", string_key: "HERO_FIRE", special: "Surge of Flame, Frenzy", description: "Burn the kingdom's enemies with the blaze of a thousand stars!", portrait: "hero_portraits_0006" },
  { id: "hero_denas", name: "King Denas", string_key: "HERO_DENAS", special: "Royal Edict, Catapult Barrage", description: "His majesty brings an arsenal of power and courage to the battlefield. Long live the king!", portrait: "hero_portraits_0007" },
  { id: "hero_elora", name: "Elora", string_key: "HERO_FROST_SORCERER", special: "Permafrost, Ice Storm", description: "Good, but merciless, she will freeze and shatter any who cross her!", portrait: "hero_portraits_0008" },
  { id: "hero_ingvar", name: "Ingvar", string_key: "HERO_VIKING", special: "Ancestor Call, Bear form", description: "A warrior from the north, he commands the might of a bear and invokes the aid of his ancestors!", portrait: "hero_portraits_0009" },
  { id: "hero_hacksaw", name: "Hacksaw", string_key: "HERO_ROBOT", special: "Flying Sawblade, Tiiiimber!", description: "For a Gnomish inventor, giant oak trees or colossal foes make no difference.", portrait: "hero_portraits_0010" },
  { id: "hero_oni", name: "Oni", string_key: "HERO_SAMURAI", special: "Death Strike, Sword Torment", description: "A relentless warrior, in search of vengeance, armed with his dark honor and his blazing katanas.", portrait: "hero_portraits_0011" },
  { id: "hero_thor", name: "Thor", string_key: "HERO_THOR", special: "Mjolnir, Thunderclap", description: "Thunder made flesh, he wields a warhammer enchanted with the power of lightning and thunder.", portrait: "hero_portraits_0012" },
  { id: "hero_10yr", name: "Ten'Shí", string_key: "HERO_10YR", special: "Iron Time, Firerush!", description: "A Myth… a Legend… Master of Masters… and wielder of all powers. His mere existence makes the Kingdom tremble.", portrait: "hero_portraits_0013" },
];

const COMPANIONS = [
  { id: "soldier_alleria_wildcat", string_key: "HERO_ARCHER_WILDCAT", name: "Wildcat", owner: "hero_alleria" },
  { id: "soldier_magnus_illusion", string_key: "HERO_MAGE_SHADOW", name: "Shadow", owner: "hero_magnus" },
  { id: "soldier_ingvar_ancestor", string_key: "HERO_VIKING_ANCESTOR", name: "Ancestor", owner: "hero_ingvar" },
];

const TOWERS = [
  { id: "tower_archer_1", name: "Archer Tower", family: "archer", level: 1, string_key: "TOWER_ARCHER_1", special: null, description: "Archers ready to strike at your enemies from a distance.", abilities: [] },
  { id: "tower_archer_2", name: "Marksman Tower", family: "archer", level: 2, string_key: "TOWER_ARCHER_2", special: null, description: "Marksmen shoot broadhead arrows, dealing more damage. Their longbows have a longer attack range.", abilities: [] },
  { id: "tower_archer_3", name: "Sharpshooter Tower", family: "archer", level: 3, string_key: "TOWER_ARCHER_3", special: null, description: "Once archers reach the sharpshooter level, their attack range and damage potential increase above any other archer's.", abilities: [] },
  { id: "tower_ranger", name: "Rangers", family: "archer", level: 4, string_key: "TOWER_RANGERS", special: "Poison Arrows, Wrath of the Forest", description: "Legendary masters of the bow, they can unleash a hail of arrows faster and further than any other force in the realm.", abilities: [{ string_key: "TOWER_RANGERS_POISON", name: "Poison Arrows" }, { string_key: "TOWER_RANGERS_THORNS", name: "Wrath of the Forest" }] },
  { id: "tower_musketeer", name: "Musketeer", family: "archer", level: 4, string_key: "TOWER_MUSKETEERS", special: "Sniper Shot, Shrapnel Shot", description: "Patient, careful, and deadly accurate long-range deadeye shooters, with advanced weaponry.", abilities: [{ string_key: "TOWER_MUSKETEERS_SNIPER", name: "Sniper Shot" }, { string_key: "TOWER_MUSKETEERS_SHRAPNEL", name: "Shrapnel Shot" }] },
  { id: "tower_barrack_1", name: "Militia Barracks", family: "barracks", level: 1, string_key: "TOWER_BARRACK_1", special: null, description: "Trains militia, tough soldiers that block and damage your enemies.", abilities: [] },
  { id: "tower_barrack_2", name: "Footmen Barracks", family: "barracks", level: 2, string_key: "TOWER_BARRACK_2", special: null, description: "Footmen are better trained and equipped than basic militia. They can become the backbone of a good army.", abilities: [] },
  { id: "tower_barrack_3", name: "Knights Barracks", family: "barracks", level: 3, string_key: "TOWER_BARRACK_3", special: null, description: "Knights are professional soldiers with heavy armor. Dedicated to his majesty, they will stop your enemies' advance.", abilities: [] },
  { id: "tower_barbarian", name: "Barbarian Hall", family: "barracks", level: 4, string_key: "TOWER_BARBARIANS", special: "Throwing Axes, More Axes, Whirlwind Attack", description: "Barbarians are savage warriors that will quickly clear a battlefield, usually at the cost of their own lives.", abilities: [{ string_key: "TOWER_BARBARIANS_THROWING_AXES", name: "Throwing axes" }, { string_key: "TOWER_BARBARIANS_DOUBLE_AXE", name: "More Axes" }, { string_key: "TOWER_BARBARIANS_TWISTER", name: "Whirlwind Attack" }, { string_key: "TOWER_BARBARIANS_BLOODLUST", name: "Bloodrage" }] },
  { id: "tower_paladin", name: "Holy Order", family: "barracks", level: 4, string_key: "TOWER_PALADINS", special: "Healing Light, Holy Strike, Shield of Valor", description: "Trains paladins, an order of holy warriors. They are paragons of divine protection and heavenly defense.", abilities: [{ string_key: "TOWER_PALADINS_HEALING", name: "Healing Light" }, { string_key: "TOWER_PALADINS_HOLY_STRIKE", name: "Holy Strike" }, { string_key: "TOWER_PALADINS_SHIELD", name: "Shield of Valor" }] },
  { id: "tower_mage_1", name: "Mage Tower", family: "mage", level: 1, string_key: "TOWER_MAGE_1", special: null, description: "Mages cast armor piercing bolts at your enemies, ignoring any physical protection.", abilities: [] },
  { id: "tower_mage_2", name: "Adept Tower", family: "mage", level: 2, string_key: "TOWER_MAGE_2", special: null, description: "Adepts cast enhanced bolts, which can tear through armor, flesh and bone.", abilities: [] },
  { id: "tower_mage_3", name: "Wizard Tower", family: "mage", level: 3, string_key: "TOWER_MAGE_3", special: null, description: "Wizards cast high-energy bolts, which rip apart the very essence of enemy troops.", abilities: [] },
  { id: "tower_arcane_wizard", name: "Arcane", family: "mage", level: 4, string_key: "TOWER_ARCANE", special: "Death Ray, Teleport", description: "Arcane wizards focus on altering reality; as well as shooting the deadliest magical ray known to man.", abilities: [{ string_key: "TOWER_ARCANE_DESINTEGRATE", name: "Death Ray" }, { string_key: "TOWER_ARCANE_TELEPORT", name: "Teleport" }] },
  { id: "tower_sorcerer", name: "Sorcerer", family: "mage", level: 4, string_key: "TOWER_SORCERER", special: "Summon Elemental, Polymorph", description: "Sorcerers handle forces that are close to darkness, weaving spells that temporary lower enemy armor and deal damage.", abilities: [{ string_key: "TOWER_SORCERER_ELEMENTAL", name: "Summon Elemental" }, { string_key: "TOWER_SORCERER_POLIMORPH", name: "Polymorph" }] },
  { id: "tower_engineer_1", name: "Dwarven Bombard", family: "engineer", level: 1, string_key: "TOWER_ENGINEER_1", special: null, description: "Bombards ground enemies, dealing area damage.", abilities: [] },
  { id: "tower_engineer_2", name: "Dwarven Artillery", family: "engineer", level: 2, string_key: "TOWER_ENGINEER_2", special: null, description: "Enhanced dwarven ordnance that blasts an even larger area.", abilities: [] },
  { id: "tower_engineer_3", name: "Dwarven Howitzer", family: "engineer", level: 3, string_key: "TOWER_ENGINEER_3", special: null, description: "They build them bigger and bigger, don't they? Your enemies stand no chance!", abilities: [] },
  { id: "tower_bfg", name: "Big Bertha", family: "engineer", level: 4, string_key: "TOWER_BFG", special: "Dragonbreath Launcher, Cluster Launcher", description: 'The 500mm siege gun aka "Big Bertha" is the biggest, baddest piece of artillery in the block.', abilities: [{ string_key: "TOWER_BFG_MISSILE", name: "Dragonbreath Launcher" }, { string_key: "TOWER_BFG_CLUSTER", name: "Cluster Launcher" }] },
  { id: "tower_tesla", name: "Tesla x104", family: "engineer", level: 4, string_key: "TOWER_TESLA", special: "Supercharged Bolt, Overcharge", description: "Dwarven engineering at its finest, harnessing the power of a thousand thunderstorms. Who shall we aim it at?", abilities: [{ string_key: "TOWER_TESLA_CHARGED_BOLT", name: "Supercharged Bolt" }, { string_key: "TOWER_TESLA_OVERCHARGE", name: "Overcharge" }] },
];

const SPECIAL_TOWERS = [
  { id: "tower_elf", string_key: "SPECIAL_ELF", name: "Sylvan Elf", description: "Sylvan elves are masters of bow and blade. They will join your cause... for a price." },
  { id: "tower_sasquash", string_key: "SPECIAL_SASQUASH", name: "sasquatch", description: "The legendary Sasquatch will help you for an offering in food or gold.", cave_name: "Mysterious Cave" },
  { id: "tower_sunray", string_key: "SPECIAL_SUNRAY", name: "Sunray Tower", description: "Harness the power of the sun.", upgrade_name: "Sunray Sorcerer" },
];

const ENEMIES = [
  { id: "enemy_abomination", name: "Abomination", string_key: "ENEMY_ABOMINATION", special: "*Explodes on death", encyclopedia: false, boss: false, in_waves: true },
  { id: "enemy_bandit", name: "Bandit", string_key: "ENEMY_BANDIT", special: "*Can dodge melee attacks.", encyclopedia: true, boss: false, in_waves: true },
  { id: "eb_kingpin", name: "The Kingpin", string_key: "ENEMY_BOSS_BANDIT", special: "*Boss", encyclopedia: true, boss: true, in_waves: true },
  { id: "eb_blackburn", name: "Lord Blackburn", string_key: "ENEMY_BOSS_BLACKBURN", special: "*Boss", encyclopedia: true, boss: true, in_waves: true },
  { id: "eb_gulthak", name: "Gul'Thak", string_key: "ENEMY_BOSS_GOBLIN_CHIEFTAIN", special: "*Boss", encyclopedia: true, boss: true, in_waves: true },
  { id: "enemy_brigand", name: "Brigand", string_key: "ENEMY_BRIGAND", special: null, encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_dark_knight", name: "Dark Knight", string_key: "ENEMY_DARK_KNIGHT", special: null, encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_demon", name: "Demon Spawn", string_key: "ENEMY_DEMON", special: "*Infernal combustion", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_demon_cerberus", name: "Cerberus", string_key: "ENEMY_DEMON_CERBERUS", special: "*Miniboss, Infernal combustion", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_demon_flareon", name: "Flareon", string_key: "ENEMY_DEMON_FLAREON", special: "*Ranged attack, Infernal combustion", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_demon_gulaemon", name: "Gulaemon", string_key: "ENEMY_DEMON_GULAEMON", special: "*Can fly, Infernal combustion", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_demon_imp", name: "Demon Imp", string_key: "ENEMY_DEMON_IMP", special: "*Flying", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_demon_legion", name: "Demon Legion", string_key: "ENEMY_DEMON_LEGION", special: "*Duplicates, Infernal combustion", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_demon_mage", name: "Demon Lord", string_key: "ENEMY_DEMON_MAGE", special: "*Shields other demons, Infernal combustion", encyclopedia: true, boss: false, in_waves: true },
  { id: "eb_moloch", name: "Moloch", string_key: "ENEMY_DEMON_MOLOCH", special: "*Boss", encyclopedia: true, boss: true, in_waves: false },
  { id: "enemy_demon_wolf", name: "Demon Hound", string_key: "ENEMY_DEMON_WOLF", special: "*Infernal combustion", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_hobgoblin", name: "Hobgoblin", string_key: "ENEMY_ENDLESS_MINIBOSS_ORC", special: null, encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_fallen_knight", name: "Fallen Knight", string_key: "ENEMY_FALLEN_KNIGHT", special: "*Returns as an undead", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_fat_orc", name: "Orc", string_key: "ENEMY_FAT_ORC", special: null, encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_forest_troll", name: "Forest Troll", string_key: "ENEMY_FOREST_TROLL", special: "*Regeneration, Area attack", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_gargoyle", name: "Gargoyle", string_key: "ENEMY_GARGOYLE", special: "*Flying", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_giant_rat", name: "Giant Rat", string_key: "ENEMY_GIANT_RAT", special: "*Spreads deadly disease, May spawn from trash", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_goblin", name: "Goblin", string_key: "ENEMY_GOBLIN", special: null, encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_goblin_zapper", name: "Goblin Sapper", string_key: "ENEMY_GOBLIN_ZAPPER", special: "*Throws bombs", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_golem_head", name: "Golem Head", string_key: "ENEMY_GOLEM_HEAD", special: null, encyclopedia: true, boss: false, in_waves: false },
  { id: "enemy_abomination", name: "Abomination", string_key: "ENEMY_HALLOWEEN_ABOMINATION", special: "*Explodes on death", encyclopedia: false, boss: false, in_waves: true },
  { id: "enemy_lycan", name: "Lycan", string_key: "ENEMY_HALLOWEEN_LYCAN", special: null, encyclopedia: false, boss: false, in_waves: true },
  { id: "enemy_werewolf", name: "Werewolf", string_key: "ENEMY_HALLOWEEN_WEREWOLF", special: null, encyclopedia: false, boss: false, in_waves: true },
  { id: "enemy_halloween_zombie", name: "Zombie", string_key: "ENEMY_HALLOWEEN_ZOMBIE", special: null, encyclopedia: false, boss: false, in_waves: true },
  { id: "eb_juggernaut", name: "The Juggernaut", string_key: "ENEMY_JUGGERNAUT", special: "*Boss", encyclopedia: true, boss: true, in_waves: true },
  { id: "enemy_lava_elemental", name: "Lava Elemental", string_key: "ENEMY_LAVA_ELEMENTAL", special: "*Area attack", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_lycan", name: "Lycan", string_key: "ENEMY_LYCAN", special: "*Can shift into a werewolf", encyclopedia: false, boss: false, in_waves: true },
  { id: "enemy_marauder", name: "Marauder", string_key: "ENEMY_MARAUDER", special: null, encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_necromancer", name: "Necromancer", string_key: "ENEMY_NECROMANCER", special: "*Summons undead, Ranged attack", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_ogre", name: "Ogre", string_key: "ENEMY_OGRE", special: null, encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_orc_armored", name: "Orc Champion", string_key: "ENEMY_ORC_ARMORED", special: null, encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_orc_rider", name: "Worg Rider", string_key: "ENEMY_ORC_RIDER", special: "*Can dismount", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_pillager", name: "Pillager", string_key: "ENEMY_PILLAGER", special: "*Area attack", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_raider", name: "Raider", string_key: "ENEMY_RAIDER", special: "*Ranged magic attack", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_rocketeer", name: "Rocket Rider", string_key: "ENEMY_ROCKETEER", special: "*Flying, Turbo", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_rotten_lesser", name: "Rotshroom", string_key: "ENEMY_ROTTEN_LESSER", special: "*Poisonous spores", encyclopedia: true, boss: false, in_waves: true },
  { id: "eb_myconid", name: "Myconid", string_key: "ENEMY_ROTTEN_MYCONID", special: "*Boss", encyclopedia: true, boss: true, in_waves: true },
  { id: "enemy_rotten_tree", name: "Tainted Treant", string_key: "ENEMY_ROTTEN_TREE", special: null, encyclopedia: true, boss: false, in_waves: true },
  { id: "eb_greenmuck", name: "Greenmuck", string_key: "ENEMY_ROTTEN_TREE_BOSS", special: "*Boss", encyclopedia: true, boss: true, in_waves: true },
  { id: "eb_sarelgaz", name: "Sarelgaz", string_key: "ENEMY_SARELGAZ", special: "*Boss", encyclopedia: true, boss: true, in_waves: true },
  { id: "enemy_sarelgaz_small", name: "Son of Sarelgaz", string_key: "ENEMY_SARELGAZ_SMALL", special: null, encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_shadow_archer", name: "Shadow Archer", string_key: "ENEMY_SHADOW_ARCHER", special: "*Shoots arrows", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_shaman", name: "Shaman", string_key: "ENEMY_SHAMAN", special: "*Can heal allies", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_sheep", name: "Sheep", string_key: "ENEMY_SHEEP", special: null, encyclopedia: true, boss: false, in_waves: false },
  { id: "enemy_skeleton", name: "Skeleton", string_key: "ENEMY_SKELETON", special: null, encyclopedia: true, boss: false, in_waves: false },
  { id: "enemy_skeleton_big", name: "Skeleton Knight", string_key: "ENEMY_SKELETON_BIG", special: null, encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_slayer", name: "Dark Slayer", string_key: "ENEMY_SLAYER", special: null, encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_spectral_knight", name: "Spectral Knight", string_key: "ENEMY_SPECTRAL_KNIGHT", special: "*Bolsters Fallen Knights", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_spider_big", name: "Matriarch", string_key: "ENEMY_SPIDER", special: "*Spawns spiderlings", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_spider_small", name: "Giant Spider", string_key: "ENEMY_SPIDERSMALL", special: null, encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_spider_tiny", name: "Spider Hatchling", string_key: "ENEMY_SPIDERTINY", special: null, encyclopedia: true, boss: false, in_waves: false },
  { id: "enemy_spider_rotten_tiny", name: "Mutated Hatchling", string_key: "ENEMY_SPIDERTINY_ROTTEN", special: null, encyclopedia: true, boss: false, in_waves: false },
  { id: "enemy_spider_rotten", name: "Noxious Creeper", string_key: "ENEMY_SPIDER_ROTTEN", special: "*Spawns mutated spiderlings", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_swamp_thing", name: "Swamp Thing", string_key: "ENEMY_SWAMP_THING", special: "*Regeneration, Area attack, Ranged attack", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_troll", name: "Troll", string_key: "ENEMY_TROLL", special: "*Regen", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_troll_axe_thrower", name: "Troll Champion", string_key: "ENEMY_TROLL_AXE_THROWER", special: "*Regen, Throws armor piercing axes", encyclopedia: true, boss: false, in_waves: true },
  { id: "eb_ulgukhai", name: "Ulguk-Hai", string_key: "ENEMY_TROLL_BOSS", special: "*Boss", encyclopedia: true, boss: true, in_waves: true },
  { id: "enemy_troll_brute", name: "Troll Breaker", string_key: "ENEMY_TROLL_BRUTE", special: "*Regeneration", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_troll_chieftain", name: "Troll Chieftain", string_key: "ENEMY_TROLL_CHIEFTAIN", special: "*Regen, Can enrage allies", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_troll_skater", name: "Troll Pathfinder", string_key: "ENEMY_TROLL_SKATER", special: "*Regeneration, Unblockable on ice", encyclopedia: true, boss: false, in_waves: true },
  { id: "eb_veznan", name: "Vez'nan", string_key: "ENEMY_VEZNAN", special: "*Boss", encyclopedia: true, boss: true, in_waves: false },
  { id: "enemy_wererat", name: "Wererat", string_key: "ENEMY_WERERAT", special: "*Spreads deadly disease", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_werewolf", name: "Werewolf", string_key: "ENEMY_WEREWOLF", special: "*Regeneration", encyclopedia: false, boss: false, in_waves: true },
  { id: "enemy_whitewolf", name: "Winter Wolf", string_key: "ENEMY_WHITE_WOLF", special: "*Can dodge melee attacks.", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_witch", name: "Black Hag", string_key: "ENEMY_WITCH", special: "*Flying, Toad's curse", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_wolf", name: "Worg", string_key: "ENEMY_WOLF", special: "*Can dodge melee attacks.", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_wolf_small", name: "Wulf", string_key: "ENEMY_WULF", special: "*Can dodge melee attacks.", encyclopedia: true, boss: false, in_waves: true },
  { id: "enemy_yeti", name: "Yeti", string_key: "ENEMY_YETI", special: "*Area attack", encyclopedia: true, boss: false, in_waves: true },
  { id: "eb_jt", name: "J.T.", string_key: "ENEMY_YETI_BOSS", special: "*Boss", encyclopedia: true, boss: true, in_waves: true },
  { id: null, name: "Yeti Guardian", string_key: "ENEMY_YETI_GUARDIAN", special: null, encyclopedia: false, boss: false, in_waves: false },
  { id: "enemy_zombie", name: "Husk", string_key: "ENEMY_ZOMBIE", special: null, encyclopedia: true, boss: false, in_waves: true },
];

const LEVELS = [
  { id: 1, internal_id: "level01", title: "Southport", endless: false, string_key: "LEVEL_1_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "no archer\nno mage", modes_upgrades: "lvl 1 max\nNo Heroes" },
  { id: 2, internal_id: "level02", title: "The Outskirts", endless: false, string_key: "LEVEL_2_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "no barracks", modes_upgrades: "lvl 2 max\nNo Heroes" },
  { id: 3, internal_id: "level03", title: "Pagras", endless: false, string_key: "LEVEL_3_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "no artillery", modes_upgrades: "lvl 2 max\nNo Heroes" },
  { id: 4, internal_id: "level04", title: "Twin River Pass", endless: false, string_key: "LEVEL_4_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "no mages\nno artillery", modes_upgrades: "lvl 2 max\nNo Heroes" },
  { id: 5, internal_id: "level05", title: "Silveroak Forest", endless: false, string_key: "LEVEL_5_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "no barracks", modes_upgrades: "lvl 3 max\nNo Heroes" },
  { id: 6, internal_id: "level06", title: "The Citadel", endless: false, string_key: "LEVEL_6_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "only barracks", modes_upgrades: "lvl 3 max\nNo Heroes" },
  { id: 7, internal_id: "level07", title: "Coldstep Mines", endless: false, string_key: "LEVEL_7_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "no barracks\nno artillery", modes_upgrades: "lvl 3 max\nNo Heroes" },
  { id: 8, internal_id: "level08", title: "Icewind Pass", endless: false, string_key: "LEVEL_8_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "no archer\nno mage", modes_upgrades: "lvl 4 max\nNo Heroes" },
  { id: 9, internal_id: "level09", title: "Stormcloud Temple", endless: false, string_key: "LEVEL_9_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "only mages", modes_upgrades: "lvl 4 max\nNo Heroes" },
  { id: 10, internal_id: "level10", title: "The Wastes", endless: false, string_key: "LEVEL_10_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "no artillery", modes_upgrades: "lvl 4 max" },
  { id: 11, internal_id: "level11", title: "Forsaken Valley", endless: false, string_key: "LEVEL_11_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "no artillery\nno archer", modes_upgrades: "lvl 5 max" },
  { id: 12, internal_id: "level12", title: "The Dark Tower", endless: false, string_key: "LEVEL_12_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "no artillery", modes_upgrades: "lvl 5 max" },
  { id: 13, internal_id: "level13", title: "Sarelgaz's Lair", endless: false, string_key: "LEVEL_13_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "no artillery\nno mage", modes_upgrades: "lvl 5 max" },
  { id: 14, internal_id: "level14", title: "Ruins Of Acaroth", endless: false, string_key: "LEVEL_14_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "no archers\nno barracks", modes_upgrades: "lvl 5 max" },
  { id: 15, internal_id: "level15", title: "Rotten Forest", endless: false, string_key: "LEVEL_15_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "no archers\nno artillery", modes_upgrades: "lvl 5 max" },
  { id: 16, internal_id: "level16", title: "Hushwood", endless: false, string_key: "LEVEL_16_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "no archers\nno mages", modes_upgrades: "lvl 5 max" },
  { id: 17, internal_id: "level17", title: "Bandit's Lair", endless: false, string_key: "LEVEL_17_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "no mages\nno artillery", modes_upgrades: "lvl 5 max" },
  { id: 18, internal_id: "level18", title: "Glacial Heights", endless: false, string_key: "LEVEL_18_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "no archers\nno mages", modes_upgrades: "lvl 5 max" },
  { id: 19, internal_id: "level19", title: "Ha'Kraj Plateau", endless: false, string_key: "LEVEL_19_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "no barracks\nno mages", modes_upgrades: "lvl 5 max" },
  { id: 20, internal_id: "level20", title: "Pit Of Fire", endless: false, string_key: "LEVEL_20_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "no mages", modes_upgrades: "lvl 5 max" },
  { id: 21, internal_id: "level21", title: "Pandaemonium", endless: false, string_key: "LEVEL_21_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "no artillery", modes_upgrades: "lvl 5 max" },
  { id: 22, internal_id: "level22", title: "Fungal Forest", endless: false, string_key: "LEVEL_22_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "no archers\nno artillery", modes_upgrades: "lvl 5 max" },
  { id: 23, internal_id: "level23", title: "Rotwick", endless: false, string_key: "LEVEL_23_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "no barracks\nno artillery", modes_upgrades: "lvl 5 max" },
  { id: 24, internal_id: "level24", title: "Ancient Necropolis", endless: false, string_key: "LEVEL_24_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "no archers\nno mages", modes_upgrades: "lvl 5 max" },
  { id: 25, internal_id: "level25", title: "Nightfang Swale", endless: false, string_key: "LEVEL_25_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "no archers\nno barracks", modes_upgrades: "lvl 5 max" },
  { id: 26, internal_id: "level26", title: "Castle Blackburn", endless: false, string_key: "LEVEL_26_TITLE", wave_modes: ["campaign", "heroic", "iron"], iron_unlock: "no archers\nno artillery", modes_upgrades: "lvl 5 max" },
  { id: 81, internal_id: "level81", title: "Rage Valley", endless: true, string_key: "ENDLESS_LEVEL_1_TITLE", wave_modes: ["endless"], iron_unlock: null, modes_upgrades: null },
];

const ACHIEVEMENTS = [
  { id: "UPGRADE_LEVEL3", icon: 1, name: "Home Improvement", description: "Upgrade all basic tower types to level 3.", goal: 15 },
  { id: "EARN15_STARS", icon: 2, name: "Starry", description: "Earn 15 stars.", goal: 15 },
  { id: "EASY_TOWER_BUILDER", icon: 3, name: "Constructor", description: "Build 30 towers.", goal: 30 },
  { id: "FIRST_BLOOD", icon: 4, name: "First Blood", description: "Kill one enemy.", goal: 1 },
  { id: "BLOODLUST", icon: 5, name: "Bloodlust", description: "Kill 500 enemies.", goal: 500 },
  { id: "DARING", icon: 6, name: "Daring", description: "Call 10 waves early.", goal: 10 },
  { id: "WHATS_THAT", icon: 7, name: "What's that?", description: "Open 5 information cards.", goal: 5 },
  { id: "ARMAGGEDON", icon: 8, name: "Armageddon", description: "Use Rain of Fire 5 times in a single stage.", goal: 5 },
  { id: "EARN30_STARS", icon: 9, name: "Supermario", description: "Earn 30 stars.", goal: 30 },
  { id: "DEFEAT_MOUNTAIN_BOSS", icon: 10, name: "Is he dead yeti?", description: "Defeat J.T.", goal: null },
  { id: "MEDIUM_TOWER_BUILDER", icon: 11, name: "Engineer", description: "Build 100 towers.", goal: 100 },
  { id: "SPECIALIZATION", icon: 12, name: "Specialist", description: "Build all 8 tower specializations.", goal: 255 },
  { id: "DEFEAT_JUGGERNAUT", icon: 13, name: "Nuts and Bolts", description: "Defeat The Juggernaut.", goal: null },
  { id: "SLAYER", icon: 14, name: "Slayer", description: "Kill 2.500 enemies.", goal: 2500 },
  { id: "DEATH_FROM_ABOVE", icon: 15, name: "Death from Above", description: "Kill 100 enemies with meteor showers.", goal: 100 },
  { id: "TACTICIAN", icon: 16, name: "Tactician", description: "Change soldiers' rally point 200 times.", goal: 200 },
  { id: "EARN45_STARS", icon: 17, name: "Superstar", description: "Earn 45 stars.", goal: 45 },
  { id: "HARD_TOWER_BUILDER", icon: 18, name: "The Architect", description: "Build 150 towers.", goal: 150 },
  { id: "FEARLESS", icon: 19, name: "Fearless", description: "Call all waves early in a single mission.", goal: null },
  { id: "MULTIKILL", icon: 20, name: "Terminator", description: "Kill 10.000 enemies.", goal: 10000 },
  { id: "DIE_HARD", icon: 21, name: "Die Hard", description: "Have your soldiers regenerate 50.000 life.", goal: 50000 },
  { id: "GI_JOE", icon: 22, name: "G.I. Joe", description: "Train 1.000 soldiers.", goal: 1000 },
  { id: "CANNON_FODDER", icon: 23, name: "Cannon Fodder", description: "Send 1.000 soldiers to their deaths.", goal: 1000 },
  { id: "REAL_STATE", icon: 24, name: "Real Estate", description: "Sell 30 Towers.", goal: 30 },
  { id: "INDECISIVE", icon: 25, name: "Indecisive", description: "Sell 5 towers in a single mission.", goal: 5 },
  { id: "IMPATIENT", icon: 26, name: "Impatient", description: "Call a wave within 3 seconds of the icon showing up.", goal: 3 },
  { id: "MAX_ELVES", icon: 27, name: "Forest Diplomacy", description: "Recruit max elves at The Silveroak Outpost.", goal: null },
  { id: "IMPERIAL_SAVIOUR", icon: 28, name: "Imperial Saviour", description: "Complete The Citadel with at least 3 imperial guards.", goal: 3 },
  { id: "HENDERSON", icon: 29, name: "Like a Henderson", description: "Free the sasquatch on the Icewind Pass.", goal: null },
  { id: "SUN_BURNER", icon: 30, name: "Sunburner!", description: "Fire the sunray 20 times.", goal: 20 },
  { id: "CATCH_A_FISH", icon: 31, name: "Twin Rivers Angler", description: "Catch a fish.", goal: null },
  { id: "SHEPARD", icon: 32, name: "Shepherd", description: "Polymorph 50 enemies into sheeps.", goal: 50 },
  { id: "BARBARIAN_RUSH", icon: 33, name: "Not entertained?", description: "Have a single barbarian kill 10 enemies.", goal: 10 },
  { id: "ENTANGLED", icon: 34, name: "Entangled", description: "Hold 500 or more enemies with Wrath of the Forest.", goal: 500 },
  { id: "MEDIC", icon: 35, name: "Medic!", description: "Have your Paladins heal a total of 7.000 life.", goal: 7000 },
  { id: "HOLY_CHORUS", icon: 36, name: "Holy Chorus", description: "Have your Paladins perform 100 Holy Strikes.", goal: 100 },
  { id: "ACDC", icon: 37, name: "AC/DC", description: "Kill 300 enemies with electricity.", goal: 300 },
  { id: "CLUSTERED", icon: 38, name: "Clustered", description: "Drop 1.000 or more bomblets.", goal: 1000 },
  { id: "ELEMENTALIST", icon: 39, name: "Elementalist", description: "Summon 5 rock elementals in any one stage.", goal: 5 },
  { id: "ENERGY_NETWORK", icon: 40, name: "Energy Network", description: "Build 4 Tesla towers in any stage.", goal: 4 },
  { id: "TOXICITY", icon: 41, name: "Toxicity", description: "Kill 50 enemies by poison damage.", goal: 50 },
  { id: "ROCKETEER", icon: 42, name: "Rocketeer", description: "Shoot 100 Missiles.", goal: 100 },
  { id: "SNIPER", icon: 43, name: "50 shots 50 kills", description: "Snipe 50 enemies.", goal: 50 },
  { id: "AXE_RAINER", icon: 44, name: "Axe Rain!", description: "Throw 500 or more axes.", goal: 500 },
  { id: "SHEEP_KILLER", icon: 45, name: "Ovinophobia", description: "Kill 10 or more sheep with your hands!", goal: 10 },
  { id: "DUST_TO_DUST", icon: 46, name: "Dust to Dust!", description: "Disintegrate 50 or more enemies.", goal: 50 },
  { id: "BEAM_ME_UP", icon: 47, name: "Beam Me Up Scotty", description: "Teleport 250 or more enemies.", goal: 250 },
  { id: "DEFEAT_END_BOSS", icon: 48, name: "This is the end!", description: "Defeat Vez'nan.", goal: null },
  { id: "GREAT_DEFENDER", icon: 49, name: "Great Defender", description: "Complete the Campaign in Normal difficulty.", goal: null },
  { id: "HEROIC_DEFENDER", icon: 50, name: "Heroic Defender", description: "Complete all Heroic stages.", goal: null },
  { id: "IRON_DEFENDER", icon: 51, name: "Iron Defender", description: "Complete all Iron stages.", goal: null },
  { id: "DEFEAT_SARELGAZ", icon: 52, name: "Arachnophobia", description: "Defeat Sarelgaz and its minions.", goal: null },
  { id: "FREE_FREDO", icon: 53, name: "Free Fredo", description: "Help Fredo escape.", goal: null },
  { id: "DEFEAT_GULTHAK_BOSS", icon: 54, name: "Orcs must die", description: "Defeat Gul'Thak and its minions.", goal: null },
  { id: "DEFEAT_TREANT_BOSS", icon: 55, name: "Lumberjack", description: "Defeat Greenmuck and its minions.", goal: null },
  { id: "HERO_MEDIUM", icon: 56, name: "Champ. of Linirea", description: "Train a hero up to level 5.", goal: 5 },
  { id: "HERO_HARD", icon: 57, name: "Legend of Linirea", description: "Train a hero up to max level.", goal: 10 },
  { id: "DEFEAT_KINGPING_BOSS", icon: 58, name: "I am the law", description: "Do not let The Kingpin escape.", goal: null },
  { id: "DEFEAT_COOL_RUNNING", icon: 59, name: "Coolrunning", description: "Defeat 10 Troll Pathfinders on ice.", goal: 10 },
  { id: "DEFEAT_ACORN", icon: 60, name: "Scrat's Meal", description: "Find the elusive acorn!", goal: null },
  { id: "DEFEAT_MUSHROOM", icon: 61, name: "Plants vs Trolls", description: "Find the 5 legendary lost Ice-shrooms.", goal: 31 },
  { id: "DEFEAT_TROLL_BOSS", icon: 62, name: "Don't feed the troll", description: "Defeat Ulguk-Hai the Troll Warlord.", goal: null },
  { id: "DEFEAT_COMPLETE_HARD", icon: 63, name: "Supreme Defender", description: "Complete the campaign in Veteran mode.", goal: null },
  { id: "WE_DINE_IN_HELL", icon: 64, name: "We dine in hell!", description: "Have your soldiers survive 300 demon explosion.", goal: 300 },
  { id: "ARMY_OF_ONE", icon: 65, name: "Army of One", description: "Defeat 9 legions before they replicate.", goal: 9 },
  { id: "HELL_O", icon: 66, name: "Hell-O!", description: "Defeat Moloch the Demon Overlord.", goal: null },
  { id: "SUPER_MUSHROOM", icon: 67, name: "Super Mushroom", description: "Defeat Myconid, the Rotten Fungus.", goal: null },
  { id: "SPORE", icon: 68, name: "Spore", description: "Kill 25 Rotshrooms with no soldiers poisoned.", goal: 25 },
  { id: "STILL_COUNTS_AS_ONE", icon: 69, name: "Counts as one", description: "Have your Elves deal 10000 points of damage.", goal: 10000 },
  { id: "RATATOUILLE", icon: 70, name: "Ratatouille", description: "Kill 15 Wererats before they sicken any soldier.", goal: 15 },
  { id: "NEVERMORE", icon: 71, name: "Nevermore", description: "Capture the attention of the mysterious crow.", goal: null },
  { id: "NESSIE", icon: 72, name: "Nessie", description: "Discover the hidden monster under water.", goal: null },
  { id: "SPLINTER", icon: 73, name: "TMNT (COWABUNGA)", description: "Find the Ninja Master Rat.", goal: null },
  { id: "GOC", icon: 74, name: "Game of Crowns", description: "Defeat Lord Blackburn to avoid war between kingdoms.", goal: null },
];

const STATIC_SOURCE = "Static catalog extracted from Kingdom Rush v6.4.18; not a live server response";

class KingdomRush {
  constructor() {
    this.ua = UA;
    this.client = axios.create({
      timeout: 25_000,
      headers: { "user-agent": this.ua },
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

  _clamp(value, fallback, min = 1, max = 100) {
    return Math.min(max, Math.max(min, Number(value) || fallback));
  }

  _decode(value) {
    return String(value ?? "")
      .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
      .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&apos;|&#39;/g, "'")
      .replace(/&acute;|&rsquo;|&lsquo;/g, "'")
      .replace(/&rdquo;|&ldquo;/g, '"')
      .replace(/&hellip;/g, "...");
  }

  _text(html) {
    const out = this._decode(
      String(html ?? "")
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n")
        .replace(/<[^>]*>/g, " ")
    )
      .replace(/[ \t]+/g, " ")
      .replace(/\n\s*\n+/g, "\n")
      .trim();
    return out || null;
  }

  _oneLine(html) {
    return this._text(html)?.replace(/\s+/g, " ").trim() || null;
  }

  _abs(url, base = SITE) {
    if (!url) return null;
    try {
      return new URL(this._decode(url), base).href;
    } catch {
      return null;
    }
  }

  async _fetchPage(url, label) {
    const res = await this.client.get(url, {
      headers: { accept: "text/html,application/json" },
      responseType: "text",
      transformResponse: [(d) => d],
    });
    if (res.status === 404) throw new Error(`${label} not found (HTTP 404): ${url}`);
    if (res.status === 429) throw new Error(`${label} returned HTTP 429; back off before retrying`);
    if (res.status >= 400) throw new Error(`${label} returned HTTP ${res.status}: ${url}`);
    return {
      status: res.status,
      url: res.request?.res?.responseUrl || url,
      html: String(res.data || ""),
    };
  }

  async _fetchWiki(params, label) {
    const res = await this.client.get(WIKI, {
      params: { format: "json", ...params },
      headers: { accept: "application/json" },
    });
    if (res.status === 429) throw new Error("Kingdom Rush Wiki (third-party) returned HTTP 429");
    if (res.status >= 400) throw new Error(`${label} returned HTTP ${res.status} from Kingdom Rush Wiki`);
    return res.data;
  }

  _parseNewsItems(html) {
    const $ = cheerio.load(html);
    const items = [];
    $('article[class*="article-list-item-"]').each((_, el) => {
      const $el = $(el);
      const cls = $el.attr("class") || "";
      const layout = cls.match(/article-list-item-([\w-]+)/)?.[1] || null;
      const href = $el.find('a[href*="/News/Details/"]').first().attr("href") || "";
      const id = Number(href.match(/\/News\/Details\/(\d+)/)?.[1]) || null;
      const title = this._oneLine($el.find("h1").first().html());
      if (!id || !title) return;

      const $cat = $el.find('a.btn-category[href^="/News/"]').first();
      const catSlug = ($cat.attr("href") || "").replace(/^\/News\//, "") || null;
      const $img = $el.find("img").first();
      const srcset = ($img.attr("srcset") || "").split(",")[0]?.trim().split(/\s+/)[0] || null;

      const $content = $el.find('[class*="article-list-item-content"]').first().clone();
      $content.find("a.btn-category, a.underline-animated").remove();

      items.push({
        id,
        title,
        subtitle: this._oneLine($el.find("h2").first().html()),
        category: this._oneLine($cat.html()),
        categorySlug: catSlug,
        url: `${SITE}/News/Details/${id}`,
        image: this._abs($img.attr("src")),
        image2x: this._abs(srcset),
        excerpt: this._oneLine($content.html()),
        layout,
      });
    });
    return items;
  }

  async news({ page = 1, category = "" } = {}) {
    console.log("[KingdomRush] Menjalankan 'news'...");
    try {
      const pg = this._clamp(page, 1, 1, 10_000);
      const slug = category ? String(category).trim().toLowerCase().replace(/^\/+|\/+$/g, "") : null;
      if (slug && !/^[a-z0-9-]+$/.test(slug)) {
        throw new Error("Category harus berupa slug seperti 'kingdom-rush' atau tahun seperti '2025'.");
      }

      const path = slug ? `/News/${slug}` : "/News";
      const { url, html } = await this._fetchPage(
        `${SITE}${path}?page=${pg}`,
        slug ? `Ironhide news category ${slug}` : "Ironhide news"
      );
      const items = this._parseNewsItems(html);
      if (!items.length) throw new Error("Halaman berita Ironhide tidak mengembalikan artikel.");

      const $ = cheerio.load(html);
      const pager = [];
      $("a.page-link").each((_, el) => {
        pager.push({ href: $(el).attr("href") || "", label: this._oneLine($(el).html()) });
      });
      const pageOf = (label) => {
        const href = pager.find((p) => p.label === label)?.href;
        return href ? Number(this._decode(href).match(/[?&]page=(\d+)/)?.[1]) || null : null;
      };

      const finalPage = Number(new URL(url).searchParams.get("page")) || pg;
      return {
        status: true,
        result: this._snake({
          source: OFFICIAL,
          category: slug,
          categoryName: NEWS_CATEGORIES.find((e) => e.slug === slug)?.name || (slug && /^\d{4}$/.test(slug) ? slug : null),
          page: finalPage,
          count: items.length,
          previousPage: pageOf("previous"),
          nextPage: pageOf("more"),
          totalPages: Number(html.match(/page \d+ of (\d+)/)?.[1]) || null,
          url,
          items,
        }),
      };
    } catch (e) {
      console.error("[KingdomRush][ERR] news:", e.message);
      return { status: false, result: e.message };
    }
  }

  async newsCategories() {
    console.log("[KingdomRush] Menjalankan 'news_categories'...");
    try {
      const { html } = await this._fetchPage(`${SITE}/News`, "Ironhide news");
      const $ = cheerio.load(html);
      const found = new Map();
      const yearsSet = new Set();

      $('a[href^="/News/"]').each((_, el) => {
        const href = $(el).attr("href") || "";
        const catMatch = href.match(/^\/News\/([a-z][a-z0-9-]*)$/);
        if (catMatch && !found.has(catMatch[1])) {
          found.set(catMatch[1], this._oneLine($(el).html()));
        }
        const yrMatch = href.match(/^\/News\/(\d{4})$/);
        if (yrMatch) yearsSet.add(Number(yrMatch[1]));
      });

      const categories = [...found].map(([slug, name]) => ({ slug, name, url: `${SITE}/News/${slug}` }));
      return {
        status: true,
        result: this._snake({
          source: OFFICIAL,
          count: categories.length || NEWS_CATEGORIES.length,
          categories: categories.length
            ? categories
            : NEWS_CATEGORIES.map((e) => ({ ...e, url: `${SITE}/News/${e.slug}` })),
          years: [...yearsSet].sort((a, b) => a - b),
        }),
      };
    } catch (e) {
      console.error("[KingdomRush][ERR] news_categories:", e.message);
      return { status: false, result: e.message };
    }
  }

  async newsDetail({ id = "", url = "" } = {}) {
    console.log("[KingdomRush] Menjalankan 'news_detail'...");
    try {
      const raw = String(id || url || "").trim();
      const artId = raw.match(/\/News\/Details\/(\d+)/)?.[1] || raw.match(/^(\d+)$/)?.[1];
      if (!artId) throw new Error("Parameter 'id' artikel atau URL ironhidegames.com/News/Details/<id> wajib diisi.");

      const page = await this._fetchPage(`${SITE}/News/Details/${artId}`, `Ironhide news article ${artId}`);
      const $ = cheerio.load(page.html);
      const $article = $("article.announcement-article").first();
      if (!$article.length) throw new Error(`Artikel ${artId} tidak memiliki blok announcement-article.`);

      const $cat = $article.find("a.btn-category").first();
      const catSlug = ($cat.attr("href") || "").replace(/^\/News\//, "") || null;
      const $body = $article.find(".article-body").first();
      const bodyHtml = $body.html() || "";

      const headings = [];
      $body.find("h2, h3").each((_, el) => {
        const h = this._oneLine($(el).html());
        if (h) headings.push(h);
      });

      const images = new Set();
      $body.find("img[src]").each((_, el) => {
        const src = this._abs($(el).attr("src"));
        if (src) images.add(src);
      });

      const links = new Set();
      $body.find("a[href]").each((_, el) => {
        const href = this._abs($(el).attr("href"));
        if (href && !href.includes("/external?")) links.add(href);
      });

      const related = [];
      const seenRel = new Set([Number(artId)]);
      $('aside a[href*="/News/Details/"]').each((_, el) => {
        if (related.length >= 6) return;
        const $a = $(el);
        const rId = Number(($a.attr("href") || "").match(/\/News\/Details\/(\d+)/)?.[1]);
        if (!rId || seenRel.has(rId)) return;
        seenRel.add(rId);
        related.push({
          id: rId,
          title: this._oneLine($a.find("h5").first().html()),
          excerpt: this._oneLine($a.find("p").first().html()),
          url: `${SITE}/News/Details/${rId}`,
        });
      });

      const date = this._oneLine($article.find("small.text-muted[title]").first().attr("title"));
      const parsedDate = date ? new Date(`${date} UTC`) : null;

      return {
        status: true,
        result: this._snake({
          source: OFFICIAL,
          id: Number(artId),
          title: this._oneLine($article.find("h1").first().html()),
          subtitle: this._oneLine($article.find("h2.flavor").first().html()),
          category: this._oneLine($cat.html()),
          categorySlug: catSlug,
          author: this._oneLine($article.find("span.author").first().html()),
          date,
          dateIso: parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate.toISOString().slice(0, 10) : null,
          url: page.url,
          bodyText: this._text(bodyHtml),
          headings,
          images: [...images],
          links: [...links],
          related,
        }),
      };
    } catch (e) {
      console.error("[KingdomRush][ERR] news_detail:", e.message);
      return { status: false, result: e.message };
    }
  }

  async promoNews({ locale = "en-US", language = "" } = {}) {
    console.log("[KingdomRush] Menjalankan 'promo_news'...");
    try {
      const loc = String(language || locale || "en-US").trim();
      const res = await this.client.get(PROMO_NEWS, {
        headers: {
          accept: "application/json, image/jpeg, image/png",
          "accept-language": loc,
          ih_engine: "love",
          ih_appid: "kr-googleplay",
          ih_appversion: "6.4.18",
          ih_appversion_long: "kr1-phone-6.4.18",
          ih_bundle: "com.ironhidegames.android.kingdomrush",
          ih_store: "google play",
          ih_platform: "android",
          ih_game: "kr1",
          ih_target: "phone",
          ih_localtime: new Date().toISOString().replace(/\.\d+Z$/, "Z"),
        },
      });
      if (res.status >= 400) throw new Error(`Ironhide PromoNews HTTP ${res.status}`);
      const data = res.data;
      if (!data || !Array.isArray(data.items)) throw new Error("PromoNews tidak mengembalikan array items.");

      return {
        status: true,
        result: this._snake({
          source: "Ironhide in-game PromoNews (official, news.ironhidegames.com)",
          url: PROMO_NEWS,
          locale: loc,
          lastUpdated: data.lastUpdated || null,
          refreshId: data.refreshId || null,
          forceShow: Boolean(data.forceShow),
          forceShowReason: data.forceShowReason || null,
          count: data.items.length,
          items: data.items.map((item) => ({
            image: item.image || null,
            link: item.link || null,
            interval: item.interval ?? null,
          })),
        }),
      };
    } catch (e) {
      console.error("[KingdomRush][ERR] promo_news:", e.message);
      return { status: false, result: e.message };
    }
  }

  _parseSupportFolders($, $scope) {
    const folders = [];
    const target = $scope || $.root();
    target.find('a[href^="/support/solutions/folders/"]').each((_, el) => {
      const $link = $(el);
      const href = $link.attr("href") || "";
      const id = Number(href.match(/\/folders\/(\d+)/)?.[1]);
      if (!id) return;

      const name = this._decode($link.attr("title")) || this._oneLine($link.html());
      const countText = $link.find(".item-count").text();
      const $ul = $link.parent().next("ul");
      const articles = [];

      $ul.find('a[href^="/support/solutions/articles/"]').each((__, artEl) => {
        const $art = $(artEl);
        const aHref = $art.attr("href") || "";
        const artId = Number(aHref.match(/\/articles\/(\d+)/)?.[1]);
        if (!artId) return;
        articles.push({
          id: artId,
          title: this._oneLine($art.html()),
          folder: name,
          url: `${SUPPORT}${aHref}`,
        });
      });

      folders.push({
        id,
        name,
        itemCount: Number(countText) || articles.length,
        url: `${SUPPORT}${href}`,
        articles,
      });
    });
    return folders;
  }

  async support({ all = false, category_id = "" } = {}) {
    console.log("[KingdomRush] Menjalankan 'support'...");
    try {
      if (this._parseBool(all, false)) {
        const { url, html } = await this._fetchPage(`${SUPPORT}/support/home`, "Ironhide support home");
        const $ = cheerio.load(html);
        const categories = [];
        $('h3.heading > a[href^="/support/solutions/"]').each((_, el) => {
          const $a = $(el);
          const href = $a.attr("href") || "";
          const id = Number(href.match(/\/solutions\/(\d+)/)?.[1]);
          if (!id) return;
          const $section = $a.closest("section, .cs-g-c, div").first();
          const folders = this._parseSupportFolders($, $section);
          categories.push({
            id,
            name: this._oneLine($a.html()),
            url: `${SUPPORT}${href}`,
            folderCount: folders.length,
            articleCount: folders.reduce((sum, f) => sum + f.itemCount, 0),
            folders,
          });
        });
        return {
          status: true,
          result: this._snake({
            source: "Ironhide support (official, support.ironhidegames.com)",
            url,
            categoryCount: categories.length,
            categories,
          }),
        };
      }

      const categoryId = Number(category_id) || KR_SUPPORT_CATEGORY;
      const { url, html } = await this._fetchPage(
        `${SUPPORT}/support/solutions/${categoryId}`,
        `Ironhide support category ${categoryId}`
      );
      const $ = cheerio.load(html);
      const folders = this._parseSupportFolders($);
      const articles = folders.flatMap((f) => f.articles);

      return {
        status: true,
        result: this._snake({
          source: "Ironhide support (official, support.ironhidegames.com)",
          categoryId,
          name: this._oneLine($("h2.heading").first().html()),
          url,
          folderCount: folders.length,
          articleCount: articles.length,
          folders,
          articles,
        }),
      };
    } catch (e) {
      console.error("[KingdomRush][ERR] support:", e.message);
      return { status: false, result: e.message };
    }
  }

  async supportArticle({ id = "", url = "" } = {}) {
    console.log("[KingdomRush] Menjalankan 'support_article'...");
    try {
      const raw = String(id || url || "").trim();
      const artId = raw.match(/\/articles\/(\d+)/)?.[1] || raw.match(/^(\d+)$/)?.[1];
      if (!artId) throw new Error("Parameter 'id' artikel support wajib diisi.");

      const page = await this._fetchPage(
        `${SUPPORT}/support/solutions/articles/${artId}`,
        `Ironhide support article ${artId}`
      );
      const $ = cheerio.load(page.html);
      const $body = $("#article-body, article.article-body").first();
      if (!$body.length) throw new Error(`Artikel support ${artId} tidak memiliki article-body.`);

      const crumbLinks = [];
      $(".breadcrumb a[href]").each((_, el) => {
        crumbLinks.push({ href: this._abs($(el).attr("href"), SUPPORT), name: this._oneLine($(el).html()) });
      });

      const $heading = $("h2.heading").first().clone();
      $heading.find("#print-article").remove();

      const images = new Set();
      $body.find("img[src]").each((_, el) => {
        const s = this._abs($(el).attr("src"), SUPPORT);
        if (s) images.add(s);
      });

      const links = new Set();
      $body.find("a[href]").each((_, el) => {
        const h = this._abs($(el).attr("href"), SUPPORT);
        if (h) links.add(h);
      });

      const catCrumb = crumbLinks.find((l) => /\/solutions\/\d+$/.test(l.href || ""));
      const folderCrumb = crumbLinks.find((l) => (l.href || "").includes("/folders/"));

      return {
        status: true,
        result: this._snake({
          source: "Ironhide support (official, support.ironhidegames.com)",
          id: Number(artId),
          title: this._oneLine($heading.html()),
          category: catCrumb?.name || null,
          categoryId: Number(catCrumb?.href?.match(/(\d+)$/)?.[1]) || null,
          folder: folderCrumb?.name || null,
          folderId: Number(folderCrumb?.href?.match(/(\d+)$/)?.[1]) || null,
          modifiedOn: this._oneLine(page.html.match(/Modified on:\s*([^<]+)/)?.[1]),
          url: page.url,
          bodyText: this._text($body.html()),
          images: [...images],
          links: [...links],
        }),
      };
    } catch (e) {
      console.error("[KingdomRush][ERR] support_article:", e.message);
      return { status: false, result: e.message };
    }
  }

  async supportSearch({ q = "", query = "", term = "", kingdom_rush_only = false } = {}) {
    console.log("[KingdomRush] Menjalankan 'support_search'...");
    try {
      const kw = String(term || q || query || "").trim();
      if (!kw) throw new Error("Parameter 'q' (atau 'term') wajib diisi.");

      const { url, html } = await this._fetchPage(
        `${SUPPORT}/support/search?term=${encodeURIComponent(kw)}`,
        "Ironhide support search"
      );
      const $ = cheerio.load(html);
      let items = [];

      $("li.article-item").each((_, el) => {
        const $el = $(el);
        const $link = $el.find('a[href^="/support/solutions/articles/"]').first();
        const href = $link.attr("href") || "";
        const id = Number(href.match(/\/articles\/(\d+)/)?.[1]);
        const title = this._oneLine($link.html());
        if (!id || !title) return;

        items.push({
          id,
          title,
          folderLabel: this._oneLine($el.find("span.label").first().html()),
          snippet: this._oneLine($el.find("span.label").first().next("div").html()),
          date: this._oneLine($el.find("p.help-text").first().html()),
          url: `${SUPPORT}${href}`,
        });
      });

      if (this._parseBool(kingdom_rush_only, false)) {
        const kr = await this.support();
        if (kr.status) {
          const ids = new Set((kr.result.articles || []).map((a) => a.id));
          items = items.filter((item) => ids.has(item.id));
        }
      }

      return {
        status: true,
        result: this._snake({
          source: "Ironhide support (official, support.ironhidegames.com)",
          query: kw,
          count: items.length,
          url,
          items,
        }),
      };
    } catch (e) {
      console.error("[KingdomRush][ERR] support_search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async about() {
    console.log("[KingdomRush] Menjalankan 'about'...");
    try {
      const { url, html } = await this._fetchPage(`${SITE}/AboutUs`, "Ironhide About us");
      const $ = cheerio.load(html);
      const years = [];
      $("[data-year][title]").each((_, el) => {
        years.push({ year: Number($(el).attr("data-year")), title: this._decode($(el).attr("title")) });
      });

      const timeline = [];
      $("#carousel-timeline .carousel-item").each((idx, el) => {
        const $el = $(el);
        const title = this._oneLine($el.find("h1").first().html()) || years[idx]?.title || null;
        if (!title || /THE IRONHIDE TEAM/i.test(title)) return;
        const $img = $el.find("img.img-fluid").first();
        const srcset = ($img.attr("srcset") || "").split(",")[0]?.trim().split(/\s+/)[0] || null;
        const bodyParagraphs = [];
        $el.find("p").each((__, p) => {
          const t = this._text($(p).html());
          if (t) bodyParagraphs.push(t);
        });

        timeline.push({
          index: idx,
          year: years[idx]?.year || null,
          title,
          subtitle: this._oneLine($el.find("h2").first().html()),
          body: bodyParagraphs.join("\n") || null,
          image: this._abs($img.attr("src")),
          image2x: this._abs(srcset),
        });
      });

      return {
        status: true,
        result: this._snake({
          source: OFFICIAL,
          url,
          count: timeline.length,
          timeline: timeline.slice(0, years.length || timeline.length),
        }),
      };
    } catch (e) {
      console.error("[KingdomRush][ERR] about:", e.message);
      return { status: false, result: e.message };
    }
  }

  async strategyGuide() {
    console.log("[KingdomRush] Menjalankan 'strategy_guide'...");
    try {
      const { url, html } = await this._fetchPage(GUIDE, "Kingdom Rush strategy guide");
      const $ = cheerio.load(html);
      const levels = [];

      $("figure.gallery-item[data-index]").each((_, el) => {
        const $el = $(el);
        const idx = Number($el.attr("data-index"));
        const $img = $el.find("img").first();
        const name =
          this._oneLine($el.find(".gallery-item__image-caption span").first().html()) ||
          this._decode($img.attr("alt") || "") ||
          null;
        const video = (title) => {
          const href = $el.find(`a.button.mediabox[title="${title}"]`).first().attr("href");
          return href ? this._abs(href, GUIDE) : null;
        };

        levels.push({
          level: idx + 1,
          name,
          screenshot: this._abs($img.attr("src"), GUIDE),
          videos: {
            campaign: video("Campaign"),
            heroic: video("Heroic"),
            iron: video("Iron"),
          },
        });
      });

      return {
        status: true,
        result: this._snake({
          source: "Kingdom Rush official strategy guide (kingdomrush.com)",
          url,
          count: levels.length,
          videoCount: levels.reduce((sum, l) => sum + Object.values(l.videos).filter(Boolean).length, 0),
          levels,
        }),
      };
    } catch (e) {
      console.error("[KingdomRush][ERR] strategy_guide:", e.message);
      return { status: false, result: e.message };
    }
  }

  _wikiCard(page) {
    return {
      pageId: page.pageid ?? null,
      title: page.title || null,
      summary: page.pageprops?.fandomdescription ? this._oneLine(page.pageprops.fandomdescription) : null,
      thumbnail: page.thumbnail?.source || null,
      url:
        page.fullurl ||
        (page.title ? `https://kingdomrushtd.fandom.com/wiki/${encodeURIComponent(page.title.replace(/ /g, "_"))}` : null),
      length: page.length ?? null,
      categories: (page.categories || []).map((entry) => entry.title.replace(/^Category:/, "")),
    };
  }

  async wikiSearch({ q = "", query = "", limit = 10, include_subpages = false } = {}) {
    console.log("[KingdomRush] Menjalankan 'wiki_search'...");
    try {
      const term = String(q || query || "").trim();
      if (!term) throw new Error("Parameter 'q' (atau 'query') wajib diisi.");
      const lim = this._clamp(limit, 10, 1, 50);

      const data = await this._fetchWiki(
        {
          action: "query",
          generator: "search",
          gsrsearch: term,
          gsrlimit: String(lim),
          prop: "pageprops|pageimages|info|categories",
          ppprop: "fandomdescription",
          piprop: "thumbnail",
          pithumbsize: "400",
          inprop: "url",
          cllimit: "20",
        },
        "Wiki search"
      );

      let items = Object.values(data.query?.pages || {})
        .sort((a, b) => (a.index ?? 999) - (b.index ?? 999))
        .map((p) => this._wikiCard(p));
      if (!this._parseBool(include_subpages, false)) {
        items = items.filter((item) => !item.title.includes("/"));
      }
      items.sort(
        (a, b) =>
          Number(b.title.toLowerCase() === term.toLowerCase()) -
          Number(a.title.toLowerCase() === term.toLowerCase())
      );

      return {
        status: true,
        result: this._snake({
          source: WIKI_LABEL,
          attribution: "CC-BY-SA, https://www.fandom.com/licensing",
          query: term,
          count: items.length,
          items,
        }),
      };
    } catch (e) {
      console.error("[KingdomRush][ERR] wiki_search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async wikiPage({ title = "", q = "", query = "" } = {}) {
    console.log("[KingdomRush] Menjalankan 'wiki_page'...");
    try {
      const name = String(title || q || query || "").trim().replace(/_/g, " ");
      if (!name) throw new Error("Parameter 'title' (misal: Archer Tower) wajib diisi.");

      const data = await this._fetchWiki(
        {
          action: "query",
          prop: "pageprops|pageimages|info|categories",
          ppprop: "fandomdescription",
          piprop: "thumbnail",
          pithumbsize: "400",
          inprop: "url",
          cllimit: "50",
          titles: name,
          redirects: "1",
        },
        "Wiki page"
      );

      const page = Object.values(data.query?.pages || {})[0];
      if (!page || page.missing !== undefined) {
        throw new Error(`Kingdom Rush Wiki tidak memiliki halaman "${name}".`);
      }

      let infobox = null;
      let sections = [];
      try {
        const parsed = await this._fetchWiki(
          { action: "parse", page: page.title, prop: "wikitext|sections", redirects: "1" },
          "Wiki parse"
        );
        const wikitext = parsed.parse?.wikitext?.["*"] || "";
        sections = (parsed.parse?.sections || []).map((s) => s.line).filter(Boolean);
        const box = wikitext.match(/\{\{(\w*Infobox)\s*\|([\s\S]*?)\}\}/);
        if (box) {
          const fields = {};
          for (const part of box[2].split(/\s*\|\s*/)) {
            const pair = part.match(/^([\w ]+?)\s*=\s*([\s\S]*)$/);
            if (pair) {
              fields[pair[1].trim()] = this._oneLine(
                pair[2]
                  .replace(/<gallery>[\s\S]*$/, " ")
                  .replace(/\[\[(?:File:)?([^\]|]+)(?:\|[^\]]+)?\]\]/g, "$1")
                  .replace(/\{\{[^}]*\}\}/g, " ")
              );
            }
          }
          infobox = { template: box[1], fields };
        }
      } catch {}

      return {
        status: true,
        result: this._snake({
          source: WIKI_LABEL,
          attribution: "CC-BY-SA, https://www.fandom.com/licensing",
          ...this._wikiCard(page),
          sections,
          infobox,
        }),
      };
    } catch (e) {
      console.error("[KingdomRush][ERR] wiki_page:", e.message);
      return { status: false, result: e.message };
    }
  }

  async wikiCategory({ category = "", name = "", q = "", limit = 50, include_subcategories = false, continue_token = "" } = {}) {
    console.log("[KingdomRush] Menjalankan 'wiki_category'...");
    try {
      const catName = String(category || name || q || "").trim().replace(/^Category:/i, "");
      if (!catName) throw new Error("Parameter 'category' (misal: Towers, Heroes, Enemies) wajib diisi.");
      const lim = this._clamp(limit, 50, 1, 500);

      const params = {
        action: "query",
        list: "categorymembers",
        cmtitle: `Category:${catName}`,
        cmlimit: String(lim),
        cmtype: this._parseBool(include_subcategories, false) ? "page|subcat" : "page",
      };
      if (continue_token) params.cmcontinue = String(continue_token);

      const data = await this._fetchWiki(params, "Wiki category");
      const items = (data.query?.categorymembers || []).map((member) => ({
        pageId: member.pageid ?? null,
        title: member.title,
        url: `https://kingdomrushtd.fandom.com/wiki/${encodeURIComponent(member.title.replace(/ /g, "_"))}`,
      }));

      return {
        status: true,
        result: this._snake({
          source: WIKI_LABEL,
          attribution: "CC-BY-SA, https://www.fandom.com/licensing",
          category: catName,
          count: items.length,
          continue: data.continue?.cmcontinue || null,
          items,
        }),
      };
    } catch (e) {
      console.error("[KingdomRush][ERR] wiki_category:", e.message);
      return { status: false, result: e.message };
    }
  }

  _filterStatic(items, query) {
    const term = typeof query === "string" ? query.trim().toLowerCase() : "";
    if (!term) return items;
    return items.filter((item) =>
      [item.id, item.name, item.title, item.string_key, item.family].some((v) =>
        String(v ?? "").toLowerCase().includes(term)
      )
    );
  }

  heroes({ q = "", query = "" } = {}) {
    const items = this._filterStatic(HEROES, q || query);
    return {
      status: true,
      result: this._snake({
        source: STATIC_SOURCE,
        count: items.length,
        total: HEROES.length,
        companions: COMPANIONS,
        companionCount: COMPANIONS.length,
        items,
      }),
    };
  }

  towers({ q = "", query = "" } = {}) {
    const items = this._filterStatic(TOWERS, q || query);
    return {
      status: true,
      result: this._snake({
        source: STATIC_SOURCE,
        count: items.length,
        total: TOWERS.length,
        abilityCount: TOWERS.reduce((sum, t) => sum + t.abilities.length, 0),
        specialTowers: SPECIAL_TOWERS,
        specialCount: SPECIAL_TOWERS.length,
        items,
      }),
    };
  }

  enemies({ q = "", query = "", boss = false, encyclopedia = false } = {}) {
    let items = ENEMIES;
    if (this._parseBool(boss, false)) items = items.filter((i) => i.boss);
    if (this._parseBool(encyclopedia, false)) items = items.filter((i) => i.encyclopedia);
    items = this._filterStatic(items, q || query);
    return {
      status: true,
      result: this._snake({
        source: STATIC_SOURCE,
        count: items.length,
        total: ENEMIES.length,
        uniqueNames: new Set(ENEMIES.map((i) => i.name)).size,
        encyclopediaCount: ENEMIES.filter((i) => i.encyclopedia).length,
        bossCount: ENEMIES.filter((i) => i.boss).length,
        bosses: ENEMIES.filter((i) => i.boss).map((i) => i.name),
        items,
      }),
    };
  }

  levels({ q = "", query = "" } = {}) {
    const items = this._filterStatic(LEVELS, q || query);
    return {
      status: true,
      result: this._snake({
        source: STATIC_SOURCE,
        count: items.length,
        total: LEVELS.length,
        campaignCount: LEVELS.filter((l) => !l.endless).length,
        endlessCount: LEVELS.filter((l) => l.endless).length,
        items,
      }),
    };
  }

  achievements({ q = "", query = "" } = {}) {
    const items = this._filterStatic(ACHIEVEMENTS, q || query);
    return {
      status: true,
      result: this._snake({
        source: STATIC_SOURCE,
        count: items.length,
        total: ACHIEVEMENTS.length,
        items,
      }),
    };
  }

  appInfo() {
    return {
      status: true,
      result: this._snake({
        name: "Kingdom Rush",
        package: "com.ironhidegames.android.kingdomrush",
        version: "6.4.18",
        versionCode: 1920006418,
        developer: "Ironhide Game Studio",
        playStore: "https://play.google.com/store/apps/details?id=com.ironhidegames.android.kingdomrush",
        staticCounts: {
          heroes: HEROES.length,
          heroCompanions: COMPANIONS.length,
          towers: TOWERS.length,
          towerAbilities: TOWERS.reduce((sum, t) => sum + t.abilities.length, 0),
          specialTowers: SPECIAL_TOWERS.length,
          enemyEntries: ENEMIES.length,
          enemyUniqueNames: new Set(ENEMIES.map((i) => i.name)).size,
          enemyEncyclopedia: ENEMIES.filter((i) => i.encyclopedia).length,
          enemyBosses: ENEMIES.filter((i) => i.boss).length,
          levelsCampaign: LEVELS.filter((l) => !l.endless).length,
          levelsEndless: LEVELS.filter((l) => l.endless).length,
          achievements: ACHIEVEMENTS.length,
        },
        accountsUsed: 0,
        secretsUsed: 0,
      }),
    };
  }

  async _probe(label, url, headers = {}) {
    try {
      const res = await this.client.get(url, { headers, responseType: "arraybuffer", timeout: 20_000 });
      return { label, url, status: res.status, ok: res.status >= 200 && res.status < 300 };
    } catch (error) {
      return { label, url, status: null, ok: false, error: error.message };
    }
  }

  async serverInfo() {
    console.log("[KingdomRush] Menjalankan 'server_info'...");
    const endpoints = await Promise.all([
      this._probe("Ironhide news (official)", `${SITE}/News/kingdom-rush`),
      this._probe("Ironhide support Kingdom Rush (official)", `${SUPPORT}/support/solutions/${KR_SUPPORT_CATEGORY}`),
      this._probe("Ironhide About (official)", `${SITE}/AboutUs`),
      this._probe("Kingdom Rush strategy guide (official)", GUIDE),
      this._probe("Ironhide in-game PromoNews (official)", PROMO_NEWS, {
        accept: "application/json",
        ih_appid: "kr-googleplay",
        ih_bundle: "com.ironhidegames.android.kingdomrush",
        ih_appversion: "6.4.18",
        ih_platform: "android",
        ih_game: "kr1",
      }),
      this._probe("Kingdom Rush Wiki API (third-party)", `${WIKI}?action=query&meta=siteinfo&siprop=statistics&format=json`),
    ]);

    return {
      status: true,
      result: this._snake({
        ...this.appInfo().result,
        endpoints,
      }),
    };
  }
}

export default {
  name: "kingdom-rush",
  aliases: ["/api/game/kingdomrush","/api/tools/ironhide","/api/tools/kingdomrush","/api/tools/kr"],
  description: "Kingdom Rush Official News, PromoNews, Support, Wiki & Static Catalog API (sumber: ironhidegames.com)",
  category: "game",
  example: "/api/game/kingdom-rush?action=news&category=kingdom-rush",
  required: ["action"],
  options: {
    action: [
      "news",
      "news_detail",
      "news_categories",
      "promo_news",
      "support",
      "support_article",
      "support_search",
      "about",
      "strategy_guide",
      "wiki_search",
      "wiki_page",
      "wiki_category",
      "heroes",
      "towers",
      "enemies",
      "levels",
      "achievements",
      "app_info",
      "server_info",
    ],
  },
  methods: ["GET", "POST"],
  path: "/api/game/kingdom-rush",
  async execute({ action, req, res, ...params }) {
    const valid = [
      "news",
      "news_detail",
      "news_categories",
      "promo_news",
      "support",
      "support_article",
      "support_search",
      "about",
      "strategy_guide",
      "wiki_search",
      "wiki_page",
      "wiki_category",
      "heroes",
      "towers",
      "enemies",
      "levels",
      "achievements",
      "app_info",
      "server_info",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new KingdomRush();
    try {
      let response;
      switch (action) {
        case "news":
          response = await api.news(params);
          break;
        case "news_detail":
          response = await api.newsDetail(params);
          break;
        case "news_categories":
          response = await api.newsCategories();
          break;
        case "promo_news":
          response = await api.promoNews(params);
          break;
        case "support":
          response = await api.support(params);
          break;
        case "support_article":
          response = await api.supportArticle(params);
          break;
        case "support_search":
          response = await api.supportSearch(params);
          break;
        case "about":
          response = await api.about();
          break;
        case "strategy_guide":
        case "strategy":
          response = await api.strategyGuide();
          break;
        case "wiki_search":
          response = await api.wikiSearch(params);
          break;
        case "wiki_page":
          response = await api.wikiPage(params);
          break;
        case "wiki_category":
          response = await api.wikiCategory(params);
          break;
        case "heroes":
          response = api.heroes(params);
          break;
        case "towers":
          response = api.towers(params);
          break;
        case "enemies":
          response = api.enemies(params);
          break;
        case "levels":
          response = api.levels(params);
          break;
        case "achievements":
          response = api.achievements(params);
          break;
        case "app_info":
          response = api.appInfo();
          break;
        case "server_info":
          response = await api.serverInfo();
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