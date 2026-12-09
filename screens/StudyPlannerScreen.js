import { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Modal,
  Alert,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import AppButton from "../components/AppButton";
import { colors, spacing, radius, font } from "../theme";

const STORAGE_KEY = "@univault_study_schedule_v1";

const DAYS_OF_WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function getWeekDates(baseDate) {
  const current = new Date(baseDate);
  const day = current.getDay(); // 0 = Sun, 1 = Mon...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(current);
  monday.setDate(current.getDate() + diffToMonday);

  return DAYS_OF_WEEK.map((label, index) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + index);
    const iso = d.toISOString().split("T")[0];
    return {
      label,
      dayNum: d.getDate(),
      iso,
    };
  });
}

function parseMinutes(durationText) {
  if (!durationText) return 0;
  const match = String(durationText).match(/(\d+)\s*(min|mins|minute|minutes|m)/i);
  if (match) return parseInt(match[1], 10) || 0;
  const hrMatch = String(durationText).match(/(\d+(?:\.\d+)?)\s*(hr|hrs|hour|hours|h)/i);
  if (hrMatch) return Math.round((parseFloat(hrMatch[1]) || 0) * 60);
  return 0;
}

export default function StudyPlannerScreen({ navigation }) {
  const todayIso = new Date().toISOString().split("T")[0];

  const [schedules, setSchedules] = useState([]);
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [selectedDateIso, setSelectedDateIso] = useState(todayIso);
  const [modalVisible, setModalVisible] = useState(false);

  const [courseTitle, setCourseTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [timeSlot, setTimeSlot] = useState("");
  const [durationText, setDurationText] = useState("");

  useEffect(() => {
    loadSchedules();
  }, []);

  const loadSchedules = async () => {
    try {
      const saved = await AsyncStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setSchedules(parsed);
        }
      }
    } catch (error) {
      Alert.alert(
        "Load Error",
        error.message || "Could not load your study schedule."
      );
    }
  };

  const saveSchedulesToStorage = async (nextList) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(nextList));
      setSchedules(nextList);
    } catch (error) {
      Alert.alert(
        "Save Error",
        error.message || "Could not save your study schedule."
      );
    }
  };

  const handleShiftWeek = (deltaWeeks) => {
    const next = new Date(anchorDate);
    next.setDate(next.getDate() + deltaWeeks * 7);
    setAnchorDate(next);
    const week = getWeekDates(next);
    if (!week.some((d) => d.iso === selectedDateIso)) {
      setSelectedDateIso(week[0].iso);
    }
  };

  const handleAddSchedule = async () => {
    if (!courseTitle.trim() && !topic.trim()) {
      Alert.alert(
        "Details required",
        "Please enter a course name or study topic."
      );
      return;
    }

    const newItem = {
      id: String(Date.now()),
      dateIso: selectedDateIso,
      course: courseTitle.trim() || "General Study",
      topic: topic.trim() || "Study Session",
      time: timeSlot.trim() || "10:00 AM",
      duration: durationText.trim() || "45 min",
      done: false,
    };

    const updated = [newItem, ...schedules];
    await saveSchedulesToStorage(updated);

    setCourseTitle("");
    setTopic("");
    setTimeSlot("");
    setDurationText("");
    setModalVisible(false);
  };

  const handleToggleDone = async (id) => {
    const updated = schedules.map((item) =>
      item.id === id ? { ...item, done: !item.done } : item
    );
    await saveSchedulesToStorage(updated);
  };

  const handleDeleteSchedule = (item) => {
    Alert.alert(
      "Delete session?",
      `Remove "${item.topic}" from your study planner?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            const updated = schedules.filter((s) => s.id !== item.id);
            await saveSchedulesToStorage(updated);
          },
        },
      ]
    );
  };

  const weekDays = useMemo(() => getWeekDates(anchorDate), [anchorDate]);
  const monthLabel = `${MONTHS[anchorDate.getMonth()]} ${anchorDate.getFullYear()}`;

  const dayItems = useMemo(
    () =>
      schedules.filter((item) => {
        if (item.dateIso) return item.dateIso === selectedDateIso;
        return selectedDateIso === todayIso;
      }),
    [schedules, selectedDateIso, todayIso]
  );

  const pendingCount = dayItems.filter((item) => !item.done).length;
  const totalMinutes = dayItems.reduce(
    (sum, item) => sum + parseMinutes(item.duration),
    0
  );

  return (
    <View style={styles.screen}>
      {/* TOP BAR */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={8}>
          <Ionicons name="arrow-back" size={24} color={colors.primaryDark} />
        </TouchableOpacity>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* TITLE */}
        <Text style={styles.heroTitle}>Study{"\n"}Planner !</Text>

        {/* MONTH SWITCHER */}
        <View style={styles.monthRow}>
          <TouchableOpacity
            onPress={() => handleShiftWeek(-1)}
            style={styles.monthArrow}
            activeOpacity={0.75}
          >
            <Ionicons name="chevron-back" size={18} color={colors.primaryDark} />
          </TouchableOpacity>

          <View style={styles.monthPill}>
            <Text style={styles.monthText}>{monthLabel}</Text>
          </View>

          <TouchableOpacity
            onPress={() => handleShiftWeek(1)}
            style={styles.monthArrow}
            activeOpacity={0.75}
          >
            <Ionicons name="chevron-forward" size={18} color={colors.primaryDark} />
          </TouchableOpacity>
        </View>

        {/* 7-DAY STRIP */}
        <View style={styles.weekStrip}>
          {weekDays.map((d) => {
            const isSelected = d.iso === selectedDateIso;
            return (
              <TouchableOpacity
                key={d.iso}
                onPress={() => setSelectedDateIso(d.iso)}
                style={[styles.dayCol, isSelected && styles.dayColSelected]}
                activeOpacity={0.8}
              >
                <Text style={[styles.dayName, isSelected && styles.dayTextSelected]}>
                  {d.label}
                </Text>
                <Text style={[styles.dayNum, isSelected && styles.dayTextSelected]}>
                  {d.dayNum}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* TWO STAT CARDS: PENDING & TOTAL TIME */}
        <View style={styles.statsGrid}>
          <View style={[styles.statCard, styles.pendingCard]}>
            <View style={styles.statCardTop}>
              <Ionicons name="document-text-outline" size={16} color={colors.primaryDark} />
              <Text style={styles.statCardLabel}>Pending</Text>
            </View>
            <Text style={styles.statBigValue}>{pendingCount}</Text>
            <Text style={styles.statSubLabel}>Tasks</Text>
          </View>

          <View style={[styles.statCard, styles.totalCard]}>
            <View style={styles.statCardTop}>
              <Ionicons name="time-outline" size={16} color={colors.primaryDark} />
              <Text style={styles.statCardLabel}>Total</Text>
            </View>
            <Text style={styles.statBigValue}>
              {totalMinutes > 0 ? `${totalMinutes}min` : "0min"}
            </Text>
            <Text style={styles.statSubLabel}>Time</Text>
          </View>
        </View>

        {/* TODAY'S SCHEDULE HEADER */}
        <View style={styles.scheduleHeader}>
          <Text style={styles.scheduleHeading}>
            {selectedDateIso === todayIso ? "Today's Schedule" : `Schedule (${selectedDateIso})`}
          </Text>

          <TouchableOpacity
            onPress={() => setModalVisible(true)}
            style={styles.inlineAddBtn}
            activeOpacity={0.85}
          >
            <Ionicons name="add" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* SCHEDULE LIST */}
        {dayItems.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              No sessions scheduled for this day. Tap + to add a task or study block.
            </Text>
          </View>
        ) : (
          dayItems.map((item) => (
            <View key={item.id} style={styles.taskCard}>
              <TouchableOpacity
                onPress={() => handleToggleDone(item.id)}
                style={styles.radioBtn}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={item.done ? "checkmark-circle" : "ellipse-outline"}
                  size={22}
                  color={item.done ? colors.accent : colors.primary}
                />
              </TouchableOpacity>

              <View style={styles.taskBody}>
                <Text style={[styles.taskTitle, item.done && styles.taskTitleDone]}>
                  {item.topic}
                </Text>
                <Text style={styles.taskCourse}>{item.course}</Text>
                <View style={styles.taskMetaRow}>
                  <Ionicons name="time-outline" size={13} color={colors.muted} />
                  <Text style={styles.taskMetaText}>
                    {item.time}
                    {item.duration ? `  ${item.duration}` : ""}
                  </Text>
                </View>
              </View>

              <TouchableOpacity onPress={() => handleDeleteSchedule(item)} hitSlop={8}>
                <Ionicons name="trash-outline" size={18} color={colors.danger} />
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>

      {/* ADD SESSION MODAL */}
      <Modal
        animationType="slide"
        transparent
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Add Study Session</Text>

            <TextInput
              value={topic}
              onChangeText={setTopic}
              placeholder="Task or topic (e.g. Calculus Assignment)"
              placeholderTextColor={colors.muted}
              style={styles.input}
              maxLength={100}
            />

            <TextInput
              value={courseTitle}
              onChangeText={setCourseTitle}
              placeholder="Course (e.g. Mathematics)"
              placeholderTextColor={colors.muted}
              style={styles.input}
              maxLength={60}
            />

            <TextInput
              value={timeSlot}
              onChangeText={setTimeSlot}
              placeholder="Time (e.g. 10:00 AM)"
              placeholderTextColor={colors.muted}
              style={styles.input}
              maxLength={30}
            />

            <TextInput
              value={durationText}
              onChangeText={setDurationText}
              placeholder="Duration (e.g. 60 min)"
              placeholderTextColor={colors.muted}
              style={styles.input}
              maxLength={25}
            />

            <AppButton title="Save Session" onPress={handleAddSchedule} />

            <View style={{ height: spacing.sm }} />

            <AppButton
              title="Cancel"
              color={colors.muted}
              onPress={() => setModalVisible(false)}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#FBF9FF",
    paddingTop: spacing.xl * 1.4,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xs,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl * 2,
  },
  heroTitle: {
    fontSize: 32,
    fontWeight: "bold",
    color: colors.primaryDark,
    lineHeight: 38,
    marginBottom: spacing.md,
  },
  monthRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  monthArrow: {
    padding: 6,
  },
  monthPill: {
    backgroundColor: colors.softPurple,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.lg,
  },
  monthText: {
    fontSize: font.small,
    fontWeight: "bold",
    color: colors.primaryDark,
  },
  weekStrip: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: spacing.lg,
  },
  dayCol: {
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 7,
    borderRadius: 18,
    minWidth: 40,
  },
  dayColSelected: {
    backgroundColor: colors.primary,
  },
  dayName: {
    fontSize: 11,
    color: colors.muted,
    marginBottom: 4,
  },
  dayNum: {
    fontSize: font.small,
    fontWeight: "bold",
    color: colors.text,
  },
  dayTextSelected: {
    color: "#FFFFFF",
  },
  statsGrid: {
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  statCard: {
    flex: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pendingCard: {
    backgroundColor: "#FFFDF7",
  },
  totalCard: {
    backgroundColor: colors.softPurple,
  },
  statCardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: spacing.sm,
  },
  statCardLabel: {
    fontSize: font.small,
    fontWeight: "600",
    color: colors.primaryDark,
  },
  statBigValue: {
    fontSize: 22,
    fontWeight: "bold",
    color: colors.primaryDark,
  },
  statSubLabel: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 2,
  },
  scheduleHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  scheduleHeading: {
    fontSize: font.body,
    fontWeight: "bold",
    color: colors.primaryDark,
  },
  inlineAddBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyBox: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyText: {
    color: colors.muted,
    fontSize: font.small,
    lineHeight: 20,
  },
  taskCard: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
    alignItems: "flex-start",
  },
  radioBtn: {
    marginRight: spacing.sm,
    marginTop: 2,
  },
  taskBody: {
    flex: 1,
  },
  taskTitle: {
    fontSize: font.body,
    fontWeight: "bold",
    color: colors.primaryDark,
  },
  taskTitleDone: {
    textDecorationLine: "line-through",
    color: colors.muted,
  },
  taskCourse: {
    fontSize: font.small,
    color: colors.muted,
    marginTop: 2,
  },
  taskMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 6,
  },
  taskMetaText: {
    fontSize: 12,
    color: colors.muted,
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.lg,
  },
  sheetTitle: {
    fontSize: font.title,
    fontWeight: "bold",
    color: colors.primaryDark,
    marginBottom: spacing.md,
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
