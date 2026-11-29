import type { ContentNode } from "@/features/books/book";

export type RubyAnnotation = {
  start: number;
  length: number;
  reading: string;
  joined?: true;
};
export type Paragraph = {
  text: string;
  speech: string;
  ruby?: RubyAnnotation[];
};
export type Step = "paragraph" | "chapter";
export type Position = { chapterIndex: number; paragraphIndex: number };
export type Block =
  | {
      kind: "paragraph";
      index: number;
      startsBlock: boolean;
      heading?: true;
    }
  | { kind: "image"; uri: string; alt: string };
type TextUnit = {
  text: string;
  speech: string;
  ruby?: RubyAnnotation[];
  heading?: "start" | "end";
};
type Unit = TextUnit | { image: { uri: string; alt: string } };

export function isEmphasisReading(reading: string): boolean {
  return /^[・･﹅﹆•●○◦、]+$/u.test(reading);
}

function plainText(nodes: ContentNode[]): string {
  return nodes
    .map((node) => {
      if (node.type === "text") {
        return node.text;
      }
      return node.type === "element" && node.tag !== "rt" && node.tag !== "rp"
        ? plainText(node.children)
        : "";
    })
    .join("");
}

function rubyUnit(children: ContentNode[]): TextUnit {
  let text = "";
  let speech = "";
  let pending = "";
  let start = -1;
  const ruby: RubyAnnotation[] = [];
  for (const child of children) {
    const tag = child.type === "element" ? child.tag : null;
    if (tag === "rt" && pending && child.type === "element") {
      const reading = plainText(child.children) || pending;
      speech += isEmphasisReading(reading) ? pending : reading;
      ruby.push({
        start,
        length: pending.length,
        reading,
        ...(ruby.length > 0 && { joined: true as const }),
      });
    }
    if (tag === "rt") {
      pending = "";
      start = -1;
    } else if (tag !== "rp") {
      const value = plainText([child]);
      if (value && start < 0) {
        start = text.length;
      }
      text += value;
      pending += value;
    }
  }
  return { text, speech: speech + pending, ruby };
}

function* blockUnits(tag: string, children: ContentNode[]): Generator<Unit> {
  const block = /^(?:p|div|h[1-6]|blockquote|li|br|hr)$/.test(tag);
  const heading = /^h[1-6]$/.test(tag);
  if (block) {
    yield {
      text: "\n",
      speech: "\n",
      ...(heading && { heading: "start" as const }),
    };
  }
  yield* units(children);
  if (block) {
    yield {
      text: "\n",
      speech: "\n",
      ...(heading && { heading: "end" as const }),
    };
  }
}

function* units(nodes: ContentNode[]): Generator<Unit> {
  for (const node of nodes) {
    if (node.type === "image") {
      yield { image: { uri: node.uri, alt: node.alt } };
    } else if (node.type === "text") {
      for (const character of node.text) {
        yield { text: character, speech: character };
      }
    } else if (node.tag === "ruby") {
      yield rubyUnit(node.children);
    } else if (node.tag !== "rt" && node.tag !== "rp") {
      yield* blockUnits(node.tag, node.children);
    }
  }
}

interface ParsedChapter {
  paragraphs: Paragraph[];
  blocks: Block[];
}

const parsed = new WeakMap<ContentNode[], ParsedChapter>();

export function parseChapter(nodes: ContentNode[]): ParsedChapter {
  const known = parsed.get(nodes);
  if (known) {
    return known;
  }
  const result = parseNodes(nodes);
  parsed.set(nodes, result);
  return result;
}

