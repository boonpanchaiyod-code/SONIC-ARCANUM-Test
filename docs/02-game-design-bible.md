# SONIC ARCANUM RUNNER — Complete Game Design Bible

## 1. High Concept & World Lore
**SONIC ARCANUM RUNNER** is a portrait (9:16) **Voice-Reactive Arcane Action Runner & Boss Raid RPG** set in the shattered harmonic continent of **Aethelgard**, where ancient Runic Stargates bridge floating ruins and resonance spires. When the **Void Discord** fractures the Resonant Seals, four Runeblade Guardians enter the **Arcane Sanctum Portal** to outrun collapsing corridors, shatter the **Violet Colossus**, and unlock **Episode 12: The Colossal Abyssal Sovereign**.

---

## 2. World Continents & Regions (4 Playable Realms + Raid Frontier)

| Region ID | Name | Visual & Acoustic Identity | Boss / Encounter | Unlock Requirement |
|---|---|---|---|---|
| `R1` | **Arcane Sanctum** | Gothic crystal cathedral hub, cyan rune floor, glowing stargate | Sanctum Trial Dummy / Training | Unlocked at Lv. 1 |
| `R2` | **Courtyard Ruins** | Mossy broken temple corridor, jagged amethyst crystals, sealed rune doors | **Mini Boss: Violet Colossus** | Unlocked at Lv. 1 |
| `R3` | **Resonance Spire** | Vertical crystalline bridge pulsing with golden harmonic rings | **Skywarden Chronos** | Clear Courtyard Ruins |
| `R4` | **Void Citadel** | Obsidian abyssal causeway with shadow shockwaves | **EP12: Abyssal Sovereign** *(Preview / Challenge Raid)* | Clear Resonance Spire or Rank 5+ |

---

## 3. Original Hero Roster & Class System

### Four Guardian Heroes
1. **Ignis Vael (Crimson Vanguard)** — Balanced front-line duelist; scarlet high ponytail, crimson-gold plate armor, cyan runic broadsword. Bonus `+15%` Dash Strike damage.
2. **Aurelia Lumis (Dawn Weaver)** — High-sustain harmonic supporter; white-gold vestments, solar staff. Bonus `+20%` Heal & Shield potency.
3. **Noctis Vael (Azure Tempest)** — High-speed lane runner & crit striker; navy armor, twin sapphire blades. Bonus `+12%` Base Run Speed & Crit Chance.
4. **Lyris Bloom (Rose Arcanist)** — Arcane burst mage & whistle-resonance specialist; rose twin-tails, crystal scepter. Bonus `+25%` Sonic Overdrive charge speed.

### Four Switchable Combat Classes
- **Vanguard**: High HP (`+180`), balanced melee wave clear, Shockwave Guard.
- **Blade Dancer**: High speed (`+18%`), reduced Dash cooldown (`-20%`), multi-hit flurry.
- **Arcanist**: Wide arcane beam projectiles (`+22%` Skill power), Resonance amplification.
- **Chrono Warden**: Extended Jump/Dash invulnerability frames, steady Energy regeneration.

---

## 4. Core Gameplay Mechanics & Controls

### Lane Runner -> Boss Arena Two-Phase Loop
1. **Corridor Dash Phase (0%–55% Distance)**:
   - Heroes sprint forward automatically when **AUTO RUN** is `ON` (or step manually with lane controls when `OFF`), dodging Void Spikes, leaping over Shatter Cracks (`JUMP`), and collecting Arcane Gems & Sonic Orbs.
   - Party race ranking (`1ST`–`4TH`) dynamically updates live against AI rivals (`Ignis`, `Aurelia`, `Noctis`, `Lyris`) based on distance, hazard dodges, and crystal pickups.
2. **Boss Breach Phase (55%–100% / Boss HP > 0%)**:
   - The sealed Runic Doors shatter, spawning **THE VIOLET COLOSSUS** (or **EP12 ABYSSAL SOVEREIGN** in Raid/Survival).
   - Boss executes readable telegraphed attacks (`WINDUP` warning indicator -> `ACTIVE` shockwave / void orb):
     - **Seismic Slam**: Ground shockwave — jump (`JUMP`) cleanly over it for `+35` Style Score.
     - **Amethyst Barrage**: Horizontal void sphere — phase through with `DASH` i-frames (`0.45s` invulnerability).
   - Player strikes with **ATK / SKILL** (`85+` base floating damage numbers, crits, elemental bonus) and uses **ITEM** (Arcane Elixir / Shield Charm) from inventory.
3. **Optional Sonic Resonance Overdrive**:
   - When Mic Voice-Reactive mode is toggled `ON`, holding a steady note via `SustainedNoteLocker` charges **Resonance Energy**; at `100%`, unleashes **Arcanum Resonance Burst** dealing massive burst damage and temporary barrier. Transient mic clicks (`< 450ms` or high crest-factor) are strictly ignored.

### Game Modes
- **RACE**: Beat the 3 rival guardians through the Courtyard corridor and land the finishing blow on the Violet Colossus fastest.
- **TEAM**: 2v2 / Party Co-op simulation with shared party healing & combined burst damage bonuses.
- **SURVIVAL**: Endless escalating waves of Void Sentinels and repeated Colossus enrages until HP reaches 0 or target wave clear.
- **RAID (EP12)**: High-HP **Abyssal Sovereign** challenge unlocked directly from Story/Mode progression.

---

## 5. Progression, Economy, Quests & Persistence
- **Currencies**: **Arcane Gold** & **Resonance Gems** (100% earnable offline via missions, runs, and achievements; zero real-money IAP required in this build).
- **Shop & Inventory**: Unlock/equip **Weapons** (`Runic Broadsword`, `Solar Aegis Staff`, `Twin Sapphire Edge`, `Phantom Crystal Wand`), **Armor**, **Relics**, and consumable **Elixirs**.
- **Daily Missions & Achievements**: Tracked deterministically across runs (`Clear Courtyard Ruins`, `Land 10 Boss Hits`, `Dodge 3 Shockwaves`, `Sustain 1 Voice Lock`), claimable for Gold & Gems.
- **Offline Persistence**: Full state persisted locally in app-private `SharedPreferences` JSON storage (`GameStorage.kt`), recoverable cleanly if corrupted or reset.
