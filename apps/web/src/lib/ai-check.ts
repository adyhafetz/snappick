/** The numbers written in a text, with thousands separators removed ("1,240" is 1240, "72%" is 72). */
export function numbersIn(text: string): string[] {
  return (text.match(/\d+(?:,\d{3})*(?:\.\d+)?/g) ?? []).map((n) => String(Number(n.replace(/,/g, ''))));
}

/**
 * True when every number in a sentence written by the language model also appears in the facts it was given. A sentence
 * with any other number is dropped: it would be published as coming from real data.
 */
export function onlyUsesNumbersFrom(sentence: string, facts: string): boolean {
  const known = new Set(numbersIn(facts));
  return numbersIn(sentence).every((n) => known.has(n));
}
