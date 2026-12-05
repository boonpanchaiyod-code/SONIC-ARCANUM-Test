import React from 'react';
import {Mic, MicOff} from 'lucide-react';
import {SignalSourceMode} from '../audio/liveAudioEngine';
import {PWAInstallButton} from './PWAInstallButton';

export type WorkspaceTab =
  | 'runner'
  | 'vocal_heroes'
  | 'sing'
  | 'instrumental'
  | 'upload'
  | 'live'
  | 'matrix'
  | 'timeslice'
  | 'calibration';

interface TopTelemetryBarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  sourceMode: SignalSourceMode;
  onToggleMic: () => void;
  sampleRate: number;
  nyquistHz: number;
  a4Ref: number;
}

const TABS: {id: WorkspaceTab; label: string}[] = [
  {id: 'runner', label: 'SONIC RUNNER'},
  {id: 'vocal_heroes', label: 'Vocal Heroes'},
  {id: 'sing', label: 'เทปโน้ต'},
  {id: 'instrumental', label: 'Instrumental'},
  {id: 'upload', label: 'อัพโหลด WeSing'},
  {id: 'live', label: 'วิเคราะห์สด'},
  {id: 'matrix', label: 'เมทริกซ์ C–B'},
  {id: 'timeslice', label: 'แล็บไฟล์เสียง'},
  {id: 'calibration', label: 'Auto-Tune'},
];

export const TopTelemetryBar: React.FC<TopTelemetryBarProps> = ({
  activeTab,
  onSelectTab,
  sourceMode,
  onToggleMic,
  sampleRate,
  nyquistHz,
  a4Ref,
}) => {
  const isMicActive = sourceMode === 'microphone';

  return (
    <header className="border-b border-slate-800/90 bg-[#07090E]/95 backdrop-blur-sm sticky top-0 z-30">
      <div className="max-w-[1600px] mx-auto px-4 lg:px-6 h-14 flex items-center justify-between gap-4 sm:gap-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('runner');
          }}
          className="text-base font-semibold tracking-tight text-slate-100 whitespace-nowrap shrink-0 flex items-center gap-2.5"
        >
          <span className="inline-block w-2 h-2 bg-amber-400 rotate-45" aria-hidden="true" />
          <span>AURELIA 94K</span>
        </a>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav aria-label="Workspace sections" className="hidden md:flex items-center gap-3 xl:gap-4 overflow-x-auto">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`text-xs xl:text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${
                  isActive
                    ? 'text-amber-300 border-amber-400'
                    : 'text-slate-400 border-transparent hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: PWA Install + Single Primary Action + Compact Sample-Rate Context */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden 2xl:flex items-center gap-2 text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap">
            <span>{(sampleRate / 1000).toFixed(1)} kHz</span>
            <span aria-hidden="true">·</span>
            <span>Nyquist {(nyquistHz / 1000).toFixed(1)} kHz</span>
            <span aria-hidden="true">·</span>
            <span>A4={a4Ref} Hz</span>
          </div>

          <PWAInstallButton />

          <button
            type="button"
            onClick={onToggleMic}
            className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              isMicActive
                ? 'bg-rose-600 text-white hover:bg-rose-500'
                : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
            }`}
          >
            {isMicActive ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            <span>{isMicActive ? 'หยุดไมโครโฟน' : 'เปิดไมโครโฟน 2026'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
