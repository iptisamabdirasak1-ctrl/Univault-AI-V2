import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Image,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import AppButton from "../components/AppButton";
import { colors, spacing, radius, font } from "../theme";

export default function LoginScreen({ navigation }) {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");

  const handleLogin = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      Alert.alert("Username required", "Please enter your username to continue.");
      return;
    }
    await AsyncStorage.setItem("studentName", trimmed);
    navigation.replace("Welcome", { isNewUser: true });
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.logoBox}>
        <Image
          source={require("../assets/splash.png")}
          style={styles.logo}
          resizeMode="contain"
        />
      </View>

      <Text style={styles.title}>UniVault AI</Text>
      <Text style={styles.subtitle}>
        Your courses, lessons & AI study space.
      </Text>

      <TextInput
        style={styles.input}
        placeholder="Username"
        placeholderTextColor={colors.muted}
        value={name}
        onChangeText={setName}
        returnKeyType="next"
      />

      <TextInput
        style={styles.input}
        placeholder="Password"
        placeholderTextColor={colors.muted}
        value={password}
        onChangeText={setPassword}
        secureTextEntry={true}
        returnKeyType="done"
        onSubmitEditing={handleLogin}
      />

      <AppButton title="Continue" onPress={handleLogin} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
 screen: {
    flex: 1,
    backgroundColor: "#FAF5FF",
    paddingHorizontal: 22,
    justifyContent: "center",
  },
  glowTopRight: {
    position: "absolute",
    top: -50,
    right: -40,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: "#E9D5FF",
    opacity: 0.55,
  },
  glowBottomLeft: {
    position: "absolute",
    bottom: -60,
    left: -40,
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: "#DDD6FE",
    opacity: 0.45,
  },
  logoBox: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    marginBottom: 14,
    backgroundColor: "transparent",
    borderWidth: 0,
  },

  logo: {
    width: 260,
    height: 150,
    backgroundColor: "transparent",
    resizeMode: "contain",
  },


  title: {
    fontSize: font.hero,
    fontWeight: "bold",
    color: colors.primaryDark,
    textAlign: "center",
    marginTop: -25,
  },
  subtitle: {
    fontSize: font.body,
    color: colors.muted,
    textAlign: "botto",
    marginTop: spacing.xs,
    marginBottom: spacing.xl
  },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    fontSize: font.body,
    color: colors.text,
    marginBottom: spacing.md,
  },
});
