import { execSync } from "child_process";
import fs from "fs";
import path from "path";
import { log } from "./index";

export interface AnkiCardData {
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
}

export async function generateAnkiPackage(
  deckName: string,
  deckDescription: string,
  cards: AnkiCardData[],
  deckId: number = 2051212310
): Promise<Buffer> {
  const tempDir = `/tmp/anki_gen_${Date.now()}`;
  const pythonScript = path.join(tempDir, "generate.py");
  const outputFile = path.join(tempDir, "output.apkg");

  try {
    // Create temp directory
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    // Generate Python script
    const pythonCode = generatePythonScript(deckName, deckDescription, cards, outputFile, deckId);
    fs.writeFileSync(pythonScript, pythonCode, "utf-8");

    log(`Generated Python script at ${pythonScript}`, "anki-generator");

    // Execute Python script
    log(`Executing Python script to generate .apkg file...`, "anki-generator");
    execSync(`python3 ${pythonScript}`, { stdio: "inherit" });

    // Read the generated .apkg file
    if (!fs.existsSync(outputFile)) {
      throw new Error(`.apkg file was not generated at ${outputFile}`);
    }

    const fileBuffer = fs.readFileSync(outputFile);
    log(`Successfully generated .apkg file (${fileBuffer.length} bytes)`, "anki-generator");

    return fileBuffer;
  } catch (error) {
    log(`Error generating Anki package: ${error}`, "anki-generator");
    throw error;
  } finally {
    // Cleanup temp directory
    try {
      if (fs.existsSync(tempDir)) {
        fs.rmSync(tempDir, { recursive: true, force: true });
        log(`Cleaned up temp directory ${tempDir}`, "anki-generator");
      }
    } catch (cleanupError) {
      log(`Warning: Failed to cleanup ${tempDir}: ${cleanupError}`, "anki-generator");
    }
  }
}

function generatePythonScript(
  deckName: string,
  deckDescription: string,
  cards: AnkiCardData[],
  outputPath: string,
  deckId: number
): string {
  const frontTemplate = `<div style="color:#e5e7eb; font-family:system-ui, -apple-system, Segoe UI, Roboto, Arial;">
  <div style="font-size:20px; margin-bottom:16px;">{{Question}}</div>
  <div class="choice" data-key="A">A. {{A}}</div>
  <div class="choice" data-key="B">B. {{B}}</div>
  <div class="choice" data-key="C">C. {{C}}</div>
  <div class="choice" data-key="D">D. {{D}}</div>
</div>`;

  const backTemplate = `<div style="color:#e5e7eb; font-family:system-ui;">
  <div style="font-size:20px; margin-bottom:16px;">{{Question}}</div>

  <div class="choice {{#isCorrectA}}correct{{/isCorrectA}}" data-key="A">A. {{A}}</div>
  <div class="choice {{#isCorrectB}}correct{{/isCorrectB}}" data-key="B">B. {{B}}</div>
  <div class="choice {{#isCorrectC}}correct{{/isCorrectC}}" data-key="C">C. {{C}}</div>
  <div class="choice {{#isCorrectD}}correct{{/isCorrectD}}" data-key="D">D. {{D}}</div>

  <div style="background:#2ecc71; color:#000; border-radius:6px; padding:12px; margin-top:16px;">
    <strong>Explanation</strong><br>
    {{Explanation}}
  </div>
</div>`;

  const cssStyle = `.card {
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
}`;

  // Build cards data as JSON for the script
  const cardsJson = cards.map(card => ({
    Question: card.Question,
    A: card.A,
    B: card.B,
    C: card.C,
    D: card.D,
    Correct: card.Correct.trim().toUpperCase(),
    Explanation: card.Explanation,
    Tags: card.Tags,
    Source: card.Source,
    Batch: card.Batch,
  }));

  return `import genanki
import json
import sys

DECK_NAME = ${JSON.stringify(deckName)}
DECK_ID = ${deckId}
NOTE_TYPE_ID = 1607392310

front_template = ${JSON.stringify(frontTemplate)}

back_template = ${JSON.stringify(backTemplate)}

css_style = ${JSON.stringify(cssStyle)}

mcq_model = genanki.Model(
  NOTE_TYPE_ID,
  'MCQ',
  fields=[
    {'name':'Question'},
    {'name':'A'},
    {'name':'B'},
    {'name':'C'},
    {'name':'D'},
    {'name':'Correct'},
    {'name':'Explanation'},
    {'name':'Tags'},
    {'name':'Source'},
    {'name':'Batch'},
    {'name':'isCorrectA'},
    {'name':'isCorrectB'},
    {'name':'isCorrectC'},
    {'name':'isCorrectD'},
  ],
  templates=[
    {
      'name': 'Card 1',
      'qfmt': front_template,
      'afmt': back_template,
    }
  ],
  css=css_style,
)

deck = genanki.Deck(DECK_ID, DECK_NAME)

cards_data = ${JSON.stringify(cardsJson)}

for row in cards_data:
  correct_key = (row.get('Correct') or '').strip().upper()
  note = genanki.Note(
    model=mcq_model,
    fields=[
      row['Question'],
      row['A'],
      row['B'],
      row['C'],
      row['D'],
      correct_key,
      row.get('Explanation', ''),
      row.get('Tags', ''),
      row.get('Source', ''),
      row.get('Batch', ''),
      '1' if correct_key == 'A' else '',
      '1' if correct_key == 'B' else '',
      '1' if correct_key == 'C' else '',
      '1' if correct_key == 'D' else '',
    ],
    tags=row.get('Tags', '').split(',') if row.get('Tags') else [],
  )
  deck.add_note(note)

package = genanki.Package(deck)
package.media_files = []
output_path = ${JSON.stringify(outputPath)}
package.write_to_file(output_path)
print(f"✓ Generated {output_path} with {len(cards_data)} cards", file=sys.stderr)
`;
}
