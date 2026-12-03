# SONIC ARCANUM RUNNER — Multimodal Video Reverse-Engineering & Architecture Report

## 1. Media Inventory & Scope Honesty

Only **3 video files** were delivered to the project workspace out of the 12 Meta AI clips referenced by the user. File-level verification (`ffprobe` + `md5sum`) confirms:

| # | Workspace Path | MD5 Checksum | Resolution / FPS / Audio | Duration | Status |
|---|---|---|---|---|---|
| 1 | `public/assets/aistudio/downloadfile-10_4eb6496d.mp4` | `d87d84e9a41df91c82e0403d92add26b` | `720x1280` (9:16), H.264 @ 24fps, AAC 24kHz Stereo | `10.238s` | **Unique Clip A (Arcane Hub & Portal Entry)** |
| 2 | `public/assets/aistudio/Meta_AI_AQONZcivnXWefDet4kZekph4gXIy5w8zdtnqOnk-62S5kjoDQedfK5zRtgplM3Gy-N-8k25uk9NWh7xewRP5c_Dd_20261201_211127_1cf34b06.mp4` | `ee3f6f94d6bd08ef7f8f4ed2afaeccf2` | `720x1280` (9:16), H.264 @ 24fps, AAC 24kHz Mono | `10.000s` | **Unique Clip B (Courtyard Ruins & Mini Boss)** |
| 3 | `public/assets/aistudio/Meta_AI_AQONZcivnXWefDet4kZekph4gXIy5w8zdtnqOnk-62S5kjoDQedfK5zRtgplM3Gy-N-8k25uk9NWh7xewRP5c_Dd_20261201_213824_1cf34b06.mp4` | `ee3f6f94d6bd08ef7f8f4ed2afaeccf2` | `720x1280` (9:16), H.264 @ 24fps, AAC 24kHz Mono | `10.000s` | **Exact Byte-Identical Duplicate of Clip B** |
| 4–12 | *(Not received in workspace)* | — | — | — | **Not Received / Unknown — Zero fabrication** |

---

## 2. Timestamped Video Breakdown (Evidence vs. Interpretation vs. Unknowns)

### Clip A — Arcane Sanctum Hub & Stargate Portal (`downloadfile-10_4eb6496d.mp4`, `00:00–00:09`)

| Timestamp | Direct Observation (Fact) | Reasonable Engineering Interpretation | Unknown / Cannot Confirm |
|---|---|---|---|
| `00:00–00:01` | Portrait 9:16 Gothic crystal cathedral hall with glowing cyan floor magic circle and rotating arcane portal. Top HUD shows `"SONIC ARCANUM RUNNER"` logo, crimson knight portrait `"Lv. 99 Elesis"`, Gold `"999,999+"`, Gems `"120/120"`, gear Settings button, and right-side `"Daily Mission · GRAND CHASE · Special Event"` gift banner. Left vertical menu rail has 5 framed buttons: `RACE` (active gold/amber highlight), `TEAM` (blue), `SURVIVAL` (slate), `SHOP` (amber), `CODEX` (`เข้าเล่มทะเบียน`). | Vertical lobby architecture anchors 4 party heroes in front of the launch portal while keeping thumbs free on bottom/sides. Mode rail cleanly separates Race, Team, Survival, Economy, and Encyclopedia hubs. | Exact internal stat formulas, backend shop pricing, and whether tapping `TEAM`/`RACE` opens sub-sheets directly. |
| `00:02–00:04` | Camera orbits clockwise to hero close-up: red high-ponytail plate-armored knight with glowing cyan rune greatsword; blonde twin-tail caster in white/gold dress with staff; dark-blue armored swordsman; pink twin-tail mage with crystal scepter. | Party-showcase turntable highlights equipped weapon shader + armor silhouette before entering a run. | Weapon upgrade tiers or gacha/crafting source of weapons shown. |
| `00:05–00:09` | Red-haired lead turns toward the vortex and runs straight into the portal; glowing cyan-white energy flares across the screen revealing a distant spire inside the gate. | Portal entry serves as the animated stage-transition cutscene from Lobby Hub to Gameplay Arena. | Exact loading latency or transition fade curve into Stage 1. |

### Clip B — Courtyard Ruins Run, Mini Boss & Raid Teaser (`Meta_AI_...211127...mp4`, `00:00–00:09`)

