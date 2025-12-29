import CryptoJS from "crypto-js";

export interface AnkiCard {
  id: string;
  Question: string;
  A: string;
  B: string;
  C: string;
  D: string;
  Correct: string;
  Explanation: string;
  Tags: string;
  Source: string;
  Batch: string;
  isCorrectA: string;
  isCorrectB: string;
  isCorrectC: string;
  isCorrectD: string;
  originalCorrect?: string; // Track original correct answer for shuffling preview
  isValid: boolean;
  errors: string[];
}

// Support both formats: ChoiceA/ChoiceB/ChoiceC/ChoiceD or A/B/C/D
export const REQUIRED_COLUMNS = [
  "Question",
  "Correct",
  "Explanation",
];

export const CHOICE_COLUMNS = {
  A: ["ChoiceA", "A"],
  B: ["ChoiceB", "B"],
  C: ["ChoiceC", "C"],
  D: ["ChoiceD", "D"],
};

// Anki MCQ model template
export const MCQ_MODEL = {
  NOTE_TYPE_ID: 1607392310,
  DECK_ID: 2051212310,
  MODEL_NAME: "MCQ",
  FIELDS: [
    "Question",
    "A",
    "B",
    "C",
    "D",
    "Correct",
    "Explanation",
    "Tags",
    "Source",
    "Batch",
    "isCorrectA",
    "isCorrectB",
    "isCorrectC",
    "isCorrectD",
  ],
  FRONT_TEMPLATE: `<div style="color:#e5e7eb; font-family:system-ui, -apple-system, Segoe UI, Roboto, Arial;">
  <div style="font-size:20px; margin-bottom:16px;">{{Question}}</div>
  <div class="choice" data-key="A">A. {{A}}</div>
  <div class="choice" data-key="B">B. {{B}}</div>
  <div class="choice" data-key="C">C. {{C}}</div>
  <div class="choice" data-key="D">D. {{D}}</div>
</div>`,
  BACK_TEMPLATE: `<div style="color:#e5e7eb; font-family:system-ui;">
  <div style="font-size:20px; margin-bottom:16px;">{{Question}}</div>

  <div class="choice {{#isCorrectA}}correct{{/isCorrectA}}" data-key="A">A. {{A}}</div>
  <div class="choice {{#isCorrectB}}correct{{/isCorrectB}}" data-key="B">B. {{B}}</div>
  <div class="choice {{#isCorrectC}}correct{{/isCorrectC}}" data-key="C">C. {{C}}</div>
  <div class="choice {{#isCorrectD}}correct{{/isCorrectD}}" data-key="D">D. {{D}}</div>

  <div style="background:#2ecc71; color:#000; border-radius:6px; padding:12px; margin-top:16px;">
    <strong>Explanation</strong><br>
    {{Explanation}}
  </div>
</div>`,
  CSS: `.card {
  background: linear-gradient(135deg, #0b1220 0%, #111827 50%, #0b1220 100%) !important;
  color: #e5e7eb;
  min-height: 100vh;
  padding: 16px;
}

.choice {
  background: #ffffff;
  color: #0f172a;
  border:1px solid #0f172a;
  border-radius:6px;
  padding:10px 12px;
  margin:8px 0;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.18);
}

.choice.correct {
  background:#2ecc71 !important;
  color: #0f172a;
  border-color:#27ae60;
}`,
};

export function generateCardId(card: Partial<AnkiCard>): string {
  const content = `${card.Question}|${card.A}|${card.B}|${card.C}|${card.D}`;
  return CryptoJS.SHA256(content).toString(CryptoJS.enc.Hex).substring(0, 16);
}

