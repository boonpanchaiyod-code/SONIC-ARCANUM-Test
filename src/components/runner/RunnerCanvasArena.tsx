import React, {useEffect, useRef} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FastForward,
  Infinity as InfinityIcon,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import {SKILL_RARITIES} from '../../game/catalog';
import {
  cashOutInfinityRun,
  skipCountdown,
  steerLane,
  stepRun,
  toggleAutoInfinity,
  toggleAutoRun,
  togglePause,
  triggerAttack,
  triggerDash,
  triggerJump,
  triggerSkill,
  useItem,
} from '../../game/runnerEngine';
import {PlayerProgress, RunSimulationState, VoiceLinkSnapshot} from '../../game/types';

interface RunnerCanvasArenaProps {
  runState: RunSimulationState;
  progress: PlayerProgress;
  voiceLink: VoiceLinkSnapshot;
  onUpdateRun: React.Dispatch<React.SetStateAction<RunSimulationState | null>>;
  onFinishRun: (finalState: RunSimulationState) => void;
  onExitToHub: () => void;
  onToggleMic: () => void;
}

const formatClock = (sec: number): string => {
  const whole = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(whole / 60)).padStart(2, '0');
  const ss = String(whole % 60).padStart(2, '0');
  return `${mm}:${ss}`;
};

