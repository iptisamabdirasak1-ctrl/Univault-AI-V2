const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json({ limit: "30mb" }));

const PORT = process.env.PORT || 3000;
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const OPENROUTER_MODEL =
  process.env.OPENROUTER_MODEL || "openai/gpt-4o";

app.get("/", (req, res) => {
  res.json({
    message: "UniVault AI Backend is running!",
    status: "OK",
  });
});



/* ------------------------------------------
   OPENROUTER AI
------------------------------------------ */

async function callAI(parts, generationConfig = {}) {
  if (!OPENROUTER_API_KEY) {
    throw new Error("OpenRouter API key is not configured in Render.");
  }

  const content = parts
    .map((part) => {
      if (part.text) return part.text;
      return "";
    })
    .filter(Boolean)
    .join("\n");

  const response = await fetch(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "X-Title": "UniVault AI",
      },
      body: JSON.stringify({
        model: OPENROUTER_MODEL,
        messages: [{ role: "user", content }],
        temperature: generationConfig.temperature ?? 0.3,
        max_tokens: generationConfig.max_tokens ?? 4500,
        ...(generationConfig.responseMimeType === "application/json"
          ? { response_format: { type: "json_object" } }
          : {}),
      }),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    console.error("OpenRouter API error:", data);
    throw new Error(
      data.error?.message ||
      `OpenRouter API error: ${response.status}`
    );
  }

  const resultText = data.choices?.[0]?.message?.content;

  if (!resultText || typeof resultText !== "string") {
    throw new Error("OpenRouter returned an empty response.");
  }

  return {
    text: resultText,
    model: data.model || OPENROUTER_MODEL,
  };
}

