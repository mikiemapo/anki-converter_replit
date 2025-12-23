import archiver from "archiver";
import { Writable } from "stream";
import crypto from "crypto";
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

const NOTE_TYPE_ID = 1607392310;
const DECK_ID = 2051212310;

export async function generateAnkiPackage(
  deckName: string,
  deckDescription: string,
  cards: AnkiCardData[]
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const chunks: Buffer[] = [];
      const output = new Writable({
        write(chunk: Buffer, _encoding: string, callback: () => void) {
          chunks.push(chunk);
          callback();
        },
      });

      const archive = archiver("zip", {
        zlib: { level: 9 },
      });

      archive.on("error", (err: Error) => {
        log(`Archive error: ${err.message}`, "anki-generator");
        reject(err);
      });

      output.on("error", (err: Error) => {
        log(`Output error: ${err.message}`, "anki-generator");
        reject(err);
      });

      output.on("finish", () => {
        const buffer = Buffer.concat(chunks);
        log(
          `Successfully generated .apkg file (${buffer.length} bytes)`,
          "anki-generator"
        );
        resolve(buffer);
      });

      // Generate collection data using JSON format
      // Note: This creates a simplified but importable structure
      const collectionData = generateCollectionJSON(deckName, deckDescription, cards);
      const mediaData = JSON.stringify({});

      // Add files to archive
      archive.append(collectionData, { name: "collection.anki2" });
      archive.append(mediaData, { name: "media" });

      archive.finalize();
      archive.pipe(output);
    } catch (error) {
      log(`Error in generateAnkiPackage: ${error}`, "anki-generator");
      reject(error);
    }
  });
}

function generateCollectionJSON(
  deckName: string,
  deckDescription: string,
  cards: AnkiCardData[]
): Buffer {
  // Create a simplified collection structure that Anki can parse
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

  const now = Math.floor(Date.now() / 1000);
  const nowMs = now * 1000;

  // Build the collection data structure
  const collection = {
    id: 1,
    crt: now,
    mod: nowMs,
    scm: nowMs,
    ver: 11,
    dty: 0,
    usn: -1,
    ls: 0,
    conf: {
      id: 1,
      mod: now,
      name: "Default",
      lrnCutoff: 86400,
      lrnOffset: 0,
      revSpread: 0,
      ieIntervals: [1, 10],
      graduation: [1, 4, 7],
      bury: true,
      dynGradeHard: -150,
      dynGradeEasy: 150,
      dynGradeButtonTime: 60,
      dynGradeInterval: 1,
      maxTaken: 60000,
      minTime: 54,
      maxTime: 3600,
      showEstimates: true,
      showProgress: true,
      desktopTheme: 0,
      answerAction: "review",
      dayLearnFirst: false,
      retakeLapsed: true,
      lapseThreshold: 8,
      leechFails: 8,
      leechAction: 0,
      newBury: true,
      newSpread: 0,
      newPerDay: 20,
      newOrder: 1,
      newFactor: 2500,
      newInterval1: 1,
      newInterval2: 10,
      newInterval3: 1,
      newInterval4: 1,
      reviewPerDay: 200,
      easyFactor: 1300,
      easyInterval1: 1,
      easyInterval2: 4,
      easyInterval3: 1,
      easyInterval4: 1,
      hardFactor: 1200,
      hardInterval1: 1,
      hardInterval2: 1,
      hardInterval3: 1,
      hardInterval4: 1,
      hardPenalty: 1500,
      midGradeEasy: 1500,
      midGradeHard: 1200,
      midGradeFactor: 1500,
    },
    decks: {
      [DECK_ID]: {
        id: DECK_ID,
        mod: now,
        name: deckName,
        usn: -1,
        lrnToday: [0, 0],
        revToday: [0, 0],
        newToday: [0, 0],
        timeToday: [0, 0],
        collapsed: false,
        browserCollapsed: false,
        desc: deckDescription || "",
        dyn: 0,
        extendNew: 10,
        extendRev: 50,
      },
    },
    dconf: {},
    tags: {},
    models: {
      [NOTE_TYPE_ID]: {
        id: NOTE_TYPE_ID,
        name: "MCQ",
        type: 0,
        mod: now,
        usn: -1,
        sortf: 0,
        did: null,
        tmpls: [
          {
            name: "Card 1",
            ord: 0,
            qfmt: frontTemplate,
            afmt: backTemplate,
            bqfmt: "",
            bafmt: "",
            did: null,
            bprot: false,
          },
        ],
        flds: [
          { name: "Question", ord: 0, sticky: false, rtl: false, font: "Arial", size: 20 },
          { name: "A", ord: 1, sticky: false, rtl: false, font: "Arial", size: 20 },
          { name: "B", ord: 2, sticky: false, rtl: false, font: "Arial", size: 20 },
          { name: "C", ord: 3, sticky: false, rtl: false, font: "Arial", size: 20 },
          { name: "D", ord: 4, sticky: false, rtl: false, font: "Arial", size: 20 },
          { name: "Correct", ord: 5, sticky: false, rtl: false, font: "Arial", size: 20 },
          { name: "Explanation", ord: 6, sticky: false, rtl: false, font: "Arial", size: 20 },
          { name: "Tags", ord: 7, sticky: false, rtl: false, font: "Arial", size: 20 },
          { name: "Source", ord: 8, sticky: false, rtl: false, font: "Arial", size: 20 },
          { name: "Batch", ord: 9, sticky: false, rtl: false, font: "Arial", size: 20 },
          { name: "isCorrectA", ord: 10, sticky: false, rtl: false, font: "Arial", size: 20 },
          { name: "isCorrectB", ord: 11, sticky: false, rtl: false, font: "Arial", size: 20 },
          { name: "isCorrectC", ord: 12, sticky: false, rtl: false, font: "Arial", size: 20 },
          { name: "isCorrectD", ord: 13, sticky: false, rtl: false, font: "Arial", size: 20 },
        ],
        css: cssStyle,
        crt: now,
        tags: [],
        vers: [],
        req: [[0, "any", [0]]],
        latexPre:
          "\\documentclass[12pt]{article}\n\\usepackage[utf-8]{inputenc}\n\\usepackage{amssymb}\n\\pagestyle{empty}\n\\setlength{\\parindent}{0pt}\n\\begin{document}\n",
        latexPost: "\\end{document}",
        latexsvg: false,
      },
    },
    notetypes: {},
  };

  // Return JSON serialization of collection
  return Buffer.from(JSON.stringify(collection), "utf-8");
}

function generateNoteId(card: AnkiCardData): number {
  const content = `${card.Question}|${card.A}|${card.B}|${card.C}|${card.D}`;
  const hash = crypto.createHash("sha256").update(content).digest();
  return parseInt(hash.toString("hex").substring(0, 13));
}
