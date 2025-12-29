import React, { useState } from "react";
import { AnkiCard } from "@/lib/anki-utils";
import { Button } from "@/components/ui/button";
import { RotateCcw } from "lucide-react";

interface AnkiCardPreviewProps {
  card: AnkiCard;
}

export function AnkiCardPreview({ card }: AnkiCardPreviewProps) {
  const [isFlipped, setIsFlipped] = useState(false);

  const getCssStyle = () => `
    .card {
      background: linear-gradient(135deg, #0b1220 0%, #111827 50%, #0b1220 100%) !important;
      color: #e5e7eb;
      min-height: 100vh;
      padding: 16px;
      font-family: system-ui, -apple-system, Segoe UI, Roboto, Arial;
    }

    .choice {
      background: #ffffff;
      color: #0f172a;
      border: 1px solid #0f172a;
      border-radius: 6px;
      padding: 10px 12px;
      margin: 8px 0;
      box-shadow: 0 4px 10px rgba(0, 0, 0, 0.18);
      font-size: 14px;
      line-height: 1.5;
    }

    .choice.correct {
      background: #2ecc71 !important;
      color: #0f172a;
      border-color: #27ae60;
      font-weight: 600;
    }

    .explanation-box {
      background: #2ecc71;
      color: #000;
      border-radius: 6px;
      padding: 12px;
      margin-top: 16px;
      font-size: 14px;
      line-height: 1.6;
    }

    .explanation-box strong {
      display: block;
      margin-bottom: 8px;
      font-weight: 600;
    }

    .question-text {
      font-size: 20px;
      margin-bottom: 16px;
      font-weight: 500;
    }
  `;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-foreground">Sample Card Preview</p>
          <p className="text-xs text-muted-foreground">Click to flip</p>
        </div>
        <Button 
          variant="outline" 
          size="sm"
          onClick={() => setIsFlipped(!isFlipped)}
          className="gap-2"
        >
          <RotateCcw className="w-4 h-4" />
          {isFlipped ? "Back" : "Front"}
        </Button>
      </div>

      <style>{getCssStyle()}</style>

      <div className="card rounded-xl overflow-hidden cursor-pointer transition-all duration-300 hover:shadow-lg" onClick={() => setIsFlipped(!isFlipped)}>
        {!isFlipped ? (
          // Front - White background with choices
          <div className="bg-white text-slate-900 p-8">
            <div className="question-text font-semibold">
              {card.Question}
            </div>
            
            <div className="mt-6 space-y-3">
              <div className="choice">A. {card.A}</div>
              <div className="choice">B. {card.B}</div>
              <div className="choice">C. {card.C}</div>
              <div className="choice">D. {card.D}</div>
            </div>

            <p className="text-xs text-slate-500 mt-8 text-center">
              ← Click to reveal answer
            </p>
          </div>
        ) : (
          // Back - Dark background with green correct answer and green explanation box
          <div style={{ background: "linear-gradient(135deg, #0b1220 0%, #111827 50%, #0b1220 100%)" }} className="text-slate-300 p-8">
            <div className="question-text font-semibold">
              {card.Question}
            </div>
            
            <div className="mt-6 space-y-3">
              <div className={`choice ${card.Correct === 'D' ? 'correct' : ''}`}>
                D. {card.D}
                {card.originalCorrect && card.originalCorrect === 'D' && card.Correct !== 'D' && (
                  <span className="inline-block w-2 h-2 bg-green-500/30 rounded-full ml-2" title="Original position"></span>
                )}
              </div>
              
              <div className={`choice ${card.Correct === 'A' ? 'correct' : ''}`}>
                A. {card.A}
                {card.originalCorrect && card.originalCorrect === 'A' && card.Correct !== 'A' && (
                  <span className="inline-block w-2 h-2 bg-green-500/30 rounded-full ml-2" title="Original position"></span>
                )}
              </div>
              <div className={`choice ${card.Correct === 'B' ? 'correct' : ''}`}>
                B. {card.B}
                {card.originalCorrect && card.originalCorrect === 'B' && card.Correct !== 'B' && (
                  <span className="inline-block w-2 h-2 bg-green-500/30 rounded-full ml-2" title="Original position"></span>
                )}
              </div>
              <div className={`choice ${card.Correct === 'C' ? 'correct' : ''}`}>
                C. {card.C}
                {card.originalCorrect && card.originalCorrect === 'C' && card.Correct !== 'C' && (
                  <span className="inline-block w-2 h-2 bg-green-500/30 rounded-full ml-2" title="Original position"></span>
                )}
              </div>
              <div className={`choice ${card.Correct === 'D' ? 'correct' : ''}`}>
                D. {card.D}
                {card.originalCorrect && card.originalCorrect === 'D' && card.Correct !== 'D' && (
                  <span className="inline-block w-2 h-2 bg-green-500/30 rounded-full ml-2" title="Original position"></span>
                )}
              </div>
            </div>

            <div className="explanation-box">
              <strong>Explanation</strong>
              {card.Explanation}
            </div>

            <p className="text-xs text-slate-500 mt-8 text-center">
              ← Click to go back
            </p>
          </div>
        )}
      </div>

      <div className="text-xs text-muted-foreground p-4 bg-muted/30 rounded-lg">
        <p className="font-mono">
          <span className="font-semibold">ID:</span> {card.id}
        </p>
        <p className="mt-2">
          <span className="font-semibold">Tags:</span> {card.Tags || "None"}
        </p>
        <p>
          <span className="font-semibold">Batch:</span> {card.Batch || "None"}
        </p>
      </div>
    </div>
  );
}
