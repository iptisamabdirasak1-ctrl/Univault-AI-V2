import { useState, useEffect } from "react";
import { View, Text, StyleSheet, Alert } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import AppButton from "../components/AppButton";
import { colors, spacing, radius, font } from "../theme";

export default function ProfileScreen({ navigation }) {
  const [name, setName] = useState("");

  useEffect(() => {
    const loadName = async () => {
      const saved = await AsyncStorage.getItem("studentName");
      setName(saved || "Student");
    };
    loadName();
  }, []);

  const handleLogout = () => {
    Alert.alert(
      "Log out?",
      "Your courses and saved lessons stay in SQLite. You will return to login.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Log out",
          style: "destructive",
          onPress: async () => {
            await AsyncStorage.removeItem("studentName");
            navigation.getParent().replace("Login");
          },
        },
      ]
    );
  };

  return (
    <View style={styles.screen}>
      <View style={styles.avatar}>
        <Ionicons name="person" size={44} color="#FFFFFF" />
      </View>
      <Text style={styles.name}>{name}</Text>
      <Text style={styles.role}>University Student</Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>About Learn With Fatima</Text>
        <Text style={styles.cardText}>
          Built for the Mobile Application course at Borama University. Courses and lessons stay saved in SQLite until deleted, with AI Summary and Q&A inside each lesson.
        </Text>
      </View>

      <AppButton title="Log Out" color={colors.danger} onPress={handleLogout} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
    padding: spacing.lg,
    paddingTop: spacing.xl * 2,
    alignItems: "center",
  },
  avatar: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.accent,
  },
  name: {
    fontSize: font.title,
    fontWeight: "bold",
    color: colors.primaryDark,
    marginTop: spacing.md,
  },
  role: {
    fontSize: font.small,
    color: colors.muted,
    marginBottom: spacing.lg,
  },
  card: {
    width: "100%",
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 2,
  },
  cardTitle: {
    fontSize: font.body,
    fontWeight: "bold",
    color: colors.primary,
    marginBottom: spacing.xs,
  },
  cardText: {
    fontSize: font.small,
    color: colors.text,
    lineHeight: 20,
  },
});