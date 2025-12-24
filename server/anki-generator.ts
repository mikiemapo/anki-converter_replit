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
  return new Promise(async (resolve, reject) => {
    try {
      // Import sql.js dynamically
      const initSqlJs = require("sql.js");
      const SQL = await initSqlJs();
      const db = new SQL.Database();

      const now = Math.floor(Date.now() / 1000);
      const nowMs = now * 1000;

      // Create tables
      db.run(`
        CREATE TABLE col (
          id INTEGER PRIMARY KEY,
          crt INTEGER,
          mod INTEGER,
          scm INTEGER,
          ver INTEGER,
          dty INTEGER,
          usn INTEGER,
          ls INTEGER,
          conf TEXT,
          models TEXT,
          decks TEXT,
          dconf TEXT,
          tags TEXT
        )
      `);

      db.run(`
        CREATE TABLE notes (
          id INTEGER PRIMARY KEY,
          guid TEXT,
          mid INTEGER,
          mod INTEGER,
          usn INTEGER,
          tags TEXT,
          flds TEXT,
          sfld TEXT,
          csum INTEGER,
          flags INTEGER,
          data TEXT
        )
      `);

      db.run(`
        CREATE TABLE cards (
          id INTEGER PRIMARY KEY,
          nid INTEGER,
          did INTEGER,
          ord INTEGER,
          mod INTEGER,
          usn INTEGER,
          type INTEGER,
          queue INTEGER,
          due INTEGER,
          ivl INTEGER,
          factor INTEGER,
          reps INTEGER,
          lapses INTEGER,
          left INTEGER,
          odue INTEGER,
          odid INTEGER,
          flags INTEGER,
          data TEXT
        )
      `);

      db.run(`
        CREATE TABLE revlog (
          id INTEGER PRIMARY KEY,
          cid INTEGER,
          usn INTEGER,
          ease INTEGER,
          lastIvl INTEGER,
          nextIvl INTEGER,
          cardType INTEGER,
          factor INTEGER,
          filterRev INTEGER,
          review INTEGER,
          time INTEGER
        )
      `);

      db.run(`
        CREATE TABLE graves (
          usn INTEGER,
          oid INTEGER,
          type INTEGER
        )
      `);

      // Build configuration
      const confJson = {
        1: {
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
      };

      const modelsJson = {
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
      };

      const decksJson = {
        1: {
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
      };

      // Insert collection record
      db.run(
        `INSERT INTO col (id, crt, mod, scm, ver, dty, usn, ls, conf, models, decks, dconf, tags)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          1,
          now,
          nowMs,
          nowMs,
          11,
          0,
          -1,
          0,
          JSON.stringify(confJson),
          JSON.stringify(modelsJson),
          JSON.stringify(decksJson),
          JSON.stringify({}),
          JSON.stringify({})
        ]
      );

      // Insert notes and cards
      cards.forEach((card, index) => {
        const noteId = generateNoteId(card, index);
        const cardId = noteId * 1000 + index;
        const correct = (card.Correct || "").toUpperCase();

        const fields = [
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
        ];

        const tags = (card.Tags || "").split(";").filter((t: string) => t.trim()).join(" ");

        // Insert note
        db.run(
          `INSERT INTO notes (id, guid, mid, mod, usn, tags, flds, sfld, csum, flags, data)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            noteId,
            `guid-${noteId}`,
            NOTE_TYPE_ID,
            now,
            -1,
            tags,
            fields.join("\x1f"),
            card.Question,
            0,
            0,
            ""
          ]
        );

        // Insert card
        db.run(
          `INSERT INTO cards (id, nid, did, ord, mod, usn, type, queue, due, ivl, factor, reps, lapses, left, odue, odid, flags, data)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            cardId,
            noteId,
            DECK_ID,
            0,
            now,
            -1,
            0,
            0,
            index,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            ""
          ]
        );
      });

      // Export database
      const data = db.export();
      const collectionBuffer = Buffer.from(data);

      // Create zip archive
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
