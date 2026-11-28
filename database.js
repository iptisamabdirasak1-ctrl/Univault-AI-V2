import * as SQLite from "expo-sqlite";

let db = null;

function normalizeUserKey(username) {
  if (typeof username === "string" && username.trim().length > 0) {
    return username.trim().toLowerCase();
  }
  return "default";
}

export async function getDb() {
  if (!db) {
    db = await SQLite.openDatabaseAsync("learnwithfatima.db");
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS courses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_key TEXT NOT NULL DEFAULT 'default',
        name TEXT NOT NULL,
        code TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS lessons (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_key TEXT NOT NULL DEFAULT 'default',
        course_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        file_name TEXT NOT NULL,
        content TEXT NOT NULL,
        done INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_key TEXT NOT NULL DEFAULT 'default',
        title TEXT NOT NULL,
        course TEXT NOT NULL,
        done INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );
    `);

    for (const table of ["courses", "lessons", "tasks"]) {
      try {
        await db.execAsync(
          `ALTER TABLE ${table} ADD COLUMN user_key TEXT NOT NULL DEFAULT 'default';`
        );
      } catch (e) {
        // Tiirka user_key haddii uu horay ugu jiray iska indha tir
      }
    }
  }
  return db;
}

export async function addCourse(name, code, username = null) {
  const database = await getDb();
  const userKey = normalizeUserKey(username);
  await database.runAsync(
    "INSERT INTO courses (user_key, name, code, created_at) VALUES (?, ?, ?, ?)",
    userKey,
    name,
    code,
    new Date().toISOString()
  );
}

export async function getAllCourses(username = null) {
  const database = await getDb();
  const userKey = normalizeUserKey(username);
  return await database.getAllAsync(
    "SELECT * FROM courses WHERE user_key = ? ORDER BY id DESC",
    userKey
  );
}

export async function deleteCourse(id) {
  const database = await getDb();
  await database.runAsync("DELETE FROM lessons WHERE course_id = ?", id);
  await database.runAsync("DELETE FROM courses WHERE id = ?", id);
}

export async function addLesson(courseId, title, fileName, content, username = null) {
  const database = await getDb();
  const userKey = normalizeUserKey(username);
  await database.runAsync(
    "INSERT INTO lessons (user_key, course_id, title, file_name, content, done, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)",
    userKey,
    courseId,
    title,
    fileName,
    content,
    new Date().toISOString()
  );
}

export async function getLessonsByCourse(courseId, username = null) {
  const database = await getDb();
  if (typeof username === "string" && username.trim().length > 0) {
    const userKey = normalizeUserKey(username);
    return await database.getAllAsync(
      "SELECT * FROM lessons WHERE course_id = ? AND user_key = ? ORDER BY done ASC, id DESC",
      courseId,
      userKey
    );
  }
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

export async function getStats(username = null) {
  const database = await getDb();
  const userKey = normalizeUserKey(username);
  const courseRow = await database.getFirstAsync(
    "SELECT COUNT(*) AS count FROM courses WHERE user_key = ?",
    userKey
  );
  const lessonRow = await database.getFirstAsync(
    "SELECT COUNT(*) AS total, SUM(done) AS finished FROM lessons WHERE user_key = ?",
    userKey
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
