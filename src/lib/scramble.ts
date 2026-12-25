/**
 * Scrambles contact details so they never appear in the built HTML or JS.
 * This only defeats harvesting bots, it is not encryption.
 *
 * Keep this file free of imports from src/data: it is bundled for the browser,
 * and importing the details here would leak it again.
 */
const KEY = 23;

const xor = (text: string) =>
  Array.from(text, (char, i) =>
    String.fromCharCode(char.charCodeAt(0) ^ (KEY + i))
  ).join("");

const reverse = (text: string) => Array.from(text).reverse().join("");

/** Build time. ASCII text only. */
export const scramble = (text: string) => btoa(xor(reverse(text)));

/** Browser, after the visitor clicks. */
export const unscramble = (encoded: string) => reverse(xor(atob(encoded)));
