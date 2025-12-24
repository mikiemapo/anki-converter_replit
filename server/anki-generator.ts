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

      // Generate collection.json in simplified format
      const now = Math.floor(Date.now() / 1000);
      const nowMs = now * 1000;

      // Build notes array
      const notes = cards.map((card, index) => {
        const noteId = generateNoteId(card, index);
        const correct = (card.Correct || "").toUpperCase();
        
        return {
          id: noteId,
          guid: `anki-note-${index}-${Date.now()}`,
          mid: NOTE_TYPE_ID,
          mod: now,
          usn: -1,
          tags: (card.Tags || "").split(";").map((t: string) => t.trim()).filter(Boolean),
          fields: [
            card.Question,
            card.A,
            card.B,
            card.C,
            card.D,
            correct,
            card.Explanation,
            card.Tags || "",
            card.Source || "",
            card.Batch || "",
            correct === "A" ? "1" : "",
            correct === "B" ? "1" : "",
            correct === "C" ? "1" : "",
            correct === "D" ? "1" : "",
          ],
          sfld: card.Question,
          csum: 0,
          flags: 0,
          data: "",
        };
      });

      // Build collection object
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
          "1": {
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
          }
        },
        decks: {
          "1": {
            id: 1,
            mod: now,
            name: "Default",
            usn: -1,
            lrnToday: [0, 0],
            revToday: [0, 0],
            newToday: [0, 0],
            timeToday: [0, 0],
            collapsed: false,
            browserCollapsed: false,
            desc: "",
            dyn: 0,
          },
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
          }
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
                qfmt: `<div style="color:#e5e7eb; font-family:system-ui, -apple-system, Segoe UI, Roboto, Arial;">
  <div style="font-size:20px; margin-bottom:16px;">{{Question}}</div>
  <div class="choice" data-key="A">A. {{A}}</div>
  <div class="choice" data-key="B">B. {{B}}</div>
  <div class="choice" data-key="C">C. {{C}}</div>
  <div class="choice" data-key="D">D. {{D}}</div>
</div>`,
                afmt: `<div style="color:#e5e7eb; font-family:system-ui;">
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
                bqfmt: "",
                bafmt: "",
                did: null,
                bprot: false,
              },
            ],
            flds: [
              { name: "Question", ord: 0, sticky: false, rtl: false, font: "Arial", size: 20, media: [] },
              { name: "A", ord: 1, sticky: false, rtl: false, font: "Arial", size: 20, media: [] },
              { name: "B", ord: 2, sticky: false, rtl: false, font: "Arial", size: 20, media: [] },
              { name: "C", ord: 3, sticky: false, rtl: false, font: "Arial", size: 20, media: [] },
              { name: "D", ord: 4, sticky: false, rtl: false, font: "Arial", size: 20, media: [] },
              { name: "Correct", ord: 5, sticky: false, rtl: false, font: "Arial", size: 20, media: [] },
              { name: "Explanation", ord: 6, sticky: false, rtl: false, font: "Arial", size: 20, media: [] },
              { name: "Tags", ord: 7, sticky: false, rtl: false, font: "Arial", size: 20, media: [] },
              { name: "Source", ord: 8, sticky: false, rtl: false, font: "Arial", size: 20, media: [] },
              { name: "Batch", ord: 9, sticky: false, rtl: false, font: "Arial", size: 20, media: [] },
              { name: "isCorrectA", ord: 10, sticky: false, rtl: false, font: "Arial", size: 20, media: [] },
              { name: "isCorrectB", ord: 11, sticky: false, rtl: false, font: "Arial", size: 20, media: [] },
              { name: "isCorrectC", ord: 12, sticky: false, rtl: false, font: "Arial", size: 20, media: [] },
              { name: "isCorrectD", ord: 13, sticky: false, rtl: false, font: "Arial", size: 20, media: [] },
            ],
            css: `.card {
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
            crt: now,
            tags: [],
            vers: [],
            req: [[0, "any", [0]]],
            latexPre: "\\documentclass[12pt]{article}\\n\\usepackage[utf-8]{inputenc}\\n\\usepackage{amssymb}\\n\\pagestyle{empty}\\n\\setlength{\\parindent}{0pt}\\n\\begin{document}\\n",
            latexPost: "\\end{document}",
            latexsvg: false,
          }
        },
        notetypes: {},
        notes: notes,
      };

      const collectionJson = JSON.stringify(collection);
      const collectionBuffer = Buffer.from(collectionJson, 'utf-8');
      const mediaData = JSON.stringify({});

      // Add files to archive
      archive.append(collectionBuffer, { name: "collection.anki2" });
      archive.append(mediaData, { name: "media" });

      archive.finalize();
      archive.pipe(output);
    } catch (error) {
      log(`Error in generateAnkiPackage: ${error}`, "anki-generator");
      reject(error);
    }
  });
}

function generateNoteId(card: AnkiCardData, index: number): number {
  const content = `${card.Question}|${card.A}|${card.B}|${card.C}|${card.D}|${index}`;
  const hash = crypto.createHash("sha256").update(content).digest();
  return parseInt(hash.toString("hex").substring(0, 13));
}
