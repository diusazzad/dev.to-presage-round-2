import type { LaneIndex, Note } from '../shared/types';

export const VISIBLE_BEATS_AHEAD = 4;

const PATTERN_LIBRARY: ReadonlyArray<ReadonlyArray<{ offset: number; lane: LaneIndex }>> = [
  [
    { offset: 0, lane: 0 },
    { offset: 1, lane: 1 },
    { offset: 2, lane: 2 },
    { offset: 3, lane: 1 },
  ],
  [
    { offset: 0, lane: 1 },
    { offset: 0.5, lane: 2 },
    { offset: 1.5, lane: 0 },
    { offset: 2.5, lane: 1 },
    { offset: 3, lane: 2 },
  ],
  [
    { offset: 0, lane: 0 },
    { offset: 1, lane: 2 },
    { offset: 1.5, lane: 1 },
    { offset: 2.5, lane: 2 },
    { offset: 3, lane: 0 },
  ],
  [
    { offset: 0, lane: 0 },
    { offset: 0.75, lane: 1 },
    { offset: 1.5, lane: 2 },
    { offset: 2.25, lane: 1 },
    { offset: 3, lane: 0 },
    { offset: 3.5, lane: 2 },
  ],
];

/**
 * Generates deterministic 4-beat bars locked directly to beat phase.
 * Higher live speed unlocks livelier syncopated bars smoothly.
 */
export function generateBarNotes(
  barIndex: number,
  intensity: number,
  startId: number,
): { notes: Note[]; nextId: number } {
  const bankLimit = intensity >= 1.2 ? PATTERN_LIBRARY.length : Math.min(2, PATTERN_LIBRARY.length);
  const pattern = PATTERN_LIBRARY[barIndex % bankLimit];
  const baseBeat = barIndex * 4;
  let id = startId;

  const notes: Note[] = pattern.map((entry) => ({
    id: id++,
    lane: entry.lane,
    targetBeat: baseBeat + entry.offset,
    resolved: false,
    grade: null,
  }));

  return { notes, nextId: id };
}
