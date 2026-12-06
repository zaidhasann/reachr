import { NextResponse } from "next/server";
import { PDFParse } from "pdf-parse";
import {
  extractDeterministicProfile,
  extractWithOllama,
} from "@/lib/profile-extraction";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_EXTRACTED_TEXT_LENGTH = 100_000;

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Upload a PDF file to continue." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Choose a PDF file to continue." }, { status: 400 });
  }
  if (
    file.type !== "application/pdf" &&
    !file.name.toLowerCase().endsWith(".pdf")
  ) {
    return NextResponse.json({ error: "The uploaded file must be a PDF." }, { status: 415 });
  }
  if (file.size === 0) {
    return NextResponse.json({ error: "The selected PDF is empty." }, { status: 400 });
  }
  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: "PDFs must be 10 MB or smaller." },
      { status: 413 },
    );
  }

  let rawText: string;
  const parser = new PDFParse({ data: Buffer.from(await file.arrayBuffer()) });
  try {
    const result = await parser.getText();
    rawText = result.text.trim();
  } catch (error) {
    console.error("Could not extract text from profile PDF", error);
    return NextResponse.json(
      { error: "We could not read this PDF. Try another text-based PDF." },
      { status: 422 },
    );
  } finally {
    await parser.destroy();
  }

  if (!rawText) {
    return NextResponse.json(
      { error: "No selectable text was found. Scanned PDFs are not supported." },
      { status: 422 },
    );
  }
  if (rawText.length > MAX_EXTRACTED_TEXT_LENGTH) {
    return NextResponse.json(
      { error: "This PDF contains too much text to process. Try a shorter CV." },
      { status: 413 },
    );
  }

  const deterministicFacts = extractDeterministicProfile(rawText);
  const ollamaUrl = process.env.OLLAMA_URL?.trim();
  if (!ollamaUrl) {
    return NextResponse.json({
      facts: deterministicFacts,
      extraction: "deterministic",
    });
  }

  try {
    const facts = await extractWithOllama(
      rawText,
      deterministicFacts,
      ollamaUrl,
      process.env.OLLAMA_MODEL?.trim() || "llama3.2",
    );
    return NextResponse.json({ facts, extraction: "ollama" });
  } catch (error) {
    console.warn("Optional local Ollama extraction failed; using deterministic extraction", error);
    return NextResponse.json({
      facts: deterministicFacts,
      extraction: "deterministic",
    });
  }
}
