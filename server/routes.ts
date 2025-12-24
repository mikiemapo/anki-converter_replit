import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { generateAnkiPackage, type AnkiCardData } from "./anki-generator";
import { log } from "./index";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  app.post("/api/generate-anki", async (req, res) => {
    try {
      const { deckName, deckDescription, cards } = req.body;

      if (!deckName) {
        return res.status(400).json({ error: "Missing deckName" });
      }

      if (!cards || !Array.isArray(cards) || cards.length === 0) {
        return res.status(400).json({ error: "Missing or empty cards array" });
      }

      log(
        `Generating .apkg for deck "${deckName}" with ${cards.length} cards`,
        "api"
      );

      // Validate input cards
      if (!Array.isArray(cards)) {
        throw new Error("Cards must be an array");
      }

      for (let i = 0; i < cards.length; i++) {
        const card = cards[i];
        if (!card.Question || !card.A || !card.B || !card.C || !card.D || !card.Correct) {
          throw new Error(`Card ${i + 1} missing required fields`);
        }
      }

      // Generate the .apkg file
      const apkgBuffer = await generateAnkiPackage(
        deckName,
        deckDescription || "",
        cards as AnkiCardData[]
      );

      // Send as downloadable file
      const filename = `${deckName.replace(/\s+/g, "_")}.apkg`;
      res.setHeader("Content-Type", "application/octet-stream");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.setHeader("Content-Length", apkgBuffer.length);

      log(`Sending .apkg file (${apkgBuffer.length} bytes)`, "api");
      res.send(apkgBuffer);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      log(`Error generating Anki package: ${errorMessage}`, "api");
      console.error("Full error:", error);

      res.status(500).json({
        error: "Failed to generate Anki package",
        message: errorMessage,
      });
    }
  });

  return httpServer;
}
