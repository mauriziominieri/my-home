import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Music, X } from 'lucide-react';
import { pianoSynth } from '../utils/pianoSynth';

interface PianoKeyboardBarProps {
  onClose: () => void;
}

interface PianoKeyDef {
  midi: number;
  labelIt: string;
  isBlack: boolean;
  keyHint?: string;
  whiteIndex: number; // position for black key placement
}

const WHITE_NOTE_OFFSETS = [0, 2, 4, 5, 7, 9, 11];
const WHITE_NOTE_NAMES = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
const BLACK_AFTER_WHITE_INDEX: Record<number, { offset: number; label: string }> = {
  0: { offset: 1, label: 'Do#' },
  1: { offset: 3, label: 'Re#' },
  3: { offset: 6, label: 'Fa#' },
  4: { offset: 8, label: 'Sol#' },
  5: { offset: 10, label: 'La#' },
};

const WHITE_KEY_HINTS = ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ò', 'À'];
const BLACK_KEY_HINTS: Record<number, string> = {
  1: 'W',
  3: 'E',
  6: 'T',
  8: 'Y',
  10: 'U',
  13: 'O',
  15: 'P',
};

const KEY_CODE_TO_SEMITONE: Record<string, number> = {
  KeyA: 0,
  KeyW: 1,
  KeyS: 2,
  KeyE: 3,
  KeyD: 4,
  KeyF: 5,
  KeyT: 6,
  KeyG: 7,
  KeyY: 8,
  KeyH: 9,
  KeyU: 10,
  KeyJ: 11,
  KeyK: 12,
  KeyO: 13,
  KeyL: 14,
  KeyP: 15,
  Semicolon: 16,
  Quote: 17,
};

