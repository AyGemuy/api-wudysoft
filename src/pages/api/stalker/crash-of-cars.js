import * as cfg from "@/config/api";
import axios from "axios";
import crypto from "node:crypto";

const GAME = "Crash of Cars";
const PACKAGE_NAME = "com.notdoppler.crashofcars";
const APP_VERSION = "1.9.37";
const VERSION_CODE = 1090037;

const PLAYFAB_TITLE_ID = "2FDC";
const PLAYFAB_BASE = "https://2fdc.playfabapi.com/Client";
const DEFAULT_CUSTOM_ID =
  cfg.CRASHOFCARS_CUSTOM_ID ||
  crypto.createHash("md5").update("crashofcars-guest-default-01").digest("hex");

const MAX_RECORD_FETCH_COUNT = 50;
const MAX_VISIBLE_ROWS = 10;

const REGIONS = ["eu", "us", "asia", "jp", "au", "sa", "cae", "kr", "in", "cn", "none", "ru", "rue"];

const BOARDS = {
  standard: { name: "Standard", mode: "Crown Mode", statisticName: null, regionRotated: true },
  skirmish: { name: "Skirmish", mode: "Skirmish Mode", statisticName: "RealTimeHighScore_none_1", regionRotated: false },
  battleArena: { name: "Battle Arena", mode: "Blitz Mode", statisticName: "RealTimeHighScore_usw_0", regionRotated: false },
  zombieSwarm: { name: "Zombie Swarm", mode: "Zombie Swarm", statisticName: "RealTimeHighScore_none_0", regionRotated: false },
  racetrack: { name: "Racetrack", mode: "Race Mode", statisticName: "RealTimeHighScore_race", regionRotated: false },
};

