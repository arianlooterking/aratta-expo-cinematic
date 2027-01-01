/**
 * The order of names in the portal's lists: Persian names first, then Latin
 * ones, each word by word like a phone book ("آب نیرو" before "آباد"). Brackets
 * and quotation marks do not count, so "(Tianwei) Wuzhou" is filed under T and
 * not above every Persian name.
 */
const collator = new Intl.Collator("fa", { numeric: true });

function isPersian(name: string) {
  const letter = /\p{L}/u.exec(name)?.[0];
  return letter ? /\p{Script=Arabic}/u.test(letter) : false;
}

export function sortByName<T>(list: readonly T[], name: (item: T) => string): T[] {
  return list
    .map((item) => {
      const full = name(item);
      return { item, key: full.replace(/[^\p{L}\p{N}\p{M}]+/gu, " ").trim(), rank: isPersian(full) ? 0 : 1 };
    })
    .sort((a, b) => a.rank - b.rank || collator.compare(a.key, b.key))
    .map((x) => x.item);
}
