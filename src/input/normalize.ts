/**
 * The only module allowed to contain literal key names.
 * Everything else matches chords that arrived from data.
 */

export const CODE_ESCAPE = 'Escape';
export const CODE_ENTER = 'Enter';
export const CODE_NUMPAD_ENTER = 'NumpadEnter';

export interface NormalizedKey {
  /** Physical key, from the browser event. */
  code: string;
  /** Produced character for a single glyph, lowercased; otherwise empty. */
  char: string;
  /** Raw produced key, lowercased. */
  key: string;
  shift: boolean;
  ctrl: boolean;
  alt: boolean;
  meta: boolean;
  repeat: boolean;
}

export function normalizeKey(event: KeyboardEvent): NormalizedKey {
  const raw = event.key;
  const single = raw.length === 1;
  return {
    code: event.code,
    char: single ? raw.toLowerCase() : '',
    key: raw.toLowerCase(),
    shift: event.shiftKey,
    ctrl: event.ctrlKey,
    alt: event.altKey,
    meta: event.metaKey,
    repeat: event.repeat,
  };
}

export function wheelDelta(event: WheelEvent): number {
  return event.deltaMode === 1 ? event.deltaY * 16 : event.deltaMode === 2 ? event.deltaY * 100 : event.deltaY;
}