const VEHICLES = [
  { id: "chuck", name: "Chuck", internalName: "Chuck", rarity: "Common", type: "Standard" },
  { id: "bug", name: "Bug", internalName: "Bug", rarity: "Common", type: "Standard" },
  { id: "the_original", name: "The Classic", internalName: "TheOriginal", rarity: "Common", type: "Standard" },
  { id: "braking_bad", name: "Camper", internalName: "Braking Bad", rarity: "Common", type: "Standard" },
  { id: "family_van", name: "Family Van", internalName: "Family Van", rarity: "Common", type: "Standard" },
  { id: "gt", name: "GT", internalName: "GT", rarity: "Common", type: "Standard" },
  { id: "pickup_truck", name: "Pickup Truck", internalName: "Pickup Truck", rarity: "Common", type: "Standard" },
  { id: "police_car", name: "Police Car", internalName: "Police Car", rarity: "Common", type: "Standard" },
  { id: "classic_racer", name: "Classic Racer", internalName: "Classic Racer", rarity: "Common", type: "Standard" },
  { id: "school_bus", name: "School Bus", internalName: "School Bus", rarity: "Common", type: "Standard" },
  { id: "taxi", name: "Taxi", internalName: "Taxi", rarity: "Common", type: "Standard" },
  { id: "troop_truck", name: "Troop Truck", internalName: "Troop Truck", rarity: "Common", type: "Standard" },
  { id: "tuk_tuk", name: "Tuk Tuk", internalName: "Tuk Tuk", rarity: "Common", type: "Standard" },
  { id: "suv", name: "SUV", internalName: "SUV", rarity: "Common", type: "Standard" },
  { id: "puma", name: "Panther", internalName: "Puma", rarity: "Common", type: "Standard" },
  { id: "farmer", name: "Farmer", internalName: "Farmer", rarity: "Common", type: "Standard" },
  { id: "hippy_van", name: "Happy bus", internalName: "Hippy Van", rarity: "Common", type: "Standard" },
  { id: "four_by_four", name: "Off Road", internalName: "4WD", rarity: "Common", type: "Standard" },
  { id: "atv", name: "ATV", internalName: "ATV", rarity: "Common", type: "Standard" },
  { id: "charger", name: "Duke", internalName: "Charger", rarity: "Common", type: "Standard" },
  { id: "convertible", name: "Convertible", internalName: "Convertible", rarity: "Common", type: "Standard" },
  { id: "dune_buggy", name: "Sand Buggy", internalName: "DuneBuggy", rarity: "Common", type: "Standard" },
  { id: "wood_station_wagon", name: "Surfer", internalName: "WoodStationWagon", rarity: "Common", type: "Standard" },
  { id: "hatchback", name: "Hatchback", internalName: "Hatchback", rarity: "Common", type: "Standard" },
  { id: "indy_truck", name: "Safari", internalName: "Indy", rarity: "Common", type: "Standard" },
  { id: "muscle", name: "Muscle", internalName: "Muscle", rarity: "Common", type: "Standard" },
  { id: "swat", name: "SWAT Van", internalName: "SWAT", rarity: "Common", type: "Standard" },
  { id: "smartcar", name: "Clever", internalName: "Smartcar", rarity: "Common", type: "Standard" },
  { id: "tractor", name: "Tractor", internalName: "Tractor", rarity: "Common", type: "Standard" },
  { id: "ghost_car", name: "SpooOoky", internalName: "Ghost Car", rarity: "Common", type: "Standard" },
  { id: "toy", name: "Declan’s car", internalName: "Toy", rarity: "Common", type: "Standard" },
  { id: "unimog", name: "Snow Plow", internalName: "Unimog", rarity: "Common", type: "Standard" },
  { id: "gokart", name: "Go Kart", internalName: "Go Kart", rarity: "Common", type: "Standard" },
  { id: "minicooper", name: "Sooper", internalName: "MiniCooper", rarity: "Common", type: "Standard" },
  { id: "garbagetruck", name: "Garbage Truck", internalName: "GarbageTruck", rarity: "Common", type: "Standard" },
  { id: "luxury", name: "Luxury", internalName: "Luxury", rarity: "Common", type: "Standard" },
  { id: "hulker", name: "Hulker", internalName: "Hulker", rarity: "Common", type: "Standard" },
  { id: "1900racer", name: "1900 Racer", internalName: "1900Racer", rarity: "Common", type: "Standard" },
  { id: "scooter", name: "Scooter", internalName: "Scooter", rarity: "Common", type: "Standard" },
  { id: "fairway", name: "Fairway", internalName: "Fairway", rarity: "Common", type: "Standard" },
  { id: "mower", name: "Mower", internalName: "Mower", rarity: "Common", type: "Standard" },
  { id: "posttruck", name: "Post Truck", internalName: "PostTruck", rarity: "Common", type: "Standard" },
  { id: "billycart", name: "Billy Cart", internalName: "BillyCart", rarity: "Common", type: "Standard" },
  { id: "hearse", name: "Hearse", internalName: "Hearse", rarity: "Common", type: "Standard" },
  { id: "weddingcar", name: "Wedding Car", internalName: "WeddingCar", rarity: "Common", type: "Standard" },
  { id: "wraithracer", name: "Wraith Racer", internalName: "WraithRacer", rarity: "Common", type: "Standard" },
  { id: "cementtruck", name: "Cement Truck", internalName: "CementTruck", rarity: "Common", type: "Standard" },
  { id: "trolley", name: "Trolley", internalName: "Trolley", rarity: "Common", type: "Standard" },
  { id: "tobbogon", name: "Toboggan", internalName: "Toboggan", rarity: "Common", type: "Standard" },
  { id: "corona", name: "Corona", internalName: "Corona", rarity: "Common", type: "Standard" },
  { id: "lifeguard", name: "Lifeguard", internalName: "Lifeguard", rarity: "Common", type: "Standard" },
  { id: "prehistoric", name: "Stone Age", internalName: "Prehistoric", rarity: "Common", type: "Standard" },
  { id: "pizzadelivery", name: "Pizza Delivery", internalName: "PizzaDelivery", rarity: "Common", type: "Standard" },
  { id: "probe", name: "Explorer", internalName: "Probe", rarity: "Common", type: "Standard" },
  { id: "gravity", name: "Gravity", internalName: "Gravity", rarity: "Common", type: "Standard" },
  { id: "londontaxi", name: "London Taxi", internalName: "LondonTaxi", rarity: "Common", type: "Standard" },
  { id: "1950racer", name: "1950 Racer", internalName: "1950Racer", rarity: "Common", type: "Standard" },
  { id: "miniute", name: "Sunshine", internalName: "MiniUte", rarity: "Common", type: "Standard" },
  { id: "lemon", name: "Lemon", internalName: "Lemon", rarity: "Common", type: "Standard" },
  { id: "carrot", name: "Carrot", internalName: "Carrot", rarity: "Common", type: "Standard" },
  { id: "barbecue", name: "BBQ", internalName: "Barbecue", rarity: "Common", type: "Standard" },
  { id: "wheelcar", name: "Wheel", internalName: "Wheel", rarity: "Common", type: "Standard" },
  { id: "bubble", name: "Bubble", internalName: "Bubble", rarity: "Common", type: "Standard" },
  { id: "flow", name: "Flow", internalName: "Flow", rarity: "Common", type: "Standard" },
  { id: "pudding", name: "Pudding", internalName: "Pudding", rarity: "Common", type: "Standard" },
  { id: "turbo", name: "Turbo", internalName: "Turbo", rarity: "Common", type: "Standard" },
  { id: "cabrio", name: "Cabrio", internalName: "Cabrio", rarity: "Common", type: "Standard" },
  { id: "smooth", name: "Smooth", internalName: "Smooth", rarity: "Common", type: "Standard" },
  { id: "toaster", name: "Toaster", internalName: "Toaster", rarity: "Common", type: "Standard" },
  { id: "nucifera", name: "Nucifera", internalName: "Nucifera", rarity: "Common", type: "Standard" },
  { id: "portaloo", name: "Portaloo", internalName: "Portaloo", rarity: "Common", type: "Standard" },
  { id: "wheelbarrow", name: "Barrow", internalName: "Wheelbarrow", rarity: "Common", type: "Standard" },
  { id: "excavator", name: "Excavator", internalName: "Excavator", rarity: "Common", type: "Standard" },
  { id: "kayak", name: "Kayak", internalName: "Kayak", rarity: "Common", type: "Standard" },
  { id: "shelly", name: "Shelly", internalName: "Shelly", rarity: "Common", type: "Standard" },
  { id: "tuner", name: "Tuner", internalName: "Tuner", rarity: "Common", type: "Standard" },
  { id: "dakar", name: "Dakar", internalName: "Dakar", rarity: "Common", type: "Standard" },
  { id: "cpute", name: "CPUte", internalName: "CPUte", rarity: "Common", type: "Standard" },
  { id: "chillbox", name: "Chillbox", internalName: "ChillBox", rarity: "Common", type: "Standard" },
  { id: "gullwing", name: "Gullwing", internalName: "Gullwing", rarity: "Common", type: "Standard" },
  { id: "ktruck", name: "K-Truck", internalName: "K-Truck", rarity: "Common", type: "Standard" },
  { id: "sprout", name: "Sprout", internalName: "Sprout", rarity: "Common", type: "Standard" },
  { id: "ordinary", name: "Claymore", internalName: "Ordinary", rarity: "Common", type: "Standard" },
  { id: "taipan", name: "Taipan", internalName: "Taipan", rarity: "Common", type: "Standard" },
  { id: "roast", name: "Roast", internalName: "Roast", rarity: "Common", type: "Standard" },
  { id: "eagle", name: "Eagle", internalName: "Eagle", rarity: "Common", type: "Standard" },
  { id: "zenith", name: "Zenith", internalName: "Zenith", rarity: "Common", type: "Standard" },
  { id: "diesel", name: "Diesel", internalName: "Diesel", rarity: "Common", type: "Standard" },
  { id: "chevron", name: "Chevron", internalName: "Chevron", rarity: "Common", type: "Standard" },
  { id: "evo", name: "Revolution", internalName: "Evo", rarity: "Common", type: "Standard" },
  { id: "venom", name: "Venom", internalName: "Venom", rarity: "Common", type: "Standard" },
  { id: "groupb", name: "Racer B", internalName: "GroupB", rarity: "Common", type: "Standard" },
  { id: "snake", name: "Coaster", internalName: "Snake", rarity: "Common", type: "Standard" },
  { id: "mummy_car", name: "Mummy", internalName: "MummyCar", rarity: "Common", type: "Standard" },
  { id: "lunar_rover", name: "Lunar Rover", internalName: "LunarRover", rarity: "Common", type: "Standard" },
  { id: "totem", name: "Totem", internalName: "Totem", rarity: "Common", type: "Standard" },
  { id: "minecart", name: "Mine cart", internalName: "Minecart", rarity: "Common", type: "Standard" },
  { id: "grim", name: "Phantom", internalName: "Grim", rarity: "Common", type: "Standard" },
  { id: "snowmobile", name: "Snowmobile", internalName: "Snowmobile", rarity: "Common", type: "Standard" },
  { id: "royalwagon", name: "Royal Wagon", internalName: "RoyalCarriage", rarity: "Common", type: "Standard" },
  { id: "electric", name: "Starman's car", internalName: "Electric", rarity: "Common", type: "Standard" },
  { id: "hypercar", name: "Hyper Car", internalName: "HyperCar", rarity: "Common", type: "Standard" },
  { id: "ufo", name: "UFO", internalName: "UFO", rarity: "Common", type: "Standard" },
  { id: "pumpkin", name: "Pumpkin", internalName: "Pumpkin", rarity: "Common", type: "Standard" },
  { id: "yg356r8", name: "YG356R8", internalName: "YG356R8", rarity: "Common", type: "Standard" },
  { id: "catcar", name: "Sphinx", internalName: "CatCar", rarity: "Common", type: "Standard" },
  { id: "magiccarpet", name: "Magic Carpet", internalName: "Floatie", rarity: "Common", type: "Standard" },
  { id: "mutiny", name: "Mutiny", internalName: "Mutiny", rarity: "Common", type: "Standard" },
  { id: "chuck2", name: "Chuck 2.0", internalName: "Chuck 2.0", rarity: "Common", type: "Standard" },
  { id: "muscle2", name: "Muscle 2.0", internalName: "Muscle 2.0", rarity: "Common", type: "Standard" },
  { id: "sprint_car", name: "Sprint Car", internalName: "Sprint Car", rarity: "Rare", type: "Standard" },
  { id: "the_extravagant", name: "The Extravagant", internalName: "The Extravagant", rarity: "Rare", type: "Standard" },
  { id: "earn_to_die_truck", name: "Earn To Die Truck", internalName: "Earn To Die Truck", rarity: "Rare", type: "Standard" },
  { id: "hot_dog", name: "Hot Dog", internalName: "Hot Dog", rarity: "Rare", type: "Standard" },
  { id: "ice_cream", name: "Ice Cream", internalName: "Ice Cream", rarity: "Rare", type: "Standard" },
  { id: "phoenix", name: "Phoenix", internalName: "Phoenix", rarity: "Rare", type: "Standard" },
  { id: "street_drifter", name: "Street Drifter", internalName: "Street Drifter", rarity: "Rare", type: "Standard" },
  { id: "junk", name: "Fortune Boat", internalName: "Junk", rarity: "Rare", type: "Standard" },
  { id: "pod_car", name: "Pod Car", internalName: "PodCar", rarity: "Rare", type: "Standard" },
  { id: "banana_car", name: "Banana", internalName: "Banana", rarity: "Rare", type: "Standard" },
  { id: "doughnut", name: "Donut", internalName: "Doughnut", rarity: "Rare", type: "Standard" },
  { id: "coffeecup", name: "Coffee Cup", internalName: "CoffeeCup", rarity: "Rare", type: "Standard" },
  { id: "rally", name: "Rally", internalName: "Rally", rarity: "Rare", type: "Standard" },
  { id: "hot_rod", name: "Hot Rod", internalName: "HotRod", rarity: "Rare", type: "Standard" },
  { id: "golf_cart", name: "Golf Cart", internalName: "Golf Cart", rarity: "Rare", type: "Standard" },
  { id: "london_bus", name: "London Bus", internalName: "London Bus", rarity: "Rare", type: "Standard" },
  { id: "retro_wave", name: "Retro Wave", internalName: "Retro Wave", rarity: "Rare", type: "Standard" },
  { id: "neon", name: "Neon", internalName: "Neon", rarity: "Rare", type: "Standard" },
  { id: "spinner", name: "Spinner", internalName: "Spinner", rarity: "Rare", type: "Standard" },
  { id: "8bit", name: "Block Car", internalName: "8Bit", rarity: "Rare", type: "Standard" },
  { id: "fantasy_car", name: "War Car", internalName: "FantasyCar", rarity: "Rare", type: "Standard" },
  { id: "wagon", name: "War Wagon", internalName: "Wagon", rarity: "Rare", type: "Standard" },
  { id: "skyline", name: "Horizon", internalName: "Skyline", rarity: "Rare", type: "Standard" },
  { id: "evil_icecream", name: "I Scream", internalName: "Evil Icecream", rarity: "Rare", type: "Standard" },
  { id: "broomstick", name: "Broom-Vroom", internalName: "BroomStick", rarity: "Rare", type: "Standard" },
  { id: "lambo", name: "Griffinelli", internalName: "Lambo", rarity: "Rare", type: "Standard" },
  { id: "arctic", name: "Polar", internalName: "Arctic", rarity: "Rare", type: "Standard" },
  { id: "peanut", name: "Peanut Car", internalName: "Peanut", rarity: "Rare", type: "Standard" },
  { id: "ferrari250", name: "Banchi", internalName: "Ferrari250", rarity: "Rare", type: "Standard" },
  { id: "segway", name: "Lean", internalName: "Segway", rarity: "Rare", type: "Standard" },
  { id: "gyrosphere", name: "Gyrosphere", internalName: "Gyrosphere", rarity: "Rare", type: "Standard" },
  { id: "burger", name: "Burger", internalName: "Burger", rarity: "Rare", type: "Standard" },
  { id: "drinkscar", name: "Drinks Car", internalName: "DrinksCar", rarity: "Rare", type: "Standard" },
  { id: "clowncar", name: "Clown Car", internalName: "ClownCar", rarity: "Rare", type: "Standard" },
  { id: "cardboard", name: "Cardboard", internalName: "Cardboard", rarity: "Rare", type: "Standard" },
  { id: "frankencar", name: "Franken Car", internalName: "FrankenCar", rarity: "Rare", type: "Standard" },
  { id: "rotary", name: "Rotary", internalName: "Rotary", rarity: "Rare", type: "Standard" },
  { id: "jetski", name: "Jet Ski", internalName: "JetSki", rarity: "Rare", type: "Standard" },
  { id: "skateboard", name: "Skateboard", internalName: "Skateboard", rarity: "Rare", type: "Standard" },
  { id: "superb", name: "Superb", internalName: "Superb", rarity: "Rare", type: "Standard" },
  { id: "triple", name: "Triple", internalName: "Triple", rarity: "Rare", type: "Standard" },
  { id: "survivor", name: "Survivor", internalName: "Survivor", rarity: "Rare", type: "Standard" },
  { id: "grandpiano", name: "Grand", internalName: "GrandPiano", rarity: "Rare", type: "Standard" },
  { id: "renegade", name: "Death Inc", internalName: "Renegade", rarity: "Rare", type: "Standard" },
  { id: "snowglobe", name: "Snowglobe", internalName: "Snowglobe", rarity: "Rare", type: "Standard" },
  { id: "vacuum", name: "Janitor", internalName: "Janitor", rarity: "Rare", type: "Standard" },
  { id: "chaircar", name: "Recliner", internalName: "ChairCar", rarity: "Rare", type: "Standard" },
  { id: "bigslice", name: "Big Slice", internalName: "BigSlice", rarity: "Rare", type: "Standard" },
  { id: "sport", name: "Sport", internalName: "Sport", rarity: "Rare", type: "Standard" },
  { id: "roller_skate", name: "Derby", internalName: "RollerSkates", rarity: "Rare", type: "Standard" },
  { id: "prowler", name: "Prowler", internalName: "Prowler", rarity: "Rare", type: "Standard" },
  { id: "bmx", name: "BMX", internalName: "BMX", rarity: "Rare", type: "Standard" },
  { id: "twinkle", name: "Twinkle", internalName: "Twinkle", rarity: "Rare", type: "Standard" },
  { id: "spy", name: "Spy", internalName: "Spy", rarity: "Rare", type: "Standard" },
  { id: "trike", name: "Predator", internalName: "Trike", rarity: "Rare", type: "Standard" },
  { id: "magellan", name: "Magellan", internalName: "Magellan", rarity: "Rare", type: "Standard" },
  { id: "skyfarer", name: "Skyfarer", internalName: "Skyfarer", rarity: "Rare", type: "Standard" },
  { id: "magictrain", name: "Wonderliner", internalName: "MagicTrain", rarity: "Rare", type: "Standard" },
  { id: "towtruck", name: "Little Tow", internalName: "TowTruck", rarity: "Rare", type: "Standard" },
  { id: "dumptruck", name: "Tipper", internalName: "Dump Truck", rarity: "Rare", type: "Standard" },
  { id: "swift", name: "Swift", internalName: "Swift", rarity: "Rare", type: "Standard" },
  { id: "onion", name: "Leek", internalName: "Onion", rarity: "Rare", type: "Standard" },
  { id: "tug", name: "Tug", internalName: "Tug", rarity: "Rare", type: "Standard" },
  { id: "bippu", name: "Bippu", internalName: "Bippu", rarity: "Rare", type: "Standard" },
  { id: "tanktor", name: "Tanktor", internalName: "Tanktor", rarity: "Rare", type: "Standard" },
  { id: "coffin", name: "Dragula", internalName: "Coffin", rarity: "Rare", type: "Standard" },
  { id: "bosozuku", name: "Bosozuku", internalName: "Bosozuku", rarity: "Rare", type: "Standard" },
  { id: "mammoth", name: "Mammoth", internalName: "Mammoth", rarity: "Rare", type: "Standard" },
  { id: "arctic_explorer", name: "Arctic Explorer", internalName: "Arctic Explorer", rarity: "Rare", type: "Standard" },
  { id: "taco_truck", name: "Taco Truck", internalName: "Taco Truck", rarity: "Rare", type: "Standard" },
  { id: "slipstream", name: "Slipstream", internalName: "Slipstream", rarity: "Rare", type: "Standard" },
  { id: "bonny", name: "Bonny", internalName: "Bonny", rarity: "Rare", type: "Standard" },
  { id: "oxygen", name: "Oxygen", internalName: "Oxygen", rarity: "Rare", type: "Standard" },
  { id: "bumper_car", name: "Bumper Car", internalName: "Bumper Car", rarity: "Epic", type: "Standard" },
  { id: "limo", name: "Limo", internalName: "Limo", rarity: "Epic", type: "Standard" },
  { id: "fire_truck", name: "Fire Truck", internalName: "Fire Truck", rarity: "Epic", type: "Standard" },
  { id: "hovercraft", name: "Hovercraft", internalName: "Hovercraft", rarity: "Epic", type: "Standard" },
  { id: "tanker", name: "Oiler", internalName: "Tanker", rarity: "Epic", type: "Standard" },
  { id: "missile_truck", name: "Missile Truck", internalName: "Missile Truck", rarity: "Epic", type: "Standard" },
  { id: "dragon", name: "Dragon", internalName: "Dragon", rarity: "Epic", type: "Standard" },
  { id: "super_hero", name: "Rumbler", internalName: "SuperHero", rarity: "Epic", type: "Standard" },
  { id: "forklift", name: "Forklift", internalName: "Forklift", rarity: "Epic", type: "Standard" },
  { id: "battering_ram", name: "Battering Ram", internalName: "BatteringRam", rarity: "Epic", type: "Standard" },
  { id: "minesweeper", name: "Minesweeper", internalName: "Minesweeper", rarity: "Epic", type: "Standard" },
  { id: "energy", name: "Energy Car", internalName: "Energy", rarity: "Epic", type: "Standard" },
  { id: "logtruck", name: "Log Truck", internalName: "LogTruck", rarity: "Epic", type: "Standard" },
  { id: "laststand", name: "RC Van", internalName: "LastStand", rarity: "Epic", type: "Standard" },
  { id: "flameballcar", name: "Sparkie", internalName: "FlameBallCar", rarity: "Epic", type: "Standard" },
  { id: "shadow", name: "Shadow", internalName: "Shadow", rarity: "Epic", type: "Standard" },
  { id: "vulcan", name: "Vulcan", internalName: "Vulcan", rarity: "Epic", type: "Standard" },
  { id: "screwdriver", name: "Screwdriver", internalName: "Screwdriver", rarity: "Epic", type: "Standard" },
  { id: "wormholecar", name: "Supernova", internalName: "WormholeCar", rarity: "Epic", type: "Standard" },
  { id: "driller", name: "Terradrill", internalName: "Driller", rarity: "Epic", type: "Standard" },
  { id: "deflector", name: "Ricochet", internalName: "Deflector", rarity: "Epic", type: "Standard" },
  { id: "gigawatt", name: "Gigawatt", internalName: "Gigawatt", rarity: "Epic", type: "Standard" },
  { id: "snowballcar", name: "Flurry", internalName: "SnowballCar", rarity: "Epic", type: "Standard" },
  { id: "tidalwavecar", name: "Tsunami", internalName: "TidalWaveCar", rarity: "Epic", type: "Standard" },
  { id: "shadow2", name: "Shadow 2.0", internalName: "Shadow2", rarity: "Epic", type: "Standard" },
  { id: "stinger", name: "Stinger", internalName: "Stinger", rarity: "Epic", type: "Standard" },
  { id: "cannoncar", name: "Big Shot", internalName: "CannonCar", rarity: "Epic", type: "Standard" },
  { id: "wizard", name: "Merlin", internalName: "Wizard", rarity: "Epic", type: "Standard" },
  { id: "spider", name: "Spider", internalName: "Spider", rarity: "Epic", type: "Standard" },
  { id: "ambulance", name: "Ambulance", internalName: "Ambulance", rarity: "Legendary", type: "Standard" },
  { id: "pirate_ship", name: "Pirate Ship", internalName: "Pirate Ship", rarity: "Legendary", type: "Standard" },
  { id: "ship2", name: "Pirate Ship 2.0", internalName: "Ship2", rarity: "Legendary", type: "Standard" },
  { id: "speed", name: "Speed", internalName: "Speed", rarity: "Legendary", type: "Standard" },
  { id: "tank", name: "Tank", internalName: "Tank", rarity: "Legendary", type: "Standard" },
  { id: "monster_truck", name: "Monster", internalName: "Monster Truck", rarity: "Legendary", type: "Standard" },
  { id: "submarine", name: "Submarine", internalName: "Submarine", rarity: "Legendary", type: "Standard" },
  { id: "flamebike", name: "Trailblaze", internalName: "Flame Bike", rarity: "Legendary", type: "Standard" },
  { id: "plane", name: "Plane", internalName: "Plane", rarity: "Legendary", type: "Standard" },
  { id: "delorean", name: "Time Machine", internalName: "DeLorean", rarity: "Legendary", type: "Standard" },
  { id: "windupcar", name: "Wind Up", internalName: "WindUpCar", rarity: "Legendary", type: "Standard" },
  { id: "transformer", name: "Mechamorph", internalName: "Transformer", rarity: "Legendary", type: "Standard" },
  { id: "buddycar", name: "Galaxy", internalName: "BuddyCar", rarity: "Legendary", type: "Standard" },
  { id: "jumpcar", name: "Vertigo", internalName: "JumpCar", rarity: "Legendary", type: "Standard" },
  { id: "frontloader", name: "Front Loader", internalName: "FrontLoader", rarity: "Legendary", type: "Standard" },
  { id: "joker", name: "Joker", internalName: "Joker", rarity: "Legendary", type: "Standard" },
  { id: "harvester", name: "Harvester", internalName: "Harvester", rarity: "Legendary", type: "Standard" },
  { id: "riposte", name: "Riposte", internalName: "Riposte", rarity: "Legendary", type: "Standard" },
  { id: "doubleender", name: "Rebound", internalName: "DoubleEnder", rarity: "Legendary", type: "Standard" },
  { id: "cadillac", name: "Lowrider", internalName: "Cadillac", rarity: "Common", type: "SecondGen" },
  { id: "concept", name: "Concept", internalName: "Concept", rarity: "Common", type: "SecondGen" },
  { id: "ffmuscle", name: "Fury", internalName: "FFMuscle", rarity: "Common", type: "SecondGen" },
  { id: "blownoutminicooper", name: "Super Sooper", internalName: "BlownoutMiniCooper", rarity: "Common", type: "SecondGen" },
  { id: "partyhulk", name: "Party Car", internalName: "PartyHulk", rarity: "Common", type: "SecondGen" },
  { id: "fruitbowl", name: "Banana Split", internalName: "BananaSplit", rarity: "Common", type: "SecondGen" },
  { id: "minitank", name: "Mini Tank", internalName: "MiniTank", rarity: "Common", type: "SecondGen" },
  { id: "veyron", name: "Grand Veloce", internalName: "Veyron", rarity: "Common", type: "SecondGen" },
  { id: "stealthheli", name: "Helicopter", internalName: "StealthHeli", rarity: "Common", type: "SecondGen" },
  { id: "vampire", name: "Vampire", internalName: "Vampire", rarity: "Common", type: "SecondGen" },
  { id: "warmachine", name: "War Machine", internalName: "WarMachine", rarity: "Common", type: "SecondGen" },
  { id: "tronbike", name: "Plasma bike", internalName: "TronBike", rarity: "Common", type: "SecondGen" },
  { id: "bombdisposalrobot", name: "Bomb Bot", internalName: "BombDisposalRobot", rarity: "Common", type: "SecondGen" },
  { id: "babushka", name: "Babushcar", internalName: "Babushka", rarity: "Common", type: "SecondGen" },
  { id: "bomberplane", name: "Bomber Plane", internalName: "BomberPlane", rarity: "Common", type: "SecondGen" },
  { id: "flamefuelcar", name: "Inferno", internalName: "FlameFuelCar", rarity: "Common", type: "SecondGen" },
  { id: "monsterbus", name: "Monster Bus", internalName: "MonsterBus", rarity: "Common", type: "SecondGen" },
  { id: "train", name: "Train", internalName: "Train", rarity: "Common", type: "SecondGen" },
  { id: "speedboat", name: "Speedboat", internalName: "Speedboat", rarity: "Common", type: "SecondGen" },
  { id: "flyingdutchman", name: "Dutchman", internalName: "FlyingDutchman", rarity: "Common", type: "SecondGen" },
  { id: "quantum", name: "Quantum", internalName: "Quantum", rarity: "Common", type: "SecondGen" },
  { id: "driftcar", name: "ND-D1", internalName: "DriftCar", rarity: "Common", type: "SecondGen" },
  { id: "harley_bike", name: "Hog", internalName: "Hog", rarity: "Common", type: "SecondGen" },
  { id: "sentryturretcar", name: "Citadel", internalName: "Citadel", rarity: "Common", type: "SecondGen" },
  { id: "nuclear", name: "Nuclear", internalName: "Nuclear", rarity: "Common", type: "SecondGen" },
  { id: "lemans", name: "Hyperdrive LM", internalName: "LeMans", rarity: "Common", type: "SecondGen" },
  { id: "flyingcatch", name: "Tyrant", internalName: "Tyrant", rarity: "Common", type: "SecondGen" },
  { id: "wallcar", name: "Snowmason", internalName: "WallCar", rarity: "Common", type: "SecondGen" },
  { id: "bloodrush", name: "Bloodrush", internalName: "Bloodrush", rarity: "Common", type: "SecondGen" },
  { id: "steamroller", name: "Steamroller", internalName: "Steamroller", rarity: "Common", type: "SecondGen" },
  { id: "watercannoncar", name: "Liquidator", internalName: "WaterCannonCar", rarity: "Common", type: "SecondGen" },
  { id: "gargoyle", name: "Gargoyle", internalName: "Gargoyle", rarity: "Common", type: "SecondGen" },
  { id: "biplane", name: "Ace", internalName: "Biplane", rarity: "Common", type: "SecondGen" },
  { id: "bodyslamcar", name: "Bouncer", internalName: "BodySlamCar", rarity: "Common", type: "SecondGen" },
  { id: "boulder", name: "Boulder", internalName: "Boulder", rarity: "Common", type: "SecondGen" },
  { id: "guardian", name: "Guardian", internalName: "Guardian", rarity: "Common", type: "SecondGen" },
  { id: "etd_extreme", name: "Rogue", internalName: "EtD_Extreme", rarity: "Common", type: "SecondGen" },
  { id: "sidestep", name: "Sidestep", internalName: "Sidestep", rarity: "Common", type: "SecondGen" },
  { id: "rollout", name: "Rollout", internalName: "Rollout", rarity: "Common", type: "SecondGen" },
  { id: "accelerator", name: "Accelerator", internalName: "Accelerator", rarity: "Common", type: "SecondGen" },
  { id: "santasleigh", name: "Festive Sleigh", internalName: "SantaSleigh", rarity: "Common", type: "LimitedTime" },
  { id: "dungeonboss", name: "DungeonBoss", internalName: "DungeonBoss", rarity: "Common", type: "Boss" },
  { id: "dungeonbossultra", name: "DungeonBossUltra", internalName: "DungeonBossUltra", rarity: "Common", type: "Boss" },
  { id: "bloatedboss", name: "Bloated Boss", internalName: "BloatedBoss", rarity: "Common", type: "Boss" },
  { id: "bloatedboss", name: "Bloated Boss", internalName: "BloatedBossHP", rarity: "Common", type: "Boss" },
  { id: "racetrackcar", name: "RacetrackCar", internalName: "RacetrackCar", rarity: "Rare", type: "MapOnly" },
  { id: "speed_2_0", name: "Speed 2.0", internalName: "Speed 2.0", rarity: "Legendary", type: "Standard" },
];

