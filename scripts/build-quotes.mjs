import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

// Hand-picked for a study timer, by line_number in the TSV. Everything else
// stays in the library but is only used when "Full library" is chosen.
export const focus = {
  begin: [
    17, 25, 32, 39, 68, 109, 136, 156, 225, 246, 250, 251, 350, 353, 425, 497,
    528, 530, 581, 601, 615, 620, 643, 689, 734, 784, 811, 865, 870, 929, 932,
    949, 950, 983,
  ],
  work: [
    9, 20, 30, 44, 52, 56, 59, 69, 98, 101, 115, 122, 125, 138, 145, 146, 181,
    188, 191, 204, 207, 208, 212, 224, 238, 242, 256, 262, 267, 268, 289, 326,
    330, 333, 356, 375, 388, 411, 414, 416, 436, 444, 447, 448, 467, 472, 477,
    492, 546, 556, 569, 572, 578, 594, 598, 600, 604, 616, 632, 644, 667, 677,
    718, 740, 741, 813, 818, 822, 839, 874, 881, 886, 892, 904, 927, 940, 971,
    994, 996, 999,
  ],
  rest: [
    45, 46, 54, 105, 127, 160, 173, 178, 187, 202, 233, 271, 283, 293, 315, 318,
    332, 344, 348, 381, 424, 430, 431, 439, 453, 463, 535, 607, 687, 728, 744,
    756, 789, 790, 796, 807, 808, 852, 888, 896, 897, 906, 914, 926, 988, 991,
  ],
  done: [
    31, 43, 85, 106, 129, 144, 180, 194, 249, 259, 351, 382, 443, 476, 509, 552,
    586, 589, 619, 788, 815, 885, 894, 922, 1000,
  ],
};

const plain = (s) =>
  s
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
export const quoteId = (text, author) =>
  createHash("sha256")
    .update(plain(text) + "|" + plain(author))
    .digest("hex")
    .slice(0, 10);

export function build(tsv) {
  const [head, ...lines] = tsv
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/);
  if (head !== "line_number\tquote\tauthor\tsource_title\tsource_url")
    throw Error("Unexpected columns: " + head);
  const mood = new Map();
  for (const [name, list] of Object.entries(focus))
    for (const n of list) {
      if (mood.has(n)) throw Error("Line " + n + " is in two moods");
      mood.set(n, name);
    }
  const sources = [],
    seen = new Set(),
    quotes = [];
  for (const line of lines) {
    const cells = line.split("\t");
    if (cells.length !== 5 || cells.some((c) => !c.trim()))
      throw Error("Bad row: " + line.slice(0, 60));
    const [n, text, author, title, url] = cells.map((c) => c.trim());
    const id = quoteId(text, author);
    if (seen.has(id)) throw Error("Duplicate quote on line " + n);
    seen.add(id);
    let s = sources.findIndex((x) => x.url === url && x.title === title);
    if (s < 0) s = sources.push({ title, url }) - 1;
    quotes.push({
      id,
      text,
      author,
      source: s,
      ...(mood.has(+n) ? { mood: mood.get(+n) } : {}),
    });
    mood.delete(+n);
  }
  if (mood.size)
    throw Error("Focus lines missing from the file: " + [...mood.keys()]);
  // Order by id, never by file position, so editing the TSV cannot reshuffle
  // what a reader has already seen more than it has to.
  quotes.sort((a, b) => (a.id < b.id ? -1 : 1));
  return { version: 1, sources, quotes };
}

if (import.meta.main) {
  const file = (name) => new URL("../" + name, import.meta.url);
  const data = build(readFileSync(file("data/quote_sources.tsv"), "utf8"));
  const curated = data.quotes.filter((q) => q.mood);
  if (data.quotes.length !== 1000 || curated.length !== 185)
    throw Error("Incomplete library");
  for (const [name, quotes] of [
    ["quotes", data.quotes],
    ["quotes-focus", curated],
  ])
    writeFileSync(
      file("src/" + name + ".json"),
      JSON.stringify({ ...data, quotes }, null, 1) + "\n",
    );
  console.log(data.quotes.length + " quotes, " + curated.length + " for focus");
}
