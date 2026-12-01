import * as Clipboard from "expo-clipboard";
import { StyleSheet } from "react-native";

import { NativeButton } from "@/components/NativeButton";
import { colors } from "@/constants/theme";

const acceptedContentTypes: Clipboard.AcceptedContentType[] = [
  "url",
  "plain-text",
];

interface PasteUrlButtonProps {
  onPaste: (text: string) => void;
  onUnreadable: () => void;
}

export function PasteUrlButton({ onPaste, onUnreadable }: PasteUrlButtonProps) {
  if (Clipboard.isPasteButtonAvailable) {
    return (
      <Clipboard.ClipboardPasteButton
        testID="paste-url"
        acceptedContentTypes={acceptedContentTypes}
        backgroundColor={colors.surface}
        foregroundColor={colors.text}
        cornerStyle="capsule"
        displayMode="iconAndLabel"
        style={styles.paste}
        onPress={(data) => {
          if (data.type === "text") {
            onPaste(data.text);
          } else {
            onUnreadable();
          }
        }}
      />
    );
  }
  return (
    <NativeButton
      label="貼り付け"
      icon="paste"
      variant="outlined"
      onPress={() => {
        Clipboard.getStringAsync().then(onPaste, onUnreadable);
      }}
    />
  );
}

const styles = StyleSheet.create({
  paste: { width: 112, height: 40 },
});
