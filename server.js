const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json({ limit: "30mb" }));

const PORT = process.env.PORT || 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODELS = [
  "gemini-3.8-flash-lite",
  "gemini-3.8-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
  
];

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";


app.get("/", (req, res) => {
  res.json({
    message: "UniVault AI Backend is running!",
    status: "OK",
  });
});

async function callGemini(parts, generationConfig = {}) {
  if (!GEMINI_API_KEY) {
    throw new Error("Gemini API key is not configured in backend/.env");
  }

  let lastError = null;

  for (const modelName of GEMINI_MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;

    console.log("🤖 Trying Gemini model:", modelName);
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig,
      }),
    });

    console.log("📡 Gemini status:", response.status, "for model:", modelName);
    const data = await response.json();

    if (response.ok) {
      const resultText =
        data.candidates?.[0]?.content?.parts
          ?.map((part) => part.text || "")
          .join("") || "";
      return resultText;
    }

    lastError = new Error(
      data.error?.message || `Gemini API error: ${response.status}`
    );

    if (response.status === 503 || response.status === 404 || response.status === 400) {
      console.warn(`⚠️ Model ${modelName} returned ${response.status}, trying next model...`);
      continue;
    }

    throw lastError;
  }

  throw lastError || new Error("All Gemini models are currently unavailable.");
}

function cleanJson(text) {
  return text
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

/* ------------------------------------------
   GENERATE SUMMARY AND QUESTIONS
------------------------------------------ */

app.post("/api/study-pack", async (req, res) => {
  try {
    console.log("🤖 Calling Gemini model:", GEMINI_MODEL);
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

    const rawText = await callGemini(
      [{ text: prompt }],
      {
        temperature: 0.3,
        responseMimeType: "application/json",
      }
    );

    let result;

    try {
      result = JSON.parse(cleanJson(rawText));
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

    if (qa.length === 0) {
      return res.status(502).json({
        error: "AI did not generate valid questions.",
      });
    }

    return res.json({
      summary: result.summary.trim(),
      qa,
      source: `Live AI (${GEMINI_MODEL})`,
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

    const extractedText = await callGemini(
      [
        { text: prompt },
        {
          inline_data: {
            mime_type: mimeType,
            data: base64,
          },
        },
      ],
      {
        temperature: 0.2,
      }
    );

    return res.json({
      content: extractedText,
      fileName: fileName || "Study File",
      source: "Live AI File Reader",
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
