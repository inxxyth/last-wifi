"use strict";

const byId = (id) => document.getElementById(id);
const pack = JSON.parse(byId("pack").textContent);
const fields = new Map();
const answerLimit = 12_000;
const draftByteLimit = 2 * 1024 * 1024;
const status = byId("status");
let savedAnswers;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function renderMaterial(material) {
  const section = element("section", undefined, "material");
  section.append(element("h3", material.title), element("p", material.description));

  const table = element("table");
  table.setAttribute("aria-label", material.title);
  const headings = table.createTHead().insertRow();
  for (const column of material.columns) {
    const heading = element("th", column);
    heading.scope = "col";
    headings.append(heading);
  }
  const body = table.createTBody();
  for (const [name, ...values] of material.rows) {
    const row = body.insertRow();
    const heading = element("th", name);
    heading.scope = "row";
    row.append(heading, ...values.map((value) => element("td", value)));
  }

  const container = element("div", undefined, "table-scroll");
  container.append(table);
  section.append(container);
  return section;
}

function renderQuestion(question, index, materials) {
  const block = element("div", undefined, "question");
  const label = element("label", `${index + 1}. ${question.prompt}`);
  const input = element("textarea");
  input.id = `answer-${index + 1}`;
  input.rows = 3;
  input.maxLength = answerLimit;
  label.htmlFor = input.id;
  block.append(label);

  const linkedMaterials = question.materialIds.map((id) => materials.get(id));
  const descriptions = [];
  if (question.sourcePage) {
    const source = element("p");
    const link = element("a", `Worksheet page ${question.sourcePage}`);
    link.href = `#worksheet-page-${question.sourcePage}`;
    source.append(link);
    descriptions.push(source);
  }
  if (linkedMaterials.length) {
    descriptions.push(element("p", `In this pack: ${linkedMaterials.join(", ")}.`));
  }
  if (question.onlineRequirement) {
    descriptions.push(element("p", `Needs internet: ${question.onlineRequirement}`, "online"));
  }
  descriptions.forEach((node, descriptionIndex) => {
    node.id = `${input.id}-note-${descriptionIndex + 1}`;
    block.append(node);
  });
  if (descriptions.length) {
    input.setAttribute("aria-describedby", descriptions.map((node) => node.id).join(" "));
  }
  input.addEventListener("input", onEdit);
  fields.set(question.id, input);
  block.append(input);
  return block;
}

function renderPage(page) {
  const section = element("details", undefined, "worksheet");
  section.id = `worksheet-page-${page.number}`;
  section.open = true;
  section.append(element("summary", `Worksheet page ${page.number}`));
  if (page.snapshot.startsWith("data:image/jpeg;base64,")) {
    const image = element("img");
    image.alt = `Snapshot of worksheet page ${page.number}`;
    image.src = page.snapshot;
    section.append(image);
  }
  if (page.text) {
    const excerpt = element("details");
    excerpt.append(element("summary", "Read extracted text"), element("p", page.text, "worksheet-text"));
    section.append(excerpt);
  }
  for (const { label, url } of page.links) {
    section.append(element("p", `${label}: ${url}`, "worksheet-text"));
  }
  return section;
}

function currentAnswers() {
  return Object.fromEntries([...fields].map(([id, field]) => [id, field.value]));
}

function isDirty() {
  return [...fields].some(([id, field]) => field.value !== savedAnswers[id]);
}

function setStatus(message, error = false) {
  status.textContent = message;
  status.toggleAttribute("data-error", error);
}

function warnBeforeLeaving(event) {
  event.preventDefault();
  event.returnValue = true;
}

function watchUnsavedChanges() {
  if (isDirty()) window.addEventListener("beforeunload", warnBeforeLeaving);
  else window.removeEventListener("beforeunload", warnBeforeLeaving);
}

function onEdit() {
  watchUnsavedChanges();
  setStatus(isDirty() ? "Unsaved changes. Save a draft before closing." : "No new changes.");
}

