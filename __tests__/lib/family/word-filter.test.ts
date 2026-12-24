import { coverRudeWords, hasRudeWord } from "@/lib/family/word-filter";

it.each([
  "fuck",
  "FUUUCK",
  "f*ck",
  "f***",
  "Fücking",
  "sh1t!!",
  "$hit",
  "bullshit",
  "a$$hole",
  "motherfucker",
  "bitches",
  "kak",
  "mahure",
  "umsunu",
])("finds %s", (word) => {
  expect(hasRudeWord(`you ${word} there`)).toBe(true);
});

it.each([
  "as fast as the bass class passes, I assess",
  "Scunthorpe, cocktail, shitake and Dickens",
  "He touched my penis",
  "455 people at 5:15, 1 * 2 *** and **yes**",
  "Mai vako vari kupi? Tichaonana mangwana!",
  "Sawubona, unjani? Ngiyabonga kakhulu",
  "Arsenal won! Mhamha, Masses on Sunday",
  "",
])("leaves alone: %s", (text) => {
  expect(coverRudeWords(text)).toBe(text);
});

it("covers only the word itself", () => {
  expect(coverRudeWords("What the fuck, Tari?")).toBe("What the ****, Tari?");
});