const SKINS = [
  { id: 0, name: "default", classification: "Standard", cost: 50, availability: "Available" },
  { id: 1, name: "air stripes", classification: "Standard", cost: 50, availability: "Available" },
  { id: 2, name: "plaid", classification: "Standard", cost: 50, availability: "Available" },
  { id: 3, name: "stripe", classification: "Standard", cost: 50, availability: "Available" },
  { id: 4, name: "flame", classification: "Standard", cost: 50, availability: "Available" },
  { id: 5, name: "cookie", classification: "Standard", cost: 80, availability: "Available" },
  { id: 6, name: "breakfast", classification: "Standard", cost: 80, availability: "Available" },
  { id: 42, name: "target", classification: "Standard", cost: 200, availability: "Available" },
  { id: 43, name: "basketball", classification: "Standard", cost: 500, availability: "Available" },
  { id: 44, name: "soccerball", classification: "Standard", cost: 500, availability: "Available" },
  { id: 7, name: "blue", classification: "Standard", cost: 10, availability: "Available" },
  { id: 8, name: "purple", classification: "Standard", cost: 10, availability: "Available" },
  { id: 9, name: "red", classification: "Standard", cost: 10, availability: "Available" },
  { id: 10, name: "pink", classification: "Standard", cost: 20, availability: "Available" },
  { id: 11, name: "green", classification: "Standard", cost: 20, availability: "Available" },
  { id: 12, name: "white", classification: "Standard", cost: 20, availability: "Available" },
  { id: 36, name: "pizza", classification: "Standard", cost: 0, availability: "Prestige" },
  { id: 45, name: "polar", classification: "Premium", cost: 800, availability: "Available" },
  { id: 102, name: "present", classification: "Premium", cost: 800, availability: "Available" },
  { id: 103, name: "Xmas lights", classification: "Premium", cost: 1000, availability: "Available" },
  { id: 46, name: "hex", classification: "Premium", cost: 2000, availability: "Available" },
  { id: 47, name: "Infra", classification: "Premium", cost: 2000, availability: "Available" },
  { id: 40, name: "holes", classification: "Premium", cost: 0, availability: "Prestige" },
  { id: 13, name: "graffiti", classification: "Premium", cost: 30, availability: "Available" },
  { id: 14, name: "lightning", classification: "Premium", cost: 30, availability: "Available" },
  { id: 15, name: "streaked", classification: "Premium", cost: 30, availability: "Available" },
  { id: 37, name: "shark", classification: "Premium", cost: 0, availability: "Prestige" },
  { id: 16, name: "kiss", classification: "Premium", cost: 40, availability: "Available" },
  { id: 17, name: "piano", classification: "Premium", cost: 40, availability: "Available" },
  { id: 18, name: "rainbow", classification: "Premium", cost: 40, availability: "Available" },
  { id: 19, name: "wood", classification: "Premium", cost: 60, availability: "Available" },
  { id: 20, name: "glitch", classification: "Premium", cost: 60, availability: "Available" },
  { id: 21, name: "carbon fibre", classification: "Premium", cost: 60, availability: "Available" },
  { id: 22, name: "tie dye", classification: "Premium", cost: 60, availability: "Available" },
  { id: 23, name: "union jack", classification: "Elite", cost: 80, availability: "Available" },
  { id: 24, name: "usa", classification: "Elite", cost: 80, availability: "Available" },
  { id: 77, name: "australia", classification: "Elite", cost: 80, availability: "Available" },
  { id: 72, name: "brazil", classification: "Elite", cost: 80, availability: "Available" },
  { id: 25, name: "canada", classification: "Elite", cost: 80, availability: "Available" },
  { id: 76, name: "china", classification: "Elite", cost: 80, availability: "Available" },
  { id: 26, name: "red white blue", classification: "Elite", cost: 80, availability: "Available" },
  { id: 27, name: "eurozone", classification: "Elite", cost: 80, availability: "Available" },
  { id: 28, name: "germany", classification: "Elite", cost: 80, availability: "Available" },
  { id: 73, name: "india", classification: "Elite", cost: 80, availability: "Available" },
  { id: 71, name: "indonesia", classification: "Elite", cost: 80, availability: "Available" },
  { id: 74, name: "japan", classification: "Elite", cost: 80, availability: "Available" },
  { id: 75, name: "south korea", classification: "Elite", cost: 80, availability: "Available" },
  { id: 41, name: "crown viton", classification: "Elite", cost: 0, availability: "Prestige" },
  { id: 29, name: "tiger", classification: "Elite", cost: 120, availability: "Available" },
  { id: 52, name: "circuit", classification: "Elite", cost: 0, availability: "Prestige" },
  { id: 30, name: "arctic camo", classification: "Elite", cost: 120, availability: "Available" },
  { id: 54, name: "water", classification: "Elite", cost: 0, availability: "Prestige" },
  { id: 48, name: "Studs", classification: "Elite", cost: 120, availability: "Available" },
  { id: 31, name: "Magma", classification: "Elite", cost: 160, availability: "Available" },
  { id: 32, name: "Reptile", classification: "Elite", cost: 160, availability: "Available" },
  { id: 49, name: "Cloth", classification: "Elite", cost: 160, availability: "Available" },
  { id: 53, name: "space", classification: "Elite", cost: 0, availability: "Prestige" },
  { id: 104, name: "prestige token", classification: "Elite", cost: 0, availability: "Prestige" },
  { id: 33, name: "black matte", classification: "Elite", cost: 200, availability: "Available" },
  { id: 50, name: "Disco", classification: "Elite", cost: 200, availability: "Available" },
  { id: 34, name: "Silver", classification: "Elite", cost: 300, availability: "Available" },
  { id: 51, name: "LCD", classification: "Elite", cost: 400, availability: "Available" },
  { id: 35, name: "gold", classification: "Elite", cost: 400, availability: "Available" },
  { id: 201, name: "daily decal", classification: "Special", cost: 10, availability: "Available" },
  { id: 202, name: "daily wave", classification: "Special", cost: 70, availability: "Available" },
  { id: 100, name: "wireframe", classification: "Special", cost: 9999, availability: "Available" },
  { id: 101, name: "ghost", classification: "Special", cost: 9999, availability: "Available" },
  { id: 203, name: "embers", classification: "Special", cost: 9999, availability: "Available" },
  { id: 204, name: "fresnel", classification: "Special", cost: 30, availability: "Available" },
  { id: 205, name: "ink", classification: "Special", cost: 90, availability: "Available" },
  { id: 206, name: "candy swirl", classification: "Special", cost: 200, availability: "Available" },
  { id: 207, name: "ice", classification: "Special", cost: 400, availability: "Available" },
  { id: 208, name: "jelly", classification: "Special", cost: 400, availability: "Available" },
  { id: 209, name: "new years 2019", classification: "Special", cost: 400, availability: "Available" },
  { id: 210, name: "fur", classification: "Special", cost: 400, availability: "Available" },
  { id: 211, name: "tinsel", classification: "Special", cost: 400, availability: "Available" },
  { id: 212, name: "snowflakes", classification: "Special", cost: 400, availability: "Available" },
  { id: 213, name: "halloween 2020 community goal", classification: "Special", cost: 0, availability: "Available" },
  { id: 214, name: "chocolate", classification: "Special", cost: 200, availability: "Available" },
  { id: 215, name: "pixel RGB", classification: "Special", cost: 300, availability: "Available" },
  { id: 216, name: "shooting star", classification: "Special", cost: 400, availability: "Available" },
  { id: 217, name: "celebration", classification: "Special", cost: 400, availability: "Available" },
  { id: 219, name: "gingerbread (xmas 2021)", classification: "Special", cost: 200, availability: "Available" },
  { id: 221, name: "jumper (xmas 2021)", classification: "Special", cost: 200, availability: "Available" },
  { id: 220, name: "beach (xmas 2021)", classification: "Special", cost: 400, availability: "Available" },
  { id: 151, name: "treasure map", classification: "Special", cost: 15, availability: "Available" },
  { id: 152, name: "pearly", classification: "Special", cost: 60, availability: "Available" },
  { id: 153, name: "clownfish", classification: "Special", cost: 120, availability: "Available" },
  { id: 154, name: "bats", classification: "Unique", cost: 550, availability: "Available" },
  { id: 222, name: "christmas 2022 candycane", classification: "Special", cost: 200, availability: "Available" },
  { id: 223, name: "christmas 2022 snow", classification: "Special", cost: 300, availability: "Available" },
  { id: 224, name: "christmas 2022 skin 3", classification: "Special", cost: 300, availability: "Available" },
  { id: 155, name: "christmas 2022 VFX skin", classification: "Unique", cost: 550, availability: "Available" },
  { id: 156, name: "grassWavy", classification: "Special", cost: 400, availability: "Available" },
  { id: 157, name: "flowers", classification: "Premium", cost: 50, availability: "Available" },
  { id: 158, name: "greenLightning", classification: "Special", cost: 400, availability: "Available" },
  { id: 159, name: "LeavesVFXskin", classification: "Unique", cost: 550, availability: "Available" },
  { id: 160, name: "GhostVFXskin", classification: "Unique", cost: 550, availability: "Available" },
  { id: 225, name: "ChristmasRibbon", classification: "Special", cost: 300, availability: "Available" },
  { id: 226, name: "ChristmasDuo_RedGreen", classification: "Special", cost: 300, availability: "Available" },
  { id: 227, name: "Houndstooth_RG", classification: "Special", cost: 300, availability: "Available" },
  { id: 161, name: "RibbonSparkles_VFX", classification: "Unique", cost: 550, availability: "Available" },
  { id: 229, name: "Gulf_livery", classification: "Special", cost: 300, availability: "Available" },
  { id: 230, name: "Castrol_livery", classification: "Special", cost: 300, availability: "Available" },
  { id: 228, name: "HKS_livery", classification: "Special", cost: 300, availability: "Available" },
];

