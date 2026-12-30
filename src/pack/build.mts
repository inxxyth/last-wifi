import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { assignment } from "./assignment.mts";
import { compilePack } from "./compile.ts";

const [template, reader, styles] = await Promise.all(
  ["reader.html", "reader.js", "reader.css"].map((name) =>
    readFile(new URL(name, import.meta.url), "utf8").then((text) => text.replaceAll("\r\n", "\n")),
  ),
);
const license = await readFile(new URL("../../LICENSE", import.meta.url), "utf8");

export async function writePack(output: string) {
  const html = await compilePack(assignment, { template, reader, styles, license });
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, html);
}

if (import.meta.main) {
  const output = resolve(process.argv[2] ?? "dist/cooling-lab.last-wifi.html");
  await writePack(output);
  console.log(`Built ${output}`);
}
