import { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  Modal,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import TaskCard from "../components/TaskCard";
import EmptyState from "../components/EmptyState";
import AppButton from "../components/AppButton";
import {
  getAllCourses,
  addCourse,
  deleteCourse,
  getLessonsByCourse,
  addLesson,
  toggleLesson,
  deleteLesson,
} from "../data/database";
import { colors, spacing, radius, font } from "../theme";

function buildAiStudyPack(lesson) {
  const rawText = (lesson.content || "").trim();
  const sentences = rawText
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const summary =
    sentences.length > 0
      ? sentences.slice(0, 2).join(". ") + "."
      : `This lesson covers "${lesson.title}" from file ${lesson.file_name}.`;

  const firstPoint = sentences[0] || lesson.title;
  const secondPoint =
    sentences[1] ||
    `Key reference file: ${lesson.file_name} (saved permanently until deleted).`;

  const qa = [
    {
      q: `What is the main focus of "${lesson.title}"?`,
      a: firstPoint,
    },
    {
      q: `Which file and key details belong to this lesson?`,
      a: secondPoint,
    },
  ];

  return { summary, qa };
}

export default function TasksScreen() {
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [lessons, setLessons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [courseModalVisible, setCourseModalVisible] = useState(false);
  const [courseName, setCourseName] = useState("");
  const [courseCode, setCourseCode] = useState("");

  const [lessonModalVisible, setLessonModalVisible] = useState(false);
  const [lessonTitle, setLessonTitle] = useState("");
  const [fileName, setFileName] = useState("");
  const [lessonContent, setLessonContent] = useState("");

  const [activeLesson, setActiveLesson] = useState(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiTab, setAiTab] = useState("summary");

  const loadCoursesAndLessons = async (targetCourseId = null) => {
    const allCourses = await getAllCourses();
    setCourses(allCourses);

    const chosen =
      allCourses.find((c) => c.id === (targetCourseId ?? selectedCourse?.id)) ||
      allCourses[0] ||
      null;

    setSelectedCourse(chosen);

    if (chosen) {
      const rows = await getLessonsByCourse(chosen.id);
      setLessons(rows);
    } else {
      setLessons([]);
    }

    setLoading(false);
  };

  useEffect(() => {
    loadCoursesAndLessons();
  }, []);

  const handleSelectCourse = async (course) => {
    setSelectedCourse(course);
    const rows = await getLessonsByCourse(course.id);
    setLessons(rows);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadCoursesAndLessons(selectedCourse?.id);
    setRefreshing(false);
  };

  const handleAddCourse = async () => {
    if (!courseName.trim()) {
      Alert.alert("Course required", "Please enter a course name.");
      return;
    }
    await addCourse(courseName.trim(), courseCode.trim() || "COURSE");
    setCourseName("");
    setCourseCode("");
    setCourseModalVisible(false);
    await loadCoursesAndLessons();
  };

  const handleDeleteCourse = (course) => {
    Alert.alert(
      "Delete course?",
      `Delete "${course.name}" and all its saved lessons?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await deleteCourse(course.id);
            await loadCoursesAndLessons();
          },
        },
      ]
    );
  };

  const handleAddLesson = async () => {
    if (!selectedCourse) {
      Alert.alert("No course selected", "Create or select a course first.");
      return;
    }
    if (!lessonTitle.trim()) {
      Alert.alert("Title required", "Please enter a lesson or file title.");
      return;
    }

    await addLesson(
      selectedCourse.id,
      lessonTitle.trim(),
      fileName.trim() || `${lessonTitle.trim().replace(/\s+/g, "_")}.pdf`,
      lessonContent.trim() ||
        `Lesson notes for ${lessonTitle.trim()} in ${selectedCourse.name}.`
    );

    setLessonTitle("");
    setFileName("");
    setLessonContent("");
    setLessonModalVisible(false);
    await loadCoursesAndLessons(selectedCourse.id);
  };

  const handleToggleLesson = async (item) => {
    await toggleLesson(item.id, item.done);
    await loadCoursesAndLessons(selectedCourse?.id);
  };

  const handleDeleteLesson = (item) => {
    Alert.alert(
      "Delete lesson?",
      `"${item.title}" will be permanently deleted.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await deleteLesson(item.id);
            if (activeLesson?.id === item.id) {
              setActiveLesson(null);
              setAiOpen(false);
            }
            await loadCoursesAndLessons(selectedCourse?.id);
          },
        },
      ]
    );
  };

  const openLessonReader = (item) => {
    setActiveLesson(item);
    setAiOpen(false);
    setAiTab("summary");
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const aiPack = activeLesson ? buildAiStudyPack(activeLesson) : null;

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.heading}>Courses & Lessons</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => setCourseModalVisible(true)}
          >
            <Ionicons name="folder-open-outline" size={20} color={colors.primary} />
            <Text style={styles.secondaryBtnText}>Course</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => {
              if (!selectedCourse) {
                Alert.alert("Add course first", "Create a course before adding lessons.");
                return;
              }
              setLessonModalVisible(true);
            }}
          >
            <Ionicons name="add" size={26} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.courseBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {courses.map((c) => {
            const active = selectedCourse?.id === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                style={[styles.courseChip, active && styles.courseChipActive]}
                onPress={() => handleSelectCourse(c)}
                onLongPress={() => handleDeleteCourse(c)}
              >
                <Text
                  style={[
                    styles.courseChipText,
                    active && styles.courseChipTextActive,
                  ]}
                >
                  {c.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={lessons}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        renderItem={({ item }) => (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => openLessonReader(item)}
          >
            <TaskCard
              task={{
                ...item,
                course: `${item.file_name} • Tap to open & AI`,
              }}
              onToggle={() => handleToggleLesson(item)}
              onDelete={() => handleDeleteLesson(item)}
            />
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <EmptyState
            icon="document-text-outline"
            title={
              selectedCourse ? "No lessons yet" : "No course created yet"
            }
            message={
              selectedCourse
                ? "Tap + to save a lesson or file inside this course."
                : "Tap Course to create your first course."
            }
          />
        }
      />

      <Modal
        visible={courseModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setCourseModalVisible(false)}
      >
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>New Course</Text>
            <TextInput
              style={styles.input}
              placeholder="Course name (e.g. Database Systems)"
              placeholderTextColor={colors.muted}
              value={courseName}
              onChangeText={setCourseName}
              maxLength={60}
            />
            <TextInput
              style={styles.input}
              placeholder="Course code (e.g. CS302)"
              placeholderTextColor={colors.muted}
              value={courseCode}
              onChangeText={setCourseCode}
              maxLength={20}
            />
            <AppButton title="Save Course" onPress={handleAddCourse} />
            <View style={{ height: spacing.sm }} />
            <AppButton
              title="Cancel"
              color={colors.muted}
              onPress={() => setCourseModalVisible(false)}
            />
          </View>
        </View>
      </Modal>

      <Modal
        visible={lessonModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setLessonModalVisible(false)}
      >
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>
              Add Lesson to {selectedCourse?.name || "Course"}
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Lesson or file title"
              placeholderTextColor={colors.muted}
              value={lessonTitle}
              onChangeText={setLessonTitle}
              maxLength={60}
            />
            <TextInput
              style={styles.input}
              placeholder="File name (e.g. lecture_01.pdf)"
              placeholderTextColor={colors.muted}
              value={fileName}
              onChangeText={setFileName}
              maxLength={50}
            />
            <TextInput
              style={[styles.input, styles.textAreaInput]}
              placeholder="Paste or type lesson notes / text..."
              placeholderTextColor={colors.muted}
              value={lessonContent}
              onChangeText={setLessonContent}
              multiline={true}
            />
            <AppButton title="Save Permanently" onPress={handleAddLesson} />
            <View style={{ height: spacing.sm }} />
            <AppButton
              title="Cancel"
              color={colors.muted}
              onPress={() => setLessonModalVisible(false)}
            />
          </View>
        </View>
      </Modal>

      <Modal
        visible={!!activeLesson}
        animationType="slide"
        transparent={false}
        onRequestClose={() => {
          setActiveLesson(null);
          setAiOpen(false);
        }}
      >
        <View style={styles.readerScreen}>
          <View style={styles.readerHeader}>
            <TouchableOpacity
              onPress={() => {
                setActiveLesson(null);
                setAiOpen(false);
              }}
            >
              <Ionicons name="arrow-back" size={24} color={colors.primaryDark} />
            </TouchableOpacity>
            <Text style={styles.readerBadge} numberOfLines={1}>
              {activeLesson?.file_name}
            </Text>
            <View style={{ width: 24 }} />
          </View>

          <ScrollView style={styles.readerScroll}>
            <Text style={styles.readerTitle}>{activeLesson?.title}</Text>
            <View style={styles.lessonBox}>
              <Text style={styles.lessonBody}>{activeLesson?.content}</Text>
            </View>

            <TouchableOpacity
              style={styles.aiTrigger}
              onPress={() => setAiOpen((prev) => !prev)}
              activeOpacity={0.85}
            >
              <Ionicons name="sparkles" size={22} color={colors.primaryDark} />
              <Text style={styles.aiTriggerText}>
                {aiOpen ? "Hide AI Assistant" : "AI Assistant: Summary & Q&A"}
              </Text>
              <Ionicons
                name={aiOpen ? "chevron-up" : "chevron-down"}
                size={20}
                color={colors.primaryDark}
              />
            </TouchableOpacity>

            {aiOpen && aiPack && (
              <View style={styles.aiPanel}>
                <View style={styles.aiTabs}>
                  <TouchableOpacity
                    style={[
                      styles.aiTabBtn,
                      aiTab === "summary" && styles.aiTabActive,
                    ]}
                    onPress={() => setAiTab("summary")}
                  >
                    <Text
                      style={[
                        styles.aiTabText,
                        aiTab === "summary" && styles.aiTabTextActive,
                      ]}
                    >
                      Summary
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.aiTabBtn,
                      aiTab === "qa" && styles.aiTabActive,
                    ]}
                    onPress={() => setAiTab("qa")}
                  >
                    <Text
                      style={[
                        styles.aiTabText,
                        aiTab === "qa" && styles.aiTabTextActive,
                      ]}
                    >
                      Q&A
                    </Text>
                  </TouchableOpacity>
                </View>

                {aiTab === "summary" ? (
                  <Text style={styles.aiContentText}>{aiPack.summary}</Text>
                ) : (
                  aiPack.qa.map((item, idx) => (
                    <View key={idx} style={styles.qaItem}>
                      <Text style={styles.qaQuestion}>Q: {item.q}</Text>
                      <Text style={styles.qaAnswer}>A: {item.a}</Text>
                    </View>
                  ))
                )}
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  center: {
    flex: 1,
    backgroundColor: colors.bg,
    justifyContent: "center",
    alignItems: "center",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl * 2,
    paddingBottom: spacing.sm,
  },
  heading: {
    fontSize: font.title,
    fontWeight: "bold",
    color: colors.primaryDark,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.softPurple,
    borderWidth: 1,
    borderColor: colors.primary,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    borderRadius: radius.md,
    gap: 4,
  },
  secondaryBtnText: {
    color: colors.primary,
    fontWeight: "bold",
    fontSize: font.small,
  },
  addButton: {
    backgroundColor: colors.primary,
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  courseBar: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  courseChip: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.lg,
    marginRight: spacing.sm,
  },
  courseChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  courseChipText: {
    color: colors.text,
    fontWeight: "600",
    fontSize: font.small,
  },
  courseChipTextActive: {
    color: "#FFFFFF",
  },
  list: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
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
  textAreaInput: {
    height: 110,
    textAlignVertical: "top",
  },
  readerScreen: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingTop: spacing.xl * 1.5,
  },
  readerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  readerBadge: {
    fontSize: font.small,
    fontWeight: "bold",
    color: colors.primary,
    backgroundColor: colors.softPurple,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.sm,
    maxWidth: 220,
  },
  readerScroll: {
    flex: 1,
    padding: spacing.lg,
  },
  readerTitle: {
    fontSize: font.title,
    fontWeight: "bold",
    color: colors.primaryDark,
    marginBottom: spacing.md,
  },
  lessonBox: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  lessonBody: {
    fontSize: font.body,
    color: colors.text,
    lineHeight: 24,
  },
  aiTrigger: {
    backgroundColor: colors.goldLight,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: colors.accent,
  },
  aiTriggerText: {
    fontSize: font.body,
    fontWeight: "bold",
    color: colors.primaryDark,
    flex: 1,
    marginLeft: spacing.sm,
  },
  aiPanel: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: colors.accent,
    marginBottom: spacing.xl * 2,
  },
  aiTabs: {
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  aiTabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: radius.sm,
    backgroundColor: colors.softPurple,
    alignItems: "center",
  },
  aiTabActive: {
    backgroundColor: colors.primary,
  },
  aiTabText: {
    fontWeight: "bold",
    color: colors.primaryDark,
  },
  aiTabTextActive: {
    color: "#FFFFFF",
  },
  aiContentText: {
    fontSize: font.body,
    color: colors.text,
    lineHeight: 22,
  },
  qaItem: {
    marginBottom: spacing.md,
  },
  qaQuestion: {
    fontSize: font.body,
    fontWeight: "bold",
    color: colors.primaryDark,
    marginBottom: 4,
  },
  qaAnswer: {
    fontSize: font.small,
    color: colors.text,
    lineHeight: 20,
  },
});