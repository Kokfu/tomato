/** Fictional postcard lines. A line's position on its page is its saved ID. */
export const VERSES: Record<string, readonly [string, string]> = {
  waterfront: ['The river borrows a strip of sky.', 'I leave a little silence on the bank.'],
  bazaar: ['Main Bazaar folds the river into a street.', 'A shopping list flutters in my pocket.'],
  carpenter: ['The five-foot way takes short steps with me.', 'One row of roofs passes the afternoon along.'],
  column: ['Four cats keep the last word to themselves.', 'Under the column, four tails hold still.'],
  'great-cat': ['One white paw waves me on.', 'At the gate, I wave back.'],
};

export interface Fold { place: string; choice: number }
export interface VerseBook { draft: Fold[]; postcard: Fold[] }

export function readVerse(raw?: unknown): VerseBook {
  const value = raw as Partial<VerseBook> | null;
  function valid(value: unknown, size: number): Fold[] {
    if (!Array.isArray(value) || value.length > size) return [];
    const folds: Fold[] = [];
    for (const line of value) {
      if (!line || typeof line.place !== 'string' || !Object.hasOwn(VERSES,line.place)
          || (line.choice !== 0 && line.choice !== 1) || folds.some(f => f.place === line.place)) return [];
      folds.push({place:line.place,choice:line.choice});
    }
    return folds;
  }
  const postcard = valid(value?.postcard,3);
  return {draft:valid(value?.draft,2),postcard:postcard.length === 3 ? postcard : []};
}

/** At the third distinct stop the folded lines become a postcard. A new draft keeps the last complete card. */
export function foldLine(book: VerseBook, place: string, choice: number): boolean {
  if (!Object.hasOwn(VERSES,place) || (choice !== 0 && choice !== 1) || book.draft.some(f => f.place === place)) return false;
  book.draft.push({place,choice});
  if (book.draft.length === 3) {
    book.postcard = book.draft;
    book.draft = [];
  }
  return true;
}

export function verseText(book: VerseBook): string {
  return book.postcard.map(f => VERSES[f.place][f.choice]).join('\n');
}