const MAPS = [
  { id: 0, name: "Arena" }, { id: 1, name: "Atlantis" }, { id: 2, name: "Candyland" },
  { id: 3, name: "Castle" }, { id: 4, name: "China" }, { id: 5, name: "Christmas" },
  { id: 6, name: "Desert" }, { id: 7, name: "Dungeon" }, { id: 8, name: "Forest" },
  { id: 9, name: "Golf Course" }, { id: 10, name: "Gorge" }, { id: 11, name: "Haunted" },
  { id: 12, name: "Jungle" }, { id: 13, name: "Moon" }, { id: 14, name: "Narrow" },
  { id: 15, name: "Oversized" }, { id: 16, name: "Research" }, { id: 17, name: "The Box" },
  { id: 18, name: "Volcano" }, { id: 19, name: "Voxel" }, { id: 20, name: "WaterPark" },
  { id: 21, name: "Winter" }, { id: 22, name: "Stadium" }, { id: 23, name: "Dreamland" },
  { id: 24, name: "Test Map" }, { id: 25, name: "Construction" }, { id: 26, name: "HotSprings" },
  { id: 27, name: "Monument" }, { id: 28, name: "Ancient" }, { id: 29, name: "The Box Forest" },
  { id: 30, name: "Racetrack" },
];