function download(filename, file) {
  const url = URL.createObjectURL(file);
  const link = element("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function saveDraft() {
  const answers = currentAnswers();
  const draft = {
    format: "last-wifi-draft",
    version: 1,
    assignmentId: pack.id,
    revision: pack.revision,
    answers,
  };
  const file = new Blob([JSON.stringify(draft, null, 2) + "\n"], { type: "application/json" });
  if (file.size > draftByteLimit) {
    setStatus("This draft is too large. Export a text copy before shortening your answers.", true);
    return;
  }
  try {
    download("answers.last-wifi-draft.json", file);
    savedAnswers = answers;
    watchUnsavedChanges();
    setStatus("Draft download requested. Check your downloads before closing.");
  } catch {
    setStatus("Could not start the draft download. Your answers are still here.", true);
  }
}

function exportText() {
  const questions = pack.questions.map(({ id, prompt }, index) => {
    const answer = fields.get(id).value;
    return `${index + 1}. ${prompt}\n${answer || "(No answer)"}`;
  });
  const body = [pack.title, ...questions].join("\n\n") + "\n";
  try {
    download("last-wifi-answers.txt", new Blob([body], { type: "text/plain;charset=utf-8" }));
    const reminder = isDirty() ? " Save a JSON draft to keep editing these answers later." : "";
    setStatus("Text download requested." + reminder);
  } catch {
    setStatus("Could not start the text download. Your answers are still here.", true);
  }
}

function readDraft(json) {
  const draft = JSON.parse(json);
  if (draft?.format !== "last-wifi-draft") throw new Error("Choose a Last Wi-Fi JSON draft.");
  if (draft.version !== 1) throw new Error("This draft version is unsupported.");
  if (draft.assignmentId !== pack.id || draft.revision !== pack.revision) {
    throw new Error("This draft belongs to a different assignment or pack revision.");
  }

  const answers = draft.answers;
  if (!answers || typeof answers !== "object" || Array.isArray(answers) || Object.keys(answers).length !== fields.size) {
    throw new Error("The draft does not contain the expected answers.");
  }
  const entries = [...fields.keys()].map((id) => {
    const value = Object.hasOwn(answers, id) ? answers[id] : undefined;
    if (typeof value !== "string" || value.length > answerLimit) {
      throw new Error("The draft contains a missing or invalid answer.");
    }
    return [id, value.replace(/\r\n?/g, "\n")];
  });
  return Object.fromEntries(entries);
}

async function restoreDraft(event) {
  const picker = event.currentTarget;
  const file = picker.files[0];
  picker.value = "";
  if (!file) return;
  if (file.size > draftByteLimit) {
    setStatus("Choose a Last Wi-Fi JSON draft smaller than 2 MB.", true);
    return;
  }

  const restore = byId("restore");
  restore.disabled = true;
  try {
    const json = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
    const answers = readDraft(json);
    if (isDirty() && !window.confirm("Replace your unsaved answers with this draft?")) {
      setStatus("Restore cancelled. Your unsaved answers are still here.");
      return;
    }
    for (const [id, field] of fields) field.value = answers[id];
    savedAnswers = answers;
    watchUnsavedChanges();
    setStatus("Draft restored.");
  } catch (error) {
    const message = error instanceof SyntaxError || error instanceof TypeError
      ? "Could not read this file as a Last Wi-Fi JSON draft."
      : error.message;
    setStatus(`${message} Your answers are unchanged.`, true);
  } finally {
    restore.disabled = false;
  }
}

document.title = `${pack.title} · Last Wi-Fi`;
byId("title").textContent = pack.title;
byId("instructions").textContent = pack.instructions;
byId("materials").append(...pack.materials.map(renderMaterial));
for (const note of pack.notes ?? []) {
  const section = element("section", undefined, "material");
  section.append(element("h3", note.title), element("p", note.text, "worksheet-text"));
  byId("materials").append(section);
}
if (pack.pages?.length) byId("materials").append(...pack.pages.map(renderPage));
if (pack.reviewNotes?.length) {
  byId("review-notes").append(...pack.reviewNotes.map((note) => element("li", note)));
  byId("review-notes").hidden = false;
}
const materials = new Map(pack.materials.map(({ id, title }) => [id, title]));
byId("questions").append(...pack.questions.map((question, index) => renderQuestion(question, index, materials)));
const reconnect = pack.reconnect.length ? pack.reconnect : ["Check the original worksheet for remaining online steps and submission instructions."];
byId("reconnect").append(...reconnect.map((step) => element("li", step)));
savedAnswers = currentAnswers();

byId("save").addEventListener("click", saveDraft);
byId("export").addEventListener("click", exportText);
byId("restore").addEventListener("click", () => byId("draft-file").click());
byId("draft-file").addEventListener("change", restoreDraft);
