import React, { useState, useMemo } from "react";
import { FileUpload } from "@/components/file-upload";
import { AnkiCard, processData, MCQ_MODEL } from "@/lib/anki-utils";
import { AnkiCardPreview } from "@/components/anki-card-preview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Download, AlertTriangle, FileUp, Sparkles, Check, Database, Code2, Eye } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { saveAs } from "file-saver";
import generatedImage from "@assets/generated_images/minimalist_abstract_productivity_shapes_in_indigo_and_slate.png";

export default function Home() {
  const [cards, setCards] = useState<AnkiCard[]>([]);
  const [deckName, setDeckName] = useState("");
  const [deckDescription, setDeckDescription] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const [selectedPreviewCard, setSelectedPreviewCard] = useState<AnkiCard | null>(null);
  const { toast } = useToast();

  const handleDataParsed = (data: any[]) => {
    const processed = processData(data);
    setCards(processed);
  };

  const handleReset = () => {
    setCards([]);
    setDeckName("");
    setDeckDescription("");
  };

  const validCount = useMemo(() => cards.filter(c => c.isValid).length, [cards]);
  const invalidCount = useMemo(() => cards.filter(c => !c.isValid).length, [cards]);

  const handleExport = async () => {
    if (!deckName) {
      toast({
        variant: "destructive",
        title: "Missing Deck Name",
        description: "Please enter a name for your Anki deck.",
      });
      return;
    }

    if (validCount === 0) {
      toast({
        variant: "destructive",
        title: "No Valid Cards",
        description: "There are no valid cards to export.",
      });
      return;
    }

    setIsExporting(true);

    try {
      const validCards = cards.filter(c => c.isValid);
      
      const response = await fetch("/api/generate-anki", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          deckName,
          deckDescription,
          cards: validCards.map(c => ({
            Question: c.Question,
            A: c.A,
            B: c.B,
            C: c.C,
            D: c.D,
            Correct: c.Correct,
            Explanation: c.Explanation,
            Tags: c.Tags,
            Source: c.Source,
            Batch: c.Batch,
          })),
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to generate .apkg file");
      }

      const blob = await response.blob();
      const filename = `${deckName.replace(/\s+/g, "_")}.apkg`;
      saveAs(blob, filename);

      toast({
        title: "Deck Generated Successfully!",
        description: `Downloaded ${filename} with ${validCount} cards. Ready to import into Anki!`,
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Generation Failed",
        description: error instanceof Error ? error.message : "Unknown error occurred",
      });
    } finally {
      setIsExporting(false);
    }
  };

  const generatePythonScript = (deckName: string, deckDesc: string, cards: AnkiCard[]): string => {
    const escapedDesc = (deckDesc || "").replace(/"/g, '\\"').replace(/\n/g, '\\n');
    
    let cardLines = "";
    cards.forEach((card, idx) => {
      cardLines += `    {
        'Question': ${JSON.stringify(card.Question)},
        'A': ${JSON.stringify(card.A)},
        'B': ${JSON.stringify(card.B)},
        'C': ${JSON.stringify(card.C)},
        'D': ${JSON.stringify(card.D)},
        'Correct': '${card.Correct}',
        'Explanation': ${JSON.stringify(card.Explanation)},
        'Tags': ${JSON.stringify(card.Tags)},
        'Source': ${JSON.stringify(card.Source)},
        'Batch': ${JSON.stringify(card.Batch)},
    },\n`;
    });

    return `import genanki
import csv

DECK_NAME = "${deckName}"
DECK_ID = ${MCQ_MODEL.DECK_ID}
NOTE_TYPE_ID = ${MCQ_MODEL.NOTE_TYPE_ID}

main_front_template = r"""${MCQ_MODEL.FRONT_TEMPLATE}"""

main_back_template = r"""${MCQ_MODEL.BACK_TEMPLATE}"""

main_css_style = """${MCQ_MODEL.CSS}"""

mcq_model = genanki.Model(
  NOTE_TYPE_ID,
  '${MCQ_MODEL.MODEL_NAME}',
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
      'qfmt': main_front_template,
      'afmt': main_back_template,
    }
  ],
  css=main_css_style,
)

deck = genanki.Deck(DECK_ID, DECK_NAME)

# Pre-populated cards from the web UI
cards_data = [
${cardLines}
]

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
output_path = './${deckName.replace(/\s+/g, '_')}.apkg'
package.write_to_file(output_path)
print(f"✓ Created {output_path} with ${cards.length} cards")
`;
  };

  return (
    <div className="min-h-screen bg-background font-sans pb-20">
      {/* Hero Section */}
      <div className="relative w-full h-64 md:h-80 bg-slate-900 overflow-hidden text-white mb-8">
        <div className="absolute inset-0 z-0 opacity-40">
          <img 
            src={generatedImage}
            alt="Background" 
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/40 to-transparent" />
        </div>
        
        <div className="relative z-10 container mx-auto px-4 h-full flex flex-col justify-end pb-10">
          <Badge className="w-fit mb-4 bg-primary/20 hover:bg-primary/30 text-primary-foreground border-primary/50 backdrop-blur-md">
            <Sparkles className="w-3 h-3 mr-2" />
            Anki Deck Generator
          </Badge>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-4">
            CSV to Anki .apkg
          </h1>
          <p className="text-slate-300 max-w-xl text-lg">
            Convert your spreadsheet data into high-quality Anki flashcards with deterministic IDs and professional styling.
          </p>
        </div>
      </div>

      <div className="container mx-auto px-4 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Configuration */}
        <div className="lg:col-span-4 space-y-6">
          <Card className="border-border/50 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileUp className="w-5 h-5 text-primary" />
                Input Data
              </CardTitle>
              <CardDescription>
                Upload your MCQ CSV file.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FileUpload onDataParsed={handleDataParsed} onReset={handleReset} />
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database className="w-5 h-5 text-primary" />
                Deck Metadata
              </CardTitle>
              <CardDescription>
                Configure your deck settings.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="deckName">Deck Name</Label>
                <Input 
                  id="deckName" 
                  placeholder="e.g. AZ-104 Study Guide::Azure Monitor Deep Dive" 
                  value={deckName}
                  onChange={(e) => setDeckName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="desc">Description (Optional)</Label>
                <Textarea 
                  id="desc" 
                  placeholder="Deck description..." 
                  className="h-20 resize-none"
                  value={deckDescription}
                  onChange={(e) => setDeckDescription(e.target.value)}
                />
              </div>
              
              <Button 
                className="w-full bg-primary hover:bg-primary/90 text-white shadow-lg shadow-primary/20" 
                size="lg"
                disabled={cards.length === 0 || isExporting || validCount === 0}
                onClick={handleExport}
              >
                {isExporting ? "Generating .apkg..." : "Download .apkg File"}
                {!isExporting && <Download className="w-4 h-4 ml-2" />}
              </Button>
              {cards.length > 0 && (
                <p className="text-xs text-center text-muted-foreground">
                  {validCount > 0 
                    ? `Ready to export ${validCount} valid card${validCount !== 1 ? 's' : ''}`
                    : "No valid cards to export"
                  }
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Preview & Template */}
        <div className="lg:col-span-8">
          <Tabs defaultValue="preview" className="h-full">
            <TabsList className="grid w-full grid-cols-3 mb-4">
              <TabsTrigger value="preview">Data Preview</TabsTrigger>
              <TabsTrigger value="card-preview" className="flex items-center gap-2">
                <Eye className="w-4 h-4" />
                Card View
              </TabsTrigger>
              <TabsTrigger value="template" className="flex items-center gap-2">
                <Code2 className="w-4 h-4" />
                Template
              </TabsTrigger>
            </TabsList>

            <TabsContent value="preview" className="h-full">
              <Card className="h-full border-border/50 shadow-sm flex flex-col min-h-[500px]">
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Card Preview</CardTitle>
                    <CardDescription>
                      Review parsed cards before export.
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                      <Check className="w-3 h-3 mr-1" />
                      {validCount} Valid
                    </Badge>
                    {invalidCount > 0 && (
                      <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
                        <AlertTriangle className="w-3 h-3 mr-1" />
                        {invalidCount} Invalid
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="flex-1 p-0 overflow-hidden">
                  {cards.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-muted-foreground p-10 border-t border-dashed">
                      <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                        <Database className="w-8 h-8 opacity-20" />
                      </div>
                      <p>No data loaded yet.</p>
                      <p className="text-sm">Upload a CSV file to see the preview.</p>
                    </div>
                  ) : (
                    <ScrollArea className="h-[600px] w-full">
                      <Table>
                        <TableHeader className="bg-muted/50 sticky top-0 z-10 backdrop-blur-sm">
                          <TableRow>
                            <TableHead className="w-[80px]">Status</TableHead>
                            <TableHead className="w-[100px] font-mono text-xs">ID</TableHead>
                            <TableHead>Question</TableHead>
                            <TableHead className="w-[80px]">Answer</TableHead>
                            <TableHead className="w-[120px]">Tags</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {cards.map((card, idx) => (
                            <TableRow key={idx} className={!card.isValid ? "bg-red-50/50 hover:bg-red-50" : undefined}>
                              <TableCell>
                                {card.isValid ? (
                                  <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center text-green-600">
                                    <Check className="w-4 h-4" />
                                  </div>
                                ) : (
                                  <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center text-red-600" title={card.errors.join(", ")}>
                                    <AlertTriangle className="w-4 h-4" />
                                  </div>
                                )}
                              </TableCell>
                              <TableCell className="font-mono text-xs text-muted-foreground">
                                {card.id.substring(0, 8)}...
                              </TableCell>
                              <TableCell className="max-w-[300px]">
                                <p className="truncate font-medium text-sm">{card.Question}</p>
                                <p className="text-xs text-muted-foreground truncate">{card.Explanation}</p>
                                {!card.isValid && (
                                  <p className="text-xs text-red-500 mt-1 font-semibold">
                                    {card.errors[0]}
                                  </p>
                                )}
                              </TableCell>
                              <TableCell className="font-bold text-center text-lg">
                                {card.Correct}
                              </TableCell>
                              <TableCell>
                                <div className="flex flex-wrap gap-1">
                                  {card.Tags && card.Tags.split(/[,;]/).filter(Boolean).map((tag, i) => (
                                    <Badge key={i} variant="secondary" className="text-[10px] px-1 py-0 h-5">{tag.trim()}</Badge>
                                  ))}
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </ScrollArea>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="card-preview">
              <Card className="border-border/50 shadow-sm">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Eye className="w-5 h-5 text-primary" />
                    Anki Card Rendering
                  </CardTitle>
                  <CardDescription>
                    Live preview showing exactly how your cards will render in Anki
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {cards.length === 0 ? (
                    <div className="flex items-center justify-center h-64 text-muted-foreground">
                      <p>Upload a CSV file to see card previews</p>
                    </div>
                  ) : (
                    <>
                      {!selectedPreviewCard && (
                        <div className="space-y-2">
                          <p className="text-sm font-semibold">Select a card to preview:</p>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[300px] overflow-y-auto">
                            {cards.filter(c => c.isValid).slice(0, 10).map((card, idx) => (
                              <button
                                key={idx}
                                onClick={() => setSelectedPreviewCard(card)}
                                className="text-left p-3 border border-border rounded-lg hover:bg-primary/10 hover:border-primary/50 transition-colors"
                              >
                                <p className="text-sm font-medium truncate">{card.Question}</p>
                                <Badge variant="outline" className="mt-2 text-xs">
                                  Answer: {card.Correct}
                                </Badge>
                              </button>
                            ))}
                          </div>
                          {cards.filter(c => c.isValid).length > 10 && (
                            <p className="text-xs text-muted-foreground">
                              Showing 10 of {cards.filter(c => c.isValid).length} valid cards
                            </p>
                          )}
                        </div>
                      )}
                      
                      {selectedPreviewCard && (
                        <div>
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => setSelectedPreviewCard(null)}
                            className="mb-4"
                          >
                            ← Back to list
                          </Button>
                          <AnkiCardPreview card={selectedPreviewCard} />
                        </div>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="template">
              <Card className="border-border/50 shadow-sm">
                <CardHeader>
                  <CardTitle>Card Template (MCQ Model)</CardTitle>
                  <CardDescription>
                    This is the Anki card template that will be used for all generated cards.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="space-y-2">
                    <h4 className="font-semibold text-sm">Front Template</h4>
                    <pre className="bg-slate-900 text-slate-100 p-4 rounded-lg overflow-x-auto text-xs font-mono">
{MCQ_MODEL.FRONT_TEMPLATE}
                    </pre>
                  </div>

                  <div className="space-y-2">
                    <h4 className="font-semibold text-sm">Back Template</h4>
                    <pre className="bg-slate-900 text-slate-100 p-4 rounded-lg overflow-x-auto text-xs font-mono max-h-[200px] overflow-y-auto">
{MCQ_MODEL.BACK_TEMPLATE}
                    </pre>
                  </div>

                  <div className="space-y-2">
                    <h4 className="font-semibold text-sm">Card Styling</h4>
                    <pre className="bg-slate-900 text-slate-100 p-4 rounded-lg overflow-x-auto text-xs font-mono max-h-[200px] overflow-y-auto">
{MCQ_MODEL.CSS}
                    </pre>
                  </div>

                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm">
                    <p className="font-semibold text-blue-900 mb-2">Model Information</p>
                    <div className="text-blue-800 space-y-1 text-xs font-mono">
                      <p>Model ID: {MCQ_MODEL.NOTE_TYPE_ID}</p>
                      <p>Deck ID: {MCQ_MODEL.DECK_ID}</p>
                      <p>Fields: {MCQ_MODEL.FIELDS.length} ({MCQ_MODEL.FIELDS.join(', ')})</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