const GAME_MODES = [
  { id: "Crown Mode", name: "Crown Mode" }, { id: "Battle Arena", name: "Blitz Mode" },
  { id: "Capture the Flag", name: "Capture the flag" }, { id: "Skirmish", name: "Skirmish Mode" },
  { id: "Soccer", name: "Soccer" }, { id: "Team Deathmatch", name: "Team Deathmatch" },
  { id: "Tutorial", name: "Tutorial" }, { id: "Zombie Swarm", name: "Zombie Swarm" },
  { id: "Racetrack", name: "Race Mode" },
];

const POWERUPS = [
  { id: 0, name: "Boost" }, { id: 1, name: "Turret" }, { id: 2, name: "TurretSuper" },
  { id: 3, name: "HomingMissile" }, { id: 4, name: "Oil" }, { id: 5, name: "Health" },
  { id: 6, name: "Shield" }, { id: 7, name: "Spikes" }, { id: 9, name: "LandMine" },
  { id: 10, name: "Teleport" }, { id: 11, name: "ShockShield" }, { id: 12, name: "RailGun" },
  { id: 14, name: "TurretLeft" }, { id: 15, name: "TurretRight" }, { id: 16, name: "TurretRear" },
  { id: 17, name: "FreezeCannon" }, { id: 18, name: "Trebuchet" }, { id: 19, name: "TurretLeftDouble" },
  { id: 20, name: "TurretRightDouble" }, { id: 21, name: "TurretSurround" },
  { id: 22, name: "HomingMissileMultiTargets" }, { id: 23, name: "ShockShieldDragon" },
  { id: 25, name: "BoostSuperHero" }, { id: 26, name: "BarrelBomb" }, { id: 27, name: "TrailPoint" },
  { id: 28, name: "TeleportTimeMachine" }, { id: 29, name: "TurretLog" }, { id: 30, name: "Blackhole" },
  { id: 31, name: "Minigun" }, { id: 32, name: "TurretDutchman" }, { id: 33, name: "SplitFreezeCannon" },
  { id: 34, name: "TeleportWormhole" }, { id: 35, name: "Drill" }, { id: 36, name: "SentryTurret" },
  { id: 37, name: "TacticalNuke" }, { id: 38, name: "DeflectorShield" }, { id: 39, name: "FlyingCatch" },
  { id: 40, name: "BloodthirstShield" }, { id: 41, name: "SnowballFlinger" }, { id: 42, name: "SnowWall" },
  { id: 43, name: "MortarBarrage" }, { id: 44, name: "BiplaneGun" }, { id: 45, name: "Cannon" },
  { id: 46, name: "HarvesterBlades" }, { id: 47, name: "Wizard" }, { id: 48, name: "SlimePuddles" },
  { id: 49, name: "SlimeShooter" }, { id: 50, name: "SlimeTrebuchet" }, { id: 51, name: "Spiderweb" },
  { id: 52, name: "RollingBarrel" }, { id: 63, name: "None" },
];

