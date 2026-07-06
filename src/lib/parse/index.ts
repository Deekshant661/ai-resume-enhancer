import { extractDocxText } from "./docx";
import { extractPdfText } from "./pdf";

export const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5MB

const PDF_MIME = "application/pdf";
const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export class ParseError extends Error {
  constructor(
    message: string,
    public readonly status: number = 400,
  ) {
    super(message);
    this.name = "ParseError";
  }
}

function detectKind(mime: string, filename: string): "pdf" | "docx" {
  const lower = filename.toLowerCase();
  if (mime === PDF_MIME || lower.endsWith(".pdf")) return "pdf";
  if (mime === DOCX_MIME || lower.endsWith(".docx")) return "docx";
  throw new ParseError("Unsupported file type. Upload a PDF or DOCX file.", 415);
}

/**
 * Extract raw text from an uploaded resume file.
 * Validates size (max 5MB) and mime/extension before parsing.
 */
export async function extractResumeText(file: {
  buffer: Buffer;
  mime: string;
  filename: string;
}): Promise<string> {
  if (file.buffer.byteLength === 0) {
    throw new ParseError("Uploaded file is empty.");
  }
  if (file.buffer.byteLength > MAX_FILE_BYTES) {
    throw new ParseError("File is too large (max 5MB).", 413);
  }

  const kind = detectKind(file.mime, file.filename);

  let text: string;
  try {
    text =
      kind === "pdf"
        ? await extractPdfText(file.buffer)
        : await extractDocxText(file.buffer);
  } catch (err) {
    if (err instanceof ParseError) throw err;
    throw new ParseError(
      `Could not read the ${kind.toUpperCase()} file. It may be corrupted or password-protected.`,
      422,
    );
  }

  if (!text.trim()) {
    throw new ParseError(
      "No text could be extracted. If this is a scanned PDF, paste the text instead.",
      422,
    );
  }
  return text;
}
