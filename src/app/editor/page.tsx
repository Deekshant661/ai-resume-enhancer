import type { Metadata } from "next";
import { EditorClient } from "./editor-client";

export const metadata: Metadata = {
  title: "Edit & export",
};

export default function EditorPage() {
  return <EditorClient />;
}