const BADGES = [
  { id: 0, name: "BlankBadge", description: "No Badge", levels: [{ level: 0, overlay: null, threshold: 0 }] },
  { id: 1, name: "PrestigeBadge", description: "Reached level {0} Prestige", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: "3", threshold: 3 }, { level: 2, overlay: "10", threshold: 10 }, { level: 3, overlay: "20", threshold: 20 }, { level: 4, overlay: "30", threshold: 30 }, { level: 5, overlay: "40", threshold: 40 }, { level: 6, overlay: "50", threshold: 50 }, { level: 7, overlay: "60", threshold: 60 }, { level: 8, overlay: "70", threshold: 70 }, { level: 9, overlay: "80", threshold: 80 }, { level: 10, overlay: "90", threshold: 90 }, { level: 11, overlay: "100", threshold: 100 }] },
  { id: 2, name: "CompleteNumQuestsBadge", description: "Completed {0} Car Quests", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: null, threshold: 15 }, { level: 2, overlay: null, threshold: 40 }, { level: 3, overlay: null, threshold: 60 }, { level: 4, overlay: null, threshold: 100 }] },
  { id: 3, name: "FindNumHiddenCarsBadge", description: "Unlocked {0} Hidden Cars", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: "2", threshold: 2 }, { level: 2, overlay: "4", threshold: 4 }, { level: 3, overlay: "6", threshold: 6 }, { level: 4, overlay: "8", threshold: 8 }, { level: 5, overlay: "10", threshold: 10 }, { level: 6, overlay: "12", threshold: 12 }] },
  { id: 4, name: "CompleteCarQuestBadge", description: "Completed the {0} Car Quest", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: null, threshold: 0 }] },
  { id: 5, name: "ShopBadge", description: "Purchased something from the shop.", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: null, threshold: 0 }] },
  { id: 6, name: "ScoreBadge", description: "Reached score of {0}.", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: "10", threshold: 10 }, { level: 2, overlay: "25", threshold: 25 }, { level: 3, overlay: "50", threshold: 50 }, { level: 4, overlay: "75", threshold: 75 }, { level: 5, overlay: "100", threshold: 100 }, { level: 6, overlay: "150", threshold: 150 }, { level: 7, overlay: "200", threshold: 200 }, { level: 8, overlay: "250", threshold: 250 }, { level: 9, overlay: "300", threshold: 300 }, { level: 10, overlay: "400", threshold: 400 }, { level: 11, overlay: "500", threshold: 500 }] },
  { id: 7, name: "KillsBadge", description: "Destroyed {0} players in total.", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: "10", threshold: 10 }, { level: 2, overlay: "25", threshold: 25 }, { level: 3, overlay: "50", threshold: 50 }, { level: 4, overlay: "100", threshold: 100 }, { level: 5, overlay: "500", threshold: 500 }, { level: 6, overlay: "1k", threshold: 1000 }, { level: 7, overlay: "2k", threshold: 2000 }, { level: 8, overlay: "5k", threshold: 5000 }, { level: 9, overlay: "10k", threshold: 10000 }, { level: 10, overlay: "25k", threshold: 25000 }, { level: 11, overlay: "50k", threshold: 50000 }] },
  { id: 8, name: "KillstreakBadge", description: "Got a killstreak of {0}.", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: null, threshold: 7 }] },
  { id: 9, name: "MaxedOutBadge", description: "Collected and maxed out all cars!", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: null, threshold: 0 }] },
  { id: 10, name: "UntouchableBadge", description: "Scored {0} without taking damage.", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: null, threshold: 100 }] },
  { id: 11, name: "TopLeaderboardBadge", description: "Reached top of the leaderboard.", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: null, threshold: 0 }] },
  { id: 12, name: "SkirmishScoreBadge", description: "Reached skirmish score of {0}.", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: "100", threshold: 100 }, { level: 2, overlay: "200", threshold: 200 }, { level: 3, overlay: "500", threshold: 500 }] },
  { id: 13, name: "SkirmishAccumulateScoreBadge", description: "Reached skirmish total score of {0}.", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: "1k", threshold: 1000 }, { level: 2, overlay: "2k", threshold: 2000 }, { level: 3, overlay: "5k", threshold: 5000 }, { level: 4, overlay: "10k", threshold: 10000 }] },
  { id: 14, name: "GolfBadge", description: "Hole in One", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: null, threshold: 1 }, { level: 2, overlay: "5", threshold: 5 }, { level: 3, overlay: "10", threshold: 10 }] },
  { id: 15, name: "CandleBadge", description: "Extinguished {0} candles", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: null, threshold: 50000 }] },
  { id: 16, name: "SpeedBoatBadge", description: "Found Jungle Island", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: null, threshold: 0 }, { level: 2, overlay: null, threshold: 1 }] },
  { id: 18, name: "DefeatUltraDungeonBossBadge", description: "Defeated the Ultra Phantom {0} times", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: null, threshold: 5 }, { level: 2, overlay: null, threshold: 10 }, { level: 3, overlay: null, threshold: 50 }, { level: 4, overlay: null, threshold: 100 }] },
  { id: 19, name: "DefeatMultiDungeonBossBadge", description: "Defeated the Mega Phantom {0} times", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: null, threshold: 5 }, { level: 2, overlay: null, threshold: 10 }, { level: 3, overlay: null, threshold: 50 }, { level: 4, overlay: null, threshold: 100 }] },
  { id: 20, name: "BattleArenaScoreBadge", description: "Reached a high score of {0} in Blitz Mode.", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: "50", threshold: 50 }, { level: 2, overlay: "100", threshold: 100 }, { level: 3, overlay: "250", threshold: 250 }, { level: 4, overlay: "500", threshold: 500 }] },
  { id: 21, name: "BattleArenaAccumulateScoreBadge", description: "Reached a total score of {0} in Blitz Mode.", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: "1k", threshold: 1000 }, { level: 2, overlay: "5k", threshold: 5000 }, { level: 3, overlay: "10k", threshold: 10000 }, { level: 4, overlay: "25k", threshold: 25000 }] },
  { id: 22, name: "BattleArenaKillsBadge", description: "Destroyed {0} players in Blitz Mode.", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: "100", threshold: 100 }, { level: 2, overlay: "500", threshold: 500 }, { level: 3, overlay: "2k", threshold: 2000 }, { level: 4, overlay: "5k", threshold: 5000 }, { level: 5, overlay: "10k", threshold: 10000 }] },
  { id: 23, name: "TeamDeathmatchWinsBadge", description: "Get {0} TDM wins", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: "10", threshold: 10 }, { level: 2, overlay: "50", threshold: 50 }, { level: 3, overlay: "150", threshold: 150 }] },
  { id: 24, name: "TeamDeathmatchWinStreakBadge", description: "Get a win streak of {0} in TDM", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: "5", threshold: 5 }, { level: 2, overlay: "10", threshold: 10 }, { level: 3, overlay: "25", threshold: 25 }] },
  { id: 25, name: "PowerupTrickCountBadge", description: "Get tricked {0} times", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: null, threshold: 113 }, { level: 2, overlay: "50", threshold: 50 }, { level: 3, overlay: "100", threshold: 100 }] },
  { id: 26, name: "CtfWinsBadge", description: "Get {0} CTF wins", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: "10", threshold: 10 }, { level: 2, overlay: "50", threshold: 50 }, { level: 3, overlay: "150", threshold: 150 }] },
  { id: 27, name: "CtfFlagCapturesBadge", description: "Capture {0} flags", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: "10", threshold: 10 }, { level: 2, overlay: "50", threshold: 50 }, { level: 3, overlay: "150", threshold: 150 }] },
  { id: 28, name: "CtfTakedownFlagCarriersBadge", description: "Intercept {0} flag carriers", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: "10", threshold: 10 }, { level: 2, overlay: "50", threshold: 50 }, { level: 3, overlay: "150", threshold: 150 }] },
  { id: 29, name: "CtfFlagCapturesPrivateBadge", description: "Capture {0} flags in Private Matches", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: "100", threshold: 100 }, { level: 2, overlay: "500", threshold: 500 }, { level: 3, overlay: "1k", threshold: 1000 }] },
  { id: 30, name: "ShootPumpkinBadge", description: "Waste your cannonballs on the giant pumpkin {0} times", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: "100", threshold: 100 }, { level: 2, overlay: "1k", threshold: 1000 }] },
  { id: 31, name: "CraneKillsBadge", description: "Destroy {0} enemies with a construction crane", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: "30", threshold: 30 }, { level: 2, overlay: "75", threshold: 75 }, { level: 3, overlay: "150", threshold: 150 }] },
  { id: 32, name: "HighScoreBadge", description: "Get {0} High Scores", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: null, threshold: 30 }, { level: 2, overlay: null, threshold: 50 }, { level: 3, overlay: null, threshold: 100 }] },
  { id: 33, name: "DestroyGhostsBadge", description: "Destroy {0} Ghosts", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: "25", threshold: 25 }, { level: 2, overlay: "50", threshold: 50 }, { level: 3, overlay: "150", threshold: 150 }] },
  { id: 34, name: "ZombieSwarmAccumulateScoreBadge", description: "Destroy {0} Zombies", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: null, threshold: 1000 }, { level: 2, overlay: null, threshold: 5000 }, { level: 3, overlay: null, threshold: 10000 }, { level: 4, overlay: null, threshold: 50000 }] },
  { id: 35, name: "ZombieSwarmScoreBadge", description: "Reach a high score of {0} in Zombie Swarm mode", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: null, threshold: 100 }, { level: 2, overlay: null, threshold: 250 }, { level: 3, overlay: null, threshold: 500 }, { level: 4, overlay: null, threshold: 1000 }] },
  { id: 36, name: "RacetrackGoldsBadge", description: "Get {0} gold times in Racetrack", levels: [{ level: 0, overlay: null, threshold: 0 }, { level: 1, overlay: null, threshold: 1 }, { level: 2, overlay: null, threshold: 10 }, { level: 3, overlay: null, threshold: 100 }, { level: 4, overlay: null, threshold: 1000 }] },
];

