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
    en: 'By default only this length changes. Corners can tilt. For a rectangle, turn on linked resizing.',
    ur: 'صرف منتخب دیوار کی لمبائی بدلے گی۔ زاویے بدل سکتے ہیں۔ مستطیل رکھنے کے لیے دیواریں ساتھ بدلیں۔',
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
  // Scanning
  scanRoom: { en: 'Scan a room', ur: 'کمرہ اسکین کریں' },
  typeSizes: { en: 'Type sizes', ur: 'سائز لکھیں' },
  addCorner: { en: 'Add corner', ur: 'کونا لگائیں' },
  finish_scan: { en: 'Finish', ur: 'مکمل' },
  scanNeedsBuild: {
    en: 'Scanning needs the full app build (it does not run in Expo Go). You can type the room size instead.',
    ur: 'اسکین کے لیے مکمل ایپ چاہیے (ایکسپو گو میں نہیں چلتی)۔ آپ کمرے کا سائز لکھ سکتے ہیں۔',
  },
  cameraWhy: {
    en: 'The camera is used only to measure the room. No photos are saved; only the room shape is kept.',
    ur: 'کیمرہ صرف کمرہ ناپنے کے لیے ہے۔ کوئی تصویر محفوظ نہیں ہوتی، صرف کمرے کی شکل رکھی جاتی ہے۔',
  },
  squaredNote: { en: 'Corners were squared to 90°.', ur: 'کونے 90 درجے پر سیدھے کر دیے گئے۔' },
  coach_start: { en: 'Getting ready… hold the phone steady for a moment.', ur: 'تیاری ہو رہی ہے… فون ایک لمحہ رکا رکھیں۔' },
  coach_low_light: { en: "It's a little dark. Could you switch on a light?", ur: 'روشنی کچھ کم ہے۔ کیا آپ بتی جلا سکتے ہیں؟' },
  coach_too_fast: { en: 'Moving a bit fast. Slow down, you are doing fine.', ur: 'حرکت تھوڑی تیز ہے۔ آہستہ کریں، آپ ٹھیک جا رہے ہیں۔' },
  coach_more_detail: {
    en: 'Point at a spot with more detail, like a rug or the edge of a tile.',
    ur: 'کسی ایسی جگہ کی طرف کریں جہاں کچھ نقش ہو، جیسے قالین یا ٹائل کا کنارہ۔',
  },
  coach_camera: { en: 'The camera is not available. Close other camera apps and try again.', ur: 'کیمرہ دستیاب نہیں۔ دوسری کیمرہ ایپس بند کر کے دوبارہ کوشش کریں۔' },
  coach_find_floor: { en: 'Point the phone at the floor and move it slowly from side to side.', ur: 'فون فرش کی طرف کر کے آہستہ آہستہ دائیں بائیں ہلائیں۔' },
  coach_aim_floor: { en: 'Move closer, aim down at the mapped floor and hold still.', ur: 'قریب آئیں، فرش کی طرف دیکھیں اور فون ساکن رکھیں۔' },
  coach_first_corner: { en: 'Floor found! Put the dot on a corner of the room and tap Add corner.', ur: 'فرش مل گیا! نقطہ کمرے کے کسی کونے پر رکھ کر "کونا لگائیں" دبائیں۔' },
  coach_next_corner: { en: 'Nice. Walk along the wall to the next corner.', ur: 'بہت خوب۔ دیوار کے ساتھ اگلے کونے تک جائیں۔' },
  coach_can_finish: { en: 'Add the remaining corners, then tap Finish to close the room.', ur: 'باقی کونے لگائیں، پھر کمرہ بند کرنے کے لیے "مکمل" دبائیں۔' },
  // Doors and windows
  openings: { en: 'Doors & windows', ur: 'دروازے اور کھڑکیاں' },
  door: { en: 'Door', ur: 'دروازہ' },
  window: { en: 'Window', ur: 'کھڑکی' },
  // Sheet, AR, sharing
  carpenterSheet: { en: 'Carpenter sheet', ur: 'کارپینٹر شیٹ' },
  arPreview: { en: 'View in AR', ur: 'اے آر میں دیکھیں' },
  arNeedsSite: {
    en: 'AR needs the web viewer online (https). Set EXPO_PUBLIC_WEB_URL after deploying it.',
    ur: 'اے آر کے لیے ویب ویور آن لائن (https) ہونا چاہیے۔',
  },
  shareOff: { en: 'Turn off share link', ur: 'شیئر لنک بند کریں' },
  shareOn: { en: 'Turn on share link', ur: 'شیئر لنک کھولیں' },
  refresh: { en: 'Refresh', ur: 'تازہ کریں' },
  noComments: { en: 'No comments yet', ur: 'ابھی کوئی تبصرہ نہیں' },
  sheetFront: { en: 'Front', ur: 'سامنے' },
  sheetSide: { en: 'Side', ur: 'سائیڈ' },
  sheetTop: { en: 'Top', ur: 'اوپر' },
  sheetPlan: { en: 'Room plan', ur: 'کمرے کا نقشہ' },
  sheetSize: { en: 'Size (W × D × H)', ur: 'سائز (چوڑائی × گہرائی × اونچائی)' },
  sheetMaterial: { en: 'Material', ur: 'میٹیریل' },
  sheetQty: { en: 'Qty', ur: 'تعداد' },
  sheetPiece: { en: 'Piece', ur: 'آئٹم' },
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
