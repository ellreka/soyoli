import { useState } from "react";
import { IconButton } from "@/components/IconButton";
import { NativeRow } from "@/components/NativeRow";
import { RowGroup } from "@/components/RowGroup";
import { NativeTextField } from "@/components/NativeTextField";
import { Image, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { Screen, Section } from "@/components/Screen";
import { colors } from "@/constants/theme";
import { useImportFiles } from "@/features/library/ImportFiles";
import {
  displayUrl,
  findWebAddress,
  resolveWebAddress,
} from "@/features/web/browser";
import { listedSites, type ListedSite } from "@/features/web/sites";
import { openInBrowser } from "@/features/web/openBrowser";

import { PasteUrlButton } from "./PasteUrlButton";

function ErrorText({ children }: { children: string }) {
  return (
    <Text accessibilityRole="alert" style={styles.error}>
      {children}
    </Text>
  );
}

interface AddressFieldProps {
  defaultValue: string;
  clearable: boolean;
  canOpen: boolean;
  onOpen: () => void;
  onChange: (value: string) => void;
  onClear: () => void;
  onSubmit: (value: string) => void;
}

function AddressField({
  defaultValue,
  clearable,
  canOpen,
  onOpen,
  onChange,
  onClear,
  onSubmit,
}: AddressFieldProps) {
  return (
    <View style={styles.addressRow}>
      <View style={styles.field}>
        <Icon name="globe" size={16} color={colors.secondary} />
        <NativeTextField
          accessibilityLabel="URLを入力"
          defaultValue={defaultValue}
          placeholder="URLを入力"
          keyboardType="url"
          returnKeyType="go"
          onChangeText={onChange}
          onSubmit={onSubmit}
        />
        {clearable && (
          <IconButton
            icon="x"
            label="入力を消す"
            size={16}
            color={colors.secondary}
            onPress={onClear}
          />
        )}
      </View>
      <IconButton
        icon="search"
        label="開く"
        size={18}
        filled={44}
        disabled={!canOpen}
        onPress={onOpen}
      />
    </View>
  );
}

function AddressBox() {
  const [text, setText] = useState("");
  const [filled, setFilled] = useState({ version: 0, text: "" });
  const [problem, setProblem] = useState<string | null>(null);

  function fill(value: string): void {
    setText(value);
    setFilled(({ version }) => ({ version: version + 1, text: value }));
    setProblem(null);
  }

  function open(value: string): void {
    const url = resolveWebAddress(value);
    if (url) {
      openInBrowser(url);
    } else {
      setProblem(value.trim() === "" ? null : "URLを入力してください。");
    }
  }

  return (
    <View style={styles.search}>
      <AddressField
        key={filled.version}
        defaultValue={filled.text}
        clearable={text !== ""}
        onChange={(value) => {
          setText(value);
          setProblem(null);
        }}
        onClear={() => {
          fill("");
        }}
        onSubmit={open}
        canOpen={text.trim() !== ""}
        onOpen={() => {
          open(text);
        }}
      />
      <View style={styles.pasteRow}>
        <PasteUrlButton
          onPaste={(pasted) => {
            fill(findWebAddress(pasted) ?? pasted.trim());
          }}
          onUnreadable={() => {
            setProblem("クリップボードを読み取れませんでした。");
          }}
        />
      </View>
      {problem && <ErrorText>{problem}</ErrorText>}
    </View>
  );
}

// WORKAROUND: プラットフォームの行には画像を置く場所がない。サイトのアイコンは行の前に置き、押すと行と同じことをする。
function SiteRow({ site }: { site: ListedSite }) {
  const [failed, setFailed] = useState(false);
  function open(): void {
    openInBrowser(site.url);
  }
  return (
    <NativeRow
      title={site.name}
      detail={displayUrl(site.url)}
      accessibilityLabel={`${site.name}を開く`}
      onPress={open}
      leading={
        <View
          accessible={false}
          importantForAccessibility="no"
          pointerEvents="none"
          style={styles.siteIcon}
        >
          {failed ? (
            <Icon name="globe" size={18} color={colors.secondary} />
          ) : (
            <Image
              testID={`site-icon-${displayUrl(site.url)}`}
              source={{ uri: site.iconUrl }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
              onError={() => {
                setFailed(true);
              }}
            />
          )}
        </View>
      }
      action={{
        label: "ランキング",
        accessibilityLabel: `${site.name}のランキング`,
        variant: "outlined",
        onPress: () => {
          openInBrowser(site.rankingUrl);
        },
      }}
    />
  );
}

export default function HomeScreen() {
  const { importing, progress, result, start } = useImportFiles();
  const failed = result?.failed ?? [];

  return (
    <Screen title="ホーム">
      <AddressBox />
      <Section title="対応サイト">
        <RowGroup>
          {listedSites.map((site) => (
            <SiteRow key={site.url} site={site} />
          ))}
        </RowGroup>
      </Section>
      <Section title="ファイルから追加">
        <RowGroup>
          <NativeRow
            title="ファイルを取り込む"
            detail={
              importing
                ? progress && progress.total > 1
                  ? `読み込み中…（${progress.done + 1} / ${progress.total}）`
                  : "読み込み中…"
                : "対応形式：.epub / .pdf（複数選べます）"
            }
            disabled={importing}
            onPress={start}
          />
        </RowGroup>
        {failed.map((failure) => (
          <ErrorText key={`${failure.name}\n${failure.message}`}>
            {failure.name
              ? `${failure.name}: ${failure.message}`
              : failure.message}
          </ErrorText>
        ))}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  siteIcon: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: 8,
    backgroundColor: colors.background,
  },
  search: { gap: 12 },
  addressRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  pasteRow: { flexDirection: "row" },
  field: {
    flex: 1,
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingLeft: 14,
    paddingRight: 2,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  error: { color: colors.text, fontWeight: "400", fontSize: 13 },
});
