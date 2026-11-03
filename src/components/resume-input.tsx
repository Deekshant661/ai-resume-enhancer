"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { extractTextInBrowser } from "@/lib/parse/client";
import { useAppStore } from "@/store/app-store";
import { FileText, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";

export function ResumeInput() {
  const { resumeText, resumeFileName, setResumeText } = useAppStore();
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File is too large (max 5MB).");
      return;
    }
    setUploading(true);
    try {
      // Parsed in the browser: the file itself never leaves this device.
      const rawText = await extractTextInBrowser(file);
      setResumeText(rawText, file.name);
      toast.success(`Extracted text from ${file.name}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <Tabs defaultValue="upload">
      <TabsList className="w-full">
        <TabsTrigger value="upload">Upload file</TabsTrigger>
        <TabsTrigger value="paste">Paste text</TabsTrigger>
      </TabsList>

      <TabsContent value="upload">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const file = e.dataTransfer.files[0];
            if (file) void handleFile(file);
          }}
          className={`flex min-h-44 w-full flex-col items-center justify-center gap-2 border border-dashed p-6 text-center transition-colors ${
            dragOver
              ? "border-mark bg-accent"
              : "border-foreground/50 hover:bg-accent"
          }`}
        >
          {uploading ? (
            <>
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Extracting text…</p>
            </>
          ) : resumeFileName ? (
            <>
              <FileText className="h-8 w-8 text-good" />
              <p className="text-sm font-medium">{resumeFileName}</p>
              <p className="text-xs text-muted-foreground">
                {resumeText.length.toLocaleString()} characters extracted — click
                to replace
              </p>
            </>
          ) : (
            <>
              <Upload className="h-8 w-8 text-muted-foreground" />
              <p className="text-sm font-medium">
                Drop your resume here or click to browse
              </p>
              <p className="text-xs text-muted-foreground">PDF or DOCX, max 5MB · read in your browser, never uploaded</p>
            </>
          )}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
            e.target.value = "";
          }}
        />
        {resumeFileName && !uploading && (
          <Button
            variant="ghost"
            size="sm"
            className="mt-2"
            onClick={() => setResumeText("", "")}
          >
            Clear
          </Button>
        )}
      </TabsContent>

      <TabsContent value="paste">
        <Textarea
          value={resumeFileName ? "" : resumeText}
          onChange={(e) => setResumeText(e.target.value)}
          placeholder="Paste your full resume text here…"
          className="min-h-44 resize-y"
        />
        <p className="mt-1 text-xs text-muted-foreground">
          {resumeFileName
            ? `Currently using uploaded file "${resumeFileName}" — typing here will replace it.`
            : `${resumeText.length.toLocaleString()} characters`}
        </p>
      </TabsContent>
    </Tabs>
  );
}
