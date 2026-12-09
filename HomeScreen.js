import { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TextInput,
  Modal,
  Alert,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { Ionicons } from "@expo/vector-icons";
import { unzipSync, strFromU8 } from "fflate";

import {
  getStats,
  addCourse,
  getAllCourses,
  deleteCourse,
  getLessonsByCourse,
  addLesson,
  deleteLesson,
  toggleLesson,
} from "../data/database";

import AppButton from "../components/AppButton";
import { colors, spacing, radius, font } from "../theme";

// IMPORTANT: Replace YOUR_LAPTOP_IP with your laptop's IPv4 address.
const API_BASE_URL = "https://univault-ai-v2.onrender.com";

/* -------------------------------------------------------
SMALL COMPONENTS AND HELPERS
------------------------------------------------------- */

function StatBox({ label, value, color }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function resolveTargetQuestionCount(questionLimit, customCountText) {
  if (questionLimit === "custom") {
    const parsed = parseInt(customCountText, 10);
    if (!Number.isNaN(parsed) && parsed > 0) {
      return Math.min(parsed, 40);
    }
    return 10;
  }

  if (typeof questionLimit === "number" && questionLimit > 0) {
    return questionLimit;
  }

  return 15;
}

function getExtension(fileName) {
  const parts = (fileName || "").toLowerCase().split(".");
  return parts.length > 1 ? parts.pop() : "";
}

function detectMimeType(fileName, providedMime) {
  const extension = getExtension(fileName);

  const mimeByExtension = {
    pdf: "application/pdf",
    txt: "text/plain",
    csv: "text/csv",
    md: "text/markdown",
    json: "application/json",
    html: "text/html",
    htm: "text/html",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  };

  if (mimeByExtension[extension]) {
    return mimeByExtension[extension];
  }

  if (providedMime && providedMime !== "application/octet-stream") {
    return providedMime;
  }

  return "application/octet-stream";
}

function decodeXmlText(value) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_match, number) =>
      String.fromCodePoint(Number(number))
    )
    .replace(/&#x([0-9a-f]+);/gi, (_match, number) =>
      String.fromCodePoint(parseInt(number, 16))
    );
}

function extractXmlText(xml) {
  const paragraphs = xml.match(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g) || [];

  return paragraphs
    .map((paragraph) => {
      const matches = [
        ...paragraph.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g),
      ];

      return matches.map((match) => decodeXmlText(match[1])).join("");
    })
    .filter((paragraph) => paragraph.trim())
    .join("\n");
}

function extractPowerPointText(xml) {
  const paragraphs = xml.match(/<a:p(?:\s[^>]*)?>[\s\S]*?<\/a:p>/g) || [];

  return paragraphs
    .map((paragraph) => {
      const matches = [
        ...paragraph.matchAll(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/g),
      ];

      return matches.map((match) => decodeXmlText(match[1])).join("");
    })
    .filter((paragraph) => paragraph.trim())
    .join("\n");
}

async function copyFileToAppStorage(sourceUri, originalName = "lesson_file") {
  if (!sourceUri) {
    throw new Error("The selected file has no valid location.");
  }

  const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const filesDir = `${FileSystem.documentDirectory}univault_files/`;
  const directoryInfo = await FileSystem.getInfoAsync(filesDir);

  if (!directoryInfo.exists) {
    await FileSystem.makeDirectoryAsync(filesDir, {
      intermediates: true,
    });
  }

  const destinationUri = `${filesDir}${Date.now()}_${safeName}`;

  try {
    await FileSystem.copyAsync({
      from: sourceUri,
      to: destinationUri,
    });
    return destinationUri;
  } catch {
    const response = await fetch(sourceUri);
    const blob = await response.blob();

    const base64Data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result || "";
        const base64 = String(result).split(",")[1];
        if (base64) {
          resolve(base64);
        } else {
          reject(new Error("Could not read file content."));
        }
      };
      reader.onerror = () => reject(new Error("Failed to read file stream."));
      reader.readAsDataURL(blob);
    });

    await FileSystem.writeAsStringAsync(destinationUri, base64Data, {
      encoding: "base64",
    });

    return destinationUri;
  }
}

/* -------------------------------------------------------
BACKEND REQUEST HELPER
------------------------------------------------------- */