function cleanJson(text) {
  return text
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

/* ------------------------------------------
   AI ASSISTANT CHAT
------------------------------------------ */

app.post("/api/chat", async (req, res) => {
  try {
    const { message, history = [], context = "" } = req.body;

    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        error: "Chat message is required.",
      });
    }

    if (!OPENROUTER_API_KEY) {
      return res.status(500).json({
        error: "OpenRouter API key is not configured in Render.",
      });
    }

    const formattedHistory = Array.isArray(history)
      ? history
          .filter(
            (item) =>
              item &&
              typeof item.text === "string" &&
              item.text.trim() &&
              (item.sender === "user" || item.sender === "ai")
          )
          .slice(-8)
          .map((item) => ({
            role: item.sender === "user" ? "user" : "assistant",
            content: item.text.trim(),
          }))
      : [];

    const systemPrompt = `
You are UniVault AI, a helpful, clear, and accurate university study assistant.
Help the student understand course topics, solve problems step by step, review notes, and prepare for exams.
${context && typeof context === "string" && context.trim() ? `\nCurrent Study Context:\n${context.trim()}` : ""}
`.trim();

    const messages = [
      { role: "system", content: systemPrompt },
      ...formattedHistory,
    ];

    const lastMsg = messages[messages.length - 1];
    if (!lastMsg || lastMsg.role !== "user" || lastMsg.content !== message.trim()) {
      messages.push({ role: "user", content: message.trim() });
    }

    const response = await fetch(
      "[https://openrouter.ai/api/v1/chat/completions](https://openrouter.ai/api/v1/chat/completions)",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${OPENROUTER_API_KEY}`,
          "Content-Type": "application/json",
          "X-Title": "UniVault AI",
        },
        body: JSON.stringify({
          model: OPENROUTER_MODEL,
          messages,
          temperature: 0.4,
          max_tokens: 2000,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("OpenRouter chat error:", data);
      return res.status(502).json({
        error:
          data.error?.message ||
          `OpenRouter chat error: ${response.status}`,
      });
    }

    const reply = data.choices?.[0]?.message?.content;

    if (!reply || typeof reply !== "string" || !reply.trim()) {
      return res.status(502).json({
        error: "AI returned an empty chat response.",
      });
    }

    return res.json({
      reply: reply.trim(),
      model: data.model || OPENROUTER_MODEL,
    });
  } catch (error) {
    console.error("Chat endpoint error:", error);

    return res.status(500).json({
      error: error.message || "Unable to process chat request.",
    });
  }
});

/* ------------------------------------------
   GENERATE SUMMARY AND QUESTIONS
------------------------------------------ */

app.post("/api/study-pack", async (req, res) => {
  try {
    const {
      content,
      questionCount = 10,
      title = "Study Topic",
      fileName = "Lesson File",
    } = req.body;

    if (!content || typeof content !== "string") {
      return res.status(400).json({
        error: "Lesson content is required.",
      });
    }

    if (content.length > 500000) {
      return res.status(413).json({
        error: "Lesson text is too long. Please use a smaller file.",
      });
    }

    const count = Math.min(
      40,
      Math.max(1, Number(questionCount) || 10)
    );

    const prompt = `
You are UniVault AI, an expert university lecturer and examination tutor.

Analyze the actual lesson material below.

Return ONLY valid JSON using exactly this structure:

{
  "summary": "Detailed lesson summary",
  "qa": [
    {
      "q": "Question",
      "a": "Answer"
    }
  ]
}

SUMMARY REQUIREMENTS:
- Explain the main topic clearly.
- Include important definitions.
- Explain key concepts and components.
- Include processes and steps.
- Include examples found in the lesson.
- Include comparisons where relevant.
- Preserve important formulas and details.
- Organize the summary with headings.
- Do not invent information.

QUESTION REQUIREMENTS:
- Generate exactly ${count} questions and answers.
- Base them on the actual lesson.
- Include basic, intermediate and challenging questions.
- Cover important definitions, explanations and examples.
- Avoid duplicate questions.
- Give clear and useful answers.
- Do not introduce unrelated topics.

Lesson title: ${title}
File name: ${fileName}

LESSON MATERIAL:
${content}
`;

    console.log("Calling OpenRouter for study pack...");

    const aiResult = await callAI(
      [{ text: prompt }],
      {
        temperature: 0.2,
        max_tokens: Math.min(7000, 2500 + count * 180),
        responseMimeType: "application/json",
      }
    );

    let result;

    try {
      result = JSON.parse(cleanJson(aiResult.text));
    } catch {
      return res.status(502).json({
        error: "AI returned invalid JSON. Please try again.",
      });
    }

    if (
      typeof result.summary !== "string" ||
      !Array.isArray(result.qa)
    ) {
      return res.status(502).json({
        error: "AI returned an invalid study pack.",
      });
    }

    const qa = result.qa
      .filter(
        (item) =>
          item &&
          typeof item.q === "string" &&
          typeof item.a === "string" &&
          item.q.trim() &&
          item.a.trim()
      )
      .slice(0, count);

    if (!result.summary.trim() || qa.length === 0) {
      return res.status(502).json({
        error: "AI did not generate a complete study pack.",
      });
    }

    return res.json({
      summary: result.summary.trim(),
      qa,
      source: `Live AI (${aiResult.model})`,
    });
  } catch (error) {
    console.error("Study pack error:", error);

    return res.status(500).json({
      error: error.message || "Unable to generate the study pack.",
    });
  }
});

/* ------------------------------------------
   READ PDF AND IMAGE FILES
------------------------------------------ */

app.post("/api/extract-file", async (req, res) => {
  try {
    const { base64, fileName, mimeType } = req.body;

    if (!base64 || typeof base64 !== "string") {
      return res.status(400).json({
        error: "File data is required.",
      });
    }

    const allowedTypes = [
      "application/pdf",
      "image/png",
      "image/jpeg",
      "image/webp",
    ];

    if (!allowedTypes.includes(mimeType)) {
      return res.status(400).json({
        error: "Unsupported file type. Use PDF, PNG, JPG or WEBP.",
      });
    }

    const estimatedSize = Math.ceil(base64.length * 0.75);

    if (estimatedSize > 18 * 1024 * 1024) {
      return res.status(413).json({
        error: "File is too large. Maximum size is 18 MB.",
      });
    }

    const prompt = `
You are UniVault AI, an expert university document reader.

Read this attached file carefully.

Requirements:
1. Extract all readable text.
2. Read scanned pages using visual recognition where possible.
3. Explain important diagrams, charts and illustrations.
4. Extract information from tables.
5. Preserve definitions, examples, formulas and steps.
6. Organize the extracted material with headings.
7. Preserve the original order of topics.
8. Do not invent missing information.
9. Mention sections that cannot be read.
10. Include important details useful for university exams.

Return the extracted study material as clear, organized text.

File name: ${fileName || "Study File"}
`;

    let userContent;

    if (mimeType === "application/pdf") {
      userContent = [
        { type: "text", text: prompt },
        {
          type: "file",
          file: {
            filename: fileName || "study.pdf",
            file_data: `data:application/pdf;base64,${base64}`,
          },
        },
      ];
    } else {
      userContent = [
        { type: "text", text: prompt },
        {
          type: "image_url",
          image_url: {
            url: `data:${mimeType};base64,${base64}`,
          },
        },
      ];
    }

    const response = await fetch(
      "[https://openrouter.ai/api/v1/chat/completions](https://openrouter.ai/api/v1/chat/completions)",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${OPENROUTER_API_KEY}`,
          "Content-Type": "application/json",
          "X-Title": "UniVault AI",
        },
        body: JSON.stringify({
          model: OPENROUTER_MODEL,
          messages: [{ role: "user", content: userContent }],
          plugins: mimeType === "application/pdf"
            ? [{ id: "file-parser" }]
            : undefined,
          temperature: 0.2,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("OpenRouter file error:", data);
      throw new Error(
        data.error?.message ||
        `OpenRouter file error: ${response.status}`
      );
    }

    const extractedText = data.choices?.[0]?.message?.content;

    if (!extractedText || typeof extractedText !== "string") {
      throw new Error("AI could not read this file.");
    }

    return res.json({
      content: extractedText,
      fileName: fileName || "Study File",
      source: `Live AI (${data.model || OPENROUTER_MODEL})`,
    });
  } catch (error) {
    console.error("File extraction error:", error);

    return res.status(500).json({
      error: error.message || "Unable to read this file.",
    });
  }
});

/* ------------------------------------------
   SERVER
------------------------------------------ */

app.listen(PORT, "0.0.0.0", () => {
  console.log(`UniVault AI backend running on port ${PORT}`);
});
