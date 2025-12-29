import React, { useCallback, useState } from "react";
import { Upload, FileText, X, CheckCircle, FileDown } from "lucide-react";
import { cn } from "@/lib/utils";
import Papa from "papaparse";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";

interface FileUploadProps {
  onDataParsed: (data: any[]) => void;
  onReset: () => void;
}

export function FileUpload({ onDataParsed, onReset }: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const { toast } = useToast();

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const processFile = useCallback((file: File) => {
    if (file.type !== "text/csv" && !file.name.endsWith(".csv")) {
      toast({
        variant: "destructive",
        title: "Invalid file type",
        description: "Please upload a CSV file.",
      });
      return;
    }

    setFile(file);

    const reader = new FileReader();
    reader.onload = (e) => {
      let text = e.target?.result as string;
      if (!text) return;

      // Detect and strip initial non-header lines (e.g., sheet names)
      const lines = text.split(/\r\n|\r|\n/);
      let headerRowIndex = 0;
      
      // Look for the header line containing typical columns
      for (let i = 0; i < Math.min(lines.length, 10); i++) {
        const line = lines[i].toLowerCase();
        if (line.includes("question") && (line.includes("correct") || line.includes("explanation") || line.includes("tags"))) {
          headerRowIndex = i;
          break;
        }
      }

      // Reconstruct text starting from the found header
      if (headerRowIndex > 0) {
        text = lines.slice(headerRowIndex).join("\n");
      }

      // Simple delimiter detection using the (potentially new) first line
      const firstLine = lines[headerRowIndex] || "";
      const commaCount = (firstLine.match(/,/g) || []).length;
      const semicolonCount = (firstLine.match(/;/g) || []).length;
      const tabCount = (firstLine.match(/\t/g) || []).length;
      
      let delimiter = ",";
      if (semicolonCount > commaCount) delimiter = ";";
      if (tabCount > commaCount && tabCount > semicolonCount) delimiter = "\t";

      Papa.parse(text, {
        header: true,
        skipEmptyLines: true,
        delimiter: delimiter, // Explicitly set detected delimiter
        encoding: "UTF-8",
        // No beforeFirstChunk needed since we manually stripped lines, but kept for BOM just in case it wasn't stripped above
        // Actually, slicing lines above handles BOM implicitly if header is line 0. 
        // If header is > 0, BOM is gone with line 0.
        // But safe to leave transformHeader.
        transformHeader: (header) => header.trim(),
        complete: (results) => {
          if (results.errors.length > 0) {
            console.error(results.errors);
            // Only show error toast if no data was parsed or critical errors
            if (results.data.length === 0) {
              toast({
                variant: "destructive",
                title: "Error parsing CSV",
                description: "Check the console for details.",
              });
              return;
            }
          }
          onDataParsed(results.data);
          toast({
            title: "File parsed successfully",
            description: `Loaded ${results.data.length} rows.`,
          });
        },
        error: (error) => {
          toast({
            variant: "destructive",
            title: "Error reading file",
            description: error.message,
          });
        },
      });
    };
    reader.readAsText(file, "UTF-8");
  }, [onDataParsed, toast]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      processFile(droppedFile);
    }
  }, [processFile]);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      processFile(selectedFile);
    }
  }, [processFile]);

  const removeFile = useCallback(() => {
    setFile(null);
    onReset();
  }, [onReset]);

  const downloadTemplate = (e: React.MouseEvent) => {
    e.stopPropagation();
    const headers = ["Question", "A", "B", "C", "D", "Correct", "Explanation", "Tags", "Source", "Batch"];
    const sampleRows = [
      [
        "What is the capital of France?",
        "London",
        "Berlin",
        "Paris",
        "Madrid",
        "C",
        "Paris is the capital and most populous city of France.",
        "Geography;Europe",
        "Wikipedia",
        "Batch1"
      ],
      [
        "You need to allow users to create Azure Logic Apps in a resource group. Which role should be assigned?",
        "Owner - Full control of all resources",
        "Contributor - Can create and manage Azure resources including Logic Apps",
        "Reader - View only access to resources",
        "Logic App Contributor - Limited to Logic Apps only",
        "B",
        "Contributor role allows creation and management of Azure resources including Logic Apps.",
        "Azure;IAM",
        "Microsoft",
        "Batch1"
      ]
    ];
    
    // Create CSV content with UTF-8 BOM for Excel compatibility
    const BOM = "\uFEFF";
    const escapeCsvField = (field: any) => {
      const str = String(field || "");
      if (str.includes(",") || str.includes('"') || str.includes("\n")) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };
    
    const headerLine = headers.join(",");
    const dataLines = sampleRows.map(row => row.map(escapeCsvField).join(",")).join("\n");
    const csvContent = `${BOM}${headerLine}\n${dataLines}`;
    
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "anki_template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (file) {
    return (
      <div className="w-full p-6 border-2 border-dashed border-primary/20 bg-primary/5 rounded-xl flex items-center justify-between animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
            <FileText className="h-6 w-6" />
          </div>
          <div>
            <p className="font-medium text-foreground">{file.name}</p>
            <p className="text-sm text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</p>
          </div>
        </div>
        <button
          onClick={removeFile}
          className="p-2 hover:bg-destructive/10 text-muted-foreground hover:text-destructive rounded-full transition-colors"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
    );
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        "relative group w-full h-64 border-2 border-dashed rounded-xl flex flex-col items-center justify-center transition-all duration-200 cursor-pointer overflow-hidden bg-card",
        isDragging
          ? "border-primary bg-primary/5 scale-[1.01]"
          : "border-border hover:border-primary/50 hover:bg-muted/50"
      )}
    >
      <input
        type="file"
        accept=".csv"
        onChange={handleFileSelect}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
      />
      
      <div className="flex flex-col items-center gap-4 text-center p-6 transition-transform duration-200 group-hover:-translate-y-1">
        <div className={cn(
          "h-16 w-16 rounded-full flex items-center justify-center transition-colors duration-200",
          isDragging ? "bg-primary text-white" : "bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white"
        )}>
          <Upload className="h-8 w-8" />
        </div>
        <div className="space-y-1">
          <p className="text-lg font-semibold text-foreground">
            {isDragging ? "Drop CSV here" : "Upload CSV file"}
          </p>
          <p className="text-sm text-muted-foreground max-w-xs mx-auto">
            Drag and drop your file here, or click to browse.
          </p>
        </div>
      </div>
      
      <div className="absolute bottom-4 left-0 right-0 flex items-center justify-center gap-4 px-4 pointer-events-none">
        <div className="flex items-center gap-2 text-xs text-muted-foreground/60">
          <CheckCircle className="h-3 w-3" />
          <span>Fields: Question, A, B, C, D, Correct, Explanation, Tags, Source, Batch</span>
        </div>
      </div>

      <Button 
        variant="outline" 
        size="sm" 
        className="absolute top-4 right-4 z-20 h-8 text-xs bg-background/80 backdrop-blur-sm pointer-events-auto"
        onClick={downloadTemplate}
      >
        <FileDown className="w-3 h-3 mr-2" />
        CSV Template
      </Button>
    </div>
  );
}
