import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { writePack } from "../src/pack/build.mts";

class Element {
  children = [];
  events = new Map();
  files = [];
  value = "";
  textContent = "";

  append(...nodes) { this.children.push(...nodes); }
  remove() {}
  setAttribute() {}
  toggleAttribute() {}
  addEventListener(event, handler) { this.events.set(event, handler); }
  createTHead() { return this.addChild(); }
  createTBody() { return this.addChild(); }
  insertRow() { return this.addChild(); }

  addChild() {
    const child = new Element();
    this.append(child);
    return child;
  }

  trigger(event) {
    return this.events.get(event)?.({ currentTarget: this });
  }
}

function startReader(packData, script) {
  const elements = new Map();
  const downloads = [];
  const document = {
    body: new Element(),
    createElement(tag) {
      const node = new Element();
      if (tag === "a") node.click = () => downloads.push({ name: node.download, blob: node.href });
      return node;
    },
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, new Element());
      return elements.get(id);
    },
  };
  const get = document.getElementById;
  get("pack").textContent = packData;
  const window = new Element();
  window.removeEventListener = (name) => window.events.delete(name);
  window.confirm = () => assert.fail("Unexpected overwrite confirmation");

  runInNewContext(script, {
    document, window, Blob, TextDecoder,
    setTimeout() {},
    URL: { createObjectURL: (blob) => blob, revokeObjectURL() {} },
  });

  return {
    answer(index) { return get("questions").children[index].children.at(-1); },
    get status() { return get("status").textContent; },
    get dirty() { return window.events.has("beforeunload"); },
    get downloads() { return downloads; },
    window,
    save() { get("save").trigger("click"); },
    exportText() { get("export").trigger("click"); },
    async restore(file) {
      const picker = get("draft-file");
      picker.files = [file];
      await picker.trigger("change");
    },
  };
}

test("generated reader round-trips drafts from disk in a fresh context", async () => {
  const directory = await mkdtemp(join(tmpdir(), "last-wifi-reader-"));
  try {
    const packPath = join(directory, "pack.html");
    const draftPath = join(directory, "saved.json");
    await writePack(packPath);
    const html = await readFile(packPath, "utf8");
    const packData = html.match(/<script id="pack" type="application\/json">([\s\S]*?)<\/script>/)[1];
    const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
    const styles = html.match(/<style>([\s\S]*?)<\/style>/)[1];
    const hash = (content) => createHash("sha256").update(content).digest("base64");
    assert.ok(html.includes(`script-src 'sha256-${hash(script)}'`));
    assert.ok(html.includes(`style-src 'sha256-${hash(styles)}'`));
    assert.ok(html.includes("default-src 'none'"));

    const answer = "13 °C\nLiteral </textarea> · مثال · 🧪";
    const first = startReader(packData, script);
    first.answer(0).value = answer;
    first.answer(0).trigger("input");
    assert.equal(first.dirty, true);
    first.save();
    assert.equal(first.dirty, false);
    assert.match(first.status, /Check your downloads/);
    const [{ name, blob }] = first.downloads;
    assert.match(name, /\.last-wifi-draft\.json$/);
    await writeFile(draftPath, Buffer.from(await blob.arrayBuffer()));

    const reopened = startReader(packData, script);
    assert.equal(reopened.answer(0).value, "");
    const saved = await readFile(draftPath);
    await reopened.restore(new Blob([saved]));
    assert.equal(reopened.status, "Draft restored.");
    assert.equal(reopened.answer(0).value, answer);
    assert.equal(reopened.answer(1).value, "");
    reopened.exportText();
    assert.ok((await reopened.downloads[0].blob.text()).includes(answer));

    reopened.answer(0).value = "Keep this";
    reopened.answer(0).trigger("input");
    const draft = JSON.parse(saved);
    for (const invalid of [
      "{broken",
      JSON.stringify({ ...draft, assignmentId: "other" }),
      JSON.stringify({ ...draft, revision: "stale" }),
      JSON.stringify({ ...draft, version: 2 }),
      JSON.stringify({ ...draft, answers: {} }),
    ]) {
      await reopened.restore(new Blob([invalid]));
      assert.match(reopened.status, /answers are unchanged/);
      assert.equal(reopened.answer(0).value, "Keep this");
    }
    reopened.window.confirm = () => false;
    await reopened.restore(new Blob([saved]));
    assert.equal(reopened.answer(0).value, "Keep this");
    reopened.window.confirm = () => true;
    await reopened.restore(new Blob([saved]));
    assert.equal(reopened.answer(0).value, answer);
    assert.equal(reopened.dirty, false);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
