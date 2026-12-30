import { useEffect, useState, type ChangeEvent } from "react";
import { createRoot } from "react-dom/client";
import type { Assignment } from "../pack/assignment.mts";
import { compilePack } from "../pack/compile.ts";
import template from "../pack/reader.html?raw";
import reader from "../pack/reader.js?raw";
import styles from "../pack/reader.css?raw";
import license from "../../LICENSE?raw";
import { readPdf } from "./pdf.ts";
import { suggestQuestions, type ReviewedQuestion, type SourcePage } from "./review.ts";
import "./style.css";
import { ResourceReview } from "./ResourceReview.tsx";
import { collectResources, type Resource } from "./resources.ts";
import { sourceLinks } from "./review.ts";

type Review = {
  assignmentId: string;
  title: string;
  pages: SourcePage[];
  questions: ReviewedQuestion[];
  reconnect: string;
  manualQuestions: boolean;
  resources: Resource[];
};

function App() {
  const [review, setReview] = useState<Review>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [pasted, setPasted] = useState("");
  const [preview, setPreview] = useState<{ url: string; file: Blob; filename: string }>();

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); }, [preview]);

  function startReview(title: string, pages: SourcePage[]) {
    const questions = suggestQuestions(pages);
    setPreview(undefined);
    setReview({
      assignmentId: crypto.randomUUID(), title, pages,
      questions: questions.length ? questions : [{ id: "response", prompt: "Write your response using the worksheet." }],
      reconnect: "", manualQuestions: questions.length === 0,
      resources: collectResources(pages),
    });
  }

  async function importPdf(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setBusy(true);
    setReview(undefined);
    setPreview(undefined);
    setError("");
    setNotice("Reading the PDF on this device…");
    try {
      const pages = await readPdf(file, (page, total) => setNotice(`Preparing page ${page} of ${total}…`));
      startReview(file.name.replace(/\.pdf$/i, ""), pages);
      setNotice(`${pages.length} worksheet ${pages.length === 1 ? "page" : "pages"} ready for review.`);
    } catch (failure) {
      setNotice("");
      setError(failure instanceof Error ? failure.message : "Could not open this PDF.");
    } finally {
      setBusy(false);
    }
  }

  function updateQuestion(id: string, changes: Partial<ReviewedQuestion>) {
    setReview((current) => current && {
      ...current,
      questions: current.questions.map((question) => question.id === id ? { ...question, ...changes } : question),
    });
  }

  async function exportPack(rehearse = false) {
    if (!review) return;
    const title = review.title.trim();
    const questions = review.questions.filter(({ prompt }) => prompt.trim());
    if (!title || !questions.length) {
      setError("Add an assignment title and at least one question before downloading the pack.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const reviewNotes = ["Check the worksheet for missing materials. A page snapshot does not save linked resources."];
      const unreadable = review.pages.filter((page) => !page.text).map((page) => page.number);
      if (unreadable.length) reviewNotes.push(`No selectable text on ${unreadable.length === 1 ? "page" : "pages"} ${unreadable.join(", ")}. Review the images directly.`);
      const pending = review.resources.filter((resource) => resource.status === "required" && !resource.notes.trim());
      if (review.resources.some((resource) => resource.status === "review")) reviewNotes.push("Some resources still need review.");
      if (pending.some((resource) => !questions.some(({ id }) => resource.questionIds.includes(id)))) {
        reviewNotes.push("Some required resources have not been linked to a question.");
      }
      const assignment: Assignment = {
        id: review.assignmentId,
        title,
        instructions: "Use the included worksheet pages and keep a local draft of your answers.",
        pages: review.pages,
        materials: [],
        notes: review.resources.filter((resource) => resource.notes.trim()).map((resource) => ({
          title: resource.label.trim() || "Resource", text: resource.notes.trim(),
        })),
        questions: questions.map((question) => ({
          ...question, prompt: question.prompt.trim(), materialIds: [],
          onlineRequirement: [
            question.onlineRequirement?.trim(),
            ...pending.filter((resource) => resource.questionIds.includes(question.id))
              .map((resource) => `Collect ${resource.label.trim() || "the required material"} before finishing this question.`),
          ].filter(Boolean).join(" ") || undefined,
        })),
        reconnect: [
          ...review.reconnect.split("\n").map((line) => line.trim()).filter(Boolean),
          ...pending.map((resource) => `Collect ${resource.label.trim() || "the required material"}.`),
        ],
        reviewNotes,
      };
      const content = await compilePack(assignment, { template, reader, styles, license });
      const file = new Blob([content], { type: "text/html;charset=utf-8" });
      if (file.size > 20 * 1024 * 1024) throw new Error("This pack exceeds 20 MB. Try a PDF with fewer pages.");
      const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70);
      const filename = `${slug || "assignment"}.last-wifi.html`;
      if (rehearse) {
        setPreview({ url: URL.createObjectURL(file), file, filename });
        setNotice("Offline preview is ready below.");
      } else {
        downloadPack(file, filename);
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not export the pack.");
    } finally {
      setBusy(false);
    }
  }

  function downloadPack(file: Blob, filename: string) {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    setNotice("Pack download requested. Open the downloaded HTML with Wi-Fi off to check it.");
  }

  return (
    <main>
      <header><strong>Last Wi-Fi</strong><span>Pack builder</span></header>
      <section className="intro">
        <h1>Prepare an offline pack</h1>
        <p>Review what your worksheet needs, save the readings you depend on, and take one working file offline.</p>
      </section>
      <section className="card import" aria-label="Import worksheet">
        <label htmlFor="pdf">Worksheet PDF</label>
        <input id="pdf" type="file" accept="application/pdf,.pdf" onChange={importPdf} disabled={busy} aria-describedby="pdf-hint" />
        <small id="pdf-hint">Up to 10 pages and 10 MB. Your file stays on this device.</small>
        <a className="sample" href={`${import.meta.env.BASE_URL}cooling-worksheet.pdf`} download>Download a sample worksheet</a>
        <details className="paste">
          <summary>Paste assignment instructions</summary>
          <label htmlFor="paste">Assignment text</label>
          <textarea id="paste" rows={4} maxLength={60000} value={pasted} onChange={(event) => setPasted(event.target.value)} />
          <button type="button" disabled={busy || !pasted.trim()} onClick={() => {
            const text = pasted.trim();
            setError("");
            startReview("Pasted assignment", [{ number: 1, text, snapshot: "", links: sourceLinks(text, []) }]);
            setNotice("Pasted instructions ready for review.");
          }}>Review pasted text</button>
        </details>
        <p role="status">{notice}</p>
        {error && <p role="alert">{error}</p>}
      </section>
      {review && (
        <div className="workspace">
          <section className="card source-pages" aria-label="Worksheet pages">
            <h2>Worksheet pages</h2>
            {review.pages.map((page) => (
              <details key={page.number} id={`page-${page.number}`} open={page.number === 1}>
                <summary>Page {page.number}</summary>
                {page.snapshot && <img src={page.snapshot} alt={`Snapshot of worksheet page ${page.number}`} />}
                {page.text ? <details><summary>Read extracted text</summary><p className="source">{page.text}</p></details>
                  : <p className="warning">No selectable text on this page. Review the snapshot.</p>}
                {!!page.links.length && <ul className="links">
                  {page.links.map(({ label, url }) => <li key={url}>{label}<br /><code>{url}</code></li>)}
                </ul>}
              </details>
            ))}
          </section>
          <section className="card review-work" aria-label="Review pack" onChange={() => setPreview(undefined)}>
            <h2>Review the pack</h2>
            <label>Assignment title<input value={review.title} onChange={(event) => setReview({ ...review, title: event.target.value })} /></label>
            <p className="warning">{review.manualQuestions
              ? "No numbered questions found. Add the prompts you want to answer."
              : "Check these suggested questions against the worksheet. Linked materials still need your review."}</p>
            {review.questions.map((question, index) => (
              <div className="question" key={question.id}>
                <label>Question {index + 1}<textarea rows={2} value={question.prompt}
                  onChange={(event) => updateQuestion(question.id, { prompt: event.target.value })} /></label>
                {question.sourcePage && <a href={`#page-${question.sourcePage}`} onClick={() => {
                  const page = document.getElementById(`page-${question.sourcePage}`);
                  if (page instanceof HTMLDetailsElement) page.open = true;
                }}>Worksheet page {question.sourcePage}</a>}
                <label className="muted">What still needs internet? (optional)<input value={question.onlineRequirement ?? ""}
                  onChange={(event) => updateQuestion(question.id, { onlineRequirement: event.target.value })} /></label>
                <button type="button" className="subtle"
                  onClick={() => { setPreview(undefined); setReview({ ...review, questions: review.questions.filter(({ id }) => id !== question.id) }); }}>Remove question {index + 1}</button>
              </div>
            ))}
            <button type="button" onClick={() => { setPreview(undefined); setReview({
              ...review, questions: [...review.questions, { id: crypto.randomUUID(), prompt: "" }],
            }); }}>Add a question</button>
            <label>Steps for when you reconnect<textarea rows={3} placeholder="One step per line" value={review.reconnect}
              onChange={(event) => setReview({ ...review, reconnect: event.target.value })} /></label>
            <ResourceReview resources={review.resources} questions={review.questions} onChange={(resources) => {
              setReview({ ...review, resources });
              setPreview(undefined);
            }} />
            <div className="export-actions">
              <button type="button" disabled={busy} onClick={() => exportPack(true)}>Preview offline</button>
              <button type="button" className="primary" disabled={busy} onClick={() => (
                preview ? downloadPack(preview.file, preview.filename) : exportPack()
              )}>Download offline pack</button>
            </div>
            {!busy && notice.startsWith("Pack download") && <p className="export-notice">{notice}</p>}
            {!busy && error && <p className="warning">{error}</p>}
          </section>
        </div>
      )}
      {preview && <section className="card rehearsal" aria-labelledby="preview-heading">
        <h2 id="preview-heading">Offline preview</h2>
        <p>Check the included materials and try writing an answer. Download the pack to verify saving and restoring a draft from disk.</p>
        <iframe sandbox="allow-scripts" title="Offline pack rehearsal" src={preview.url} />
      </section>}
    </main>
  );
}

createRoot(document.getElementById("app")!).render(<App />);
