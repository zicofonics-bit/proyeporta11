import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../app/App';
import { createIdleStageMeterTelemetry } from '../../dsp/metering/ChannelMeter';
import { AudioEngine } from '../../engine/AudioEngine';
import { param } from '../../machines/Machine';
import type { PortastudioHardwareConfig } from '../../machines/MachineHardwareConfig';
import {
  formatChronologicalMachineMenuLabel,
  listRegisteredMachines,
  registerMachineHardwareConfig,
  unregisterMachine,
} from '../../machines/MachineRegistry';
import { TASCAM_244_CAPABILITIES, TASCAM_244_HARDWARE_CONFIG } from '../../machines/tascam244/Tascam244Config';
import { TEAC_144_HARDWARE_CONFIG } from '../../machines/teac144/Teac144Config';
import { createInitialSessionForMachine } from '../../session/Session';
import { ChannelStrip244 } from '../../ui/mixer/ChannelStrip244';

const TEST_MODEL_1984 = 'test-future-1984';

afterEach(() => {
  unregisterMachine(TEST_MODEL_1984);
});

describe('CASE 1.0 — Inicio directo en CATE 144, selector Cambiar portaestudio y módulos PRE/EQ', () => {
  it('inicia directamente en CATE 144 — TEAC 144 (1979) sin pantalla de selección inicial', () => {
    const html = renderToStaticMarkup(React.createElement(App));

    expect(html).not.toContain('¿Qué portaestudio querés utilizar hoy?');
    expect(html).not.toContain('— Seleccioná un portaestudio —');

    expect(html).toContain('data-testid="active-session-machine-label"');
    expect(html).toContain('CATE 144 — TEAC 144 (1979)');
    expect(html).toContain('1⅞ ips');
    expect(html).toContain('BAXANDALL ±10dB');
    expect(html).toContain('DOLBY B');
    expect(html).toContain('TRIM 45');
    expect(html).toContain('OL +20');
    expect(html).toContain('Exportar Mixdown');
    expect(html).toContain('Cassettes y Sesiones');

    // Selector "Cambiar portaestudio" integrado dentro de la aplicación en orden cronológico
    expect(html).toContain('data-testid="machine-switcher-select"');
    expect(html).toContain('Cambiar portaestudio');
    const idx144 = html.indexOf('CATE 144 — TEAC 144 (1979)');
    const idx244 = html.indexOf('CATSAM 244 — TASCAM 244 (1982)');
    expect(idx144).toBeGreaterThan(-1);
    expect(idx244).toBeGreaterThan(idx144);
  });

  it('incorpora futuros portaestudios al menú Cambiar portaestudio manteniendo orden cronológico', () => {
    const futureConfig: PortastudioHardwareConfig = {
      ...TASCAM_244_HARDWARE_CONFIG,
      identity: {
        machineId: TEST_MODEL_1984,
        displayName: 'TASCAM 246 Portastudio',
        shortName: 'CATSAM 246',
        manufacturer: 'TASCAM',
        releaseYear: 1984,
        implementationStatus: 'full-dsp',
      },
      preamp: {
        ...TASCAM_244_HARDWARE_CONFIG.preamp,
        trimRangeDb: param(50, 'VERIFIED', 'Test 246'),
      },
      capabilities: {
        ...TASCAM_244_CAPABILITIES,
        machineId: TEST_MODEL_1984,
        displayName: 'TASCAM 246 Portastudio',
        releaseYear: 1984,
      },
    };
    registerMachineHardwareConfig(futureConfig);

    const machines = listRegisteredMachines().filter((m) => m.implementationStatus === 'full-dsp');
    expect(machines.map((m) => formatChronologicalMachineMenuLabel(m))).toEqual([
      'CATE 144 — TEAC 144 (1979)',
      'CATSAM 244 — TASCAM 244 (1982)',
      'CATSAM 246 — TASCAM 246 (1984)',
    ]);

    const html = renderToStaticMarkup(React.createElement(App));
    const idx144 = html.indexOf('CATE 144 — TEAC 144 (1979)');
    const idx244 = html.indexOf('CATSAM 244 — TASCAM 244 (1982)');
    const idx246 = html.indexOf('CATSAM 246 — TASCAM 246 (1984)');
    expect(idx144).toBeGreaterThan(-1);
    expect(idx144).toBeLessThan(idx244);
    expect(idx244).toBeLessThan(idx246);
  });

  it('no solicita getUserMedia ni conecta audio externo automáticamente al iniciar en CATE 144 o cambiar a CATSAM 244', () => {
    const getUserMedia = vi.fn();
    const enumerateDevices = vi.fn().mockResolvedValue([]);

    const engine = new AudioEngine(undefined, {
      machineId: 'teac-144',
      mediaDevices: {
        enumerateDevices,
        getUserMedia,
      },
    });

    expect(engine.getSnapshot().hardwareConfig.identity.machineId).toBe('teac-144');
    expect(getUserMedia).not.toHaveBeenCalled();

    engine.selectMachine('tascam-244');
    expect(engine.getSnapshot().hardwareConfig.identity.machineId).toBe('tascam-244');
    expect(getUserMedia).not.toHaveBeenCalled();

    engine.selectMachine('teac-144');
    expect(engine.getSnapshot().hardwareConfig.identity.machineId).toBe('teac-144');
    expect(getUserMedia).not.toHaveBeenCalled();

    engine.dispose();
  }, 20000);

  it('cambia manualmente de CATE 144 a CATSAM 244 y regresa a CATE aislando sesiones, configuraciones y arquitecturas', () => {
    const engine = new AudioEngine(undefined, { machineId: 'teac-144' });

    // 1. Inicio directo en CATE 144 (1979) con configuración de fábrica
    let snap = engine.getSnapshot();
    expect(snap.hardwareConfig.identity.machineId).toBe('teac-144');
    expect(snap.hardwareConfig.noiseReduction.system).toBe('dolby-b');
    expect(snap.hardwareConfig.equalizer.topology).toBe('two-band-shelving');
    expect(snap.hardwareConfig.tapeSpeed.nominalSpeedIps).toBeCloseTo(1.875, 2);
    expect(snap.hardwareConfig.recording.supportedModes).toEqual(['sync']);

    // Modificar sesión en CATE 144
    engine.setMasterFader(0.75);
    engine.updateChannel(0, { ...snap.session.mixer.channels[0], fader: 0.65, trimDb: 18 });

    // 2. Cambiar a CATSAM 244 (1982)
    engine.selectMachine('tascam-244');
    snap = engine.getSnapshot();
    expect(snap.hardwareConfig.identity.machineId).toBe('tascam-244');
    expect(snap.hardwareConfig.noiseReduction.system).toBe('dbx-type-ii');
    expect(snap.hardwareConfig.equalizer.topology).toBe('two-band-parametric');
    expect(snap.hardwareConfig.tapeSpeed.nominalSpeedIps).toBeCloseTo(3.75, 2);
    expect(snap.hardwareConfig.recording.supportedModes).toEqual(['sync', 'four-channel']);
    // La sesión de CATSAM 244 arranca aislada sin arrastrar parámetros modificados de CATE 144
    expect(snap.session.mixer.masterFader).toBe(0);
    expect(snap.session.mixer.channels[0].fader).toBe(0);
    expect(snap.session.mixer.channels[0].trimDb).toBe(0);

    // Modificar sesión de CATSAM 244
    engine.setMasterFader(0.5);

    // 3. Regresar a CATE 144 conservando su propia sesión y arquitectura
    engine.selectMachine('teac-144');
    snap = engine.getSnapshot();
    expect(snap.hardwareConfig.identity.machineId).toBe('teac-144');
    expect(snap.hardwareConfig.noiseReduction.system).toBe('dolby-b');
    expect(snap.hardwareConfig.tapeSpeed.nominalSpeedIps).toBeCloseTo(1.875, 2);
    expect(snap.session.mixer.masterFader).toBeCloseTo(0.75, 4);
    expect(snap.session.mixer.channels[0].fader).toBeCloseTo(0.65, 4);
    expect(snap.session.mixer.channels[0].trimDb).toBe(18);

    engine.dispose();
  }, 20000);

  it('restaura selectores independientes PRE/EQ y botón de módulos originales en ChannelStrip244', () => {
    const sess144 = createInitialSessionForMachine({
      id: 'sess-144-ui',
      cassetteId: 'cas-144-ui',
      machineId: 'teac-144',
    });

    // Combinación cruzada en CATE 144: PRE de CATSAM 244 + EQ original BAXANDALL de CATE 144
    const mixedCh1 = {
      ...sess144.mixer.channels[0],
      preampModelId: 'tascam-244',
      eqModelId: 'teac-144',
    };

    const htmlMixed = renderToStaticMarkup(
      React.createElement(ChannelStrip244, {
        channelIndex: 0,
        state: mixedCh1,
        allChannels: [mixedCh1, sess144.mixer.channels[1], sess144.mixer.channels[2], sess144.mixer.channels[3]],
        recordingMode: sess144.recordingMode,
        availablePhysicalInputs: 2,
        inputMeter: createIdleStageMeterTelemetry(),
        accessInsert: 'bypass',
        overloadLedLit: false,
        isArmedForRec: false,
        isActivelyRecording: false,
        hasRecordedAudio: false,
        hardwareConfig: TEAC_144_HARDWARE_CONFIG,
        onChange: vi.fn(),
        onAccessInsertChange: vi.fn(),
        onImportAudioFile: vi.fn(),
      })
    );

    expect(htmlMixed).toContain('aria-label="Preamplificador canal 1"');
    expect(htmlMixed).toContain('aria-label="Ecualizador canal 1"');
    expect(htmlMixed).toContain('aria-label="Restaurar módulos originales canal 1"');
    // PRE muestra Trim +50 / OL +22 de CATSAM 244, mientras EQ sigue siendo BAXANDALL de CATE 144
    expect(htmlMixed).toContain('TRIM 50');
    expect(htmlMixed).toContain('OL +22');
    expect(htmlMixed).toContain('>BAXANDALL<');

    // En CATSAM 244 con EQ de CATE 144 (Paramétrico -> Baxandall) conservando PRE de CATSAM 244
    const sess244 = createInitialSessionForMachine({
      id: 'sess-244-ui',
      cassetteId: 'cas-244-ui',
      machineId: 'tascam-244',
    });
    const mixed244 = {
      ...sess244.mixer.channels[0],
      preampModelId: 'tascam-244',
      eqModelId: 'teac-144',
    };
    const html244 = renderToStaticMarkup(
      React.createElement(ChannelStrip244, {
        channelIndex: 0,
        state: mixed244,
        allChannels: [mixed244, sess244.mixer.channels[1], sess244.mixer.channels[2], sess244.mixer.channels[3]],
        recordingMode: sess244.recordingMode,
        availablePhysicalInputs: 2,
        inputMeter: createIdleStageMeterTelemetry(),
        accessInsert: 'bypass',
        overloadLedLit: false,
        isArmedForRec: false,
        isActivelyRecording: false,
        hasRecordedAudio: false,
        hardwareConfig: TASCAM_244_HARDWARE_CONFIG,
        onChange: vi.fn(),
        onAccessInsertChange: vi.fn(),
        onImportAudioFile: vi.fn(),
      })
    );

    expect(html244).toContain('TRIM 50');
    expect(html244).toContain('OL +22');
    expect(html244).toContain('>BAXANDALL<');
    expect(html244).toContain('aria-label="Restaurar módulos originales canal 1"');
  });
});
