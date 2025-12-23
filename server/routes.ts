import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { generateAnkiPackage, type AnkiCardData } from "./anki-generator";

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
      res.send(apkgBuffer);
    } catch (error) {
      console.error("Error generating Anki package:", error);
      res.status(500).json({
        error: "Failed to generate Anki package",
        message: error instanceof Error ? error.message : String(error),
      });
    }
  });

  return httpServer;
}
