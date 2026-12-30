import { getDocument, GlobalWorkerOptions, PasswordException } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { sourceLinks, type SourcePage } from "./review.ts";

GlobalWorkerOptions.workerSrc = workerUrl;

const maxBytes = 10 * 1024 * 1024;
const maxPages = 10;

export async function readPdf(file: File, onPage: (page: number, total: number) => void): Promise<SourcePage[]> {
  if (!file.size || file.size > maxBytes) throw new Error("Choose a nonempty PDF up to 10 MB.");
  const data = new Uint8Array(await file.arrayBuffer());
  if (!new TextDecoder().decode(data.subarray(0, 1024)).includes("%PDF-")) {
    throw new Error("This file does not have a PDF header. Choose a PDF worksheet.");
  }

  const task = getDocument({ data, enableXfa: false, useWasm: false, useSystemFonts: true, useWorkerFetch: false });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > maxPages) throw new Error("This importer supports up to 10 pages. Export the assignment pages as a shorter PDF.");

    const pages: SourcePage[] = [];
    for (let number = 1; number <= pdf.numPages; number++) {
      onPage(number, pdf.numPages);
      const page = await pdf.getPage(number);
      const content = await page.getTextContent();
      let priorY: number | undefined;
      let priorEnd: number | undefined;
      let text = "";
      for (const item of content.items) {
        if (!("str" in item)) continue;
        const x = item.transform[4];
        const y = item.transform[5];
        if (priorY !== undefined && Math.abs(y - priorY) > 2 && text && !text.endsWith("\n")) text += "\n";
        if (priorEnd !== undefined && x - priorEnd > 2 && text && !/\s$/.test(text) && !/^\s/.test(item.str)) {
          text += " ";
        }
        text += item.str;
        if (item.hasEOL) text += "\n";
        priorY = y;
        priorEnd = x + item.width;
      }

      const annotations = await page.getAnnotations({ intent: "display" });
      const links = sourceLinks(text, annotations.flatMap((entry) =>
        entry.subtype === "Link" && typeof entry.url === "string"
          ? [{ label: "Embedded PDF link", url: entry.url }]
          : [],
      ));
      const original = page.getViewport({ scale: 1 });
      const scale = Math.min(1.75, 1350 / Math.max(original.width, original.height));
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport }).promise;
      const snapshot = canvas.toDataURL("image/jpeg", 0.88);
      canvas.width = 0;
      canvas.height = 0;
      if (!snapshot.startsWith("data:image/jpeg;base64,")) throw new Error(`Could not save the image for page ${number}.`);
      pages.push({ number, text: text.trim(), snapshot, links });
      page.cleanup();
    }
    if (!pages.some((page) => page.text.trim())) {
      throw new Error("No selectable text was found. Choose a text-based PDF. Scanned worksheets need OCR.");
    }
    return pages;
  } catch (error) {
    if (error instanceof PasswordException) throw new Error("This PDF is password protected. Choose an unlocked copy.");
    throw error;
  } finally {
    await task.destroy();
  }
}
