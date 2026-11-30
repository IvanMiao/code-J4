/**
 * The beats of each `npm run play` route: one picture per beat, each approved by the owner.
 * A beat goes back to pending when its map, the sprites on that map, the hand fonts or its
 * knot's text change.
 */
export interface Beat {
  id: string;
  map: string;
  /** The ink knot on screen; omit for a beat with no dialogue. */
  knot?: string;
}

export const STORYBOARD_DIR = 'storyboard';

/** What the owner checks on every beat. */
export const BEAT_QUESTIONS = ['人物大小對不對？', '有沒有被遮住？', '字讀不讀得清？', '構圖有沒有重點？'];

const canal = 'ming_canal_street', room = 'ming_scriptorium';

export const BEATS: Record<string, Beat[]> = {
  ming: [
    { id: 'intro', map: canal, knot: 'ming_intro' },
    { id: 'bookshop', map: canal, knot: 'ming_bookshop' },
    { id: 'drying-sheets', map: canal, knot: 'ming_drying_sheets' },
    { id: 'drying-sheets-choice1', map: canal, knot: 'ming_drying_sheets' },
    { id: 'teahouse', map: canal, knot: 'ming_teahouse' },
    { id: 'bridge', map: canal, knot: 'ming_bridge' },
    { id: 'andreas', map: canal, knot: 'ming_andreas' },
    { id: 'andreas-choice1', map: canal, knot: 'ming_andreas' },
    { id: 'scriptorium', map: room, knot: 'ming_scriptorium_intro' },
    { id: 'reading-table', map: room, knot: 'ming_reading_table' },
    { id: 'cat-before-debate', map: room, knot: 'ming_linu' },
    { id: 'chest-before-debate', map: room, knot: 'ming_sutra_chest' },
    { id: 'debate', map: room, knot: 'ming_kuang' },
    { id: 'debate-choice1', map: room, knot: 'ming_kuang' },
    { id: 'debate-choice2', map: room, knot: 'ming_kuang' },
    { id: 'debate-choice3', map: room, knot: 'ming_kuang' },
    { id: 'cat', map: room, knot: 'ming_linu' },
    { id: 'chest', map: room, knot: 'ming_sutra_chest' },
    { id: 'end', map: room },
    { id: 'back-to-street', map: canal },
  ],
  ming_lose: [
    { id: 'scriptorium', map: room, knot: 'ming_scriptorium_intro' },
    { id: 'debate', map: room, knot: 'ming_kuang' },
    { id: 'debate-choice1', map: room, knot: 'ming_kuang' },
    { id: 'debate-choice2', map: room, knot: 'ming_kuang' },
    { id: 'debate-choice3', map: room, knot: 'ming_kuang' },
    { id: 'chest-cat-stays', map: room, knot: 'ming_sutra_chest' },
    { id: 'cat-wants-meat', map: room, knot: 'ming_linu' },
    { id: 'street', map: canal },
    { id: 'boat-meat', map: canal, knot: 'ming_bridge' },
    { id: 'scriptorium-again', map: room },
    { id: 'cat-takes-meat', map: room, knot: 'ming_linu' },
    { id: 'cat-gone', map: room },
    { id: 'chest', map: room, knot: 'ming_sutra_chest' },
    { id: 'end', map: room },
  ],
  ming_bare: [
    { id: 'scriptorium', map: room, knot: 'ming_scriptorium_intro' },
    { id: 'chest', map: room, knot: 'ming_sutra_chest' },
    { id: 'end', map: room },
  ],
};

export const beatKey = (route: string, id: string) => `beat:${route}:${id}`;
export const beatShot = (route: string, id: string) => `${STORYBOARD_DIR}/${route}/${id}.png`;
/** Written by `npm run storyboard`: for each beat key, the hash its picture was taken at. */
export const beatStamps = (route: string) => `${STORYBOARD_DIR}/${route}/beats.json`;
