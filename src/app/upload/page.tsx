import type { Metadata } from "next";
import { UploadClient } from "./upload-client";

export const metadata: Metadata = {
  title: "Upload your resume",
};

export default function UploadPage() {
  return <UploadClient />;
}
