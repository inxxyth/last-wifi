import type { Assignment } from "./assignment.mts";

type ReaderSources = { template: string; reader: string; styles: string; license: string };

async function sha256(text: string) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}

export async function compilePack(assignment: Assignment, sources: ReaderSources) {
  const materialIds = new Set(assignment.materials.map(({ id }) => id));
  const questionIds = new Set(assignment.questions.map(({ id }) => id));
  if (materialIds.size !== assignment.materials.length || questionIds.size !== assignment.questions.length) {
    throw new Error("Material and question IDs must be unique.");
  }
  for (const question of assignment.questions) {
    for (const id of question.materialIds) {
      if (!materialIds.has(id)) throw new Error(`Question ${question.id} refers to missing material ${id}.`);
    }
  }

  const { template, reader, styles } = sources;
  const [revisionBytes, readerHash, stylesHash] = await Promise.all([
    sha256(JSON.stringify(assignment)),
    sha256(reader),
    sha256(styles),
  ]);
  const revision = Array.from(revisionBytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  const pack = { version: 1, revision, ...assignment };
  const cspHash = (hash: Uint8Array) => `sha256-${btoa(String.fromCharCode(...hash))}`;
  const replacements: Record<string, string> = {
    SCRIPT_HASH: cspHash(readerHash),
    STYLE_HASH: cspHash(stylesHash),
    LICENSE: sources.license.trimEnd(),
    STYLES: styles,
    READER: reader,
    PACK_DATA: JSON.stringify(pack).replaceAll("<", "\\u003c"),
  };

  return template.replace(/__([A-Z_]+)__/g, (_, key: string) => {
    if (!Object.hasOwn(replacements, key)) throw new Error(`Unknown template marker ${key}.`);
    return replacements[key];
  });
}
