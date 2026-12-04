import { MAX_OPEN_NOW, SECTOR_CAP } from '@tw/autobook.ts';

/* The book's size rule, stated once. Every page that mentions the cap renders this sentence (capitalised to
   fit its paragraph) from the auto-book's own constants, so the rule can never be stated two ways again. */
export const bookCapRule = `at most ${MAX_OPEN_NOW} positions can be running at once, with at most ${SECTOR_CAP} in one sector and no second position in a name the book already holds`;
/** The same rule as a standalone sentence. */
export const bookCapSentence = bookCapRule.charAt(0).toUpperCase() + bookCapRule.slice(1);
