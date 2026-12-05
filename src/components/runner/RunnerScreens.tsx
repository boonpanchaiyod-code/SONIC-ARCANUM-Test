import React, {useState} from 'react';
import {
  ArrowLeft,
  ArrowUpCircle,
  BookOpen,
  CheckCircle2,
  Compass,
  Flame,
  Gift,
  Infinity as InfinityIcon,
  Lock,
  Mic,
  Music,
  Play,
  RotateCcw,
  Settings,
  Shield,
  ShoppingBag,
  Star,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import {
  CODEX_ENTRIES,
  GAME_MODES,
  GEAR_ITEMS,
  HEROES,
  HERO_CLASSES,
  MISSIONS,
  MULTIVERSE_REALMS,
  REGIONS,
  SKILLS,
  SKILL_RARITIES,
  UNIVERSE_TIERS,
  findHero,
  findRegion,
} from '../../game/catalog';
import {
  GameMode,
  GameScreenRoute,
  HeroClassId,
  PlayerProgress,
  RunSummary,
  SkillCategory,
  UniverseTierId,
} from '../../game/types';

interface RunnerScreensProps {
  route: GameScreenRoute;
  progress: PlayerProgress;
  lastSummary: RunSummary | null;
  statusBanner: string | null;
  onNavigate: (route: GameScreenRoute) => void;
  onStartRun: (modeOverride?: GameMode) => void;
  onSelectHero: (heroId: string) => void;
  onSelectClass: (classId: HeroClassId) => void;
  onSelectMode: (mode: GameMode) => void;
  onSelectUniverse: (tier: UniverseTierId) => void;
  onSelectRegion: (regionId: string) => void;
  onToggleSkillDeck: (skillId: string) => void;
  onUpgradeSkill: (skillId: string) => void;
  onBuyOrEquip: (itemId: string) => void;
  onClaimMission: (missionId: string) => void;
  onClaimRunRewards: () => void;
  onToggleMicReactive: () => void;
  onToggleAutoRun: () => void;
  onToggleAutoInfinity: () => void;
  onToggleAutoUpgrade: () => void;
  onPerformAutoUpgrade: () => void;
  onExploreRegion: (regionId: string) => void;
  onStartInfinityPush: () => void;
  onOpenSingStudio: () => void;
  onResetProgress: () => void;
}

const ScreenHeader: React.FC<{
  title: string;
  subtitle?: string;
  onBack: () => void;
}> = ({title, subtitle, onBack}) => (
  <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-slate-800 bg-[#090D1C]">
    <button
      type="button"
      onClick={onBack}
      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-slate-200 hover:border-amber-400 cursor-pointer"
    >
      <ArrowLeft className="w-3.5 h-3.5" />
      <span>HUB</span>
    </button>
    <div className="text-right min-w-0">
      <div className="text-xs font-extrabold tracking-wide text-amber-300 truncate">{title}</div>
      {subtitle && <div className="text-[10px] text-slate-400 truncate">{subtitle}</div>}
    </div>
  </div>
);

export const RunnerScreens: React.FC<RunnerScreensProps> = ({
  route,
  progress,
  lastSummary,
  statusBanner,
  onNavigate,
  onStartRun,
  onSelectHero,
  onSelectClass,
  onSelectMode,
  onSelectUniverse,
  onSelectRegion,
  onToggleSkillDeck,
  onUpgradeSkill,
  onBuyOrEquip,
  onClaimMission,
  onClaimRunRewards,
  onToggleMicReactive,
  onToggleAutoRun,
  onToggleAutoInfinity,
  onToggleAutoUpgrade,
  onPerformAutoUpgrade,
  onExploreRegion,
  onStartInfinityPush,
  onOpenSingStudio,
  onResetProgress,
}) => {
  const [skillFilter, setSkillFilter] = useState<SkillCategory>('ALL');
  const [autoExploreActive, setAutoExploreActive] = useState<boolean>(false);
  const activeHero = findHero(progress.selectedHeroId);
  const activeRegion = findRegion(progress.selectedRegionId);

  React.useEffect(() => {
    if (!autoExploreActive || route !== 'EXPLORE') return;
    const t = window.setInterval(() => {
      onExploreRegion(progress.selectedRegionId);
    }, 1800);
    return () => window.clearInterval(t);
  }, [autoExploreActive, route, progress.selectedRegionId, onExploreRegion]);

  if (route === 'MAIN_HUB' || route === 'TITLE') {
    return (
      <div className="relative w-full h-full flex flex-col justify-between overflow-hidden bg-[#070B18]">
        {/* Stargate Sanctum Backdrop */}
        <img
          src="/game-art/hub_arcane_sanctum.jpg"
          alt="Arcane Sanctum Portal"
          className="absolute inset-0 w-full h-full object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#070B18]/80 via-[#090F28]/35 to-[#060914]/95" />

        {/* Top Pilot & Currency HUD */}
        <div className="relative z-10 p-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onNavigate('CHARACTER_INFO')}
            className="flex items-center gap-2 bg-[#090E1E]/90 border border-cyan-500/40 rounded-lg px-2 py-1 cursor-pointer"
          >
            <img
              src={activeHero.portraitUrl}
              alt={activeHero.name}
              className="w-7 h-7 rounded-full object-cover border border-amber-400"
            />
            <div className="text-left leading-tight">
              <div className="text-[10px] font-bold text-amber-300">
                Lv.{progress.level} {activeHero.name.split(' ')[0]}
              </div>
              <div className="text-[9px] text-slate-300 font-mono">
                {progress.pilotName} · {HERO_CLASSES[progress.selectedClass].title}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold">
            <div className="bg-[#090E1E]/90 border border-amber-500/40 rounded px-2 py-1 text-amber-300">
              {progress.gold.toLocaleString()}G
            </div>
            <div className="bg-[#090E1E]/90 border border-cyan-500/40 rounded px-2 py-1 text-cyan-300">
              {progress.gems} ◈
            </div>
            <button
              type="button"
              onClick={() => onNavigate('SETTINGS')}
              aria-label="Game Settings"
              className="w-7 h-7 rounded bg-[#090E1E]/90 border border-slate-700 text-slate-200 flex items-center justify-center hover:border-amber-400 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Center: Left 5-Button Menu Rail + Daily Mission Card + Stargate Arena */}
        <div className="relative z-10 flex-1 px-2.5 py-1 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            {/* Left Vertical 5-Menu Rail (Video 1 & Gallery Blueprint faithful) */}
            <div className="flex flex-col gap-1.5 w-[104px]">
              <button
                type="button"
                onClick={() => {
                  onSelectMode('RACE');
                  onStartRun('RACE');
                }}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-md bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 font-black text-[11px] shadow hover:brightness-110 cursor-pointer"
              >
                <Flame className="w-3.5 h-3.5" />
                <span>RACE</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectMode('TEAM');
                  onStartRun('TEAM');
                }}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-md bg-sky-600/90 border border-sky-400/50 text-white font-bold text-[11px] hover:bg-sky-500 cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                <span>TEAM</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectMode('SURVIVAL');
                  onStartRun('SURVIVAL');
                }}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-md bg-purple-700/90 border border-purple-400/50 text-white font-bold text-[11px] hover:bg-purple-600 cursor-pointer"
              >
                <Swords className="w-3.5 h-3.5" />
                <span>SURVIVAL</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('EXPLORE')}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-cyan-950/90 border border-cyan-400/60 text-cyan-200 font-bold text-[10px] hover:border-cyan-300 cursor-pointer leading-tight text-left"
              >
                <Compass className="w-3.5 h-3.5 shrink-0 text-cyan-300" />
                <span>
                  EXPLORE
                  <span className="block text-[8px] text-cyan-300/80">สำรวจพื้นที่</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('SHOP')}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#0B1228]/90 border border-amber-400/40 text-amber-200 font-bold text-[11px] hover:border-amber-300 cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>SHOP</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('CODEX')}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#0B1228]/90 border border-cyan-400/40 text-cyan-200 font-bold text-[10px] hover:border-cyan-300 cursor-pointer leading-tight text-left"
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>
                  CODEX
                  <span className="block text-[8px] text-cyan-300/80">เข้าเล่มทะเบียน</span>
                </span>
              </button>
            </div>

            {/* Right: Game Title + Daily Mission + Auto-Upgrade Push + Sing Studio */}
            <div className="flex flex-col items-end gap-1.5 text-right max-w-[195px]">
              <div className="bg-[#080D1E]/90 border border-cyan-400/40 rounded-lg px-2.5 py-1.5">
                <div className="text-[11px] font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-amber-300 to-rose-400">
                  SONIC ARCANUM RUNNER
                </div>
                <div className="text-[9px] text-slate-300">
                  {activeRegion.name} · ∞ Max W{progress.highestInfinityWave}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('MISSIONS')}
                className="flex items-center gap-1.5 bg-[#0A1228]/90 border border-amber-400/50 rounded-lg px-2.5 py-1.5 text-left hover:border-amber-300 cursor-pointer"
              >
                <Gift className="w-4 h-4 text-amber-300 shrink-0" />
                <div>
                  <div className="text-[10px] font-bold text-amber-200">Daily Mission</div>
                  <div className="text-[9px] text-slate-300">รางวัลทอง &amp; Gems</div>
                </div>
              </button>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onPerformAutoUpgrade}
                  className="inline-flex items-center gap-1 bg-emerald-500/90 hover:bg-emerald-400 text-slate-950 font-black text-[9px] rounded-md px-2 py-1 cursor-pointer"
                >
                  <ArrowUpCircle className="w-3 h-3" />
                  <span>AUTO UPG</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenSingStudio}
                  className="inline-flex items-center gap-1 bg-fuchsia-500/90 hover:bg-fuchsia-400 text-slate-950 font-black text-[9px] rounded-md px-2 py-1 cursor-pointer"
                >
                  <Music className="w-3 h-3" />
                  <span>เทปโน้ต</span>
                </button>
              </div>

              {statusBanner && (
                <div className="text-[10px] bg-emerald-950/90 border border-emerald-400/50 text-emerald-200 rounded px-2 py-1">
                  {statusBanner}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Party Showcase + Sub-Screen Buttons + ENTER PORTAL CTA */}
          <div className="space-y-2 pb-1">
            {/* 4 Hero Quick Showcase Strip */}
            <div className="grid grid-cols-4 gap-1.5">
              {HEROES.map((hero) => {
                const selected = hero.id === progress.selectedHeroId;
                return (
                  <button
                    key={hero.id}
                    type="button"
                    onClick={() => onSelectHero(hero.id)}
                    className={`rounded-lg p-1 bg-[#090F24]/90 border transition-all cursor-pointer flex flex-col items-center ${
                      selected
                        ? 'border-amber-400 ring-1 ring-amber-400/60 scale-[1.03]'
                        : 'border-slate-700/80 hover:border-cyan-400/60'
                    }`}
                  >
                    <img
                      src={hero.portraitUrl}
                      alt={hero.name}
                      className="w-10 h-10 rounded-full object-cover border"
                      style={{borderColor: hero.accentHex}}
                    />
                    <span className="text-[9px] font-bold text-slate-100 mt-1 truncate max-w-full">
                      {hero.name.split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 4 Quick Drawer Buttons */}
            <div className="grid grid-cols-4 gap-1.5 text-[10px] font-bold">
              <button
                type="button"
                onClick={() => onNavigate('CHARACTER_SELECT')}
                className="py-1.5 rounded bg-[#0A1024]/95 border border-slate-700 hover:border-cyan-400 text-slate-100 cursor-pointer"
              >
                HEROES
              </button>
              <button
                type="button"
                onClick={() => onNavigate('SKILLS')}
                className="py-1.5 rounded bg-[#0A1024]/95 border border-slate-700 hover:border-purple-400 text-purple-200 cursor-pointer"
              >
                SKILLS D–S
              </button>
              <button
                type="button"
                onClick={() => onNavigate('WORLD_MAP')}
                className="py-1.5 rounded bg-[#0A1024]/95 border border-slate-700 hover:border-amber-400 text-amber-200 cursor-pointer"
              >
                WORLD
              </button>
              <button
                type="button"
                onClick={() => onNavigate('MULTIVERSE')}
                className="py-1.5 rounded bg-[#0A1024]/95 border border-slate-700 hover:border-emerald-400 text-emerald-300 cursor-pointer"
              >
                10 REALMS
              </button>
            </div>

            {/* Primary Portal Launch CTA + Auto Infinity Push */}
            <div className="grid grid-cols-12 gap-1.5">
              <button
                type="button"
                data-start="true"
                onClick={() => onStartRun()}
                className="col-span-8 py-2.5 rounded-lg bg-gradient-to-r from-cyan-400 via-amber-300 to-rose-400 text-slate-950 font-black text-[11px] tracking-wide shadow-lg flex items-center justify-center gap-1.5 hover:brightness-105 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-slate-950" />
                <span>ENTER PORTAL · {progress.selectedMode}</span>
              </button>
              <button
                type="button"
                onClick={onStartInfinityPush}
                className="col-span-4 py-2.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black text-[11px] shadow-lg flex items-center justify-center gap-1 hover:brightness-110 cursor-pointer"
              >
                <InfinityIcon className="w-3.5 h-3.5" />
                <span>PUSH ∞</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col bg-[#080C1B] text-slate-100 overflow-hidden">
      {route === 'CHARACTER_SELECT' && (
        <>
          <ScreenHeader
            title="SELECT GUARDIAN"
            subtitle="Choose Hero & Class Synergy"
            onBack={() => onNavigate('MAIN_HUB')}
          />
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {HEROES.map((hero) => {
              const selected = hero.id === progress.selectedHeroId;
              return (
                <div
                  key={hero.id}
                  className={`p-2.5 rounded-lg border bg-[#0C1328] flex items-center gap-3 ${
                    selected ? 'border-amber-400' : 'border-slate-800'
                  }`}
                >
                  <img
                    src={hero.portraitUrl}
                    alt={hero.name}
                    className="w-14 h-14 rounded-lg object-cover border-2 shrink-0"
                    style={{borderColor: hero.accentHex}}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-extrabold text-white truncate">{hero.name}</span>
                      <span className="inline-flex items-center text-amber-300 text-[10px]">
                        {Array.from({length: hero.stars}).map((_, idx) => (
                          <Star key={idx} className="w-2.5 h-2.5 fill-amber-300" />
                        ))}
                      </span>
                    </div>
                    <div className="text-[10px] text-cyan-300 font-semibold">{hero.epithet}</div>
                    <div className="text-[10px] text-slate-400 truncate">{hero.signatureTrait}</div>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectHero(hero.id)}
                        className={`px-2.5 py-1 rounded text-[10px] font-bold cursor-pointer ${
                          selected
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                        }`}
                      >
                        {selected ? 'SELECTED' : 'SELECT'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectHero(hero.id);
                          onNavigate('CHARACTER_INFO');
                        }}
                        className="px-2 py-1 rounded border border-cyan-500/40 text-cyan-300 text-[10px] font-semibold cursor-pointer"
                      >
                        DETAILS &amp; CLASS
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {route === 'CHARACTER_INFO' && (
        <>
          <ScreenHeader
            title={activeHero.name}
            subtitle={`${activeHero.epithet} · Character Details`}
            onBack={() => onNavigate('CHARACTER_SELECT')}
          />
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            <div className="p-3 rounded-lg bg-[#0C1328] border border-slate-800 flex gap-3 items-center">
              <img
                src={activeHero.portraitUrl}
                alt={activeHero.name}
                className="w-16 h-16 rounded-lg object-cover border-2"
                style={{borderColor: activeHero.accentHex}}
              />
              <div className="space-y-1">
                <div className="text-xs font-extrabold text-white">{activeHero.name}</div>
                <p className="text-[10px] text-slate-300 leading-relaxed">{activeHero.lore}</p>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#0C1328] border border-slate-800 space-y-2">
              <div className="text-[11px] font-bold text-cyan-300">COMBAT STAT BARS</div>
              {[
                {label: 'Speed', val: activeHero.speedStat, color: 'bg-cyan-400'},
                {label: 'Attack', val: activeHero.attackStat, color: 'bg-rose-400'},
                {label: 'Control', val: activeHero.controlStat, color: 'bg-purple-400'},
                {label: 'Support', val: activeHero.supportStat, color: 'bg-emerald-400'},
              ].map((row) => (
                <div key={row.label} className="space-y-0.5">
                  <div className="flex justify-between text-[10px] text-slate-300">
                    <span>{row.label}</span>
                    <span className="font-mono">{row.val}/100</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-900 rounded overflow-hidden">
                    <div className={`h-full ${row.color}`} style={{width: `${row.val}%`}} />
                  </div>
                </div>
              ))}
            </div>

            <div className="p-3 rounded-lg bg-[#0C1328] border border-slate-800 space-y-1.5">
              <div className="text-[11px] font-bold text-amber-300">CLASS SPECIALIZATION</div>
              {Object.values(HERO_CLASSES).map((cls) => {
                const isSelected = progress.selectedClass === cls.id;
                return (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => onSelectClass(cls.id)}
                    className={`w-full text-left p-2 rounded border text-[10px] cursor-pointer ${
                      isSelected
                        ? 'border-amber-400 bg-amber-400/10 text-amber-200'
                        : 'border-slate-800 bg-slate-900/60 text-slate-300'
                    }`}
                  >
                    <div className="font-bold">{cls.title}</div>
                    <div className="text-slate-400">{cls.roleSummary}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {route === 'SKILLS' && (
        <>
          <ScreenHeader
            title="SKILL LIBRARY & RACE DECK"
            subtitle={`Equipped ${progress.equippedSkillDeck.length}/5 Skills · D–S Rarity`}
            onBack={() => onNavigate('MAIN_HUB')}
          />
          <div className="px-3 pt-2 flex items-center gap-1.5 overflow-x-auto border-b border-slate-800 pb-2 text-[10px]">
            {(['ALL', 'MELEE', 'RANGED', 'AOE', 'DEFENSE', 'CONTROL'] as SkillCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSkillFilter(cat)}
                className={`px-2.5 py-1 rounded font-bold shrink-0 cursor-pointer ${
                  skillFilter === cat
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-900 text-slate-300 border border-slate-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {SKILLS.filter((s) => skillFilter === 'ALL' || s.category === skillFilter).map((skill) => {
              const lvl = progress.skillLevels[skill.id] ?? 0;
              const inDeck = progress.equippedSkillDeck.includes(skill.id);
              const rarity = SKILL_RARITIES[skill.rarity];
              const cost = lvl === 0 ? Math.max(200, skill.unlockCostGold) : lvl * 220;
              return (
                <div key={skill.id} className="p-2.5 rounded-lg bg-[#0C1328] border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="px-1.5 py-0.5 rounded text-[10px] font-black text-slate-950"
                        style={{backgroundColor: rarity.colorHex}}
                      >
                        {skill.rarity}
                      </span>
                      <span className="text-xs font-bold text-white truncate">{skill.name}</span>
                    </div>
                    <span className="text-[10px] font-mono text-cyan-300">Lv.{lvl}</span>
                  </div>
                  <p className="text-[10px] text-slate-300">{skill.description}</p>
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => onToggleSkillDeck(skill.id)}
                      className={`px-2.5 py-1 rounded text-[10px] font-bold cursor-pointer ${
                        inDeck
                          ? 'bg-emerald-500/20 border border-emerald-400 text-emerald-200'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {inDeck ? 'EQUIPPED IN DECK' : 'EQUIP TO DECK'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpgradeSkill(skill.id)}
                      className="px-2.5 py-1 rounded bg-amber-400 text-slate-950 text-[10px] font-bold cursor-pointer"
                    >
                      {lvl === 0 ? `UNLOCK ${cost}G` : `UPGRADE ${cost}G`}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {route === 'SHOP' && (
        <>
          <ScreenHeader
            title="SANCTUM ARMORY & SHOP"
            subtitle={`Gold: ${progress.gold.toLocaleString()}G · Potions: ${progress.potionCount}`}
            onBack={() => onNavigate('MAIN_HUB')}
          />
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {GEAR_ITEMS.map((item) => {
              const owned = progress.ownedItemIds.includes(item.id);
              const equipped =
                progress.equippedWeaponId === item.id ||
                progress.equippedArmorId === item.id ||
                progress.equippedRelicId === item.id;
              return (
                <div key={item.id} className="p-2.5 rounded-lg bg-[#0C1328] border border-slate-800 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{item.name}</div>
                    <div className="text-[10px] text-cyan-300">
                      {item.slot} · +{item.atkBonus} ATK · +{item.hpBonus} HP
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">{item.description}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onBuyOrEquip(item.id)}
                    className={`px-2.5 py-1.5 rounded text-[10px] font-bold shrink-0 cursor-pointer ${
                      equipped
                        ? 'bg-emerald-500/20 border border-emerald-400 text-emerald-200'
                        : owned
                        ? 'bg-cyan-500 text-slate-950'
                        : 'bg-amber-400 text-slate-950'
                    }`}
                  >
                    {item.slot === 'CONSUMABLE'
                      ? `BUY ${item.priceGold}G`
                      : equipped
                      ? 'EQUIPPED'
                      : owned
                      ? 'EQUIP'
                      : `FORGE ${item.priceGold}G`}
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}

      {route === 'WORLD_MAP' && (
        <>
          <ScreenHeader
            title="CONTINENTS & MODES"
            subtitle={`${progress.selectedMode} · ${UNIVERSE_TIERS[progress.selectedUniverse].code}`}
            onBack={() => onNavigate('MAIN_HUB')}
          />
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold text-cyan-300 uppercase">Game Modes</div>
              <div className="grid grid-cols-2 gap-1.5">
                {GAME_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectMode(m.id)}
                    className={`p-2 rounded border text-left cursor-pointer ${
                      progress.selectedMode === m.id
                        ? 'border-amber-400 bg-amber-400/10 text-amber-200'
                        : 'border-slate-800 bg-[#0C1328] text-slate-300'
                    }`}
                  >
                    <div className="text-[11px] font-bold">{m.label}</div>
                    <div className="text-[9px] text-slate-400 truncate">{m.targetBossName}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[10px] font-bold text-purple-300 uppercase">Universe Tier</div>
              <div className="grid grid-cols-3 gap-1.5">
                {Object.values(UNIVERSE_TIERS).map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => onSelectUniverse(tier.id)}
                    className={`p-1.5 rounded border text-center text-[10px] font-bold cursor-pointer ${
                      progress.selectedUniverse === tier.id
                        ? 'border-purple-400 bg-purple-500/20 text-purple-200'
                        : 'border-slate-800 bg-[#0C1328] text-slate-300'
                    }`}
                  >
                    <div>{tier.code}</div>
                    <div className="text-[9px] text-slate-400">x{tier.rewardMultiplier}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[10px] font-bold text-amber-300 uppercase">Stages &amp; Bosses</div>
              {REGIONS.map((reg) => {
                const unlocked = progress.unlockedRegions.includes(reg.id);
                const selected = progress.selectedRegionId === reg.id;
                return (
                  <button
                    key={reg.id}
                    type="button"
                    onClick={() => onSelectRegion(reg.id)}
                    className={`w-full p-2 rounded-lg border flex items-center gap-2.5 text-left cursor-pointer ${
                      selected
                        ? 'border-amber-400 bg-amber-400/10'
                        : 'border-slate-800 bg-[#0C1328]'
                    }`}
                  >
                    <img
                      src={reg.bossArtUrl}
                      alt={reg.bossTitle}
                      className="w-11 h-11 rounded object-cover border border-slate-700 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-white flex items-center gap-1">
                        <span className="truncate">{reg.name}</span>
                        {!unlocked && <Lock className="w-3 h-3 text-slate-500" />}
                      </div>
                      <div className="text-[10px] text-purple-300 truncate">{reg.bossTitle}</div>
                      <div className="text-[9px] text-slate-400">
                        +{reg.rewardGold}G · +{reg.rewardGems} Gems
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {route === 'MULTIVERSE' && (
        <>
          <ScreenHeader
            title="10-REALM MULTIVERSE"
            subtitle="One Shared Pilot Across Realms"
            onBack={() => onNavigate('MAIN_HUB')}
          />
          <div className="flex-1 overflow-y-auto p-3 grid grid-cols-2 gap-2">
            {MULTIVERSE_REALMS.map((realm) => (
              <div
                key={realm.code}
                className="p-2.5 rounded-lg bg-[#0C1328] border border-slate-800 flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span style={{color: realm.accentHex}}>#{realm.code}</span>
                    <span className={realm.playableNow ? 'text-emerald-300 font-bold' : 'text-slate-500'}>
                      {realm.playableNow ? 'PLAYABLE' : 'BLUEPRINT'}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-white mt-0.5">{realm.name}</div>
                  <div className="text-[10px] text-slate-400">{realm.genre}</div>
                </div>
                {realm.playableNow && realm.targetMode ? (
                  <button
                    type="button"
                    onClick={() => onStartRun(realm.targetMode)}
                    className="py-1 rounded bg-emerald-400 text-slate-950 font-bold text-[10px] cursor-pointer"
                  >
                    ENTER REALM
                  </button>
                ) : (
                  <div className="py-1 rounded bg-slate-900 text-slate-500 text-center text-[10px]">
                    Lore Archive
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {route === 'MISSIONS' && (
        <>
          <ScreenHeader
            title="DAILY MISSIONS"
            subtitle="Complete Objectives for Gold & Gems"
            onBack={() => onNavigate('MAIN_HUB')}
          />
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {MISSIONS.map((m) => {
              const count = progress.missionCounts[m.id] ?? 0;
              const claimed = progress.claimedMissions.includes(m.id);
              const ready = count >= m.targetCount && !claimed;
              return (
                <div key={m.id} className="p-2.5 rounded-lg bg-[#0C1328] border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-white">{m.title}</span>
                    <span className="font-mono text-cyan-300">
                      {Math.min(count, m.targetCount)}/{m.targetCount}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-300">{m.description}</div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[10px] text-amber-300 font-mono">
                      +{m.rewardGold}G · +{m.rewardGems} Gems
                    </span>
                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => onClaimMission(m.id)}
                      className={`px-2.5 py-1 rounded text-[10px] font-bold cursor-pointer ${
                        claimed
                          ? 'bg-emerald-950 text-emerald-400'
                          : ready
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-500'
                      }`}
                    >
                      {claimed ? 'CLAIMED' : ready ? 'CLAIM' : 'IN PROGRESS'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {route === 'CODEX' && (
        <>
          <ScreenHeader
            title="CODEX เข้าเล่มทะเบียน"
            subtitle="Bosses, Stargate & Voice Resonance"
            onBack={() => onNavigate('MAIN_HUB')}
          />
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {CODEX_ENTRIES.map((entry) => (
              <div key={entry.id} className="p-2.5 rounded-lg bg-[#0C1328] border border-slate-800 space-y-1">
                <div className="text-[10px] font-bold uppercase text-cyan-300">{entry.category}</div>
                <div className="text-xs font-extrabold text-white">{entry.title}</div>
                <p className="text-[10px] text-slate-300 leading-relaxed">{entry.summary}</p>
              </div>
            ))}
          </div>
        </>
      )}

      {route === 'EXPLORE' && (
        <>
          <ScreenHeader
            title="EXPEDITION & EXPLORE (สำรวจ)"
            subtitle={`Discoveries: ${progress.totalDiscoveries} · +ATK & +HP Area Buffs`}
            onBack={() => onNavigate('MAIN_HUB')}
          />
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            <div className="p-2.5 rounded-lg bg-cyan-950/30 border border-cyan-500/40 flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold text-cyan-200">Auto-Explore Scanner</div>
                <div className="text-[9px] text-slate-300">
                  สำรวจพื้นที่อัตโนมัติทุก 1.8 วินาทีเพื่อหา Gold, Gems และ Relic
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAutoExploreActive((v) => !v)}
                className={`px-3 py-1.5 rounded font-black text-[10px] cursor-pointer ${
                  autoExploreActive
                    ? 'bg-emerald-400 text-slate-950'
                    : 'bg-slate-800 text-slate-200 border border-slate-700'
                }`}
              >
                {autoExploreActive ? 'SCANNING...' : 'AUTO SCAN'}
              </button>
            </div>

            {REGIONS.map((reg) => {
              const pct = progress.explorationProgress[reg.id] ?? 0;
              return (
                <div key={reg.id} className="p-2.5 rounded-lg bg-[#0C1328] border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{reg.name}</div>
                      <div className="text-[10px] text-cyan-300">
                        สำรวจแล้ว {pct}% · Bonus +{Math.round(pct * 0.2)}% ATK
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onExploreRegion(reg.id)}
                      className="px-2.5 py-1.5 rounded bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-[10px] shrink-0 cursor-pointer"
                    >
                      สำรวจ (EXPLORE)
                    </button>
                  </div>
                  <div className="w-full h-1.5 bg-slate-900 rounded overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-400 to-amber-400 transition-all"
                      style={{width: `${pct}%`}}
                    />
                  </div>
                </div>
              );
            })}

            {progress.explorationDiscoveries.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <div className="text-[10px] font-bold uppercase text-amber-300">Recent Discoveries</div>
                {progress.explorationDiscoveries.slice(0, 5).map((d) => (
                  <div
                    key={d.id}
                    className="p-2 rounded bg-[#080C18] border border-slate-800 flex items-center justify-between text-[10px]"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-amber-300 mr-1">[{d.rarity}]</span>
                      <span className="text-white">{d.title}</span>
                      <span className="text-slate-400 block text-[9px]">{d.regionName}</span>
                    </div>
                    <span className="font-mono text-emerald-300 shrink-0">
                      +{d.rewardGold}G / +{d.rewardGems}◈
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {route === 'SETTINGS' && (
        <>
          <ScreenHeader
            title="SANCTUM SETTINGS"
            subtitle="Controls, Auto-Infinity & Voice Link"
            onBack={() => onNavigate('MAIN_HUB')}
          />
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
            <div className="p-3 rounded-lg bg-[#0C1328] border border-slate-800 flex items-center justify-between gap-2">
              <div>
                <div className="font-bold text-amber-300">Auto-Infinity Wave Mode</div>
                <div className="text-[10px] text-slate-400">Continue Wave 1 → ∞ continuously after boss defeat</div>
              </div>
              <button
                type="button"
                onClick={onToggleAutoInfinity}
                className={`px-3 py-1 rounded font-bold text-[10px] cursor-pointer ${
                  progress.autoInfinityEnabled ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {progress.autoInfinityEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="p-3 rounded-lg bg-[#0C1328] border border-slate-800 flex items-center justify-between gap-2">
              <div>
                <div className="font-bold text-emerald-300">Auto-Upgrade Push</div>
                <div className="text-[10px] text-slate-400">Automatically upgrade gear/skills/level every wave clear</div>
              </div>
              <button
                type="button"
                onClick={onToggleAutoUpgrade}
                className={`px-3 py-1 rounded font-bold text-[10px] cursor-pointer ${
                  progress.autoUpgradeEnabled ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {progress.autoUpgradeEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="p-3 rounded-lg bg-[#0C1328] border border-slate-800 flex items-center justify-between gap-2">
              <div>
                <div className="font-bold text-white">Auto-Run Corridor Sprint</div>
                <div className="text-[10px] text-slate-400">Default sprint mode when entering portal</div>
              </div>
              <button
                type="button"
                onClick={onToggleAutoRun}
                className={`px-3 py-1 rounded font-bold text-[10px] cursor-pointer ${
                  progress.autoRunDefault ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {progress.autoRunDefault ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="p-3 rounded-lg bg-[#0C1328] border border-slate-800 flex items-center justify-between gap-2">
              <div>
                <div className="font-bold text-cyan-200 flex items-center gap-1">
                  <Mic className="w-3.5 h-3.5" />
                  <span>Voice-Reactive Overdrive</span>
                </div>
                <div className="text-[10px] text-slate-400">
                  Hold a sustained pitch to charge Sonic Burst (+135% dmg)
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleMicReactive}
                className={`px-3 py-1 rounded font-bold text-[10px] cursor-pointer ${
                  progress.micReactiveEnabled ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {progress.micReactiveEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="p-3 rounded-lg bg-[#0C1328] border border-rose-500/30 flex items-center justify-between gap-2">
              <div>
                <div className="font-bold text-rose-300">Reset Pilot Save Data</div>
                <div className="text-[10px] text-slate-400">Restore starting Gold, Gems, and Level 1</div>
              </div>
              <button
                type="button"
                onClick={onResetProgress}
                className="px-3 py-1 rounded bg-rose-600 text-white font-bold text-[10px] cursor-pointer"
              >
                RESET
              </button>
            </div>
          </div>
        </>
      )}

      {route === 'RESULTS' && lastSummary && (
        <>
          <ScreenHeader
            title={lastSummary.victory ? 'VICTORY · STAGE CLEAR' : 'DEFEATED'}
            subtitle={`${lastSummary.regionName} · ${lastSummary.mode}`}
            onBack={() => onNavigate('MAIN_HUB')}
          />
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            <div
              className={`p-3 rounded-xl border text-center space-y-1 ${
                lastSummary.victory
                  ? 'border-amber-400 bg-gradient-to-b from-amber-500/20 to-[#0C1328]'
                  : 'border-rose-500 bg-gradient-to-b from-rose-500/20 to-[#0C1328]'
              }`}
            >
              <div className="flex justify-center">
                {lastSummary.victory ? (
                  <Trophy className="w-9 h-9 text-amber-300" />
                ) : (
                  <Shield className="w-9 h-9 text-rose-400" />
                )}
              </div>
              <div className="text-base font-black text-white">
                {lastSummary.victory ? `FINISH #${lastSummary.rankPlacement} PLACE!` : 'GUARDIAN DOWN'}
              </div>
              <div className="text-[11px] text-slate-300 font-mono">
                Time {lastSummary.elapsedSec.toFixed(1)}s · Style {lastSummary.styleScore}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="p-2 rounded bg-[#0C1328] border border-slate-800">
                <div className="text-slate-400">Max Combo</div>
                <div className="font-bold text-amber-300">{lastSummary.maxCombo} Hits</div>
              </div>
              <div className="p-2 rounded bg-[#0C1328] border border-slate-800">
                <div className="text-slate-400">? Skill Boxes</div>
                <div className="font-bold text-cyan-300">{lastSummary.skillBoxesCollected} Collected</div>
              </div>
              <div className="p-2 rounded bg-[#0C1328] border border-slate-800">
                <div className="text-slate-400">Dodges</div>
                <div className="font-bold text-emerald-300">{lastSummary.shockwavesDodged}</div>
              </div>
              <div className="p-2 rounded bg-[#0C1328] border border-slate-800">
                <div className="text-slate-400">Rewards</div>
                <div className="font-bold text-amber-300">
                  +{lastSummary.rewardGold}G / +{lastSummary.rewardGems}◈
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={progress.lastRewardClaimed}
              onClick={onClaimRunRewards}
              className={`w-full py-2.5 rounded-lg font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer ${
                progress.lastRewardClaimed
                  ? 'bg-emerald-950 border border-emerald-500/40 text-emerald-300'
                  : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{progress.lastRewardClaimed ? 'REWARDS CLAIMED!' : 'CLAIM GOLD, GEMS & XP'}</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onStartRun()}
                className="py-2 rounded bg-cyan-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>PLAY AGAIN</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('MAIN_HUB')}
                className="py-2 rounded border border-slate-700 bg-slate-900 text-slate-200 font-bold text-xs cursor-pointer"
              >
                ARCANE HUB
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
