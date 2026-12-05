import React from 'react';
import {Bell, CheckCircle2, Crown, Gift, Music2, Compass, ArrowUpCircle, X} from 'lucide-react';
import {ArcanumNotification, NotificationTier} from '../game/types';

interface WeSingNotificationCenterProps {
  activeToast: ArcanumNotification | null;
  notifications: ArcanumNotification[];
  drawerOpen: boolean;
  onDismissToast: () => void;
  onToggleDrawer: () => void;
  onClaimNotification: (id: string) => void;
  onClearAll: () => void;
}

const TIER_STYLES: Record<
  NotificationTier,
  {border: string; bg: string; badgeBg: string; label: string}
> = {
  VIP_BROADCAST: {
    border: 'border-amber-400/70',
    bg: 'bg-gradient-to-r from-[#281506]/95 via-[#17122B]/95 to-[#0D1A36]/95',
    badgeBg: 'bg-amber-400 text-slate-950',
    label: 'VIP BROADCAST',
  },
  SING_RANK: {
    border: 'border-fuchsia-400/70',
    bg: 'bg-gradient-to-r from-[#2D0F38]/95 via-[#1A1230]/95 to-[#0B1C34]/95',
    badgeBg: 'bg-fuchsia-400 text-slate-950',
    label: 'STARMARKER GRADE',
  },
  DISCOVERY: {
    border: 'border-cyan-400/70',
    bg: 'bg-gradient-to-r from-[#072638]/95 via-[#0E1832]/95 to-[#181432]/95',
    badgeBg: 'bg-cyan-400 text-slate-950',
    label: 'EXPLORE FIND',
  },
  UPGRADE: {
    border: 'border-emerald-400/70',
    bg: 'bg-gradient-to-r from-[#07291E]/95 via-[#0D192B]/95 to-[#161533]/95',
    badgeBg: 'bg-emerald-400 text-slate-950',
    label: 'AUTO UPGRADE',
  },
  GIFT: {
    border: 'border-rose-400/70',
    bg: 'bg-gradient-to-r from-[#310D1F]/95 via-[#1C122D]/95 to-[#101834]/95',
    badgeBg: 'bg-rose-400 text-slate-950',
    label: 'GIFT REWARD',
  },
};

function renderTierIcon(tier: NotificationTier) {
  switch (tier) {
    case 'VIP_BROADCAST':
      return <Crown className="w-4 h-4 text-amber-300" />;
    case 'SING_RANK':
      return <Music2 className="w-4 h-4 text-fuchsia-300" />;
    case 'DISCOVERY':
      return <Compass className="w-4 h-4 text-cyan-300" />;
    case 'UPGRADE':
      return <ArrowUpCircle className="w-4 h-4 text-emerald-300" />;
    case 'GIFT':
      return <Gift className="w-4 h-4 text-rose-300" />;
  }
}