export const RunnerCanvasArena: React.FC<RunnerCanvasArenaProps> = ({
  runState,
  progress,
  voiceLink,
  onUpdateRun,
  onFinishRun,
  onExitToHub,
  onToggleMic,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<RunSimulationState>(runState);
  const progressRef = useRef<PlayerProgress>(progress);
  const voiceRef = useRef<VoiceLinkSnapshot>(voiceLink);
  const finishCalledRef = useRef(false);
  const arenaImgRef = useRef<HTMLImageElement | null>(null);
  const bossImgRef = useRef<HTMLImageElement | null>(null);
  const heroImgRef = useRef<HTMLImageElement | null>(null);

  stateRef.current = runState;
  progressRef.current = progress;
  voiceRef.current = voiceLink;

  // Load stage artwork for Canvas drawing
  useEffect(() => {
    const load = (src: string, target: React.MutableRefObject<HTMLImageElement | null>) => {
      const img = new Image();
      img.src = src;
      img.onload = () => {
        target.current = img;
      };
    };
    load(runState.region.arenaArtUrl, arenaImgRef);
    load(runState.region.bossArtUrl, bossImgRef);
    load(runState.hero.portraitUrl, heroImgRef);
  }, [runState.region.arenaArtUrl, runState.region.bossArtUrl, runState.hero.portraitUrl]);

  // Reset finish guard when a fresh run starts
  useEffect(() => {
    if (runState.phase !== 'VICTORY' && runState.phase !== 'DEFEAT') {
      finishCalledRef.current = false;
    }
  }, [runState.phase]);

  // Update body.dataset.state for testability & automation
  useEffect(() => {
    const prev = document.body.dataset.state;
    if (runState.phase === 'VICTORY' || runState.phase === 'DEFEAT') {
      document.body.dataset.state = 'gameover';
    } else if (runState.paused) {
      document.body.dataset.state = 'paused';
    } else {
      document.body.dataset.state = 'playing';
    }
    return () => {
      if (prev) document.body.dataset.state = prev;
    };
  }, [runState.phase, runState.paused]);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toLowerCase();
      if (key === 'a' || e.key === 'ArrowLeft') {
        e.preventDefault();
        onUpdateRun((prev) => (prev ? steerLane(prev, -0.35) : prev));
      } else if (key === 'd' || e.key === 'ArrowRight') {
        e.preventDefault();
        onUpdateRun((prev) => (prev ? steerLane(prev, 0.35) : prev));
      } else if (key === ' ' || key === 'w' || e.key === 'ArrowUp') {
        e.preventDefault();
        onUpdateRun((prev) => (prev ? triggerJump(prev) : prev));
      } else if (e.key === 'Shift' || key === 'x') {
        e.preventDefault();
        onUpdateRun((prev) => (prev ? triggerDash(prev, progressRef.current) : prev));
      } else if (key === 'j' || e.key === 'Enter') {
        e.preventDefault();
        onUpdateRun((prev) => (prev ? triggerAttack(prev, progressRef.current) : prev));
      } else if (key === 'k') {
        e.preventDefault();
        onUpdateRun((prev) => (prev ? triggerSkill(prev, progressRef.current) : prev));
      } else if (key === 'e' || key === 'i') {
        e.preventDefault();
        onUpdateRun((prev) => (prev ? useItem(prev, progressRef.current) : prev));
      } else if (key === 'p' || e.key === 'Escape') {
        e.preventDefault();
        onUpdateRun((prev) => (prev ? togglePause(prev) : prev));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onUpdateRun]);

  // Decoupled 60fps simulation + Canvas2D loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let lastReactSync = 0;

    const drawFrame = (ctx: CanvasRenderingContext2D, w: number, h: number, s: RunSimulationState, nowMs: number) => {
      ctx.clearRect(0, 0, w, h);

      // 1. Backdrop artwork with subtle corridor zoom
      const arenaImg = arenaImgRef.current;
      if (arenaImg && arenaImg.complete && arenaImg.naturalWidth > 0) {
        const pulse = s.phase === 'CORRIDOR' ? ((s.elapsedSec * 0.08) % 1) * 14 : 8;
        const scale = Math.max((w + pulse) / arenaImg.width, (h * 0.62 + pulse) / arenaImg.height);
        const dw = arenaImg.width * scale;
        const dh = arenaImg.height * scale;
        ctx.globalAlpha = 0.72;
        ctx.drawImage(arenaImg, (w - dw) / 2, -10, dw, dh);
        ctx.globalAlpha = 1;
      }

      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, 'rgba(9, 12, 26, 0.42)');
      bgGrad.addColorStop(0.45, 'rgba(13, 18, 38, 0.72)');
      bgGrad.addColorStop(1, '#060812');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // 2. Perspective Stone Track / Boss Arena Floor
      const horizonY = h * 0.34;
      const trackTopHalf = w * 0.14;
      const trackBotHalf = w * 0.47;

      const floorGrad = ctx.createLinearGradient(0, horizonY, 0, h);
      floorGrad.addColorStop(0, '#1B1438');
      floorGrad.addColorStop(0.5, '#121933');
      floorGrad.addColorStop(1, '#090D1C');
      ctx.fillStyle = floorGrad;
      ctx.beginPath();
      ctx.moveTo(w / 2 - trackTopHalf, horizonY);
      ctx.lineTo(w / 2 + trackTopHalf, horizonY);
      ctx.lineTo(w / 2 + trackBotHalf, h);
      ctx.lineTo(w / 2 - trackBotHalf, h);
      ctx.closePath();
      ctx.fill();

      // Glowing Cyan / Violet Side Borders
      ctx.strokeStyle = s.phase === 'BOSS_ARENA' ? '#A855F7' : '#22D3EE';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(w / 2 - trackTopHalf, horizonY);
      ctx.lineTo(w / 2 - trackBotHalf, h);
      ctx.moveTo(w / 2 + trackTopHalf, horizonY);
      ctx.lineTo(w / 2 + trackBotHalf, h);
      ctx.stroke();

      // Scrolling horizontal rune ribs & lane dividers
      const scroll = s.phase === 'CORRIDOR' ? (s.distanceProgress * 18) % 1 : (s.elapsedSec * 0.6) % 1;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 9; i++) {
        const t = Math.pow((i + scroll) / 9, 1.5);
        const y = horizonY + t * (h - horizonY);
        const halfW = trackTopHalf + t * (trackBotHalf - trackTopHalf);
        ctx.beginPath();
        ctx.moveTo(w / 2 - halfW, y);
        ctx.lineTo(w / 2 + halfW, y);
        ctx.stroke();
      }
      for (const frac of [-0.33, 0.33]) {
        ctx.beginPath();
        ctx.moveTo(w / 2 + trackTopHalf * frac, horizonY);
        ctx.lineTo(w / 2 + trackBotHalf * frac, h);
        ctx.stroke();
      }

      // Project helper (lane [-1..1], depth [0 near horizon .. 1 near player])
      const project = (lane: number, depth: number) => {
        const y = horizonY + depth * (h * 0.80 - horizonY);
        const halfW = trackTopHalf + depth * (trackBotHalf - trackTopHalf);
        const x = w / 2 + lane * halfW * 0.62;
        return {x, y, scale: 0.38 + depth * 0.72};
      };

      // 3. Corridor Obstacles & Mystery '?' Skill Boxes
      if (s.phase === 'CORRIDOR') {
        s.obstacles.forEach((obs) => {
          if (!obs.active) return;
          const rel = obs.xNorm - s.distanceProgress;
          if (rel < -0.04 || rel > 0.36) return;
          const depth = Math.max(0.05, Math.min(0.95, 1 - rel / 0.36));
          const p = project(obs.lane, depth);
          const size = 28 * p.scale;

          ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
          ctx.beginPath();
          ctx.ellipse(p.x, p.y + 4, size * 1.15, size * 0.42, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#E11D48';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - size * 1.4);
          ctx.lineTo(p.x - size * 0.75, p.y);
          ctx.lineTo(p.x + size * 0.75, p.y);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#FDA4AF';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });

        s.skillBoxes.forEach((box) => {
          if (!box.active) return;
          const rel = box.xNorm - s.distanceProgress;
          if (rel < -0.04 || rel > 0.38) return;
          const depth = Math.max(0.06, Math.min(0.95, 1 - rel / 0.38));
          const p = project(box.lane, depth);
          const hover = Math.sin(nowMs * 0.008 + box.id) * 6;
          const sz = 26 * p.scale;

          ctx.fillStyle = 'rgba(34, 211, 238, 0.26)';
          ctx.beginPath();
          ctx.arc(p.x, p.y - sz + hover, sz * 1.1, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#0EA5E9';
          ctx.fillRect(p.x - sz * 0.68, p.y - sz * 1.65 + hover, sz * 1.36, sz * 1.36);
          ctx.strokeStyle = '#FBBF24';
          ctx.lineWidth = 2;
          ctx.strokeRect(p.x - sz * 0.68, p.y - sz * 1.65 + hover, sz * 1.36, sz * 1.36);

          ctx.fillStyle = '#FEF08A';
          ctx.font = `bold ${Math.round(18 * p.scale)}px ui-monospace, monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('?', p.x, p.y - sz * 0.96 + hover);
        });
      }

      // 4. Boss Entity & Telegraphs in BOSS_ARENA
      if (s.phase === 'BOSS_ARENA') {
        const bossX = w / 2;
        const bossY = h * 0.36 + Math.sin(nowMs * 0.004) * 4;
        const bossR = 64;

        // Windup danger zone
        if (s.bossPhase === 'WINDUP_SLAM') {
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(w / 2, h * 0.72, w * 0.4, 34, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (s.bossPhase === 'ACTIVE_SLAM') {
          ctx.fillStyle = 'rgba(244, 63, 94, 0.34)';
          ctx.beginPath();
          ctx.ellipse(w / 2, h * 0.72, w * 0.44, 42, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Boss aura
        const bossAura = ctx.createRadialGradient(bossX, bossY, 10, bossX, bossY, bossR * 1.65);
        bossAura.addColorStop(
          0,
          s.bossFrozenSec > 0 ? 'rgba(56, 189, 248, 0.55)' : 'rgba(168, 85, 247, 0.55)'
        );
        bossAura.addColorStop(1, 'rgba(168, 85, 247, 0)');
        ctx.fillStyle = bossAura;
        ctx.beginPath();
        ctx.arc(bossX, bossY, bossR * 1.65, 0, Math.PI * 2);
        ctx.fill();

        // Boss portrait badge or sculpted silhouette
        ctx.save();
        ctx.beginPath();
        ctx.arc(bossX, bossY, bossR, 0, Math.PI * 2);
        ctx.clip();
        if (bossImgRef.current && bossImgRef.current.complete) {
          ctx.drawImage(bossImgRef.current, bossX - bossR, bossY - bossR, bossR * 2, bossR * 2);
        } else {
          ctx.fillStyle = '#4C1D95';
          ctx.fillRect(bossX - bossR, bossY - bossR, bossR * 2, bossR * 2);
        }
        ctx.restore();

        ctx.strokeStyle = s.bossFrozenSec > 0 ? '#38BDF8' : '#C084FC';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(bossX, bossY, bossR + 2, 0, Math.PI * 2);
        ctx.stroke();

        // Cryo Frozen Crystal Cage Overlay
        if (s.bossFrozenSec > 0) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
          ctx.beginPath();
          ctx.moveTo(bossX, bossY - bossR - 18);
          ctx.lineTo(bossX + bossR + 14, bossY);
          ctx.lineTo(bossX, bossY + bossR + 14);
          ctx.lineTo(bossX - bossR - 14, bossY);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#BAE6FD';
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        // Boss Void Orb projectile
        if (s.bossOrbActive) {
          const orbDepth = Math.max(0.1, Math.min(0.92, 1 - s.bossOrbX));
          const orbPt = project(0, orbDepth);
          ctx.fillStyle = '#A855F7';
          ctx.beginPath();
          ctx.arc(orbPt.x, orbPt.y - 22, 18 * orbPt.scale, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#F5D0FE';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
      }

      // 5. Rival Guardians (Party Sprinters ahead/beside player)
      s.partyRanks.forEach((member) => {
        if (member.heroId === s.hero.id) return;
        const idx = member.rank;
        const rivalLane = ((idx % 3) - 1) * 0.65;
        const depthOffset = 0.42 + (member.progress - (s.partyRanks.find((r) => r.heroId === s.hero.id)?.progress ?? 0)) * 0.8;
        const clampedDepth = Math.max(0.18, Math.min(0.68, depthOffset));
        const rp = project(rivalLane, clampedDepth);
        ctx.fillStyle = member.accentHex;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y - 16, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#E2E8F0';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(member.name, rp.x, rp.y - 32);
      });

      // 6. Player Hero Avatar (Interactive Lane + Jump + Dash + Shield + Sword Slash Arc)
      const playerProj = project(s.playerLane, 0.86);
      const jumpPx = s.playerJumpY * 86;
      const heroX = playerProj.x;
      const heroY = playerProj.y - jumpPx - 24;

      // Ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.beginPath();
      ctx.ellipse(playerProj.x, playerProj.y + 6, Math.max(14, 28 - s.playerJumpY * 14), 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Dash trail
      if (s.dashTimerSec > 0 || s.overdriveTimerSec > 0) {
        ctx.fillStyle = s.overdriveTimerSec > 0 ? 'rgba(251, 191, 36, 0.35)' : 'rgba(56, 189, 248, 0.35)';
        ctx.beginPath();
        ctx.arc(heroX, heroY + 12, 34, 0, Math.PI * 2);
        ctx.fill();
      }

      // Shield bubble
      if (s.shieldTimerSec > 0) {
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(heroX, heroY, 32, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Hero circular emblem + armor cape
      ctx.save();
      ctx.beginPath();
      ctx.arc(heroX, heroY, 24, 0, Math.PI * 2);
      ctx.clip();
      if (heroImgRef.current && heroImgRef.current.complete) {
        ctx.drawImage(heroImgRef.current, heroX - 24, heroY - 24, 48, 48);
      } else {
        ctx.fillStyle = s.hero.accentHex;
        ctx.fillRect(heroX - 24, heroY - 24, 48, 48);
      }
      ctx.restore();
      ctx.strokeStyle = s.hero.accentHex;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(heroX, heroY, 25, 0, Math.PI * 2);
      ctx.stroke();

      // Slash FX Arc
      if (s.slashFxTimerSec > 0) {
        ctx.strokeStyle = s.activeSkillRarity === 'S' ? '#FBBF24' : '#22D3EE';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(heroX, heroY - 26, 54, -Math.PI * 0.85, -Math.PI * 0.15);
        ctx.stroke();
      }

      // 7. Floating Damage / Heal Numbers
      s.floatingNumbers.forEach((fn) => {
        ctx.font = fn.isCrit ? '900 18px sans-serif' : '700 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = fn.text.startsWith('+')
          ? '#34D399'
          : fn.text.includes('FROZEN')
          ? '#38BDF8'
          : fn.isCrit
          ? '#FBBF24'
          : '#F8FAFC';
        ctx.fillText(fn.text, fn.xNorm * w, fn.yNorm * h);
      });
    };

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      let next = stepRun(stateRef.current, dt, progressRef.current, voiceRef.current);
      if (next !== stateRef.current) {
        stateRef.current = next;
      }

      if (
        (next.phase === 'VICTORY' || next.phase === 'DEFEAT') &&
        !finishCalledRef.current
      ) {
        finishCalledRef.current = true;
        onUpdateRun(next);
        onFinishRun(next);
      } else if (now - lastReactSync > 60) {
        lastReactSync = now;
        onUpdateRun(next);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          drawFrame(ctx, canvas.width, canvas.height, stateRef.current, now);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [onFinishRun, onUpdateRun]);

  const hpPct = Math.max(0, Math.min(100, (runState.playerHp / Math.max(1, runState.playerMaxHp)) * 100));
  const bossPct = Math.max(0, Math.min(100, (runState.bossHp / Math.max(1, runState.bossMaxHp)) * 100));
  const raritySpec = SKILL_RARITIES[runState.activeSkillRarity];

  return (
    <div className="relative w-full h-full bg-[#060812] select-none overflow-hidden flex flex-col">
      {/* Upper Interactive Viewport (Canvas + Floating HUD) */}
      <div className="relative flex-1 min-h-0 w-full overflow-hidden">
        {/* Canvas Layer (no backdrop-blur over canvas) */}
        <canvas
          ref={canvasRef}
          width={420}
          height={600}
          className="w-full h-full block object-cover"
        />

        {/* Top HUD Overlay */}
        <div className="absolute top-0 inset-x-0 p-2 flex items-start justify-between gap-1.5 pointer-events-none">
          {/* Left: REC + Timer + Party Rank Strip */}
          <div className="flex flex-col gap-1 w-[86px] shrink-0">
            <div className="flex items-center gap-1 bg-[#090D1C]/90 border border-slate-700/80 rounded px-1.5 py-0.5 text-[10px] font-mono">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
              <span className="text-rose-400 font-bold">REC</span>
              <span className="text-slate-100 font-semibold">{formatClock(runState.elapsedSec)}</span>
            </div>

            <div className="bg-[#090D1C]/88 border border-slate-700/70 rounded p-1 space-y-0.5">
              {runState.partyRanks.slice(0, 4).map((member) => {
                const isSelf = member.heroId === runState.hero.id;
                return (
                  <div
                    key={member.heroId}
                    className={`flex items-center justify-between gap-1 text-[9px] px-1 py-0.5 rounded ${
                      isSelf ? 'bg-amber-400/20 text-amber-200 font-bold' : 'text-slate-300'
                    }`}
                  >
                    <span className="shrink-0">
                      {member.rank}
                      {member.rank === 1 ? 'st' : member.rank === 2 ? 'nd' : member.rank === 3 ? 'rd' : 'th'}
                    </span>
                    <span className="truncate">{member.name}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Center: Phase / Boss HP Bar + Log */}
          <div className="flex-1 min-w-0 flex flex-col items-center gap-1">
            {runState.phase === 'BOSS_ARENA' ? (
              <div className="w-full bg-[#090D1C]/92 border border-purple-500/60 rounded px-2 py-1">
                <div className="flex items-center justify-between gap-1 text-[9px] font-bold text-purple-200 mb-0.5">
                  <span className="truncate">
                    {runState.autoInfinity ? `∞ W${runState.infinityWave} · ` : ''}
                    {runState.region.bossTitle}
                  </span>
                  <span className="font-mono shrink-0">{runState.bossHp}</span>
                </div>
                <div className="w-full h-1.5 bg-slate-900 rounded overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-purple-600 to-fuchsia-400 transition-all duration-100"
                    style={{width: `${bossPct}%`}}
                  />
                </div>
              </div>
            ) : (
              <div className="w-full bg-[#090D1C]/92 border border-cyan-500/50 rounded px-2 py-1">
                <div className="flex items-center justify-between gap-1 text-[9px] font-bold text-cyan-200 mb-0.5">
                  <span className="truncate">
                    {runState.autoInfinity ? `∞ W${runState.infinityWave} · ` : ''}
                    {runState.region.name}
                  </span>
                  <span className="font-mono shrink-0">
                    {Math.round((runState.distanceProgress / runState.region.corridorTarget) * 100)}%
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-900 rounded overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 to-amber-400"
                    style={{
                      width: `${Math.min(
                        100,
                        (runState.distanceProgress / runState.region.corridorTarget) * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            <div className="text-[9px] text-center font-medium text-amber-200 bg-[#090D1C]/88 border border-slate-700/70 rounded px-1.5 py-0.5 truncate max-w-full">
              {runState.combatLog}
            </div>

            {runState.comboCount >= 2 && (
              <div className="text-[11px] font-black tracking-wider text-amber-300 drop-shadow">
                {runState.comboCount} COMBO!
              </div>
            )}
          </div>

          {/* Right: Circular Radar Minimap + Pause button */}
          <div className="flex flex-col items-end gap-1 pointer-events-auto shrink-0">
            <div className="w-10 h-10 rounded-full border-2 border-cyan-400/70 bg-[#090D1C]/90 relative flex items-center justify-center">
              <div className="w-6 h-6 rounded-full border border-cyan-500/30" />
              <div
                className="w-2 h-2 rounded-full bg-amber-400 absolute"
                style={{
                  left: `${50 + runState.playerLane * 24}%`,
                  top: `${74 - Math.min(1, runState.distanceProgress) * 44}%`,
                  transform: 'translate(-50%, -50%)',
                }}
              />
              <div
                className="w-1.5 h-1.5 rounded-full bg-purple-400 absolute"
                style={{left: '50%', top: '20%', transform: 'translate(-50%, -50%)'}}
              />
            </div>

            <button
              type="button"
              onClick={() => onUpdateRun((prev) => (prev ? togglePause(prev) : prev))}
              aria-label="Pause Game"
              className="w-7 h-7 rounded bg-[#090D1C]/90 border border-slate-700 text-slate-200 flex items-center justify-center hover:border-amber-400 cursor-pointer"
            >
              {runState.paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Mystery '?' Skill Reveal Toast (below rank strip cleanly) */}
        {runState.skillRevealTimerSec > 0 && (
          <div className="absolute top-[118px] left-1/2 -translate-x-1/2 pointer-events-none bg-[#090D1C]/95 border border-amber-400 rounded-lg px-2.5 py-1 text-center shadow-lg max-w-[240px]">
            <div className="text-[9px] font-bold uppercase text-cyan-300">ได้รับสกิล! (Mystery Box)</div>
            <div className="text-[11px] font-extrabold text-white flex items-center gap-1 justify-center">
              <span
                className="px-1 py-0.5 rounded text-[9px] text-slate-950 font-black"
                style={{backgroundColor: raritySpec.colorHex}}
              >
                {runState.activeSkillRarity}
              </span>
              <span className="truncate">{runState.activeSkillName}</span>
            </div>
          </div>
        )}

        {/* READY? 3..2..1 Countdown Gate with SKIP >> */}
        {runState.readyCountdownSec > 0 && !runState.paused && (
          <div className="absolute inset-0 bg-[#050814]/70 flex flex-col items-center justify-center gap-3 z-20">
            <div className="text-xs font-bold uppercase tracking-[0.25em] text-cyan-300">
              {runState.region.name} · {runState.mode}
            </div>
            <div className="text-5xl font-black text-amber-400 drop-shadow">
              {runState.readyCountdownSec > 1.2
                ? 'READY?'
                : Math.max(1, Math.ceil(runState.readyCountdownSec * 2))}
            </div>
            <button
              type="button"
              onClick={() => onUpdateRun((prev) => (prev ? skipCountdown(prev) : prev))}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded bg-amber-400 text-slate-950 text-xs font-bold hover:bg-amber-300 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5" />
              <span>SKIP &gt;&gt;</span>
            </button>
          </div>
        )}

        {/* Pause Modal */}
        {runState.paused && (
          <div className="absolute inset-0 bg-[#050814]/85 flex flex-col items-center justify-center gap-3 p-6 z-30">
            <div className="text-lg font-extrabold text-amber-300 tracking-wide">PAUSED</div>
            <div className="text-xs text-slate-300 text-center">
              {runState.hero.name} · HP {runState.playerHp}/{runState.playerMaxHp} · Wave {runState.infinityWave}
            </div>
            <div className="flex flex-col w-48 gap-2 mt-2">
              <button
                type="button"
                onClick={() => onUpdateRun((prev) => (prev ? togglePause(prev) : prev))}
                className="py-2 rounded bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                RESUME RUN
              </button>
              {runState.autoInfinity && (
                <button
                  type="button"
                  onClick={() => {
                    const finished = cashOutInfinityRun({...runState, paused: false});
                    onUpdateRun(finished);
                    onFinishRun(finished);
                  }}
                  className="py-2 rounded bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  CASH OUT WAVE {runState.infinityWave}
                </button>
              )}
              <button
                type="button"
                onClick={onExitToHub}
                className="py-2 rounded border border-slate-600 bg-slate-900 text-slate-200 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>EXIT TO HUB</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Controls + Player HP + Voice Link Strip (Always visible, shrink-0) */}
      <div className="shrink-0 bg-[#070B18] border-t border-slate-800 px-2 pt-1.5 pb-2 space-y-1.5 z-10">
        {/* Player HP + Auto-Run + Infinity Push + Voice Link */}
        <div className="flex items-center justify-between gap-1 text-[10px]">
          <div className="flex-1 min-w-0">
            <div className="flex justify-between font-mono text-slate-200 mb-0.5">
              <span className="font-bold text-cyan-300 truncate">{runState.hero.name}</span>
              <span className="shrink-0">
                {runState.playerHp}/{runState.playerMaxHp}
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-900 rounded overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-100"
                style={{width: `${hpPct}%`}}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => onUpdateRun((prev) => (prev ? toggleAutoInfinity(prev) : prev))}
            className={`inline-flex items-center gap-0.5 px-1.5 py-1 rounded text-[9px] font-bold border shrink-0 cursor-pointer ${
              runState.autoInfinity
                ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            <InfinityIcon className="w-3 h-3" />
            <span>{runState.autoInfinity ? 'PUSH' : 'INF'}</span>
          </button>

          <button
            type="button"
            onClick={() => onUpdateRun((prev) => (prev ? toggleAutoRun(prev) : prev))}
            className={`px-1.5 py-1 rounded text-[9px] font-bold border shrink-0 cursor-pointer ${
              runState.autoRun
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            AUTO
          </button>

          <button
            type="button"
            onClick={onToggleMic}
            title="Toggle Live Voice Pitch Link"
            className={`inline-flex items-center gap-0.5 px-1.5 py-1 rounded text-[9px] font-bold border shrink-0 cursor-pointer ${
              voiceLink.isMicActive
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            <Mic className="w-3 h-3" />
            <span>{voiceLink.isMicActive ? voiceLink.measuredNoteLabel : 'MIC'}</span>
          </button>
        </div>

        {/* Arcade Action Cluster */}
        <div className="flex items-center justify-between gap-1">
          {/* Left/Right Steer */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onUpdateRun((prev) => (prev ? steerLane(prev, -0.35) : prev))}
              aria-label="Steer Left"
              className="w-8 h-9 rounded-lg bg-slate-900 border border-slate-700 hover:border-cyan-400 text-slate-100 flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateRun((prev) => (prev ? steerLane(prev, 0.35) : prev))}
              aria-label="Steer Right"
              className="w-8 h-9 rounded-lg bg-slate-900 border border-slate-700 hover:border-cyan-400 text-slate-100 flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Primary Combat & Evasion Buttons */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onUpdateRun((prev) => (prev ? triggerJump(prev) : prev))}
              className="px-2 h-9 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-[9px] flex flex-col items-center justify-center cursor-pointer"
            >
              <span>JUMP</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateRun((prev) => (prev ? triggerDash(prev, progress) : prev))}
              disabled={runState.dashCooldownSec > 0}
              className={`px-2 h-9 rounded-lg font-bold text-[9px] flex flex-col items-center justify-center cursor-pointer ${
                runState.dashCooldownSec > 0
                  ? 'bg-slate-800 text-slate-500'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              }`}
            >
              <Zap className="w-3 h-3" />
              <span>{runState.dashCooldownSec > 0 ? runState.dashCooldownSec.toFixed(1) : 'DASH'}</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateRun((prev) => (prev ? triggerAttack(prev, progress) : prev))}
              className="px-2.5 h-9 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-[9px] flex flex-col items-center justify-center cursor-pointer"
            >
              <Swords className="w-3 h-3" />
              <span>ATK</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateRun((prev) => (prev ? triggerSkill(prev, progress) : prev))}
              disabled={runState.skillCooldownSec > 0}
              className={`px-2 h-9 rounded-lg font-bold text-[9px] flex flex-col items-center justify-center cursor-pointer border ${
                runState.skillCooldownSec > 0
                  ? 'bg-slate-800 border-slate-700 text-slate-500'
                  : 'bg-purple-600 hover:bg-purple-500 border-amber-300/70 text-white'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>
                {runState.skillCooldownSec > 0
                  ? runState.skillCooldownSec.toFixed(1)
                  : `[${runState.activeSkillRarity}] SKILL`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateRun((prev) => (prev ? useItem(prev, progress) : prev))}
              disabled={runState.potionsRemaining <= 0}
              className="px-2 h-9 rounded-lg bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold text-[9px] flex flex-col items-center justify-center cursor-pointer"
            >
              <Shield className="w-3 h-3" />
              <span>{runState.potionsRemaining}x</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
