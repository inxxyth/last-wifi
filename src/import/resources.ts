import type { SourcePage } from "./review.ts";

export type Resource = {
  id: string;
  label: string;
  page?: number;
  url?: string;
  status: "review" | "required" | "optional";
  questionIds: string[];
  notes: string;
};

export function collectResources(pages: SourcePage[]): Resource[] {
  return pages.flatMap((page) => page.links.map((link, index) => ({
    id: `link-${page.number}-${index}`, label: link.label, page: page.number,
    url: link.url, status: "review", questionIds: [], notes: "",
  })));
}

export function rankResources(resources: Resource[], questionIds: string[]) {
  const outstanding = resources.filter((resource) => resource.status === "required" && !resource.notes.trim());
  const blockers = new Map(questionIds.map((id) => [id, outstanding.filter((resource) => resource.questionIds.includes(id))]));
  return outstanding.map((resource) => {
    const affected = questionIds.filter((id) => resource.questionIds.includes(id));
    const unlocked = affected.filter((id) => blockers.get(id)?.length === 1).length;
    return { resource, affected: affected.length, unlocked };
  }).sort((a, b) => b.unlocked - a.unlocked || b.affected - a.affected);
}
