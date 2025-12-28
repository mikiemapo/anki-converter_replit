// @ts-ignore
// import initSqlJs from "sql.js"; // Removed to use CDN version
import JSZip from "jszip";
import { AnkiCard, MCQ_MODEL } from "./anki-utils";

// Constants for Anki
const SEPARATOR = "\x1f"; // Unit separator for Anki fields

export async function generateAnkiPackage(deckName: string, cards: AnkiCard[]): Promise<Blob> {
  // Use global initSqlJs from CDN
  // @ts-ignore
  if (typeof window.initSqlJs !== 'function') {
     throw new Error("SQL.js not loaded. Please refresh the page.");
  }
  
  // @ts-ignore
  const SQL = await window.initSqlJs({
    // Use a CDN for the WASM file to ensure it loads in the browser without complex Vite config
    locateFile: (file: string) => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/${file}`
  });

  const db = new SQL.Database();

  // 1. Create Tables
  db.run(`
    CREATE TABLE col (
        id integer primary key,
        crt integer not null,
        mod integer not null,
        scm integer not null,
        ver integer not null,
        dty integer not null,
        usn integer not null,
        ls integer not null,
        conf text not null,
        models text not null,
        decks text not null,
        dconf text not null,
        tags text not null
    );
    CREATE TABLE notes (
        id integer primary key,
        guid text not null,
        mid integer not null,
        mod integer not null,
        usn integer not null,
        tags text not null,
        flds text not null,
        sfld integer not null,
        csum integer not null,
        flags integer not null,
        data text not null
    );
    CREATE TABLE cards (
        id integer primary key,
        nid integer not null,
        did integer not null,
        ord integer not null,
        mod integer not null,
        usn integer not null,
        type integer not null,
        queue integer not null,
        due integer not null,
        ivl integer not null,
        factor integer not null,
        reps integer not null,
        lapses integer not null,
        left integer not null,
        odue integer not null,
        odid integer not null,
        flags integer not null,
        data text not null
    );
    CREATE TABLE revlog (
        id integer primary key,
        cid integer not null,
        usn integer not null,
        ease integer not null,
        ivl integer not null,
        lastIvl integer not null,
        factor integer not null,
        time integer not null,
        type integer not null
    );
    CREATE TABLE graves (
        usn integer not null,
        oid integer not null,
        type integer not null
    );
  `);

  // 2. Prepare Data Structures
  const now = Math.floor(Date.now() / 1000);
  const nowMs = Date.now();
  
  // -- Models JSON --
  const models: Record<number, any> = {};
  models[MCQ_MODEL.NOTE_TYPE_ID] = {
    id: MCQ_MODEL.NOTE_TYPE_ID,
    name: MCQ_MODEL.MODEL_NAME,
    type: 0,
    mod: now,
    usn: -1,
    sortf: 0,
    did: MCQ_MODEL.DECK_ID,
    tmpls: [
      {
        name: "Card 1",
        ord: 0,
        qfmt: MCQ_MODEL.FRONT_TEMPLATE,
        afmt: MCQ_MODEL.BACK_TEMPLATE,
        bqfmt: "",
        bafmt: "",
        did: null,
      },
    ],
    flds: MCQ_MODEL.FIELDS.map((name, idx) => ({
      name,
      ord: idx,
      sticky: false,
      rtl: false,
      font: "Arial",
      size: 20,
      media: [],
    })),
    css: MCQ_MODEL.CSS,
    latexPre: "\\documentclass[12pt]{article}\n\\special{papersize=3in,5in}\n\\usepackage[utf8]{inputenc}\n\\usepackage{amssymb,amsmath}\n\\pagestyle{empty}\n\\setlength{\\parindent}{0in}\n\\begin{document}\n",
    latexPost: "\\end{document}",
    req: [[0, "all", [0]]], // Requirement: Field 0 is not empty
  };

  // -- Decks JSON --
  const decks: Record<number, any> = {};
  decks[MCQ_MODEL.DECK_ID] = {
    id: MCQ_MODEL.DECK_ID,
    mod: now,
    name: deckName,
    usn: -1,
    lrnToday: [0, 0],
    revToday: [0, 0],
    newToday: [0, 0],
    timeToday: [0, 0],
    collapsed: false,
    browserCollapsed: false,
    desc: "",
    dyn: 0,
    conf: 1,
    extendNew: 10,
    extendRev: 50,
  };
  // Default deck
  decks[1] = {
    id: 1,
    mod: now,
    name: "Default",
    usn: 0,
    lrnToday: [0, 0],
    revToday: [0, 0],
    newToday: [0, 0],
    timeToday: [0, 0],
    collapsed: false,
    browserCollapsed: false,
    desc: "",
    dyn: 0,
    conf: 1,
    extendNew: 10,
    extendRev: 50,
  };

  // -- Deck Config JSON --
  const dconf: Record<number, any> = {
    1: {
      id: 1,
      mod: now,
      name: "Default",
      usn: 0,
      maxTaken: 60,
      autoplay: true,
      timer: 0,
      replayq: true,
      new: {
        bury: false,
        delays: [1, 10],
        initialFactor: 2500,
        ints: [1, 4, 7],
        order: 1,
        perDay: 20,
      },
      rev: {
        bury: false,
        ease4: 1.3,
        ivlFct: 1,
        maxIvl: 36500,
        perDay: 200,
        hardFactor: 1.2,
      },
      lapse: {
        delays: [10],
        leechAction: 0,
        leechFails: 8,
        minInt: 1,
        mult: 0,
      },
    },
  };

  // -- Conf JSON --
  const conf = {
    nextPos: 1,
    estTimes: true,
    activeDecks: [1],
    sortType: "noteFld",
    timeLim: 0,
    sortBackwards: false,
    addToCur: true,
    curDeck: 1,
    newBury: true,
    newSpread: 0,
    dueCounts: true,
    curModel: now,
    collapseTime: 1200,
  };

  // 3. Insert Configuration into 'col'
  const stmtCol = db.prepare(`
    INSERT INTO col VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmtCol.run([
    1, // id
    now, // crt
    nowMs, // mod
    nowMs, // scm
    11, // ver
    0, // dty
    0, // usn
    0, // ls
    JSON.stringify(conf),
    JSON.stringify(models),
    JSON.stringify(decks),
    JSON.stringify(dconf),
    "{}", // tags
  ]);
  stmtCol.free();

  // 4. Insert Notes and Cards
  const stmtNote = db.prepare(`
    INSERT INTO notes VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const stmtCard = db.prepare(`
    INSERT INTO cards VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  let noteId = nowMs;
  let cardId = nowMs;

  for (const card of cards) {
    if (!card.isValid) continue;

    const correct = (card.Correct || "").toUpperCase().trim();
    const isCorrectA = correct === "A" ? "1" : "";
    const isCorrectB = correct === "B" ? "1" : "";
    const isCorrectC = correct === "C" ? "1" : "";
    const isCorrectD = correct === "D" ? "1" : "";

    const fields = [
      card.Question,
      card.A,
      card.B,
      card.C,
      card.D,
      card.Correct,
      card.Explanation,
      card.Tags,
      card.Source,
      card.Batch,
      isCorrectA,
      isCorrectB,
      isCorrectC,
      isCorrectD,
    ];

    const flds = fields.join(SEPARATOR);
    const guid = generateGuid(); // Helper needed
    const csum = checksum(fields[0]); // Helper needed

    noteId++; // Ensure unique ID
    
    // Insert Note
    stmtNote.run([
      noteId,
      guid,
      MCQ_MODEL.NOTE_TYPE_ID,
      now, // mod
      -1, // usn
      ` ${card.Tags} `, // tags wrapped in spaces
      flds,
      0, // sfld (sort field, usually first field)
      csum,
      0, // flags
      "", // data
    ]);

    cardId++; // Ensure unique ID

    // Insert Card
    stmtCard.run([
      cardId,
      noteId,
      MCQ_MODEL.DECK_ID,
      0, // ord (template index)
      now, // mod
      -1, // usn
      0, // type (0=new, 1=learning, 2=due)
      0, // queue (0=new, 1=learning, 2=due, -1=suspended)
      0, // due (for new cards, it's order)
      0, // ivl
      0, // factor
      0, // reps
      0, // lapses
      0, // left
      0, // odue
      0, // odid
      0, // flags
      "", // data
    ]);
  }

  stmtNote.free();
  stmtCard.free();

  // 5. Export Database
  const data = db.export(); // returns Uint8Array
  
  // 6. Create Zip
  const zip = new JSZip();
  zip.file("collection.anki2", data);
  zip.file("media", "{}"); // Empty media map

  const blob = await zip.generateAsync({ type: "blob" });
  return blob;
}

// Helpers

function generateGuid(): string {
  // Simple random 10-char string for GUID (Anki uses short strings usually)
  return Math.random().toString(36).substring(2, 12);
}

function checksum(str: string): number {
  // SHA1 first 8 digits as integer
  // Simplified: standard simple hash for demo (Anki uses SHA1)
  // For proper Anki sync, this should be accurate, but for import it just needs to be consistent?
  // Actually Anki uses SHA1 of the first field.
  // We'll use a simple string hash for now to avoid large dependencies, usually fine for fresh import.
  // If strict needed, use crypto-js.
  
  let hash = 0;
  if (str.length === 0) return hash;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash); // Anki uses unsigned
}
