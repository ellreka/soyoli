import { router, useLocalSearchParams } from "expo-router";
import { Alert, StyleSheet, Text, View } from "react-native";

import { NativeButton } from "@/components/NativeButton";
import { NativeTextField } from "@/components/NativeTextField";
import { Screen, Section } from "@/components/Screen";
import { colors } from "@/constants/theme";
import { sourceName } from "@/features/books/book";
import { useLibrary } from "@/features/library/Library";
import { displayUrl } from "@/features/web/browser";
import { workUrlOf } from "@/features/web/sites";
import { useDictionary } from "./Dictionary";
import { dictionaryParams } from "./DictionaryEditScreen";
import {
  booksUsing,
  type DictionarySet,
  type DictionaryScope,
} from "./entries";
import {
  entryRows,
  ReadingList,
  readingOf,
  type ReadingRow,
} from "./ReadingList";
import { RubyLearningRow } from "./RubyLearningRow";
import { activeSystemRules, systemRules } from "./system";

function back(): void {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace("/settings/dictionary");
  }
}

function SetUsers({ set }: { set: DictionarySet }) {
  const { dictionary } = useDictionary();
  const { books } = useLibrary();
  const users = booksUsing(dictionary, set.id);
  if (users.length === 0) {
    return (
      <Text style={styles.note}>
        使っている作品はありません。作品を開き、メニューの「読み方辞書」から選べます。
      </Text>
    );
  }
  return (
    <View style={styles.card}>
      {users.map((bookId) => {
        const book = books.find((item) => item.id === bookId);
        const kept = dictionary.assigned[bookId];
        const url = kept?.url ?? workUrlOf(bookId);
        const title = book?.title ?? kept?.title;
        return (
          <View key={bookId} style={styles.user}>
            <Text style={styles.userTitle} numberOfLines={2}>
              {title ?? (url ? displayUrl(url) : bookId)}
            </Text>
            <Text style={styles.userDetail} numberOfLines={1}>
              {book
                ? (sourceName(book.source) ?? (url ? displayUrl(url) : ""))
                : ["本棚にない作品", title && url ? displayUrl(url) : ""]
                    .filter(Boolean)
                    .join(" · ")}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function SetDetails({ set }: { set: DictionarySet }) {
  const { rename, setRubyLearning } = useDictionary();
  return (
    <>
      <Section title="名前">
        <View style={styles.input}>
          <NativeTextField
            accessibilityLabel="辞書の名前"
            defaultValue={set.name}
            onChangeText={(name) => {
              if (name.trim()) {
                rename(set.id, name.trim());
              }
            }}
          />
        </View>
      </Section>
      <Section title="この辞書を使う作品">
        <SetUsers set={set} />
      </Section>
      <RubyLearningRow
        label="この辞書を使う作品のルビを辞書に自動登録"
        enabled={!set.rubyOff}
        onChange={(enabled) => {
          setRubyLearning({ setId: set.id }, enabled);
        }}
      />
    </>
  );
}

function DeleteSetButton({ set }: { set: DictionarySet }) {
  const { destroy } = useDictionary();
  return (
    <NativeButton
      label="この辞書を削除"
      variant="text"
      fill
      onPress={() => {
        Alert.alert(
          "この辞書を削除しますか？",
          `「${set.name}」と、登録されている読み${set.entries.length}件を削除します。この操作は取り消せません。`,
          [
            { text: "キャンセル", style: "cancel" },
            {
              text: "削除",
              style: "destructive",
              onPress: () => {
                destroy(set.id);
                back();
              },
            },
          ],
        );
      }}
    />
  );
}

function systemRows(
  systemOff: readonly string[] | undefined,
  setSystemEnabled: (ruleId: string, enabled: boolean) => void,
): ReadingRow[] {
  const active = activeSystemRules(systemOff);
  return systemRules.map((rule) => ({
    key: rule.id,
    name: rule.description,
    input: rule.surface,
    reading: readingOf(rule),
    description: rule.description,
    enabled: active.includes(rule),
    setEnabled: (enabled) => {
      setSystemEnabled(rule.id, enabled);
    },
  }));
}

function titleOf(system: boolean, set: DictionarySet | undefined): string {
  if (system) {
    return "システム辞書";
  }
  return set ? set.name : "すべての作品";
}

export default function DictionarySetScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { dictionary, setEnabled, setSystemEnabled } = useDictionary();
  const system = id === "system";
  const set = dictionary.sets.find((item) => item.id === id);
  if (!system && id !== "common" && !set) {
    return (
      <Screen title="読み方辞書" onBack={back}>
        <Text style={styles.note}>この辞書は見つかりません。</Text>
      </Screen>
    );
  }
  const scope: DictionaryScope = set ? { setId: set.id } : "common";
  const rows = system
    ? systemRows(dictionary.systemOff, setSystemEnabled)
    : entryRows(set ? set.entries : dictionary.common, scope, setEnabled);

  return (
    <Screen title={titleOf(system, set)} onBack={back}>
      {system && (
        <Text style={styles.note}>
          アプリに組み込まれた読み方です。すべての作品に適用され、登録した読みやルビの読みが優先されます。編集はできません。
        </Text>
      )}
      {set && <SetDetails set={set} />}
      <Section title={`読み（${rows.length}件）`}>
        <ReadingList rows={rows} />
        {!system && (
          <NativeButton
            label="読みを追加"
            variant="outlined"
            fill
            onPress={() => {
              router.push({
                pathname: "/dictionary",
                params: dictionaryParams({
                  surface: "",
                  set: set ? set.id : "common",
                }),
              });
            }}
          />
        )}
      </Section>
      {set && <DeleteSetButton set={set} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: { color: colors.secondary, fontSize: 13, lineHeight: 22 },
  input: {
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  card: {
    borderRadius: 10,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  user: {
    justifyContent: "center",
    gap: 2,
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  userTitle: { color: colors.text, fontSize: 15 },
  userDetail: { color: colors.secondary, fontSize: 12 },
});