export function validateRow(row: any): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];

  // Helper to find value case-insensitively
  const getValue = (keys: string[]) => {
    for (const key of keys) {
      if (row[key] !== undefined) return row[key];
      // Case-insensitive fallback
      const rowKey = Object.keys(row).find(k => k.toLowerCase() === key.toLowerCase());
      if (rowKey && row[rowKey] !== undefined) return row[rowKey];
    }
    return "";
  };

  const A = getValue(["Option_A", "ChoiceA", "A"]);
  const B = getValue(["Option_B", "ChoiceB", "B"]);
  const C = getValue(["Option_C", "ChoiceC", "C"]);
  const D = getValue(["Option_D", "ChoiceD", "D"]);
  const Question = getValue(["Question"]);
  const Correct = getValue(["Correct_Answer", "Correct"]);
  const Explanation = getValue(["Explanation"]);
  const Tags = getValue(["Tags"]);
  const Source = getValue(["Source"]);
  const Batch = getValue(["Batch"]);

  const mappedRow = {
    Question,
    A,
    B,
    C,
    D,
    Correct,
    Explanation,
    Tags,
    Source,
    Batch,
  };

  // Check required text fields
  for (const field of REQUIRED_COLUMNS) {
    if (!mappedRow[field as keyof typeof mappedRow] || 
        (mappedRow[field as keyof typeof mappedRow] as string).trim() === "") {
      errors.push(`Missing ${field}`);
    }
  }

  // Check choice fields (either ChoiceA/B/C/D or A/B/C/D format)
  if (!A || A.trim() === "") errors.push(`Missing choice for A (or ChoiceA column)`);
  if (!B || B.trim() === "") errors.push(`Missing choice for B (or ChoiceB column)`);
  if (!C || C.trim() === "") errors.push(`Missing choice for C (or ChoiceC column)`);
  if (!D || D.trim() === "") errors.push(`Missing choice for D (or ChoiceD column)`);

  // Validate Correct answer is one of A, B, C, D
  if (mappedRow.Correct) {
    const correctUpper = mappedRow.Correct.trim().toUpperCase();
    if (!["A", "B", "C", "D"].includes(correctUpper)) {
      errors.push(`Invalid 'Correct' value: ${mappedRow.Correct} (Must be A, B, C, or D)`);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

export function processData(data: any[]): AnkiCard[] {
  return data.map((row) => {
    // Helper to find value case-insensitively (reused logic)
    const getValue = (keys: string[]) => {
      for (const key of keys) {
        if (row[key] !== undefined) return row[key];
        const rowKey = Object.keys(row).find(k => k.toLowerCase() === key.toLowerCase());
        if (rowKey && row[rowKey] !== undefined) return row[rowKey];
      }
      return "";
    };

    const A = getValue(["Option_A", "ChoiceA", "A"]);
    const B = getValue(["Option_B", "ChoiceB", "B"]);
    const C = getValue(["Option_C", "ChoiceC", "C"]);
    const D = getValue(["Option_D", "ChoiceD", "D"]);
    const Question = getValue(["Question"]);
    const CorrectRaw = getValue(["Correct_Answer", "Correct"]);
    const Explanation = getValue(["Explanation"]);
    const Tags = getValue(["Tags"]);
    const Source = getValue(["Source"]);
    const Batch = getValue(["Batch"]);

    const { isValid, errors } = validateRow(row);
    const id = generateCardId({ Question, A, B, C, D });

    const correct = (CorrectRaw || "").trim().toUpperCase();

    return {
      id,
      Question,
      A,
      B,
      C,
      D,
      Correct: correct,
      Explanation,
      Tags,
      Source,
      Batch,
      isCorrectA: correct === "A" ? "1" : "",
      isCorrectB: correct === "B" ? "1" : "",
      isCorrectC: correct === "C" ? "1" : "",
      isCorrectD: correct === "D" ? "1" : "",
      isValid,
      errors,
    };
  });
}

export function shuffleCard(card: AnkiCard): AnkiCard {
  if (!card.isValid) return card;

  // 1. Get current choices with their original keys
  // Note: If card was already shuffled, card.A is the text of the *current* A.
  // We want to preserve the "originalCorrect" if it exists, or set it if not.
  const originalCorrect = card.originalCorrect || card.Correct;

  const choices = [
    { key: "A", text: card.A },
    { key: "B", text: card.B },
    { key: "C", text: card.C },
    { key: "D", text: card.D },
  ];

  // 2. Identify which choice is currently correct
  const correctKey = card.Correct; // e.g., "B"
  const correctChoice = choices.find((c) => c.key === correctKey);

  // If we can't find the correct answer (shouldn't happen if valid), return as is
  if (!correctChoice) return card;

  // 3. Shuffle the choices array (Fisher-Yates shuffle)
  // We use a seeded-like behavior? No, pure random is fine as user wants to see "randomized spots".
  // But to avoid re-shuffling on every render, we rely on the component using useMemo or similar.
  // Wait, if I call shuffleCard on an already shuffled card, it just shuffles again. That's fine.
  // The 'originalCorrect' field will just track the VERY FIRST correct answer.

  // Copy array before shuffling
  const shuffled = [...choices];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  // 4. Map back to A, B, C, D fields
  const newA = shuffled[0].text;
  const newB = shuffled[1].text;
  const newC = shuffled[2].text;
  const newD = shuffled[3].text;

  // 5. Find where the correct answer moved to
  const keys = ["A", "B", "C", "D"];
  const newCorrectIndex = shuffled.findIndex((c) => c === correctChoice);
  const newCorrect = keys[newCorrectIndex];

  // 6. Return new card
  return {
    ...card,
    A: newA,
    B: newB,
    C: newC,
    D: newD,
    Correct: newCorrect,
    originalCorrect: originalCorrect, // Preserve or set original
    isCorrectA: newCorrect === "A" ? "1" : "",
    isCorrectB: newCorrect === "B" ? "1" : "",
    isCorrectC: newCorrect === "C" ? "1" : "",
    isCorrectD: newCorrect === "D" ? "1" : "",
    // Regenerate ID to reflect new content (or keep old if desired, but unique content usually means unique ID)
    id: generateCardId({ ...card, A: newA, B: newB, C: newC, D: newD }),
  };
}
