/**
 * Scrambles the contact address so it never appears in the built HTML or JS.
 * This only defeats harvesting bots, it is not encryption.
 *
 * Keep this file free of imports from src/data: it is bundled for the browser,
 * and importing the address here would leak it again.
 */
const KEY = 23;

const xor = (text: string) =>
  Array.from(text, (char, i) =>
    String.fromCharCode(char.charCodeAt(0) ^ (KEY + i))
  ).join("");

const reverse = (text: string) => Array.from(text).reverse().join("");

/** Build time. ASCII addresses only. */
export const encodeEmail = (email: string) => btoa(xor(reverse(email)));

/** Browser, after the visitor clicks. */
export const decodeEmail = (encoded: string) => reverse(xor(atob(encoded)));
