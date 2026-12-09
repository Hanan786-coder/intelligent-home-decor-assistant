import type { Issue } from './types';

export type Lang = 'en' | 'ur';

/**
 * Interface strings in English and Urdu. The Urdu is a first draft: have a
 * native reader check it during the usability study.
 */
const STRINGS = {
  appName: { en: 'Home Décor Assistant', ur: 'ہوم ڈیکور اسسٹنٹ' },
  myRooms: { en: 'My rooms', ur: 'میرے کمرے' },
  newRoom: { en: 'New room', ur: 'نیا کمرہ' },
  openDemo: { en: 'Open demo room', ur: 'نمونہ کمرہ کھولیں' },
  roomName: { en: 'Room name', ur: 'کمرے کا نام' },
  width: { en: 'Width (m)', ur: 'چوڑائی (میٹر)' },
  length: { en: 'Length (m)', ur: 'لمبائی (میٹر)' },
  height: { en: 'Ceiling height (m)', ur: 'چھت کی اونچائی (میٹر)' },
  create: { en: 'Create', ur: 'بنائیں' },
  cancel: { en: 'Cancel', ur: 'منسوخ' },
  done: { en: 'Done', ur: 'ٹھیک ہے' },
  delete: { en: 'Delete', ur: 'حذف کریں' },
  add: { en: 'Add', ur: 'شامل کریں' },
  furniture: { en: 'Furniture', ur: 'فرنیچر' },
  finish: { en: 'Finish', ur: 'رنگ و لکڑی' },
  fabric: { en: 'Fabric', ur: 'کپڑا' },
  walls: { en: 'Walls', ur: 'دیواریں' },
  floor: { en: 'Floor', ur: 'فرش' },
  measure: { en: 'Measure', ur: 'پیمائش' },
  measureHint: {
    en: 'Type the tape-measure length of any wall. The room resizes to match.',
    ur: 'کسی بھی دیوار کی ٹیپ سے ناپی گئی لمبائی لکھیں۔ کمرہ اسی کے مطابق ہو جائے گا۔',
  },
  wall: { en: 'Wall', ur: 'دیوار' },
  rotate: { en: 'Rotate', ur: 'گھمائیں' },
  suggest: { en: 'Suggest spots', ur: 'جگہ تجویز کریں' },
  suggestion: { en: 'Suggestion', ur: 'تجویز' },
  undo: { en: 'Undo', ur: 'واپس' },
  redo: { en: 'Redo', ur: 'دوبارہ' },
  resetView: { en: 'Reset view', ur: 'منظر ری سیٹ' },
  share: { en: 'Share', ur: 'شیئر' },
  preview3d: { en: '3D view', ur: 'تھری ڈی منظر' },
  allClear: { en: 'No problems found', ur: 'کوئی مسئلہ نہیں' },
  checkWithTape: {
    en: 'Check important sizes with a tape before building.',
    ur: 'بنوانے سے پہلے اہم پیمائشیں ٹیپ سے ضرور چیک کریں۔',
  },
  learning: { en: 'Learn my style', ur: 'میری پسند یاد رکھیں' },
  resetLearning: { en: 'Forget what was learned', ur: 'سیکھی ہوئی پسند مٹا دیں' },
  language: { en: 'اردو', ur: 'English' },
  comments: { en: 'Comments', ur: 'تبصرے' },
  addComment: { en: 'Tap the design to pin a comment', ur: 'تبصرہ لگانے کے لیے ڈیزائن پر ٹیپ کریں' },
  yourName: { en: 'Your name', ur: 'آپ کا نام' },
  post: { en: 'Post', ur: 'بھیجیں' },
  reason_against_wall: { en: 'Back against a wall', ur: 'پشت دیوار کے ساتھ' },
  reason_facing_sofa: { en: 'Faces the sofa', ur: 'صوفے کے سامنے' },
  reason_away_from_door: { en: 'Away from the door', ur: 'دروازے سے دور' },
  reason_room_centre: { en: 'Open space in the middle', ur: 'درمیان میں کھلی جگہ' },
} as const;

export type StringKey = keyof typeof STRINGS;

export function t(key: StringKey, lang: Lang): string {
  return STRINGS[key][lang];
}

/** Human-readable text for a clearance issue. `name` looks up an item's display name. */
export function issueText(issue: Issue, lang: Lang, name: (itemId: string) => string): string {
  const a = name(issue.itemId);
  const b = issue.otherId ? name(issue.otherId) : '';
  const cm = issue.gap !== undefined ? Math.round(issue.gap * 100) : 0;
  if (lang === 'ur') {
    switch (issue.code) {
      case 'overlap': return `${a} اور ${b} ایک دوسرے میں گھس رہے ہیں`;
      case 'outside-room': return `${a} کمرے سے باہر ہے`;
      case 'blocks-door': return `${a} دروازہ روک رہا ہے`;
      case 'blocks-window': return `${a} کھڑکی کے سامنے ہے`;
      case 'narrow-walkway': return `${a} اور ${b} کے درمیان صرف ${cm} سینٹی میٹر جگہ ہے (کم از کم 90 چاہیے)`;
    }
  }
  switch (issue.code) {
    case 'overlap': return `${a} overlaps ${b}`;
    case 'outside-room': return `${a} goes through a wall`;
    case 'blocks-door': return `${a} blocks the door`;
    case 'blocks-window': return `${a} is in front of a window`;
    case 'narrow-walkway': return `Only ${cm} cm to walk between ${a} and ${b} (90 cm needed)`;
  }
}
