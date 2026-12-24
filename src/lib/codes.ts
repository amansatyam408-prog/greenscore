/** Crockford's alphabet: no I, L, O or U, which people misread on paper. */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const LENGTH = 12;

const group = (characters: string) => characters.match(/.{4}/g)!.join("-");

/** A random code such as 7KQ2-M9XA-04TB. With 60 random bits, valid codes can't be guessed. */
export function createCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(LENGTH));
  return group(Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join(""));
}

/** Accepts a code however someone typed it, or returns null if it can't be one. */
export function normalizeCode(input: string): string | null {
  const characters = input
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
  const isCode =
    characters.length === LENGTH && [...characters].every((letter) => ALPHABET.includes(letter));
  return isCode ? group(characters) : null;
}
