/** The atlas holds no emoji: pictographs, the variation selector and the joiner go before anything is saved. */
const EMOJI = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu;

export const hasEmoji = (text: string): boolean => new RegExp(EMOJI.source, 'u').test(text);

export function stripEmoji(text: string): string {
  return text.replace(EMOJI, '').replace(/[ \t]{2,}/g, ' ').trim();
}

/** Same for an optional field: blank after stripping means no value. */
export function stripEmojiOrNull(text: string | null | undefined): string | null {
  if (!text) return null;
  const clean = stripEmoji(text);
  return clean ? clean : null;
}
