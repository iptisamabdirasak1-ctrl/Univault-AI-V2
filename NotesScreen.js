import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  FlatList,
} from "react-native";
import { addNote, getAllNotes } from "../database";

export default function NotesScreen() {
  const [text, setText] = useState("");
  const [notes, setNotes] = useState([]);

  useEffect(() => {
    refreshNotes();
  }, []);

  const refreshNotes = async () => {
    const rows = await getAllNotes();
    setNotes(rows);
  };

  const handleSave = async () => {
    if (!text.trim()) return;
    await addNote(text);
    setText("");
    refreshNotes();
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Class Notes</Text>
      <TextInput
        style={styles.input}
        placeholder="Write a note..."
        value={text}
        onChangeText={setText}
      />
      <TouchableOpacity style={styles.button} onPress={handleSave}>
        <Text style={styles.buttonText}>Save Note</Text>
      </TouchableOpacity>
      <FlatList
        data={notes}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <View style={styles.noteCard}>
            <Text style={styles.noteText}>{item.text}</Text>
            <Text style={styles.noteDate}>
              {new Date(item.created_at).toLocaleString()}
            </Text>
          </View>
        )}
        ListEmptyComponent={
          <Text style={styles.empty}>No notes yet write your first one!</Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: "#f4f4f4" },
  title: { fontSize: 24, fontWeight: "bold", marginBottom: 16 },
  input: {
    backgroundColor: "#fff",
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#ccc",
    marginBottom: 8,
  },
  button: {
    backgroundColor: "#2F6B2A",
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  buttonText: { color: "#fff", textAlign: "center", fontWeight: "bold" },
  noteCard: {
    backgroundColor: "#fff",
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  noteText: { fontSize: 16 },
  noteDate: { fontSize: 12, color: "#666", marginTop: 4 },
  empty: { textAlign: "center", color: "#888", marginTop: 30 },
});