| Timestamp | Direct Observation (Fact) | Reasonable Engineering Interpretation | Unknown / Cannot Confirm |
|---|---|---|---|
| `00:00–00:03` | 4 chibi heroes run forward down a mossy purple runic corridor toward sealed stone doors in `COURTYARD RUINS`. Top HUD shows `REC`, running timer (`00:52.44`..`00:53.08`, with AI video jitter), `PURPLE COLOSSUS HP 100%`, and top-right circular radar minimap. Top-left shows 4-hero rank list (`1ST ELYDIA`, `2ND LYRA`, `3RD LASSEL`, `4TH AMIE`). Bottom-right shows `AUTO RUN ON`, `JUMP`, `DASH`, `ITEM` circular arcade buttons. | Forward/semi-3D auto-runner lane paired with live party placement tracking (`1ST`–`4TH`) and responsive right-thumb action buttons (`Jump`, `Dash`, `Item`) + `Auto-Run` toggle. | Whether left-side swipe controls steer horizontally alongside Auto-Run. |
| `00:04–00:07` | Sealed doors burst open into `MINI BOSS: THE PURPLE COLOSSUS`, an obsidian crystal golem etched with purple runes. Heroes weave and slash (`85` floating damage numbers pop; boss HP drops `100% -> 52% -> 46%`). Boss winds up and slams the ground with violet shockwaves and flying rubble. | Transition from runner lane into Boss Arena phase where boss attacks telegraph shockwaves, and players use `JUMP` / `DASH` i-frames and skills/items to dodge and counter-attack. | Full boss cooldown cycle, multiplayer netcode protocol, and item pool table. |
| `00:08–00:09` | Scene darkens into a colossal horned silhouette holding a glowing purple halberd behind a tall ruined arch, with gold title `"ARCANUM RUNNER · EP12 THE COLOSSAL RAID BOSS · COMING SOON"`. | End-of-tier / World Raid Boss teaser bridging solo/party runs into Episode 12 endgame Raid progression. | Raid player capacity, stamina/ticket cost, and exact multi-phase mechanics of EP12. |

---

## 3. Originality & IP Boundary

Notice that the generative prototype videos contain third-party-adjacent strings (`"Elesis"`, `"GRAND CHASE"`, `"Lassel"`). To ensure **100% original IP, Play Store safety, and clean copyright compliance**, **SONIC ARCANUM RUNNER** preserves the analyzed visual layout, 9:16 portrait HUD architecture, stargate hub, runner-to-colossus boss loop, and 4-hero synergy, while creating **completely original characters, lore, world continents, and custom codebase/assets**:

- **Ignis Vael** (*Crimson Vanguard* — scarlet ponytail knight with runic greatsword, inspired by the crimson lead silhouette)
- **Aurelia Lumis** (*Dawn Weaver* — golden-blonde twin-tail solar mage/cleric with radiant staff)
- **Noctis Vael** (*Azure Tempest* — midnight-blue twin-blade vanguard swordsman)
- **Lyris Bloom** (*Rose Arcanist* — rose-pink twin-tail crystal resonance caster)

---

## 4. Sonic Audio Engine Separation Policy

The existing **Sonic Arcanum Pro** YIN pitch detector (`YinPitchDetector.kt`), crest-factor transient guard, `PitchStabilizer`, `SustainedNoteLocker`, and `NoteMapper` (16 Hz – 94 kHz) remain untouched and authoritative for acoustic telemetry:
1. **Measured Telemetry (`Hz`, `Note`, `Octave`, `Cents`, `dBFS`)** is computed strictly from `AudioRecord` PCM frames (or explicit sweep demo when mic is off).
2. **Simulated Game Mechanics (`Resonance Charge`, `Skill Overdrive`, `Sonic Shield`, `Damage Multiplier`)** are derived game state mapped only after `SustainedNoteLocker` locks a steady vocal tone (≥ 450 ms, transient clicks rejected) — never fabricated as real sound physics.
3. **100% Touch Playability**: Every gameplay mode (`RACE`, `TEAM`, `SURVIVAL`, `RAID`) is fully playable with touch controls (`AUTO RUN`, `JUMP`, `DASH`, `ATTACK`, `SKILL`, `ITEM`) without ever requiring the microphone.