async function backendRequest(endpoint, body) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 180000);

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const responseText = await response.text();

    let data;

    try {
      data = JSON.parse(responseText);
    } catch {
      throw new Error(
        "Backend returned an invalid response. Check the server."
      );
    }

    if (!response.ok) {
      throw new Error(
        data.error || data.message || `Server error (${response.status})`
      );
    }

    return data;
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("AI request timed out. Please try again.");
    }

    if (error.message) {
      throw error;
    }

    throw new Error(
      "Cannot connect to UniVault AI server. Check your internet connection and backend."
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

async function extractWithBackend(fileUri, fileName, mimeType) {
  const fileInfo = await FileSystem.getInfoAsync(fileUri);

  if (!fileInfo.exists) {
    throw new Error("The selected file could not be found.");
  }

  if (fileInfo.size && fileInfo.size > 18 * 1024 * 1024) {
    throw new Error(
      "This file is too large. Please choose a file smaller than 18 MB."
    );
  }

  const base64 = await FileSystem.readAsStringAsync(fileUri, {
    encoding: "base64",
  });

  if (!base64) {
    throw new Error("The selected file appears to be empty.");
  }

  const result = await backendRequest("/api/extract-file", {
    base64,
    fileName,
    mimeType,
  });

  if (!result.content || !result.content.trim()) {
    throw new Error("No readable material was returned for this file.");
  }

  return result.content.trim();
}

/* -------------------------------------------------------
EXTRACT WORD AND POWERPOINT FILES LOCALLY
------------------------------------------------------- */

async function extractOfficeDocument(fileUri, fileName) {
  const base64 = await FileSystem.readAsStringAsync(fileUri, {
    encoding: "base64",
  });

  if (!base64) {
    throw new Error("The selected Office file is empty.");
  }

  let archive;

  try {
    archive = unzipSync(
      Uint8Array.from(globalThis.atob(base64), (character) =>
        character.charCodeAt(0)
      )
    );
  } catch {
    throw new Error(
      "Could not open this Office document. Please check that it is a valid DOCX or PPTX file."
    );
  }

  const extension = getExtension(fileName);

  if (extension === "docx") {
    const documentFile = archive["word/document.xml"];

    if (!documentFile) {
      throw new Error("The Word document does not contain readable text.");
    }

    const text = extractXmlText(strFromU8(documentFile));

    if (!text.trim()) {
      throw new Error("No readable text was found in this Word document.");
    }

    return `WORD DOCUMENT: ${fileName}\n\n${text}`;
  }

  if (extension === "pptx") {
    const slidePaths = Object.keys(archive)
      .filter((path) => /^ppt\/slides\/slide\d+\.xml$/.test(path))
      .sort((a, b) => {
        const numberA = Number(a.match(/slide(\d+)\.xml$/)[1]);
        const numberB = Number(b.match(/slide(\d+)\.xml$/)[1]);
        return numberA - numberB;
      });

    if (slidePaths.length === 0) {
      throw new Error("No readable slides were found in this PowerPoint.");
    }

    const slideContents = slidePaths.map((path, index) => {
      const xml = strFromU8(archive[path]);
      const slideText = extractPowerPointText(xml);

      return `SLIDE ${index + 1}\n${slideText || "No readable text on this slide."}`;
    });

    return `POWERPOINT PRESENTATION: ${fileName}\n\n${slideContents.join(
      "\n\n------------------------------\n\n"
    )}`;
  }

  throw new Error("This Office file format is not supported.");
}

/* -------------------------------------------------------
READ TEXT FILES
------------------------------------------------------- */

async function extractPlainText(fileUri) {
  const textContent = await FileSystem.readAsStringAsync(fileUri, {
    encoding: "utf8",
  });

  if (!textContent.trim()) {
    throw new Error("The selected text file is empty.");
  }

  return textContent.trim();
}

/* -------------------------------------------------------
MAIN FILE READER
------------------------------------------------------- */

async function extractFileMaterial(fileUri, fileName, providedMime) {
  const fileInfo = await FileSystem.getInfoAsync(fileUri);

  if (!fileInfo.exists) {
    throw new Error("The selected file could not be found.");
  }

  if (fileInfo.size && fileInfo.size > 18 * 1024 * 1024) {
    throw new Error(
      "This file is too large. Please choose a file smaller than 18 MB."
    );
  }

  const extension = getExtension(fileName);
  const mimeType = detectMimeType(fileName, providedMime);

  const textExtensions = ["txt", "csv", "json", "md", "html", "htm"];

  if (textExtensions.includes(extension) || mimeType.startsWith("text/")) {
    return extractPlainText(fileUri);
  }

  if (extension === "docx" || extension === "pptx") {
    return extractOfficeDocument(fileUri, fileName);
  }

  if (extension === "pdf" || mimeType === "application/pdf") {
    return extractWithBackend(fileUri, fileName, "application/pdf");
  }

  if (["png", "jpg", "jpeg", "webp"].includes(extension)) {
    return extractWithBackend(fileUri, fileName, mimeType);
  }

  throw new Error(
    "Unsupported file type. Choose PDF, DOCX, PPTX, TXT, CSV, JSON, MD, PNG, JPG or WEBP."
  );
}

/* -------------------------------------------------------
GENERATE SUMMARY AND QUESTIONS THROUGH BACKEND
------------------------------------------------------- */

async function generateLiveStudyPack(lesson, questionLimit, customCountText) {
  const targetCount = resolveTargetQuestionCount(
    questionLimit,
    customCountText
  );

  const title = (lesson.title || "Study Topic").trim();
  const fileName = (lesson.file_name || "Lesson File").trim();
  const content = (lesson.content || "").trim();

  if (!content) {
    throw new Error(
      "No lesson material is available. Please add notes or select a file."
    );
  }

  const result = await backendRequest("/api/study-pack", {
    content,
    questionCount: targetCount,
    title,
    fileName,
  });

  if (typeof result.summary !== "string" || !result.summary.trim()) {
    throw new Error("AI did not return a valid lesson summary.");
  }

  const qaList = Array.isArray(result.qa)
    ? result.qa
        .map((item) => ({
          q: item.q || item.question || "",
          a: item.a || item.answer || "",
        }))
        .filter((item) => item.q.trim() && item.a.trim())
        .slice(0, targetCount)
    : [];

  if (qaList.length === 0) {
    throw new Error("AI did not generate valid questions.");
  }

  return {
    summary: result.summary.trim(),
    qa: qaList,
    source: result.source || "UniVault AI",
  };
}

/* =======================================================
HOME SCREEN
======================================================= */

export default function HomeScreen({ navigation }) {
  const [name, setName] = useState("");

  const [stats, setStats] = useState({
    totalCourses: 0,
    total: 0,
    finished: 0,
    pending: 0,
  });

  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [lessons, setLessons] = useState([]);

  const [courseModalVisible, setCourseModalVisible] = useState(false);
  const [courseName, setCourseName] = useState("");
  const [courseCode, setCourseCode] = useState("");

  const [fileModalVisible, setFileModalVisible] = useState(false);
  const [lessonTitle, setLessonTitle] = useState("");
  const [fileName, setFileName] = useState("");
  const [lessonContent, setLessonContent] = useState("");
  const [selectedFileUri, setSelectedFileUri] = useState(null);
  const [selectedFileMime, setSelectedFileMime] = useState(null);

  const [activeLesson, setActiveLesson] = useState(null);
  const [aiOpen, setAiOpen] = useState(true);
  const [aiTab, setAiTab] = useState("summary");

  const [questionLimit, setQuestionLimit] = useState(10);
  const [customCountText, setCustomCountText] = useState("20");

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiPack, setAiPack] = useState(null);

  /* REFRESH DATABASE */

  const refreshAll = async (preferredCourseId = null) => {
    try {
      const savedName = await AsyncStorage.getItem("studentName");
      setName(savedName || "Student");

      const result = await getStats();
      setStats(result);

      const allCourses = await getAllCourses();
      setCourses(allCourses);

      const targetId = preferredCourseId ?? selectedCourse?.id ?? null;

      const chosen =
        (targetId
          ? allCourses.find((course) => course.id === targetId)
          : null) ||
        allCourses[0] ||
        null;

      setSelectedCourse(chosen);

      if (chosen) {
        const rows = await getLessonsByCourse(chosen.id);
        setLessons(rows);
      } else {
        setLessons([]);
      }
    } catch (error) {
      Alert.alert(
        "Refresh Error",
        error.message || "Could not load your courses and lessons."
      );
    }
  };

  useEffect(() => {
    const unsubscribe = navigation.addListener("focus", () => {
      refreshAll();
    });

    return unsubscribe;
  }, [navigation]);

  /* AI ANALYSIS */

  const runAiAnalysis = async (
    lessonObj,
    limitVal = questionLimit,
    customVal = customCountText
  ) => {
    if (!lessonObj) return;

    setAiError("");
    setAiPack(null);
    setAiLoading(true);

    try {
      const livePack = await generateLiveStudyPack(
        lessonObj,
        limitVal,
        customVal
      );

      setAiPack(livePack);
    } catch (error) {
      setAiError(error.message || "Could not reach AI service.");
    } finally {
      setAiLoading(false);
    }
  };

  /* SELECT COURSE */

  const handleSelectCourse = async (course) => {
    try {
      setSelectedCourse(course);
      const rows = await getLessonsByCourse(course.id);
      setLessons(rows);
    } catch (error) {
      Alert.alert(
        "Course Error",
        error.message || "Could not open this course."
      );
    }
  };

  /* SAVE COURSE */

  const handleSaveCourse = async () => {
    if (!courseName.trim()) {
      Alert.alert("Course name required", "Please enter a course name.");
      return;
    }

    try {
      await addCourse(courseName.trim(), courseCode.trim() || "COURSE");

      setCourseName("");
      setCourseCode("");
      setCourseModalVisible(false);

      await refreshAll();
    } catch (error) {
      Alert.alert(
        "Save Error",
        error.message || "Could not save this course."
      );
    }
  };

  /* DELETE COURSE */

  const handleDeleteCourse = (course) => {
    Alert.alert(
      "Delete course?",
      `Delete "${course.name}" and all its saved files/lessons?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteCourse(course.id);
              await refreshAll();
            } catch (error) {
              Alert.alert(
                "Delete Error",
                error.message || "Could not delete this course."
              );
            }
          },
        },
      ]
    );
  };

  /* SELECT ANY FILE */

  const handlePickAnyFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: false,
        multiple: false,
      });

      if (!result.canceled && result.assets?.length > 0) {
        const picked = result.assets[0];

        if (!picked.uri) {
          throw new Error("The selected file has no valid URI.");
        }

        const stableUri = await copyFileToAppStorage(
          picked.uri,
          picked.name || "selected_file"
        );

        setFileName(picked.name || "selected_file");
        setSelectedFileUri(stableUri);
        setSelectedFileMime(picked.mimeType || null);

        if (!lessonTitle.trim()) {
          const cleanTitle = (picked.name || "Lesson").replace(
            /\.[^/.]+$/,
            ""
          );
          setLessonTitle(cleanTitle);
        }
      }
    } catch (error) {
      Alert.alert(
        "File Error",
        error.message || "Could not open the selected file."
      );
    }
  };

  /* SAVE FILE AND EXTRACT MATERIAL */

  const handleSaveFileLesson = async () => {
    if (!selectedCourse) {
      Alert.alert("Select a course", "Tap or create a course first.");
      return;
    }

    if (!lessonTitle.trim() && !fileName.trim()) {
      Alert.alert(
        "File required",
        "Tap Open File to select a file or enter a title."
      );
      return;
    }

    const finalTitle =
      lessonTitle.trim() || fileName.trim().replace(/\.[^/.]+$/, "");

    const finalFile =
      fileName.trim() || `${finalTitle.replace(/\s+/g, "_")}.txt`;

    let finalContent = lessonContent.trim();

    if (selectedFileUri) {
      setAiLoading(true);

      try {
        const extractedMaterial = await extractFileMaterial(
          selectedFileUri,
          finalFile,
          selectedFileMime
        );

        finalContent = [
          finalContent,
          "EXTRACTED FILE MATERIAL:",
          extractedMaterial,
        ]
          .filter(Boolean)
          .join("\n\n");
      } catch (error) {
        Alert.alert(
          "File Processing Failed",
          error.message || "Could not read this file."
        );
        return;
      } finally {
        setAiLoading(false);
      }
    }

    if (!finalContent.trim()) {
      Alert.alert(
        "No Lesson Material",
        "Please select a file or enter lesson notes before saving."
      );
      return;
    }

    try {
      await addLesson(
        selectedCourse.id,
        finalTitle,
        finalFile,
        finalContent
      );

      setLessonTitle("");
      setFileName("");
      setLessonContent("");
      setSelectedFileUri(null);
      setSelectedFileMime(null);
      setFileModalVisible(false);

      await refreshAll(selectedCourse.id);

      Alert.alert("Success", "Your lesson has been saved successfully.");
    } catch (error) {
      Alert.alert(
        "Save Error",
        error.message || "Could not save this lesson."
      );
    }
  };

  /* DELETE LESSON */

  const handleDeleteLesson = (item) => {
    Alert.alert(
      "Delete file?",
      `"${item.title}" will be permanently deleted.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteLesson(item.id);

              if (activeLesson?.id === item.id) {
                setActiveLesson(null);
              }

              await refreshAll(selectedCourse?.id);
            } catch (error) {
              Alert.alert(
                "Delete Error",
                error.message || "Could not delete this lesson."
              );
            }
          },
        },
      ]
    );
  };

  /* MARK LESSON DONE */

  const handleToggleDone = async (item) => {
    try {
      await toggleLesson(item.id, item.done);
      await refreshAll(selectedCourse?.id);
    } catch (error) {
      Alert.alert(
        "Update Error",
        error.message || "Could not update this lesson."
      );
    }
  };

  /* OPEN LESSON */

  const openLessonWithAi = async (item) => {
    setActiveLesson(item);
    setAiOpen(true);
    setAiTab("summary");
    await runAiAnalysis(item, questionLimit, customCountText);
  };

  /* CHANGE QUESTION COUNT */

  const handleChangeLimit = async (nextLimit) => {
    setQuestionLimit(nextLimit);

    if (activeLesson) {
      await runAiAnalysis(activeLesson, nextLimit, customCountText);
    }
  };

  /* GENERATE CUSTOM QUESTION COUNT */

  const handleGenerateCustomCount = async () => {
    const parsed = parseInt(customCountText, 10);

    if (Number.isNaN(parsed) || parsed < 1 || parsed > 40) {
      Alert.alert("Invalid Number", "Enter a number between 1 and 40.");
      return;
    }

    setQuestionLimit("custom");

    if (activeLesson) {
      await runAiAnalysis(activeLesson, "custom", customCountText);
    }
  };

  const progressPercent =
    stats.total > 0 ? Math.round((stats.finished / stats.total) * 100) : 0;

  /* =====================================================
  SCREEN UI
  ===================================================== */

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        style={styles.screen}
      >
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.appBadge}>UniVault AI</Text>
            <Text style={styles.greeting}>Hello, {name}!</Text>
          </View>

          <TouchableOpacity
            onPress={() => navigation.navigate("AIChat")}
            style={styles.aiTopIcon}
            activeOpacity={0.85}
          >
            <Ionicons name="chatbubble-ellipses" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <Text style={styles.sub}>
          Select a course below, open its files/lessons, and study with AI.
        </Text>

        {/* STUDY PROGRESS */}

        <View style={styles.progressCard}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressTitle}>Study Progress</Text>
            <Text style={styles.progressPercent}>{progressPercent}%</Text>
          </View>
          <View style={styles.progressTrack}>
            <View
              style={[styles.progressFill, { width: `${progressPercent}%` }]}
            />
          </View>
          <Text style={styles.progressSub}>
            {stats.finished} of {stats.total} lessons completed
          </Text>
        </View>

        {/* STATS */}

        <View style={styles.row}>
          <StatBox
            color={colors.primary}
            label="Courses"
            value={stats.totalCourses}
          />

          <StatBox
            color={colors.accent}
            label="Pending"
            value={stats.pending}
          />

          <StatBox
            color={colors.primaryDark}
            label="Done"
            value={stats.finished}
          />
        </View>

        {/* QUICK ACTIONS */}

        <Text
          style={[
            styles.sectionTitle,
            { marginTop: spacing.lg, marginBottom: spacing.sm },
          ]}
        >
          Quick Actions
        </Text>

        <View style={styles.quickActionsRow}>
          <TouchableOpacity
            style={styles.quickCard}
            onPress={() => {
              if (!selectedCourse) {
                Alert.alert("Select Course", "Create or select a course first.");
                return;
              }
              setFileModalVisible(true);
            }}
            activeOpacity={0.85}
          >
            <View
              style={[
                styles.quickIconCircle,
                { backgroundColor: colors.softPurple },
              ]}
            >
              <Ionicons name="add" size={22} color={colors.primary} />
            </View>
            <Text style={styles.quickLabel}>Add Task</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickCard}
            onPress={() => navigation.navigate("StudyPlanner")}
            activeOpacity={0.85}
          >
            <View
              style={[
                styles.quickIconCircle,
                { backgroundColor: colors.goldLight },
              ]}
            >
              <Ionicons name="calendar" size={20} color={colors.accent} />
            </View>
            <Text style={styles.quickLabel}>Schedule</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickCard}
            onPress={() => navigation.navigate("AIChat")}
            activeOpacity={0.85}
          >
            <View
              style={[
                styles.quickIconCircle,
                { backgroundColor: colors.softPurple },
              ]}
            >
              <Ionicons name="sparkles" size={20} color={colors.primaryDark} />
            </View>
            <Text style={styles.quickLabel}>AI Chat</Text>
          </TouchableOpacity>
        </View>

        {/* COURSES */}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Courses</Text>

          <TouchableOpacity
            onPress={() => setCourseModalVisible(true)}
            style={styles.smallBtn}
            activeOpacity={0.85}
          >
            <Ionicons color="#FFFFFF" name="add" size={18} />
            <Text style={styles.smallBtnText}>New Course</Text>
          </TouchableOpacity>
        </View>

        {courses.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              No courses yet. Tap New Course to create one.
            </Text>
          </View>
        ) : (
          courses.map((course) => {
            const isSelected = selectedCourse?.id === course.id;

            return (
              <TouchableOpacity
                key={course.id}
                onPress={() => handleSelectCourse(course)}
                onLongPress={() => handleDeleteCourse(course)}
                style={[
                  styles.courseRow,
                  isSelected && styles.courseRowActive,
                ]}
                activeOpacity={0.85}
              >
                <View style={styles.courseRowLeft}>
                  <Ionicons
                    color={isSelected ? "#FFFFFF" : colors.primary}
                    name={isSelected ? "folder-open" : "folder"}
                    size={22}
                  />

                  <View style={{ marginLeft: spacing.sm }}>
                    <Text
                      style={[
                        styles.courseName,
                        isSelected && styles.courseNameActive,
                      ]}
                    >
                      {course.name}
                    </Text>

                    <Text
                      style={[
                        styles.courseCode,
                        isSelected && styles.courseCodeActive,
                      ]}
                    >
                      {course.code}
                    </Text>
                  </View>
                </View>

                <Ionicons
                  color={isSelected ? "#FFFFFF" : colors.muted}
                  name="chevron-forward"
                  size={20}
                />
              </TouchableOpacity>
            );
          })
        )}

        {/* FILES AND LESSONS */}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            {selectedCourse
              ? `${selectedCourse.name} — Files & Lessons`
              : "Files & Lessons"}
          </Text>

          <TouchableOpacity
            onPress={() => {
              if (!selectedCourse) {
                Alert.alert(
                  "No course",
                  "Create or select a course first."
                );
                return;
              }

              setFileModalVisible(true);
            }}
            style={[styles.smallBtn, styles.goldBtn]}
            activeOpacity={0.85}
          >
            <Ionicons
              color="#FFFFFF"
              name="document-attach"
              size={16}
            />
            <Text style={styles.smallBtnText}>Add File</Text>
          </TouchableOpacity>
        </View>

        {selectedCourse && lessons.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              No files saved in {selectedCourse.name} yet. Tap Add File.
            </Text>
          </View>
        ) : !selectedCourse ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              Select a course to see its files and lessons.
            </Text>
          </View>
        ) : (
          lessons.map((item) => (
            <View key={item.id} style={styles.fileCard}>
              <TouchableOpacity
                onPress={() => handleToggleDone(item)}
                style={styles.checkBtn}
              >
                <Ionicons
                  color={item.done ? colors.accent : colors.primary}
                  name={
                    item.done ? "checkmark-circle" : "ellipse-outline"
                  }
                  size={22}
                />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => openLessonWithAi(item)}
                style={styles.fileInfo}
                activeOpacity={0.85}
              >
                <Text
                  style={[
                    styles.fileTitle,
                    item.done && styles.fileDone,
                  ]}
                >
                  {item.title}
                </Text>

                <Text style={styles.fileMeta}>
                  {item.file_name} • Tap to read & AI
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => handleDeleteLesson(item)}
              >
                <Ionicons
                  color={colors.danger}
                  name="trash-outline"
                  size={20}
                />
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>

      {/* NEW COURSE MODAL */}

      <Modal
        animationType="slide"
        onRequestClose={() => setCourseModalVisible(false)}
        transparent
        visible={courseModalVisible}
      >
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>New Course</Text>

            <TextInput
              maxLength={60}
              onChangeText={setCourseName}
              placeholder="Course name (e.g. Mobile Application)"
              placeholderTextColor={colors.muted}
              style={styles.input}
              value={courseName}
            />

            <TextInput
              maxLength={20}
              onChangeText={setCourseCode}
              placeholder="Course code (e.g. CS401)"
              placeholderTextColor={colors.muted}
              style={styles.input}
              value={courseCode}
            />

            <AppButton
              onPress={handleSaveCourse}
              title="Save Course"
            />

            <View style={{ height: spacing.sm }} />

            <AppButton
              color={colors.muted}
              onPress={() => setCourseModalVisible(false)}
              title="Cancel"
            />
          </View>
        </View>
      </Modal>

      {/* ADD FILE MODAL */}

      <Modal
        animationType="slide"
        onRequestClose={() => setFileModalVisible(false)}
        transparent
        visible={fileModalVisible}
      >
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>
              Add File / Lesson ({selectedCourse?.name || ""})
            </Text>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handlePickAnyFile}
              style={styles.openFileBtn}
            >
              <Ionicons
                color={colors.primaryDark}
                name="folder-open"
                size={20}
              />

              <Text style={styles.openFileBtnText}>
                {fileName
                  ? `Selected: ${fileName}`
                  : "Open File (Choose Any File)"}
              </Text>
            </TouchableOpacity>

            <TextInput
              maxLength={60}
              onChangeText={setLessonTitle}
              placeholder="Lesson or file title"
              placeholderTextColor={colors.muted}
              style={styles.input}
              value={lessonTitle}
            />

            <TextInput
              multiline
              onChangeText={setLessonContent}
              placeholder="Paste lesson text or notes for AI to summarize & generate Q&A..."
              placeholderTextColor={colors.muted}
              style={[styles.input, styles.textArea]}
              value={lessonContent}
            />

            {aiLoading && (
              <View style={styles.loadingBox}>
                <ActivityIndicator
                  color={colors.primary}
                  size="large"
                />
                <Text style={styles.loadingText}>
                  AI is reading your file. Please wait...
                </Text>
              </View>
            )}

            <AppButton
              onPress={handleSaveFileLesson}
              title="Save File"
            />

            <View style={{ height: spacing.sm }} />

            <AppButton
              color={colors.muted}
              onPress={() => setFileModalVisible(false)}
              title="Cancel"
            />
          </View>
        </View>
      </Modal>

      {/* LESSON READER MODAL */}

      <Modal
        animationType="slide"
        onRequestClose={() => setActiveLesson(null)}
        transparent={false}
        visible={!!activeLesson}
      >
        <View style={styles.readerScreen}>
          <View style={styles.readerTop}>
            <TouchableOpacity
              onPress={() => setActiveLesson(null)}
            >
              <Ionicons
                color={colors.primaryDark}
                name="arrow-back"
                size={24}
              />
            </TouchableOpacity>

            <Text
              numberOfLines={1}
              style={styles.readerFileTag}
            >
              {activeLesson?.file_name}
            </Text>
          </View>

          <ScrollView style={styles.readerBody}>
            <Text style={styles.readerHeading}>
              {activeLesson?.title}
            </Text>

            <View style={styles.notesCard}>
              <Text style={styles.notesText}>
                {activeLesson?.content ||
                  `Saved file: ${activeLesson?.file_name}. Add notes or select a file to analyze this lesson.`}
              </Text>
            </View>

            <TouchableOpacity
              onPress={() => setAiOpen((previous) => !previous)}
              style={styles.aiHeaderBar}
            >
              <Ionicons
                color={colors.primaryDark}
                name="sparkles"
                size={22}
              />

              <Text style={styles.aiHeaderTitle}>
                AI Assistant (Summary & Q&A)
              </Text>

              <Ionicons
                color={colors.primaryDark}
                name={aiOpen ? "chevron-up" : "chevron-down"}
                size={20}
              />
            </TouchableOpacity>

            {aiOpen && (
              <View style={styles.aiBox}>
                <View style={styles.topMetaRow}>
                  <Text style={styles.domainBadge}>
                    {aiPack?.source || "UniVault AI"}
                  </Text>

                  <TouchableOpacity
                    onPress={() =>
                      runAiAnalysis(
                        activeLesson,
                        questionLimit,
                        customCountText
                      )
                    }
                  >
                    <Text style={styles.regenLink}>Regenerate</Text>
                  </TouchableOpacity>
                </View>

                {aiError ? (
                  <Text style={styles.errorNote}>{aiError}</Text>
                ) : null}

                <View style={styles.tabRow}>
                  <TouchableOpacity
                    onPress={() => setAiTab("summary")}
                    style={[
                      styles.tabBtn,
                      aiTab === "summary" && styles.tabBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabText,
                        aiTab === "summary" && styles.tabTextActive,
                      ]}
                    >
                      Summary
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setAiTab("qa")}
                    style={[
                      styles.tabBtn,
                      aiTab === "qa" && styles.tabBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabText,
                        aiTab === "qa" && styles.tabTextActive,
                      ]}
                    >
                      Q&A ({aiPack?.qa?.length || 0})
                    </Text>
                  </TouchableOpacity>
                </View>

                {aiLoading ? (
                  <View style={styles.loadingBox}>
                    <ActivityIndicator
                      color={colors.primary}
                      size="large"
                    />
                    <Text style={styles.loadingText}>
                      AI is summarizing and generating Q&A...
                    </Text>
                  </View>
                ) : aiTab === "summary" ? (
                  <Text style={styles.aiSummaryText}>
                    {aiPack?.summary || "No summary available yet."}
                  </Text>
                ) : (
                  <View>
                    <View style={styles.filterRow}>
                      {[
                        { key: 1, label: "1" },
                        { key: 10, label: "10" },
                        { key: 20, label: "20" },
                        { key: 30, label: "30" },
                        { key: "custom", label: "Custom" },
                      ].map((option) => {
                        const isActive = questionLimit === option.key;

                        return (
                          <TouchableOpacity
                            activeOpacity={0.85}
                            key={String(option.key)}
                            onPress={() => handleChangeLimit(option.key)}
                            style={[
                              styles.filterChip,
                              isActive && styles.filterChipActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.filterText,
                                isActive && styles.filterTextActive,
                              ]}
                            >
                              {option.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    {questionLimit === "custom" && (
                      <View style={styles.customRow}>
                        <TextInput
                          keyboardType="numeric"
                          onChangeText={setCustomCountText}
                          placeholder="Enter count (1–40)"
                          placeholderTextColor={colors.muted}
                          style={[
                            styles.customCountInput,
                            { flex: 1 },
                          ]}
                          value={customCountText}
                        />

                        <TouchableOpacity
                          onPress={handleGenerateCustomCount}
                          style={styles.applyBtn}
                        >
                          <Text style={styles.applyBtnText}>
                            Generate
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {(aiPack?.qa || []).map((entry, index) => (
                      <View
                        key={`${index}-${entry.q}`}
                        style={styles.qaBlock}
                      >
                        <Text style={styles.qaQ}>
                          {index + 1}. Q: {entry.q}
                        </Text>

                        <Text style={styles.qaA}>
                          A: {entry.a}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

/* =======================================================
STYLES
======================================================= */

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    paddingTop: spacing.xl * 1.8,
    paddingBottom: spacing.xl * 2,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  appBadge: {
    fontSize: font.small,
    fontWeight: "bold",
    color: colors.accent,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  greeting: {
    fontSize: font.hero,
    fontWeight: "bold",
    color: colors.primaryDark,
  },
  aiTopIcon: {
    backgroundColor: colors.primary,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
  },
  sub: {
    fontSize: font.body,
    color: colors.muted,
    marginTop: spacing.xs,
    marginBottom: spacing.md,
    lineHeight: 22,
  },
  progressCard: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    elevation: 3,
  },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  progressTitle: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: font.body,
  },
  progressPercent: {
    color: colors.goldLight,
    fontWeight: "bold",
    fontSize: 18,
  },
  progressTrack: {
    height: 10,
    backgroundColor: "rgba(255,255,255,0.25)",
    borderRadius: 6,
    marginVertical: spacing.sm,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: colors.accent,
    borderRadius: 6,
  },
  progressSub: {
    color: colors.softPurple,
    fontSize: font.small,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  stat: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 2,
  },
  statValue: {
    fontSize: 26,
    fontWeight: "bold",
  },
  statLabel: {
    fontSize: font.small,
    color: colors.muted,
    marginTop: spacing.xs,
  },
  quickActionsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  quickCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 1,
  },
  quickIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  quickLabel: {
    fontSize: font.small,
    fontWeight: "bold",
    color: colors.primaryDark,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    fontSize: font.title,
    fontWeight: "bold",
    color: colors.primaryDark,
    flex: 1,
    marginRight: spacing.sm,
  },
  smallBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.sm,
    paddingVertical: 7,
    borderRadius: radius.md,
    gap: 4,
  },
  goldBtn: {
    backgroundColor: colors.accent,
  },
  smallBtnText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: font.small,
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
  },
  courseRow: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    elevation: 1,
  },
  courseRowActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  courseRowLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  courseName: {
    fontSize: font.body,
    fontWeight: "bold",
    color: colors.primaryDark,
  },
  courseNameActive: {
    color: "#FFFFFF",
  },
  courseCode: {
    fontSize: font.small,
    color: colors.muted,
    marginTop: 2,
  },
  courseCodeActive: {
    color: colors.softPurple,
  },
  fileCard: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    elevation: 1,
  },
  checkBtn: {
    marginRight: spacing.sm,
  },
  fileInfo: {
    flex: 1,
  },
  fileTitle: {
    fontSize: font.body,
    fontWeight: "bold",
    color: colors.text,
  },
  fileDone: {
    textDecorationLine: "line-through",
    color: colors.muted,
  },
  fileMeta: {
    fontSize: font.small,
    color: colors.muted,
    marginTop: 2,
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
    marginBottom: spacing.sm,
  },
  openFileBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.goldLight,
    borderWidth: 1.5,
    borderColor: colors.accent,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  openFileBtnText: {
    fontSize: font.body,
    fontWeight: "bold",
    color: colors.primaryDark,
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
  textArea: {
    height: 105,
    textAlignVertical: "top",
  },
  readerScreen: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingTop: spacing.xl * 1.5,
  },
  readerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.sm,
  },
  readerFileTag: {
    fontSize: font.small,
    fontWeight: "bold",
    color: colors.primary,
    backgroundColor: colors.softPurple,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.sm,
    flex: 1,
  },
  readerBody: {
    flex: 1,
    padding: spacing.lg,
  },
  readerHeading: {
    fontSize: font.title,
    fontWeight: "bold",
    color: colors.primaryDark,
    marginBottom: spacing.md,
  },
  notesCard: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  notesText: {
    fontSize: font.body,
    color: colors.text,
    lineHeight: 23,
  },
  aiHeaderBar: {
    backgroundColor: colors.goldLight,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: colors.accent,
  },
  aiHeaderTitle: {
    fontSize: font.body,
    fontWeight: "bold",
    color: colors.primaryDark,
    flex: 1,
    marginLeft: spacing.sm,
  },
  aiBox: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: colors.accent,
    marginBottom: spacing.xl * 2,
  },
  topMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  domainBadge: {
    fontSize: font.small,
    fontWeight: "bold",
    color: colors.accent,
  },
  regenLink: {
    fontSize: font.small,
    fontWeight: "bold",
    color: colors.primary,
  },
  errorNote: {
    fontSize: font.small,
    color: colors.danger,
    marginBottom: spacing.sm,
  },
  tabRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: radius.sm,
    backgroundColor: colors.softPurple,
    alignItems: "center",
  },
  tabBtnActive: {
    backgroundColor: colors.primary,
  },
  tabText: {
    fontWeight: "bold",
    color: colors.primaryDark,
  },
  tabTextActive: {
    color: "#FFFFFF",
  },
  loadingBox: {
    alignItems: "center",
    paddingVertical: spacing.lg,
    gap: spacing.sm,
  },
  loadingText: {
    fontSize: font.small,
    color: colors.muted,
    textAlign: "center",
  },
  aiSummaryText: {
    fontSize: font.body,
    color: colors.text,
    lineHeight: 23,
  },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: spacing.md,
  },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
    backgroundColor: colors.softPurple,
  },
  filterChipActive: {
    backgroundColor: colors.accent,
  },
  filterText: {
    fontSize: font.small,
    fontWeight: "bold",
    color: colors.primaryDark,
  },
  filterTextActive: {
    color: "#FFFFFF",
  },
  customRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  customCountInput: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: spacing.sm,
    fontSize: font.small,
    color: colors.text,
    marginBottom: spacing.md,
  },
  applyBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    justifyContent: "center",
  },
  applyBtnText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: font.small,
  },
  qaBlock: {
    marginBottom: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  qaQ: {
    fontSize: font.body,
    fontWeight: "bold",
    color: colors.primaryDark,
    marginBottom: 4,
  },
  qaA: {
    fontSize: font.small,
    color: colors.text,
    lineHeight: 21,
  },
});
