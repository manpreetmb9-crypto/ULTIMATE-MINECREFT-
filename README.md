# ULTIMATE MINECRAFT – 3D Voxel Survival Game (Windows PC)

A complete Minecraft-style sandbox survival game written in **HTML5 + CSS3 + JavaScript + Three.js (WebGL)**.
Play from the first tree to the **Ender Dragon** – and keep going in the End Game.

```
UltimateMinecraft/
├── index.html          game page (Vite entry)
├── package.json        dependencies: three, ws (+ vite for building)
├── setup.bat           install + build + prepare (double-click 1st)
├── test.bat            run the real self-tests (optional)
├── start.bat           start local server + open browser (double-click to play)
├── README.md
├── test-report.txt     written by test.bat (real results only)
├── assets/             textures/ sounds/ models/ (all textures & sounds are generated procedurally)
├── server/server.mjs   local game server: static files, saves/ API, multiplayer relay (WebSocket)
├── tools/test.mjs      the test-suite behind test.bat
├── saves/              your worlds (JSON). Never deleted by any .bat file
└── src/
    ├── main.js         game loop, input, interaction, dimensions, commands
    ├── world.js        chunk streaming, block access, physics (AABB), raycast, serialization
    ├── chunks.js       chunk mesher (face culling, smooth light, ambient occlusion, LOD) + shaders
    ├── dimensions.js   Overworld / Nether / End generators, biomes, trees, ores, caves
    ├── villages.js     villages + dungeons, mineshafts, temples, mansions, monuments, ancient cities,
    │                   strongholds, nether fortresses, bastions, end cities + loot tables
    ├── player.js       first-person controller + survival stats
    ├── blocks.js       148 blocks, 270+ items, tools, armor, mining rules
    ├── inventory.js    stacks, splitting, durability, XP     crafting.js 119 recipes, furnaces, brewing,
    ├── mobs.js         33 mobs/vehicles, AI, spawning          enchanting, anvil, smithing, trades, bartering
    ├── bosses.js       Ender Dragon, End Crystals, Wither, raids, beacons
    ├── redstone.js     dust, levers, buttons, plates, repeaters, lamps, pistons, hoppers, droppers…
    ├── quests.js       5 stages, 62 quests/achievements        save.js save/load (saves/ folder or IndexedDB)
    ├── ui.js / i18n.js menus, HUD, inventory, languages        multiplayer.js client for server.mjs
    ├── env.js / audio.js sky, moon phases, weather, particles, procedural sound & music
    └── textures.js / noise.js / genWorker.js texture atlas, noise, background chunk worker
```

