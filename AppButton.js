import { TouchableOpacity, Text, StyleSheet } from "react-native";
import { colors, spacing, radius, font } from "../theme";

export default function AppButton({
  title,
  onPress,
  color = colors.primary,
  disabled = false,
}) {
  return (
    <TouchableOpacity
      style={[
        styles.button,
        { backgroundColor: color },
        disabled && styles.off,
      ]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.8}
    >
      <Text style={styles.text}>{title}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    alignItems: "center",
    width: "100%",
  },
  off: {
    opacity: 0.5,
  },
  text: {
    color: "#FFFFFF",
    fontSize: font.body,
    fontWeight: "bold",
  },
});