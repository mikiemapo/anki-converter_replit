import React, { useState, useMemo } from "react";
import { FileUpload } from "@/components/file-upload";
import { AnkiCard, processData } from "@/lib/anki-utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Download, AlertTriangle, FileUp, Sparkles, Check, Database } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { saveAs } from "file-saver";
import generatedImage from "@assets/generated_images/minimalist_abstract_productivity_shapes_in_indigo_and_slate.png";

export default function Home() {
  const [cards, setCards] = useState<AnkiCard[]>([]);
  const [deckName, setDeckName] = useState("");
  const [deckDescription, setDeckDescription] = useState("");
  const [isExporting, setIsExporting] = useState(false);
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
    
    // Simulate generation delay
    await new Promise(resolve => setTimeout(resolve, 1500));

    // For this prototype, we'll download a JSON representation 
    // In a real app with sql.js, this would be the .apkg blob
    const exportData = {
      meta: {
        name: deckName,
        desc: deckDescription,
        created: new Date().toISOString(),
      },
      notes: cards.filter(c => c.isValid).map(c => ({
        guid: c.id,
        fields: [
          c.Question,
          c.ChoiceA,
          c.ChoiceB,
          c.ChoiceC,
          c.ChoiceD,
          c.Correct,
          c.Explanation,
          c.Tags,
          c.Batch
        ]
      }))
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
    saveAs(blob, `${deckName.replace(/\s+/g, '_')}.json`); // Renamed to .json for clarity in mockup

    toast({
      title: "Export Successful!",
      description: `Exported ${validCount} cards. (Mockup: Downloaded as JSON)`,
    });

    setIsExporting(false);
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
            CSV to Anki
          </h1>
          <p className="text-slate-300 max-w-xl text-lg">
            Convert your spreadsheet data into deterministic, high-quality Anki flashcards instantly.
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
                Upload your questions CSV file.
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
                  placeholder="e.g. Biology 101" 
                  value={deckName}
                  onChange={(e) => setDeckName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="desc">Description</Label>
                <Textarea 
                  id="desc" 
                  placeholder="Optional description..." 
                  className="h-24 resize-none"
                  value={deckDescription}
                  onChange={(e) => setDeckDescription(e.target.value)}
                />
              </div>
              
              <Button 
                className="w-full bg-primary hover:bg-primary/90 text-white shadow-lg shadow-primary/20" 
                size="lg"
                disabled={cards.length === 0 || isExporting}
                onClick={handleExport}
              >
                {isExporting ? "Generating..." : "Download .apkg"}
                {!isExporting && <Download className="w-4 h-4 ml-2" />}
              </Button>
              {cards.length > 0 && (
                <p className="text-xs text-center text-muted-foreground">
                  Ready to export {validCount} cards
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Preview */}
        <div className="lg:col-span-8">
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
                        <TableHead className="w-[100px] font-mono text-xs">ID (Hash)</TableHead>
                        <TableHead>Question</TableHead>
                        <TableHead className="w-[80px]">Answer</TableHead>
                        <TableHead className="w-[150px]">Tags</TableHead>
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
                            <p className="truncate font-medium">{card.Question}</p>
                            <p className="text-xs text-muted-foreground truncate">{card.Explanation}</p>
                            {!card.isValid && (
                              <p className="text-xs text-red-500 mt-1 font-semibold">
                                {card.errors[0]}
                              </p>
                            )}
                          </TableCell>
                          <TableCell className="font-bold text-center">
                            {card.Correct}
                          </TableCell>
                          <TableCell>
                             <div className="flex flex-wrap gap-1">
                               {card.Tags.split(' ').map((tag, i) => (
                                 tag && <Badge key={i} variant="secondary" className="text-[10px] px-1 py-0 h-5">{tag}</Badge>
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
        </div>
      </div>
    </div>
  );
}
