import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing, radius, font } from "../theme";

export default function TaskCard({ task, onToggle, onDelete }) {
  const isDone = task.done === 1;

  return (
    <View style={styles.card}>
      <TouchableOpacity
        style={styles.left}
        onPress={onToggle}
        activeOpacity={0.7}
      >
        <Ionicons
          name={isDone ? "checkmark-circle" : "ellipse-outline"}
          size={26}
          color={isDone ? colors.primary : colors.muted}
        />
        <View style={styles.textArea}>
          <Text style={[styles.title, isDone && styles.strike]}>
            {task.title}
          </Text>
          <Text style={styles.course}>{task.course}</Text>
        </View>
      </TouchableOpacity>
      <TouchableOpacity onPress={onDelete} hitSlop={10}>
        <Ionicons name="trash-outline" size={22} color={colors.danger} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    elevation: 2,
  },
  left: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  textArea: {
    marginLeft: spacing.sm,
    flex: 1,
  },
  title: {
    fontSize: font.body,
    color: colors.text,
    fontWeight: "600",
  },
  strike: {
    textDecorationLine: "line-through",
    color: colors.muted,
  },
  course: {
    fontSize: font.small,
    color: colors.muted,
    marginTop: 2,
  },
});