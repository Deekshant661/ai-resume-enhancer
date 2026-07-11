import type { Metadata } from "next";
import { AnalysisClient } from "./analysis-client";

export const metadata: Metadata = {
  title: "Recruiter Review",
};

export default function AnalysisPage() {
  return <AnalysisClient />;
}
