import { StyleSheet, Text, View } from "react-native";

import { NativeSwitch } from "@/components/NativeSwitch";
import { colors } from "@/constants/theme";
import { usePlayback } from "@/features/player/Playback";

interface RubyLearningRowProps {
  label: string;
  enabled: boolean;
  onChange: (enabled: boolean) => void;
}

export function RubyLearningRow({
  label,
  enabled,
  onChange,
}: RubyLearningRowProps) {
  const { settings } = usePlayback();
  return (
    <View style={styles.card}>
      <View style={styles.text}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.note}>
          {settings.rubyToDictionary
            ? "読み上げる段落のルビの読みを、この辞書に自動で登録します。"
            : "設定の「ルビを辞書に自動登録」がオフです。"}
        </Text>
      </View>
      {settings.rubyToDictionary && (
        <View style={styles.toggle}>
          <NativeSwitch
            accessibilityLabel={label}
            value={enabled}
            onValueChange={onChange}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 10,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  text: {
    flex: 1,
    justifyContent: "center",
    gap: 2,
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  label: { color: colors.text, fontSize: 15 },
  note: { color: colors.secondary, fontSize: 12, lineHeight: 18 },
  toggle: { justifyContent: "center", paddingRight: 12 },
});
