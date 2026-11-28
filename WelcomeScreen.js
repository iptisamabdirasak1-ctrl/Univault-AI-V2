import { useEffect, useRef, useState } from "react";
import { View, Text, Image, StyleSheet, Animated, Dimensions } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { colors, spacing, radius, font } from "../theme";
import { Ionicons } from '@expo/vector-icons';

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

const CONFETTI_ITEMS = [
  { left: "8%", delay: 0, color: "#D97706", size: 10 },
  { left: "18%", delay: 140, color: "#4C1D95", size: 12 },
  { left: "28%", delay: 60, color: "#F59E0B", size: 9 },
  { left: "38%", delay: 220, color: "#7C3AED", size: 11 },
  { left: "50%", delay: 90, color: "#D97706", size: 12 },
  { left: "62%", delay: 180, color: "#4C1D95", size: 10 },
  { left: "73%", delay: 40, color: "#F59E0B", size: 11 },
  { left: "84%", delay: 200, color: "#7C3AED", size: 9 },
  { left: "92%", delay: 110, color: "#D97706", size: 10 },
];

function ConfettiPiece({ left, delay, color, size, active }) {
  const fallAnim = useRef(new Animated.Value(-30)).current;
  const spinAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active) return;
    Animated.parallel([
      Animated.timing(fallAnim, {
        toValue: SCREEN_HEIGHT + 40,
        duration: 2100,
        delay,
        useNativeDriver: true,
      }),
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 2100,
        delay,
        useNativeDriver: true,
      }),
    ]).start();
  }, [active, delay, fallAnim, spinAnim]);

  if (!active) return null;

  const rotate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.confetti,
        {
          left,
          width: size,
          height: size * 1.4,
          backgroundColor: color,
          transform: [{ translateY: fallAnim }, { rotate }],
        },
      ]}
    />
  );
}

export default function WelcomeScreen({ navigation, route }) {
  const [username, setUsername] = useState("");
  const [showConfetti, setShowConfetti] = useState(false);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const logoLiftAnim = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    let active = true;

    const init = async () => {
      const savedName = await AsyncStorage.getItem("studentName");
      if (!active) return;

      const isNew = Boolean(route?.params?.isNewUser);
      setUsername(savedName || "");
      setShowConfetti(isNew && Boolean(savedName));

      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(logoLiftAnim, {
          toValue: -16,
          duration: 850,
          useNativeDriver: true,
        }),
      ]).start();

      setTimeout(() => {
        if (!active) return;
        if (savedName) {
          navigation.replace("Main");
        } else {
          navigation.replace("Login");
        }
      }, isNew ? 2300 : 1700);
    };

    init();

    return () => {
      active = false;
    };
  }, [navigation, route, fadeAnim, logoLiftAnim]);

  return (
    <View style={styles.screen}>
      {CONFETTI_ITEMS.map((item, idx) => (
        <ConfettiPiece
          key={idx}
          left={item.left}
          delay={item.delay}
          color={item.color}
          size={item.size}
          active={showConfetti}
        />
      ))}

      <Animated.View
        style={[
          styles.centerBox,
          {
            opacity: fadeAnim,
          },
        ]}
      >
        <Animated.View
          style={[
            styles.logoFrame,
            {
              transform: [{ translateY: logoLiftAnim }],
            },
          ]}
        >
          <Ionicons name="book-open-outline" size={56} color="#6D28D9" />
          <Image
            source={require("../assets/splash.png")}
            style={styles.logoImage}
            resizeMode="contain"
          />
        </Animated.View>

        {username ? (
          <>
            <Text style={styles.welcomeLabel}>Welcome</Text>
            <Text style={styles.usernameText}>{username}</Text>
            <Text style={styles.appSub}>to UniVault AI</Text>
          </>
        ) : (
          <>
            <Text style={styles.appName}>UniVault AI</Text>
            <Text style={styles.appSub}>Smart Courses, Lessons & AI Study</Text>
          </>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
    overflow: "hidden",
  },
  confetti: {
    position: "absolute",
    top: 0,
    borderRadius: 2,
    zIndex: 10,
  },
  centerBox: {
    alignItems: "center",
    zIndex: 5,
  },
  logoFrame: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    marginBottom: 14,
    backgroundColor: "transparent",
    borderWidth: 0,
    elevation: 0,
  },
  logoImage: {
    width: 56,
    height: 56,
  },
  welcomeLabel: {
    fontSize: 20,
    fontWeight: "600",
    color: colors.accent,
  },
  usernameText: {
    fontSize: 30,
    fontWeight: "bold",
    color: colors.primaryDark,
    marginTop: 2,
  },
  appName: {
    fontSize: 28,
    fontWeight: "bold",
    color: colors.primaryDark,
  },
  appSub: {
    fontSize: font.small,
    color: colors.primary,
    marginTop: spacing.xs,
    fontWeight: "600",
  },
});
