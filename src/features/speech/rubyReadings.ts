import {
  isEmphasisReading,
  type Paragraph,
  type RubyAnnotation,
} from "@/features/books/paragraphs";
import type { DictionaryEntry } from "@/features/dictionary/entries";

const shortestSurface = 2;
const kana = /^[ぁ-ゟ゠-ヿｦ-ﾟ]+$/u;
const spokenKana = /^[ぁ-ゟ゠-ヿｦ-ﾟ]+(?:\s+[ぁ-ゟ゠-ヿｦ-ﾟ]+)*$/u;

interface Word {
  start: number;
  end: number;
  reading: string;
}

function words(annotations: readonly RubyAnnotation[]): Word[] {
  const joined: Word[] = [];
  const sorted = annotations
    .filter(
      (annotation) =>
        !isEmphasisReading(annotation.reading) &&
        spokenKana.test(annotation.reading),
    )
    .sort((a, b) => a.start - b.start);
  for (const annotation of sorted) {
    const last = joined.at(-1);
    const end = annotation.start + annotation.length;
    if (last && annotation.joined && last.end === annotation.start) {
      joined[joined.length - 1] = {
        ...last,
        end,
        reading: last.reading + annotation.reading,
      };
    } else {
      joined.push({
        start: annotation.start,
        end,
        reading: annotation.reading,
      });
    }
  }
  return joined;
}

export function rubyReadings(paragraph: Paragraph): DictionaryEntry[] {
  const entries: DictionaryEntry[] = [];
  for (const word of words(paragraph.ruby ?? [])) {
    const surface = paragraph.text.slice(word.start, word.end);
    if (
      Array.from(surface).length >= shortestSurface &&
      !kana.test(surface) &&
      surface !== word.reading &&
      !entries.some((entry) => entry.surface === surface)
    ) {
      entries.push({ surface, reading: word.reading });
    }
  }
  return entries;
}
