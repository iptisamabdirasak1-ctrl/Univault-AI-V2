import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing, font } from "../theme";

export default function EmptyState({ icon, title, message }) {
  return (
    <View style={styles.box}>
      <Ionicons name={icon} size={64} color={colors.border} />
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: "center",
    paddingTop: spacing.xl * 2,
    paddingHorizontal: spacing.lg,
  },
  title: {
    fontSize: font.title,
    fontWeight: "bold",
    color: colors.text,
    marginTop: spacing.md,
  },
  message: {
    fontSize: font.body,
    color: colors.muted,
    textAlign: "center",
    marginTop: spacing.xs,
  },
});