function parseNodes(nodes: ContentNode[]): ParsedChapter {
  const paragraphs: Paragraph[] = [];
  const blocks: Block[] = [];
  let current: Paragraph = { text: "", speech: "" };
  let currentRuby: RubyAnnotation[] = [];
  let boundary = false;
  let heading = false;
  function flush() {
    const trimmed = current.text.replace(/^[^\S　]+/u, "");
    const lead = current.text.length - trimmed.length;
    const paragraph = {
      text: trimmed.trimEnd(),
      speech: current.speech.trim(),
    };
    if (paragraph.text.trim() && paragraph.speech) {
      blocks.push({
        kind: "paragraph",
        index: paragraphs.length,
        startsBlock: boundary && blocks.length > 0,
        ...(heading && { heading: true as const }),
      });
      const ruby = currentRuby.flatMap((annotation) =>
        annotation.start >= lead
          ? [{ ...annotation, start: annotation.start - lead }]
          : [],
      );
      paragraphs.push(ruby.length ? { ...paragraph, ruby } : paragraph);
      boundary = false;
    }
    current = { text: "", speech: "" };
    currentRuby = [];
  }
  for (const unit of units(nodes)) {
    if ("image" in unit) {
      flush();
      blocks.push({ kind: "image", ...unit.image });
      boundary = true;
      continue;
    }
    if (unit.text === "\n" || unit.text === "\r") {
      flush();
      boundary = true;
      if (unit.heading) {
        heading = unit.heading === "start";
      }
      continue;
    }
    for (const annotation of unit.ruby ?? []) {
      currentRuby.push({
        ...annotation,
        start: current.text.length + annotation.start,
      });
    }
    current.text += unit.text;
    current.speech += unit.speech;
    if (current.speech.length >= 1000) {
      flush();
    }
  }
  flush();
  return { paragraphs, blocks };
}

export function toParagraphs(nodes: ContentNode[]): Paragraph[] {
  return parseChapter(nodes).paragraphs;
}

function length(paragraphs: Paragraph[], end = paragraphs.length): number {
  let total = 0;
  for (let index = 0; index < end; index += 1) {
    total += paragraphs[index].text.length;
  }
  return total;
}

export function bookProgress(
  chapters: Paragraph[][],
  position: Position,
): { read: number; total: number } {
  let read = 0;
  let total = 0;
  chapters.forEach((paragraphs, chapterIndex) => {
    const size = length(paragraphs);
    total += size;
    if (chapterIndex < position.chapterIndex) {
      read += size;
    } else if (chapterIndex === position.chapterIndex) {
      read += length(paragraphs, position.paragraphIndex);
    }
  });
  return { read, total };
}

export function chapterProgress(
  paragraphs: Paragraph[],
  paragraphIndex: number,
): { read: number; total: number } {
  return {
    read: length(paragraphs, paragraphIndex),
    total: length(paragraphs),
  };
}

export function positionAt(
  chapters: Paragraph[][],
  offset: number,
): Position | null {
  let remaining = offset;
  let last: Position | null = null;
  for (const [chapterIndex, paragraphs] of chapters.entries()) {
    for (const [paragraphIndex, paragraph] of paragraphs.entries()) {
      last = { chapterIndex, paragraphIndex };
      if (remaining < paragraph.text.length) {
        return last;
      }
      remaining -= paragraph.text.length;
    }
  }
  return last;
}

export function movePosition(
  chapters: Paragraph[][],
  position: Position,
  direction: -1 | 1,
  unit: Step = "paragraph",
  awaitsText: (chapterIndex: number) => boolean = () => false,
): Position | null {
  if (unit === "chapter") {
    const chapterIndex = position.chapterIndex + direction;
    return chapterIndex >= 0 && chapterIndex < chapters.length
      ? { chapterIndex, paragraphIndex: 0 }
      : null;
  }
  const paragraphIndex = position.paragraphIndex + direction;
  if (
    paragraphIndex >= 0 &&
    paragraphIndex < (chapters[position.chapterIndex]?.length ?? 0)
  ) {
    return { ...position, paragraphIndex };
  }
  for (
    let chapterIndex = position.chapterIndex + direction;
    chapterIndex >= 0 && chapterIndex < chapters.length;
    chapterIndex += direction
  ) {
    if (chapters[chapterIndex].length || awaitsText(chapterIndex)) {
      return {
        chapterIndex,
        paragraphIndex:
          direction === -1 ? Math.max(0, chapters[chapterIndex].length - 1) : 0,
      };
    }
  }
  return null;
}