export const WeSingNotificationCenter: React.FC<WeSingNotificationCenterProps> = ({
  activeToast,
  notifications,
  drawerOpen,
  onDismissToast,
  onToggleDrawer,
  onClaimNotification,
  onClearAll,
}) => {
  const unreadCount = notifications.filter((n) => !n.read || (n.rewardGold && !n.claimed)).length;

  return (
    <>
      {/* WeSing / StarMaker Floating Live Broadcast Toast */}
      {activeToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-16 left-1/2 -translate-x-1/2 sm:left-auto sm:right-4 sm:translate-x-0 z-40 w-[min(94vw,430px)] rounded-xl border ${
            TIER_STYLES[activeToast.tier].border
          } ${TIER_STYLES[activeToast.tier].bg} shadow-[0_12px_36px_rgba(0,0,0,0.65)] px-3.5 py-2.5 flex items-center gap-3`}
        >
          <div className="w-9 h-9 rounded-full bg-slate-900/90 border border-white/20 flex items-center justify-center shrink-0 overflow-hidden">
            {activeToast.senderAvatar ? (
              <img
                src={activeToast.senderAvatar}
                alt={activeToast.senderName}
                className="w-full h-full object-cover"
              />
            ) : (
              renderTierIcon(activeToast.tier)
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 text-[10px]">
              <span
                className={`px-1.5 py-0.5 rounded font-black tracking-wide ${
                  TIER_STYLES[activeToast.tier].badgeBg
                }`}
              >
                {activeToast.badgeText}
              </span>
              <span className="text-slate-300 font-semibold truncate">{activeToast.senderName}</span>
            </div>
            <div className="text-xs font-bold text-white truncate mt-0.5">{activeToast.title}</div>
            <div className="text-[11px] text-slate-300 truncate">{activeToast.message}</div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {(activeToast.rewardGold || activeToast.rewardGems) && !activeToast.claimed && (
              <button
                type="button"
                onClick={() => onClaimNotification(activeToast.id)}
                className="px-2.5 py-1 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[10px] cursor-pointer"
              >
                รับรางวัล
              </button>
            )}
            <button
              type="button"
              onClick={onDismissToast}
              aria-label="ปิดการแจ้งเตือน"
              className="w-7 h-7 rounded-md bg-white/5 hover:bg-white/15 text-slate-300 flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Floating StarMaker Inbox Toggle Button (Bottom-Right) */}
      <button
        type="button"
        onClick={onToggleDrawer}
        aria-label="เปิดกล่องแจ้งเตือน WeSing StarMaker"
        className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-amber-400/50 bg-[#0D1326]/95 hover:border-amber-300 text-slate-100 shadow-xl cursor-pointer"
      >
        <Bell className="w-4 h-4 text-amber-300" />
        <span className="text-xs font-bold">ประกาศ &amp; รางวัล</span>
        {unreadCount > 0 && (
          <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[10px] font-black font-mono">
            {unreadCount}
          </span>
        )}
      </button>

      {/* Slide-Over Inbox Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60">
          <div className="w-full max-w-md h-full bg-[#090E1D] border-l border-slate-800 flex flex-col">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold text-amber-300 flex items-center gap-2">
                  <Crown className="w-4 h-4" />
                  <span>WeSing × StarMaker Notification Feed</span>
                </h2>
                <p className="text-[11px] text-slate-400">
                  แจ้งเตือนการสำรวจ อัปเกรด Wave ∞ และผลร้องเพลงโน้ตเทป
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleDrawer}
                aria-label="ปิดหน้าต่างแจ้งเตือน"
                className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 flex items-center justify-center hover:border-amber-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {notifications.length === 0 ? (
                <div className="text-center py-12 text-xs text-slate-400">
                  ยังไม่มีการแจ้งเตือนใหม่ — ลองสำรวจพื้นที่ กด Auto-Upgrade หรือร้องเพลงในแท็บเทปโน้ตได้เลยครับ
                </div>
              ) : (
                notifications.map((item) => {
                  const style = TIER_STYLES[item.tier];
                  return (
                    <div
                      key={item.id}
                      className={`p-3 rounded-xl border ${style.border} ${style.bg} space-y-1.5`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <div className="flex items-center gap-1.5">
                          <span className={`px-1.5 py-0.5 rounded font-black ${style.badgeBg}`}>
                            {item.badgeText}
                          </span>
                          <span className="text-slate-200 font-semibold">{item.senderName}</span>
                        </div>
                        <span className="text-slate-400 font-mono">
                          {new Date(item.createdAtMs).toLocaleTimeString('th-TH', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </span>
                      </div>

                      <div className="text-xs font-bold text-white">{item.title}</div>
                      <div className="text-[11px] text-slate-300 leading-relaxed">{item.message}</div>

                      {(item.rewardGold || item.rewardGems) && (
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[11px] font-mono text-amber-300 font-bold">
                            {item.rewardGold ? `+${item.rewardGold}G ` : ''}
                            {item.rewardGems ? `+${item.rewardGems}◈` : ''}
                          </span>
                          <button
                            type="button"
                            disabled={item.claimed}
                            onClick={() => onClaimNotification(item.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[10px] font-bold cursor-pointer ${
                              item.claimed
                                ? 'bg-emerald-950 text-emerald-300'
                                : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                            }`}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{item.claimed ? 'รับแล้ว' : 'รับของรางวัล'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {notifications.length > 0 && (
              <div className="p-3 border-t border-slate-800 flex justify-end">
                <button
                  type="button"
                  onClick={onClearAll}
                  className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-xs text-slate-300 hover:text-white cursor-pointer"
                >
                  ล้างรายการทั้งหมด
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
