import * as SQLite from "expo-sqlite";

let db = null;

export async function getDb() {
  if (!db) {
    db = await SQLite.openDatabaseAsync("learnwithfatima.db");
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS courses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        code TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS lessons (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        course_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        file_name TEXT NOT NULL,
        content TEXT NOT NULL,
        done INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        course TEXT NOT NULL,
        done INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );
    `);
  }
  return db;
}

export async function addCourse(name, code) {
  const database = await getDb();
  await database.runAsync(
    "INSERT INTO courses (name, code, created_at) VALUES (?, ?, ?)",
    name,
    code,
    new Date().toISOString()
  );
}

export async function getAllCourses() {
  const database = await getDb();
  return await database.getAllAsync(
    "SELECT * FROM courses ORDER BY id DESC"
  );
}

export async function deleteCourse(id) {
  const database = await getDb();
  await database.runAsync("DELETE FROM lessons WHERE course_id = ?", id);
  await database.runAsync("DELETE FROM courses WHERE id = ?", id);
}

export async function addLesson(courseId, title, fileName, content) {
  const database = await getDb();
  await database.runAsync(
    "INSERT INTO lessons (course_id, title, file_name, content, done, created_at) VALUES (?, ?, ?, ?, 0, ?)",
    courseId,
    title,
    fileName,
    content,
    new Date().toISOString()
  );
}

export async function getLessonsByCourse(courseId) {
  const database = await getDb();
  return await database.getAllAsync(
    "SELECT * FROM lessons WHERE course_id = ? ORDER BY done ASC, id DESC",
    courseId
  );
}

export async function toggleLesson(id, currentDone) {
  const database = await getDb();
  const newValue = currentDone === 1 ? 0 : 1;
  await database.runAsync(
    "UPDATE lessons SET done = ? WHERE id = ?",
    newValue,
    id
  );
}

export async function deleteLesson(id) {
  const database = await getDb();
  await database.runAsync("DELETE FROM lessons WHERE id = ?", id);
}

export async function getStats() {
  const database = await getDb();
  const courseRow = await database.getFirstAsync(
    "SELECT COUNT(*) AS count FROM courses"
  );
  const lessonRow = await database.getFirstAsync(
    "SELECT COUNT(*) AS total, SUM(done) AS finished FROM lessons"
  );
  const totalCourses = courseRow?.count || 0;
  const totalLessons = lessonRow?.total || 0;
  const finishedLessons = lessonRow?.finished || 0;
  return {
    totalCourses,
    total: totalLessons,
    finished: finishedLessons,
    pending: totalLessons - finishedLessons,
  };
}