## 1. Install & play (3 double-clicks)
1. Install **Node.js LTS** (https://nodejs.org) – only needed once.
2. Double-click **`SETUP.BAT`** – checks Node/npm, creates folders, checks game files, installs missing npm packages,
   builds the game into `dist/`. It shows progress and clear error messages and **never touches `saves/`**.
3. *(optional)* Double-click **`TEST.BAT`** – runs ~110 real tests (files, syntax, HTML, world generation, player physics,
   inventory/crafting, save/load, redstone, batch files, server start-up, multiplayer handshake) and writes
   `test-report.txt` with **PASS/FAIL per test, errors and possible fixes**. Nothing is reported PASS unless it was executed.
4. Double-click **`START.BAT`** – starts the local server (refuses to start a duplicate – it just opens the browser if the
   server already runs), opens the game in your default browser and keeps the server running until you close the window
   (or use *Quit Game* in the main menu). Default address: `http://localhost:8080` (use `set PORT=9090 && start.bat` to change).

> Do **not** open `index.html` directly (`file://`) – the game needs the local server (workers, save API, multiplayer).

## 2. Controls
| Key | Action | | Key | Action |
|---|---|---|---|---|
| **W A S D** | move | | **E** | inventory (creative: item palette) |
| **Space** | jump / swim up / fly up / deploy Elytra in air | | **Q** | 3×3 crafting |
| **Shift** | sprint | | **T** or **Enter** | chat (`/` for commands) |
| **C** (or Ctrl) | sneak / dismount / fly down | | **G** | drop item (Shift = whole stack) |
| **Mouse** | look | | **1-9 / wheel** | hotbar |
| **Left click** | break / attack (hold) | | **F3** | debug info |
| **Right click** | place / use / open / eat (hold) | | **Esc** | pause (auto-saves) |
| Arrow keys | look (fallback) | | Double-tap Space | creative flight |

## 3. Game guide (the 5 stages – shown in the quest tracker)
1. **Start** – punch a tree, craft a table (Q), wooden pickaxe, mine stone, furnace, eat, build a shelter, craft a bed and sleep.
2. **Progress** – coal, iron (smelt in a furnace), farming (hoe → farmland, seeds, bone meal), breed animals, find a village
   and trade with villagers (emeralds), diamonds.
3. **Adventure** – dungeons/mineshafts, hostile mobs, obsidian + flint & steel → **Nether Portal**; fortress (blaze rods,
   nether wart), bastion, barter with Piglins (gold), ancient debris → netherite.
4. **Boss fight** – ender pearls + blaze powder → **Eye of Ender** (right-click to throw, it flies toward the stronghold);
   place eyes in the 12 portal frames; enter **The End**; destroy the 10 End Crystals; defeat the **Ender Dragon** (Dragon Egg, exit portal, End Gateway).
5. **End game** – End Gateway → outer islands → End City/ship (**Elytra**), shulkers, build and kill the **Wither** (soul sand T + 3 wither skulls), craft a **Beacon** (on an iron/gold/diamond/emerald pyramid), ocean monument, woodland mansion, ancient city (Warden!), redstone machines, automatic farms (hoppers/pistons/droppers), mega bases.

### Features implemented
* **World**: infinite chunks generated in background workers, 17 overworld biomes, rivers, lakes, oceans, caves, ores,
  trees, villages, dungeons, mineshafts, temples, mansions, monuments, ancient cities, strongholds; Nether (5 biomes, lava
  ocean, fortresses, bastions, ancient debris); End (main island, 10 obsidian pillars, outer islands, End cities). Everything you build or destroy is saved per chunk and restored when you come back.
* **Survival**: health, hunger, armor, oxygen, fall damage, swimming, sprinting, sleeping, respawning, XP levels,
  enchanting (levels + lapis), anvil repair, smithing (netherite upgrade), brewing, hardcore mode, creative mode.
* **Crafting/inventory**: stacking, splitting, shift-click, durability, tools/armor tiers, furnace/blast furnace/smoker with
  fuel, chest, shulker box (keeps contents), dispenser/dropper/hopper containers.
* **Mobs**: passive animals with feeding/breeding/babies/drops, wolves & cats (taming), bees, turtles, dolphins, allays,
  villagers (8 professions, trading, day/night schedules, breeding: sneak + right-click two villagers with bread/carrots/potatoes, raids), iron golems, and all hostile mobs with detection, attacks, animations, death, drops, spawn rules (zombie, skeleton, creeper, spider, enderman, witch, slime, phantom, drowned, pillager, warden, blaze, ghast, piglin, hoglin, wither skeleton, shulker).
* **Transport**: boats, horses, donkeys (saddle), minecarts on rails/powered rails, Elytra.
* **Redstone**: dust propagation, levers, buttons, pressure plates, repeaters, comparators, lamps, doors, TNT, pistons &
  sticky pistons, observers, dispensers, droppers, hoppers.
* **Graphics/sound**: custom WebGL shader with smooth lighting + ambient occlusion, fog, sun/moon with 8 phases, stars,
  clouds, rain/snow/thunderstorms with lightning, particles, hand item, procedural footsteps/mining/mob/weather sounds,
  ambient + boss music.
* **Performance**: chunk meshes (never one mesh per block), frustum culling, face culling, LOD for far chunks, configurable
  render distance, time-sliced meshing, background worker generation, pooled particles/items, chunk unloading + disposal.

## 4. Saving
* Started with **START.BAT**: worlds are JSON files in `saves/` (back them up or copy them to another PC).
* Auto-save every minute, on pause and on *Save and Quit*. *Export* in the world list downloads a world as `.json`.
* Opened without the server, the game falls back to browser storage (IndexedDB).

## 5. Multiplayer
Real multiplayer needs a backend – `server/server.mjs` (started by START.BAT) provides it:
* Open **Multiplayer** → *Host Saved World* (first select a world in Singleplayer) to publish a world on the server,
  then friends join the same server: **Server Browser → Add** `YOUR-LAN-IP:8080` (shown in the server window) → *Join*.
* Synchronised: player positions/avatars with name tags, block placing/breaking (stored on the server in `saves/_multiplayer.json`), chat (T). Friends list shows who is online. Allow port 8080 in Windows Firewall for LAN play.
* Mobs, containers and boss fights are simulated per client (shared world edits, not a full authoritative server).

## 6. Cheats / commands
Enable *Allow Cheats* when creating a world, then in chat: `/gamemode creative`, `/time set day|night`, `/tp x y z`,
`/give diamond_pickaxe`, `/weather rain|thunder|clear`, `/dimension nether|end|overworld`, `/summon zombie`, `/raid`,
`/locate village|stronghold|fortress|…`, `/xp 100`, `/heal`, `/kill`, `/difficulty hard`, `/seed`.

## 7. Troubleshooting
| Problem | Fix |
|---|---|
| "Node.js was not found" | install Node.js LTS from nodejs.org, run SETUP.BAT again |
| START.BAT says setup missing | run SETUP.BAT first |
| Port 8080 in use by another program | `set PORT=9090 && start.bat` |
| Black screen / WebGL error | update graphics drivers, use Chrome/Edge/Firefox, lower render distance in Settings |
| Mouse not captured | click the game once; Esc opens the pause menu |
| Anything else | run TEST.BAT and read `test-report.txt` (every failure lists a possible fix) |

Developers: `npm run build` produces the single-file game in `dist/`; `node server/server.mjs` serves it.
