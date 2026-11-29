import { createContext, useContext, type ReactNode } from "react";

import type { Book } from "@/features/books/book";
import { useLibrary } from "@/features/library/Library";
import { createStore, useStore } from "@/lib/store";
import { workPageOf } from "@/features/web/sites";
import {
  addEntry,
  addWorkReadings,
  assignSet,
  createSet,
  deleteSet,
  emptyDictionary,
  removeEntry,
  renameSet,
  setEntryEnabled,
  setRubyOff,
  setSystemRule,
  setWorkRubyOff,
  toDictionary,
  type Dictionary,
  type DictionaryEntry,
  type DictionaryScope,
  type FreshSet,
} from "./entries";
import { loadDictionary, saveDictionary } from "./dictionaryStorage";

export type RubyTarget = { bookId: string } | { setId: string };

interface DictionaryValue {
  dictionary: Dictionary;
  current: () => Dictionary;
  add: (scope: DictionaryScope, entry: DictionaryEntry) => void;
  remove: (scope: DictionaryScope, surface: string) => void;
  create: (name: string) => string;
  rename: (setId: string, name: string) => void;
  destroy: (setId: string) => void;
  assign: (bookId: string, setId: string | null) => void;
  setEnabled: (
    scope: DictionaryScope,
    surface: string,
    enabled: boolean,
  ) => void;
  setSystemEnabled: (ruleId: string, enabled: boolean) => void;
  learn: (book: Book, entries: readonly DictionaryEntry[]) => void;
  setRubyLearning: (target: RubyTarget, enabled: boolean) => void;
  replace: (dictionary: Dictionary) => void;
}

type Actions = Omit<DictionaryValue, "dictionary" | "current">;
type Change = (change: (current: Dictionary) => Dictionary) => void;

function ignore(): void {}

const DictionaryContext = createContext<DictionaryValue>({
  dictionary: emptyDictionary,
  current: () => emptyDictionary,
  add: ignore,
  remove: ignore,
  create: () => "",
  rename: ignore,
  destroy: ignore,
  assign: ignore,
  setEnabled: ignore,
  setSystemEnabled: ignore,
  learn: ignore,
  setRubyLearning: ignore,
  replace: ignore,
});

const idRadix = 36;
let created = 0;
function newSetId(): string {
  created += 1;
  return `set-${Date.now().toString(idRadix)}-${created}`;
}

function freshSetFor(bookId: string, book: Book | undefined): FreshSet {
  const url = book ? workPageOf(book.id, book.url) : null;
  return {
    id: newSetId(),
    name: book?.title ?? bookId,
    work: { title: book?.title, ...(url && { url }) },
  };
}

function withBookDetails(dictionary: Dictionary, books: Book[]): Dictionary {
  return {
    ...dictionary,
    sets: dictionary.sets.map((set) => {
      const title =
        set.id === `book:${set.name}`
          ? books.find((book) => book.id === set.name)?.title
          : undefined;
      return title ? { ...set, name: title } : set;
    }),
    assigned: Object.fromEntries(
      Object.entries(dictionary.assigned).map(([bookId, item]) => {
        const book = item.title
          ? undefined
          : books.find((candidate) => candidate.id === bookId);
        if (!book) {
          return [bookId, item];
        }
        const url = workPageOf(book.id, book.url);
        return [bookId, { ...item, title: book.title, ...(url && { url }) }];
      }),
    ),
  };
}

function entryActions(
  change: Change,
): Pick<
  Actions,
  "add" | "remove" | "setEnabled" | "setSystemEnabled" | "replace"
> {
  return {
    add: (scope, entry) => {
      change((current) => addEntry(current, scope, entry));
    },
    remove: (scope, surface) => {
      change((current) => removeEntry(current, scope, surface));
    },
    setEnabled: (scope, surface, enabled) => {
      change((current) => setEntryEnabled(current, scope, surface, enabled));
    },
    setSystemEnabled: (ruleId, enabled) => {
      change((current) => setSystemRule(current, ruleId, enabled));
    },
    replace: (next) => {
      change(() => next);
    },
  };
}

function setActions(
  change: Change,
  books: Book[],
): Pick<Actions, "create" | "rename" | "destroy" | "assign"> {
  return {
    create: (name) => {
      const id = newSetId();
      change((current) => createSet(current, id, name));
      return id;
    },
    rename: (setId, name) => {
      change((current) => renameSet(current, setId, name));
    },
    destroy: (setId) => {
      change((current) => deleteSet(current, setId));
    },
    assign: (bookId, setId) => {
      const book = books.find((item) => item.id === bookId);
      const url = book ? workPageOf(book.id, book.url) : null;
      change((current) =>
        assignSet(current, bookId, setId, {
          title: book?.title,
          url: url ?? undefined,
        }),
      );
    },
  };
}

function rubyActions(
  change: Change,
  books: Book[],
): Pick<Actions, "learn" | "setRubyLearning"> {
  return {
    learn: (book, entries) => {
      change((current) =>
        addWorkReadings(current, book.id, entries, freshSetFor(book.id, book)),
      );
    },
    setRubyLearning: (target, enabled) => {
      if ("setId" in target) {
        change((current) => setRubyOff(current, target.setId, !enabled));
        return;
      }
      const book = books.find((item) => item.id === target.bookId);
      change((current) =>
        setWorkRubyOff(
          current,
          target.bookId,
          !enabled,
          freshSetFor(target.bookId, book),
        ),
      );
    },
  };
}

export function DictionaryProvider({ children }: { children: ReactNode }) {
  const [dictionary, , store] = useStore(() =>
    createStore(toDictionary(loadDictionary())),
  );
  const { books } = useLibrary();

  function change(next: (current: Dictionary) => Dictionary): void {
    const before = store.get();
    store.update(next);
    const after = store.get();
    if (after !== before) {
      saveDictionary(withBookDetails(after, books));
    }
  }

  const value: DictionaryValue = {
    dictionary: withBookDetails(dictionary, books),
    current: store.get,
    ...entryActions(change),
    ...setActions(change, books),
    ...rubyActions(change, books),
  };

  return <DictionaryContext value={value}>{children}</DictionaryContext>;
}

export function useDictionary(): DictionaryValue {
  return useContext(DictionaryContext);
}