const sessionCache = new Map();

class CrashOfCars {
  constructor({ customId = DEFAULT_CUSTOM_ID } = {}) {
    this.base = PLAYFAB_BASE;
    this.customId = String(customId || DEFAULT_CUSTOM_ID).trim();
    this.client = axios.create({
      baseURL: this.base,
      timeout: 30_000,
      headers: { "content-type": "application/json" },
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

  _searchRows(rows, keyword) {
    const needle = String(keyword || "").trim().toLowerCase();
    if (!needle) return rows.map((row) => ({ ...row }));
    return rows
      .filter((row) => Object.values(row).some((value) => String(value).toLowerCase().includes(needle)))
      .map((row) => ({ ...row }));
  }

  _parseDisplayName(rawDisplayName) {
    const raw = typeof rawDisplayName === "string" ? rawDisplayName : "";
    const prefixPattern = /^A[0-9A-Fa-f]{4}[0-9]{5}/;
    if (!prefixPattern.test(raw)) {
      return { displayName: raw || null, username: raw || null, badge: null };
    }
    const badgeId = parseInt(raw.slice(1, 3), 16);
    const level = parseInt(raw.slice(3, 5), 16);
    const rest = raw.slice(10);
    const username = rest.length >= 11 && prefixPattern.test(rest) ? rest.slice(10) : rest;
    const badge = BADGES.find((row) => row.id === badgeId) || null;
    const levelRow = badge?.levels.find((row) => row.level === level) || null;
    return {
      displayName: raw,
      username: username || null,
      badge: badge
        ? {
            id: badge.id,
            name: badge.name,
            description: badge.description,
            level,
            overlay: levelRow?.overlay ?? null,
            threshold: levelRow?.threshold ?? null,
          }
        : { id: badgeId, name: null, description: null, level, overlay: null, threshold: null },
    };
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

  async _guestSession(customId = this.customId, force = false) {
    const cid = String(customId || this.customId).trim();
    if (!force && sessionCache.has(cid)) {
      return sessionCache.get(cid);
    }

    console.log("[CrashOfCars] Login guest PlayFab...");
    const data = await this._playFabCall("LoginWithCustomID", {
      TitleId: PLAYFAB_TITLE_ID,
      CustomId: cid,
      CreateAccount: true,
    });
    const session = {
      ticket: data.SessionTicket,
      playFabId: data.PlayFabId,
      newlyCreated: data.NewlyCreated,
      reused: !data.NewlyCreated,
    };
    sessionCache.set(cid, session);
    return session;
  }

  _hourCode(current) {
    const hour = new Date().getUTCHours();
    return String(current ? hour % 2 : (((hour - 1) % 2) + 2) % 2);
  }

  _resolveBoard(board = "standard", { region = "asia", current = false } = {}) {
    const key = board || "standard";
    const definition = BOARDS[key];
    if (!definition) {
      throw new Error(`${GAME} unknown board ${key}; use one of ${Object.keys(BOARDS).join(", ")}`);
    }
    if (!definition.regionRotated) {
      return { id: key, ...definition, region: null, current: null };
    }
    const reg = String(region || "asia").trim().toLowerCase();
    if (!REGIONS.includes(reg)) {
      throw new Error(`${GAME} unknown region ${reg}; use one of ${REGIONS.join(", ")}`);
    }
    const isCurrent = this._parseBool(current, false);
    return {
      id: key,
      ...definition,
      region: reg,
      current: isCurrent,
      statisticName: `RealTimeHighScore_${reg}_${this._hourCode(isCurrent)}`,
    };
  }

  _mapLeaderboardEntry(entry) {
    const parsed = this._parseDisplayName(entry.DisplayName || "");
    return {
      position: entry.Position + 1,
      playFabId: entry.PlayFabId,
      username: parsed.username,
      displayName: parsed.displayName,
      badge: parsed.badge,
      score: entry.StatValue,
    };
  }

  async serverInfo() {
    console.log("[CrashOfCars] Menjalankan 'server_info'...");
    try {
      const oracle = await this._playFabRaw("LoginWithCustomID", {
        TitleId: PLAYFAB_TITLE_ID,
        CustomId: "crashofcars-oracle-000",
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
          regions: REGIONS,
          titleOracle: {
            method: "LoginWithCustomID",
            createAccount: false,
            status: oracle.status,
            error: oracle.json?.error || null,
            errorCode: oracle.json?.errorCode || null,
            titleLive: oracle.json?.errorCode === 1001,
          },
          staticCounts: {
            vehicles: VEHICLES.length,
            skins: SKINS.length,
            maps: MAPS.length,
            gameModes: GAME_MODES.length,
            powerups: POWERUPS.length,
            badges: BADGES.length,
            badgeLevels: BADGES.reduce((sum, row) => sum + row.levels.length, 0),
          },
        }),
      };
    } catch (e) {
      console.error("[CrashOfCars][ERR] server_info:", e.message);
      return { status: false, result: e.message };
    }
  }

  async loginGuest({ custom_id = "", customId = "", force = false } = {}) {
    console.log("[CrashOfCars] Menjalankan 'login'...");
    try {
      const session = await this._guestSession(custom_id || customId || this.customId, this._parseBool(force, false));
      return {
        status: true,
        result: this._snake({
          playFabId: session.playFabId,
          newlyCreated: session.newlyCreated,
          reusedIdentity: session.reused,
        }),
      };
    } catch (e) {
      console.error("[CrashOfCars][ERR] login:", e.message);
      return { status: false, result: e.message };
    }
  }

  async rankList({ board = "standard", region = "asia", current = false, limit = MAX_RECORD_FETCH_COUNT, custom_id = "" } = {}) {
    console.log("[CrashOfCars] Menjalankan 'rank'...");
    try {
      const resolved = this._resolveBoard(board, { region, current });
      const session = await this._guestSession(custom_id || this.customId);
      const lim = Math.min(Math.max(Number(limit) || MAX_RECORD_FETCH_COUNT, 1), MAX_RECORD_FETCH_COUNT);

      const data = await this._playFabCall(
        "GetLeaderboard",
        {
          StatisticName: resolved.statisticName,
          StartPosition: 0,
          MaxResultsCount: lim,
        },
        session.ticket
      );

      return {
        status: true,
        result: this._snake({
          board: resolved.id,
          boardName: resolved.name,
          mode: resolved.mode,
          statisticName: resolved.statisticName,
          region: resolved.region,
          currentHourBoard: resolved.current,
          version: data.Version ?? null,
          entries: (data.Leaderboard || []).map((e) => this._mapLeaderboardEntry(e)),
        }),
      };
    } catch (e) {
      console.error("[CrashOfCars][ERR] rank:", e.message);
      return { status: false, result: e.message };
    }
  }

  async playerRank({
    id = "",
    playfab_id = "",
    playFabId = "",
    board = "standard",
    region = "asia",
    current = false,
    limit = MAX_VISIBLE_ROWS,
    custom_id = "",
  } = {}) {
    console.log("[CrashOfCars] Menjalankan 'player_rank'...");
    try {
      const pid = String(playfab_id || playFabId || id || "").trim();
      if (!pid) throw new Error("Parameter 'playfab_id' (atau 'id') wajib diisi.");

      const resolved = this._resolveBoard(board, { region, current });
      const session = await this._guestSession(custom_id || this.customId);
      const lim = Number(limit) || MAX_VISIBLE_ROWS;

      const data = await this._playFabCall(
        "GetLeaderboardAroundPlayer",
        {
          StatisticName: resolved.statisticName,
          PlayFabId: pid,
          MaxResultsCount: lim,
        },
        session.ticket
      );

      return {
        status: true,
        result: this._snake({
          board: resolved.id,
          boardName: resolved.name,
          mode: resolved.mode,
          statisticName: resolved.statisticName,
          region: resolved.region,
          currentHourBoard: resolved.current,
          version: data.Version ?? null,
          entries: (data.Leaderboard || []).map((e) => this._mapLeaderboardEntry(e)),
        }),
      };
    } catch (e) {
      console.error("[CrashOfCars][ERR] player_rank:", e.message);
      return { status: false, result: e.message };
    }
  }

  async stalkAccount({ id = "", playfab_id = "", playFabId = "", custom_id = "" } = {}) {
    console.log("[CrashOfCars] Menjalankan 'stalk'...");
    try {
      const pid = String(playfab_id || playFabId || id || "").trim();
      if (!pid) throw new Error("Parameter 'playfab_id' (atau 'id') wajib diisi.");

      const session = await this._guestSession(custom_id || this.customId);
      const data = await this._playFabCall(
        "GetPlayerProfile",
        {
          PlayFabId: pid,
          ProfileConstraints: { ShowDisplayName: true },
        },
        session.ticket
      );

      const profile = data.PlayerProfile || {};
      const parsed = this._parseDisplayName(profile.DisplayName || "");
      return {
        status: true,
        result: this._snake({
          playFabId: profile.PlayerId || pid,
          username: parsed.username,
          displayName: parsed.displayName,
          badge: parsed.badge,
        }),
      };
    } catch (e) {
      console.error("[CrashOfCars][ERR] stalk:", e.message);
      return { status: false, result: e.message };
    }
  }

  async searchByName({ name = "", display_name = "", displayName = "", q = "", custom_id = "" } = {}) {
    console.log("[CrashOfCars] Menjalankan 'search'...");
    try {
      const target = String(display_name || displayName || name || q || "").trim();
      if (!target) throw new Error("Parameter 'display_name' (atau 'name'/'q') wajib diisi.");

      const session = await this._guestSession(custom_id || this.customId);
      const data = await this._playFabCall(
        "GetAccountInfo",
        { TitleDisplayName: target },
        session.ticket
      );

      const info = data.AccountInfo || {};
      const parsed = this._parseDisplayName(info.TitleInfo?.DisplayName || "");
      return {
        status: true,
        result: this._snake({
          playFabId: info.PlayFabId ?? null,
          username: parsed.username,
          displayName: parsed.displayName,
          badge: parsed.badge,
          created: info.TitleInfo?.Created ?? null,
          firstLogin: info.TitleInfo?.FirstLogin ?? null,
          lastLogin: info.TitleInfo?.LastLogin ?? null,
          isBanned: info.TitleInfo?.isBanned ?? null,
        }),
      };
    } catch (e) {
      console.error("[CrashOfCars][ERR] search:", e.message);
      return { status: false, result: e.message };
    }
  }

  async titleData({ custom_id = "" } = {}) {
    console.log("[CrashOfCars] Menjalankan 'title_data'...");
    try {
      const session = await this._guestSession(custom_id || this.customId);
      const data = await this._playFabCall("GetTitleData", {}, session.ticket);
      return { status: true, result: this._snake(data.Data || {}) };
    } catch (e) {
      console.error("[CrashOfCars][ERR] title_data:", e.message);
      return { status: false, result: e.message };
    }
  }

  async titleNews({ count = 10, custom_id = "" } = {}) {
    console.log("[CrashOfCars] Menjalankan 'title_news'...");
    try {
      const session = await this._guestSession(custom_id || this.customId);
      const data = await this._playFabCall("GetTitleNews", { Count: Number(count) || 10 }, session.ticket);
      const news = (data.News || []).map((row) => ({
        title: row.Title ?? null,
        body: row.Body ?? null,
        timestamp: row.Timestamp ?? null,
      }));
      return { status: true, result: this._snake(news) };
    } catch (e) {
      console.error("[CrashOfCars][ERR] title_news:", e.message);
      return { status: false, result: e.message };
    }
  }

  async catalogItems({ custom_id = "" } = {}) {
    console.log("[CrashOfCars] Menjalankan 'catalog'...");
    try {
      const session = await this._guestSession(custom_id || this.customId);
      const data = await this._playFabCall("GetCatalogItems", {}, session.ticket);
      const items = (data.Catalog || []).map((item) => ({
        id: item.ItemId,
        name: item.DisplayName || null,
        description: item.Description || null,
      }));
      return { status: true, result: this._snake(items) };
    } catch (e) {
      console.error("[CrashOfCars][ERR] catalog:", e.message);
      return { status: false, result: e.message };
    }
  }

  parseBadge({ name = "", display_name = "", displayName = "", q = "" } = {}) {
    const raw = String(display_name || displayName || name || q || "").trim();
    if (!raw) return { status: false, result: "Parameter 'display_name' wajib diisi." };
    return { status: true, result: this._snake(this._parseDisplayName(raw)) };
  }

  vehicles({ q = "", keyword = "" } = {}) {
    const list = this._searchRows(VEHICLES, q || keyword);
    return { status: true, result: this._snake({ total: list.length, vehicles: list }) };
  }

  skins({ q = "", keyword = "" } = {}) {
    const list = this._searchRows(SKINS, q || keyword);
    return { status: true, result: this._snake({ total: list.length, skins: list }) };
  }

  maps({ q = "", keyword = "" } = {}) {
    const list = this._searchRows(MAPS, q || keyword);
    return { status: true, result: this._snake({ total: list.length, maps: list }) };
  }

  modes({ q = "", keyword = "" } = {}) {
    const list = this._searchRows(GAME_MODES, q || keyword);
    return { status: true, result: this._snake({ total: list.length, modes: list }) };
  }

  powerups({ q = "", keyword = "" } = {}) {
    const list = this._searchRows(POWERUPS, q || keyword);
    return { status: true, result: this._snake({ total: list.length, powerups: list }) };
  }

  badges({ q = "", keyword = "" } = {}) {
    const copied = BADGES.map((row) => ({ ...row, levels: row.levels.map((lvl) => ({ ...lvl })) }));
    const list = this._searchRows(copied, q || keyword);
    return { status: true, result: this._snake({ total: list.length, badges: list }) };
  }

  boards() {
    return {
      status: true,
      result: this._snake({
        regions: REGIONS,
        boards: Object.entries(BOARDS).map(([id, b]) => ({ id, ...b })),
      }),
    };
  }
}

export default {
  name: "crash-of-cars",
  aliases: ["/api/game/crashofcars","/api/stalker/coc_stalker","/api/stalker/crash_of_cars","/api/stalker/crashofcars"],
  description: "Crash of Cars Account & Leaderboard Stalker API (sumber: 2fdc.playfabapi.com)",
  category: "stalker",
  example: "/api/stalker/crash-of-cars?action=rank&board=standard&region=asia",
  required: ["action"],
  options: {
    action: [
      "rank",
      "player_rank",
      "stalk",
      "search",
      "parse_badge",
      "vehicles",
      "skins",
      "maps",
      "modes",
      "powerups",
      "badges",
      "boards",
      "title_data",
      "title_news",
      "catalog",
      "server_info",
      "login",
    ],
  },
  methods: ["GET", "POST"],
  path: "/api/stalker/crash-of-cars",
  async execute({ action, req, res, ...params }) {
    const valid = [
      "rank",
      "player_rank",
      "stalk",
      "search",
      "parse_badge",
      "vehicles",
      "skins",
      "maps",
      "modes",
      "powerups",
      "badges",
      "boards",
      "title_data",
      "title_news",
      "catalog",
      "server_info",
      "login",
    ];
    if (!action) {
      return res.status(400).json({
        status: false,
        error: "Parameter 'action' wajib diisi.",
        available_actions: valid,
      });
    }

    const api = new CrashOfCars({
      customId: params.custom_id || params.customId || DEFAULT_CUSTOM_ID,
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
        case "parse_badge":
          response = api.parseBadge(params);
          break;
        case "vehicles":
          response = api.vehicles(params);
          break;
        case "skins":
          response = api.skins(params);
          break;
        case "maps":
          response = api.maps(params);
          break;
        case "modes":
          response = api.modes(params);
          break;
        case "powerups":
          response = api.powerups(params);
          break;
        case "badges":
          response = api.badges(params);
          break;
        case "boards":
          response = api.boards();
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