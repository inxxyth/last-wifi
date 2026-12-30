export type SourceLink = { label: string; url: string };
export type SourcePage = { number: number; text: string; snapshot: string; links: SourceLink[] };
export type ReviewedQuestion = { id: string; prompt: string; sourcePage?: number; onlineRequirement?: string };

export function suggestQuestions(pages: SourcePage[]): ReviewedQuestion[] {
  const questions: ReviewedQuestion[] = [];
  for (const page of pages) {
    for (const line of page.text.split("\n")) {
      const match = /^\s*(?:Q(?:uestion)?\s*)?\d{1,3}[.)\]:]\s+(.+)$/i.exec(line);
      if (match) {
        questions.push({ id: `q-${questions.length + 1}`, prompt: match[1].trim(), sourcePage: page.number });
      }
    }
  }
  return questions;
}

export function sourceLinks(text: string, annotations: SourceLink[]): SourceLink[] {
  const links = new Map<string, SourceLink>();
  function add(label: string, url: string) {
    try {
      const parsed = new URL(url);
      if ((parsed.protocol === "http:" || parsed.protocol === "https:") && !links.has(parsed.href)) {
        links.set(parsed.href, { label, url: parsed.href });
      }
    } catch {
      // The text contained a malformed URL.
    }
  }
  for (const { label, url } of annotations) add(label, url);
  for (const match of text.matchAll(/https?:\/\/[^\s<>"']+/gi)) {
    const url = match[0].replace(/[.,;:!?]+$/, "");
    add("Printed URL", url);
  }
  return [...links.values()];
}