export const PianoKeyboardBar: React.FC<PianoKeyboardBarProps> = ({ onClose }) => {
  const [baseOctave, setBaseOctave] = useState(3); // C3–C5 (15 white keys + 10 black keys)
  const [sustain, setSustain] = useState(false);
  const [pressedMidis, setPressedMidis] = useState<Set<number>>(() => new Set());
  const [lastNoteLabel, setLastNoteLabel] = useState<string>('Premi un tasto per suonare');

  const baseMidi = (baseOctave + 1) * 12; // MIDI 48 = C3

  const { whiteKeys, blackKeys } = useMemo(() => {
    const whites: PianoKeyDef[] = [];
    const blacks: PianoKeyDef[] = [];
    let wCount = 0;

    for (let oct = 0; oct < 2; oct++) {
      const octNum = baseOctave + oct;
      for (let wi = 0; wi < 7; wi++) {
        const semi = oct * 12 + WHITE_NOTE_OFFSETS[wi];
        whites.push({
          midi: baseMidi + semi,
          labelIt: `${WHITE_NOTE_NAMES[wi]}${octNum}`,
          isBlack: false,
          keyHint: WHITE_KEY_HINTS[wCount],
          whiteIndex: wCount,
        });
        const black = BLACK_AFTER_WHITE_INDEX[wi];
        if (black) {
          const bSemi = oct * 12 + black.offset;
          blacks.push({
            midi: baseMidi + bSemi,
            labelIt: `${black.label}${octNum}`,
            isBlack: true,
            keyHint: BLACK_KEY_HINTS[bSemi],
            whiteIndex: wCount,
          });
        }
        wCount++;
      }
    }

    // Closing top C of the 2nd octave
    whites.push({
      midi: baseMidi + 24,
      labelIt: `Do${baseOctave + 2}`,
      isBlack: false,
      whiteIndex: wCount,
    });

    return { whiteKeys: whites, blackKeys: blacks };
  }, [baseMidi, baseOctave]);

  const midiToLabel = useMemo(() => {
    const map = new Map<number, string>();
    for (const k of whiteKeys) map.set(k.midi, k.labelIt);
    for (const k of blackKeys) map.set(k.midi, k.labelIt);
    return map;
  }, [whiteKeys, blackKeys]);

  const pressNote = useCallback(
    (midi: number) => {
      pianoSynth.noteOn(midi, 0.85);
      setPressedMidis((prev) => {
        if (prev.has(midi)) return prev;
        const next = new Set(prev);
        next.add(midi);
        return next;
      });
      const label = midiToLabel.get(midi);
      if (label) setLastNoteLabel(label);
    },
    [midiToLabel]
  );

  const releaseNote = useCallback((midi: number) => {
    pianoSynth.noteOff(midi);
    setPressedMidis((prev) => {
      if (!prev.has(midi)) return prev;
      const next = new Set(prev);
      next.delete(midi);
      return next;
    });
  }, []);

  const toggleSustain = useCallback(() => {
    setSustain((prev) => {
      const next = !prev;
      pianoSynth.setSustain(next);
      return next;
    });
  }, []);

  // Cleanup audio voices on unmount
  useEffect(() => {
    return () => {
      pianoSynth.setSustain(false);
      pianoSynth.releaseAll();
    };
  }, []);

  // Computer keyboard playback (ignored when typing inside inputs/textareas)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Escape') {
        onClose();
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        toggleSustain();
        return;
      }
      const semi = KEY_CODE_TO_SEMITONE[e.code];
      if (semi !== undefined) {
        e.preventDefault();
        pressNote(baseMidi + semi);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const semi = KEY_CODE_TO_SEMITONE[e.code];
      if (semi !== undefined) {
        releaseNote(baseMidi + semi);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [baseMidi, onClose, pressNote, releaseNote, toggleSustain]);

  const totalWhites = whiteKeys.length;

  return (
    <div
      className="fixed inset-x-2 bottom-2 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:bottom-4 z-50 w-auto sm:w-[680px] max-w-[calc(100vw-16px)] rounded-2xl border border-amber-900/50 bg-[#2b180e]/95 shadow-2xl backdrop-blur-md overflow-hidden select-none"
      role="dialog"
      aria-label="Tastiera pianoforte"
    >
      {/* Walnut header bar matching the 3D upright piano */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-amber-200/15 bg-gradient-to-r from-[#3a2013] via-[#4b2615] to-[#3a2013] text-amber-50">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-amber-400/20 border border-amber-300/30 flex items-center justify-center shrink-0">
            <Music className="w-3.5 h-3.5 text-amber-200" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold leading-tight truncate">Pianoforte Verticale</div>
            <div className="text-[11px] text-amber-200/80 leading-tight truncate">
              {lastNoteLabel}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleSustain}
            title="Pedale sustain (barra spaziatrice)"
            className={`h-7 px-2 rounded-lg text-[11px] font-medium border transition-colors ${
              sustain
                ? 'bg-amber-400 text-[#2b180e] border-amber-300'
                : 'bg-white/5 text-amber-100 border-amber-200/25 hover:bg-white/10'
            }`}
          >
            Sustain
          </button>

          <div className="inline-flex items-center rounded-lg border border-amber-200/25 bg-black/25 overflow-hidden">
            <button
              type="button"
              onClick={() => {
                pianoSynth.releaseAll();
                setBaseOctave((o) => Math.max(2, o - 1));
              }}
              disabled={baseOctave <= 2}
              title="Ottava più bassa"
              className="w-7 h-7 flex items-center justify-center hover:bg-white/10 disabled:opacity-35"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 text-[11px] font-medium tabular-nums">
              Do{baseOctave}–Do{baseOctave + 2}
            </span>
            <button
              type="button"
              onClick={() => {
                pianoSynth.releaseAll();
                setBaseOctave((o) => Math.min(4, o + 1));
              }}
              disabled={baseOctave >= 4}
              title="Ottava più alta"
              className="w-7 h-7 flex items-center justify-center hover:bg-white/10 disabled:opacity-35"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            title="Chiudi tastiera"
            aria-label="Chiudi tastiera"
            className="w-7 h-7 rounded-lg hover:bg-white/15 flex items-center justify-center text-amber-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Felt strip + 2-octave playable keys */}
      <div className="px-2 pt-1.5 pb-2 bg-[#1c100a]">
        <div className="h-1 rounded-t bg-red-900/90 mb-0" />
        <div className="relative h-32 sm:h-36 flex rounded-b-lg overflow-hidden shadow-inner">
          {whiteKeys.map((k) => {
            const pressed = pressedMidis.has(k.midi);
            return (
              <button
                key={k.midi}
                type="button"
                aria-label={k.labelIt}
                onPointerDown={(e) => {
                  e.preventDefault();
                  pressNote(k.midi);
                }}
                onPointerEnter={(e) => {
                  if (e.buttons === 1) pressNote(k.midi);
                }}
                onPointerUp={() => releaseNote(k.midi)}
                onPointerLeave={() => releaseNote(k.midi)}
                onPointerCancel={() => releaseNote(k.midi)}
                className={`relative flex-1 h-full border-r last:border-r-0 border-stone-300 transition-colors flex flex-col justify-end items-center pb-1.5 touch-none ${
                  pressed
                    ? 'bg-amber-200 shadow-inner'
                    : 'bg-[#fefcf5] hover:bg-amber-50'
                }`}
              >
                {k.keyHint && (
                  <span className="hidden sm:block text-[9px] font-semibold text-stone-400 leading-none mb-0.5">
                    {k.keyHint}
                  </span>
                )}
                <span className="text-[9px] font-medium text-stone-500 leading-none">
                  {k.labelIt.replace(/\d+$/, '')}
                </span>
              </button>
            );
          })}

          {blackKeys.map((k) => {
            const pressed = pressedMidis.has(k.midi);
            const leftPct = ((k.whiteIndex + 0.68) / totalWhites) * 100;
            const widthPct = (0.64 / totalWhites) * 100;
            return (
              <button
                key={k.midi}
                type="button"
                aria-label={k.labelIt}
                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  pressNote(k.midi);
                }}
                onPointerEnter={(e) => {
                  if (e.buttons === 1) {
                    e.stopPropagation();
                    pressNote(k.midi);
                  }
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  releaseNote(k.midi);
                }}
                onPointerLeave={() => releaseNote(k.midi)}
                onPointerCancel={() => releaseNote(k.midi)}
                className={`absolute top-0 h-[62%] z-10 rounded-b-md border border-black/80 shadow-md flex flex-col justify-end items-center pb-1.5 transition-colors touch-none ${
                  pressed
                    ? 'bg-amber-600'
                    : 'bg-gradient-to-b from-zinc-900 via-zinc-800 to-zinc-950 hover:from-zinc-800 hover:to-zinc-900'
                }`}
              >
                {k.keyHint && (
                  <span className="hidden sm:block text-[9px] font-semibold text-zinc-400 leading-none">
                    {k.keyHint}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
