import React from 'react';
import { MonitoringMode } from '../../machines/Machine';
import type { PortastudioHardwareConfig } from '../../machines/MachineHardwareConfig';
import { TASCAM_244_HARDWARE_CONFIG } from '../../machines/tascam244/Tascam244Config';
import { LinearFader } from '../controls/LinearFader';
import { RotaryKnob } from '../controls/RotaryKnob';

interface MasterCuePanel244Props {
  monitoringMode: MonitoringMode;
  masterFader: number;
  auxReturnGain: number;
  auxLoopback: boolean;
  phonesLevel: number;
  hardwareConfig?: PortastudioHardwareConfig;
  onChangeMonitoringMode: (mode: MonitoringMode) => void;
  onChangeMasterFader: (value: number) => void;
  onChangeAuxReturnGain: (value: number) => void;
  onToggleAuxLoopback: (enabled: boolean) => void;
  onChangePhonesLevel: (value: number) => void;
}

const MONITOR_MODES: Array<{ value: MonitoringMode; label: string }> = [
  { value: 'remix', label: 'REMIX' },
  { value: 'aux', label: 'AUX' },
];

export const MasterCuePanel244: React.FC<MasterCuePanel244Props> = React.memo(({
  monitoringMode,
  masterFader,
  auxReturnGain,
  auxLoopback,
  phonesLevel,
  hardwareConfig = TASCAM_244_HARDWARE_CONFIG,
  onChangeMonitoringMode,
  onChangeMasterFader,
  onChangeAuxReturnGain,
  onToggleAuxLoopback,
  onChangePhonesLevel,
}) => {
  const isMonoAux = hardwareConfig.busesAndInserts.auxFormat === 'mono';
  const hasAccessJacks = hardwareConfig.controls.hasDirectAccessJacks;

  return (
    <div
      style={{ borderColor: 'var(--case-border)' }}
      className="machine-bridge rounded-[4px] border-[1.5px] px-2 py-0.5 flex flex-col gap-0.5"
    >
      <div className="grid grid-cols-1 md:grid-cols-[1fr_84px] gap-1 items-stretch">
        {/* Left: MONITOR + AUX RTN + PHONES */}
        <div className="case-panel px-2 py-1 flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-1.5">
              <span
                style={{ color: 'var(--case-ink-muted)' }}
                className="text-[8.5px] font-display font-bold tracking-wider"
              >
                BUS MASTER MON
              </span>
              <div className="case-well flex items-center gap-0.5 p-0.5">
                {MONITOR_MODES.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => onChangeMonitoringMode(m.value)}
                    style={
                      monitoringMode === m.value
                        ? {
                            backgroundColor: 'var(--case-accent)',
                            color: 'var(--case-accent-ink)',
                          }
                        : { color: 'var(--case-well-muted)' }
                    }
                    className="px-1.5 py-0.25 text-[9px] font-display font-bold rounded-[2px] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onToggleAuxLoopback(!auxLoopback)}
              className={`${
                auxLoopback ? 'case-drawn-btn-accent' : 'case-drawn-btn'
              } px-1.5 py-0.25 text-[8px] font-mono font-semibold cursor-pointer text-left`}
            >
              Loopback AUX → RTN: {auxLoopback ? 'ACTIVO' : 'DESCONECTADO'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <RotaryKnob
              label={isMonoAux ? 'AUX RCV' : 'AUX RTN'}
              value={auxReturnGain}
              min={0}
              max={1}
              defaultValue={0}
              step={0.02}
              capColor="dark"
              size="xs"
              darkPanel
              formatValue={(v) => `${Math.round(v * 100)}%`}
              onChange={onChangeAuxReturnGain}
            />
            <RotaryKnob
              label="PHONES"
              value={phonesLevel}
              min={0}
              max={1}
              defaultValue={0}
              step={0.02}
              capColor="silver"
              size="xs"
              darkPanel
              formatValue={(v) => `${Math.round(v * 100)}%`}
              onChange={onChangePhonesLevel}
            />
          </div>
        </div>

        {/* Right: Master Fader */}
        <div className="case-panel px-1 py-0.5 flex flex-col items-center justify-center">
          <LinearFader
            label="MASTER L/R"
            value={masterFader}
            defaultValue={0}
            variant="master"
            compact
            onChange={onChangeMasterFader}
          />
        </div>
      </div>

      {/* Physical Rear/Top Panel Connections Summary */}
      <div
        style={{
          borderColor: 'var(--case-border-muted)',
          color: 'var(--case-ink-muted)',
        }}
        className="pt-0.5 border-t flex flex-wrap items-center justify-between gap-1 text-[8.5px] font-mono leading-tight"
      >
        <span>CONEXIONES:</span>
        <span>MIC / LINE IN 1–4</span>
        <span>·</span>
        <span>{hasAccessJacks ? 'ACCESS SEND/RCV 1–4' : 'DOLBY B (2 ENC / 4 DEC)'}</span>
        <span>·</span>
        <span>{isMonoAux ? 'AUX OUT / RCV (MONO)' : 'AUX OUT / RTN L-R'}</span>
        <span>·</span>
        <span>TAPE OUT 1–4</span>
        <span>·</span>
        <span>LINE OUT L/R</span>
        {hardwareConfig.identity.machineId === 'tascam-244' && (
          <>
            <span>·</span>
            <span>PEDAL PUNCH</span>
          </>
        )}
      </div>
    </div>
  );
});
