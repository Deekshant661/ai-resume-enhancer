"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CoverLetterView } from "@/components/cover-letter";
import { OnePageToggle } from "@/components/fit-panel";
import { RequireResult } from "@/components/site/require-result";
import { useAppStore } from "@/store/app-store";
import { ArrowLeft } from "lucide-react";

// The editor (with dnd-kit + pdf-lib layout) is heavy — load on demand.
const ResumeEditor = dynamic(
  () => import("@/components/editor/resume-editor").then((m) => m.ResumeEditor),
  { ssr: false, loading: () => <Skeleton className="h-64 w-full" /> },
);

function EditorContent() {
  const result = useAppStore((s) => s.result);
  if (!result) return null;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-primary">
            Step 03 — Edit &amp; export
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            Your optimized resume
          </h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            This preview is exactly what exports. Click any line to edit, drag
            to reorder, and download when it looks right.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <OnePageToggle />
          <Button asChild variant="ghost">
            <Link href="/analysis">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to analysis
            </Link>
          </Button>
        </div>
      </header>

      <Tabs defaultValue="resume">
        <TabsList>
          <TabsTrigger value="resume">Resume</TabsTrigger>
          <TabsTrigger value="cover-letter">Cover letter</TabsTrigger>
        </TabsList>

        <TabsContent value="resume" className="mt-4">
          <ResumeEditor />
        </TabsContent>

        <TabsContent value="cover-letter" className="mt-4">
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>Tailored cover letter</CardTitle>
              <CardDescription>
                Generated from your real experience — review before sending
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CoverLetterView letter={result.coverLetter} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </main>
  );
}

export function EditorClient() {
  return (
    <RequireResult>
      <EditorContent />
    </RequireResult>
  );
}
