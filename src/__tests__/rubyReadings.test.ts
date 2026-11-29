import type { ContentNode } from "@/features/books/book";
import { parseChapter, type Paragraph } from "@/features/books/paragraphs";
import { rubyReadings } from "@/features/speech/rubyReadings";

function paragraph(
  text: string,
  ruby: { at: string; reading: string }[],
): Paragraph {
  let from = 0;
  return {
    text,
    speech: text,
    ruby: ruby.map(({ at, reading }) => {
      const start = text.indexOf(at, from);
      from = start + at.length;
      return { start, length: at.length, reading };
    }),
  };
}

it("turns each ruby of a paragraph into a reading of its base text", () => {
  expect(
    rubyReadings(
      paragraph("小鳥遊さんは本気だ。", [
        { at: "小鳥遊", reading: "たかなし" },
        { at: "本気", reading: "マジ" },
      ]),
    ),
  ).toEqual([
    { surface: "小鳥遊", reading: "たかなし" },
    { surface: "本気", reading: "マジ" },
  ]);
});

it("reads nothing from a paragraph without ruby", () => {
  expect(rubyReadings({ text: "本文。", speech: "本文。" })).toEqual([]);
});

function text(value: string): ContentNode {
  return { type: "text", text: value };
}

function ruby(...pairs: [string, string][]): ContentNode {
  return {
    type: "element",
    tag: "ruby",
    children: pairs.flatMap(([base, reading]) => [
      text(base),
      { type: "element", tag: "rt", children: [text(reading)] },
    ]),
  };
}

function parsed(...nodes: ContentNode[]): Paragraph {
  return parseChapter(nodes).paragraphs[0];
}

it("joins ruby set one character at a time within one ruby into the word they spell", () => {
  expect(
    rubyReadings(
      parsed(
        ruby(["一", "いっ"], ["生", "しょう"], ["懸", "けん"], ["命", "めい"]),
        text("に走る。"),
      ),
    ),
  ).toEqual([{ surface: "一生懸命", reading: "いっしょうけんめい" }]);
});

it("keeps separate ruby side by side as separate words, as web novels set a family and a given name", () => {
  expect(
    rubyReadings(
      parsed(
        text("　"),
        ruby(["菜月", "なつき"]),
        ruby(["昴", "すばる"]),
        text("は平成日本生まれ。"),
      ),
    ),
  ).toEqual([{ surface: "菜月", reading: "なつき" }]);
});

it("leaves out a single character, which would misread the words it is part of", () => {
  expect(
    rubyReadings(
      paragraph("彼は生きる。", [
        { at: "彼", reading: "かれ" },
        { at: "生", reading: "い" },
      ]),
    ),
  ).toEqual([]);
});

it("leaves out emphasis dots, readings that are not kana, and base text that is already kana", () => {
  expect(
    rubyReadings(
      paragraph("大事な魔法と、すごい世界。", [
        { at: "大事", reading: "・・" },
        { at: "魔法", reading: "magic" },
        { at: "すごい", reading: "スゴイ" },
        { at: "世界", reading: "世界" },
      ]),
    ),
  ).toEqual([]);
});

it("keeps katakana readings with long vowels and middle dots", () => {
  expect(
    rubyReadings(
      paragraph("英雄と人名。", [
        { at: "英雄", reading: "ヒーロー" },
        { at: "人名", reading: "ジョン・ドウ" },
      ]),
    ),
  ).toEqual([
    { surface: "英雄", reading: "ヒーロー" },
    { surface: "人名", reading: "ジョン・ドウ" },
  ]);
});

it("keeps the first reading when the same word has ruby twice in a paragraph", () => {
  expect(
    rubyReadings(
      paragraph("本気と、本気。", [
        { at: "本気", reading: "マジ" },
        { at: "本気", reading: "ほんき" },
      ]),
    ),
  ).toEqual([{ surface: "本気", reading: "マジ" }]);
});

it("keeps a reading that spaces a family name from a given name, as web novels write them", () => {
  expect(
    rubyReadings(
      paragraph("先輩の柊明海と我妻霧子だ。", [
        { at: "柊明海", reading: "ひいらぎ　あけみ" },
        { at: "我妻霧子", reading: "あがつま きりこ" },
      ]),
    ),
  ).toEqual([
    { surface: "柊明海", reading: "ひいらぎ　あけみ" },
    { surface: "我妻霧子", reading: "あがつま きりこ" },
  ]);
});
