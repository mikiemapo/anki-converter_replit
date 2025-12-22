import CryptoJS from "crypto-js";

export interface AnkiCard {
  id: string; // Deterministic ID
  Question: string;
  ChoiceA: string;
  ChoiceB: string;
  ChoiceC: string;
  ChoiceD: string;
  Correct: string;
  Explanation: string;
  Tags: string;
  Batch: string;
  isValid: boolean;
  errors: string[];
}

export const REQUIRED_COLUMNS = [
  "Question",
  "ChoiceA",
  "ChoiceB",
  "ChoiceC",
  "ChoiceD",
  "Correct",
  "Explanation",
  // Tags and Batch might be optional, but we'll check for them
];

export function generateCardId(card: Partial<AnkiCard>): string {
  // Create a deterministic ID based on the content
  const content = `${card.Question}|${card.ChoiceA}|${card.ChoiceB}|${card.ChoiceC}|${card.ChoiceD}`;
  return CryptoJS.SHA256(content).toString(CryptoJS.enc.Hex).substring(0, 16);
}

export function validateRow(row: any): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  // Check required fields
  for (const field of REQUIRED_COLUMNS) {
    if (!row[field] || row[field].trim() === "") {
      // Tags and Batch can be optional
      if (field !== "Tags" && field !== "Batch") {
        errors.push(`Missing ${field}`);
      }
    }
  }

  // Validate Correct answer is one of A, B, C, D
  if (row.Correct) {
    const correctUpper = row.Correct.trim().toUpperCase();
    if (!["A", "B", "C", "D"].includes(correctUpper)) {
      errors.push(`Invalid 'Correct' value: ${row.Correct} (Must be A, B, C, or D)`);
    }
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

export function processData(data: any[]): AnkiCard[] {
  return data.map((row) => {
    const { isValid, errors } = validateRow(row);
    const id = generateCardId(row);
    
    return {
      id,
      Question: row.Question || "",
      ChoiceA: row.ChoiceA || "",
      ChoiceB: row.ChoiceB || "",
      ChoiceC: row.ChoiceC || "",
      ChoiceD: row.ChoiceD || "",
      Correct: row.Correct || "",
      Explanation: row.Explanation || "",
      Tags: row.Tags || "",
      Batch: row.Batch || "",
      isValid,
      errors
    };
  });
}
