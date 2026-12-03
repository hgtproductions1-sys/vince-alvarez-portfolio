"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

const sample = {
  title: "A fresh batch, every morning",
  body: "At our fictional neighborhood bakery, the day begins with flour on the table and a little patience.\n\nThis is a sample article. Try changing the title or writing a short update, then preview how it looks on the page.",
};

export function CmsDemo() {
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState(sample);
  const [preview, setPreview] = useState(sample);
  const [state, setState] = useState("Sample preview");
  const [status, setStatus] = useState("");
  const [revision, setRevision] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { setReady(true); }, []);

  function reportPreview(mode: "preview" | "simulated" | "sample") {
    setRevision(value => value + 1);
    form.current?.dispatchEvent(new CustomEvent("vince:cms-preview", { bubbles: true, detail: { mode } }));
  }

  function validate() {
    const fields = form.current?.elements;
    if (!fields) return false;
    for (const key of ["title", "body"] as const) {
      const field = fields.namedItem(key) as HTMLInputElement | HTMLTextAreaElement;
      field.setCustomValidity(draft[key].trim() ? "" : "Add a few words before previewing.");
    }
    return form.current!.reportValidity();
  }

  function update(key: "title" | "body", value: string) {
    setDraft(previous => ({ ...previous, [key]: value }));
    (form.current?.elements.namedItem(key) as HTMLInputElement)?.setCustomValidity("");
    setState("Changes not previewed");
    setStatus("Your edits are only in this page. Preview to see the updated article.");
  }

  function showPreview(event?: FormEvent) {
    event?.preventDefault();
    if (!validate()) return;
    setPreview({ title: draft.title.trim(), body: draft.body.trim() });
    setState("Preview");
    setStatus("Preview updated. Nothing is published.");
    reportPreview("preview");
  }

  function publish() {
    if (!validate()) return;
    setPreview({ title: draft.title.trim(), body: draft.body.trim() });
    setState("Simulated publication");
    setStatus("Demo published in this preview only. There is no live article, saved content, or server request. Reloading resets it.");
    reportPreview("simulated");
  }

  function reset() {
    setDraft(sample); setPreview(sample); setState("Sample preview");
    for (const key of ["title", "body"]) {
      (form.current?.elements.namedItem(key) as HTMLInputElement)?.setCustomValidity("");
    }
    setStatus("Demo reset. Nothing has been saved or published.");
    reportPreview("sample");
  }

  const previewState = state === "Changes not previewed" ? "draft" : state === "Preview" ? "preview" : state === "Simulated publication" ? "simulated" : "sample";
  return <section id="cms-demo" className="supporting-section cms-section" aria-labelledby="cms-heading" data-preview-state={previewState} data-cms-revision={revision}>
    <div className="wrap">
    <div className="section-heading">
      <p className="section-kicker">Hands-on CMS demonstration</p>
      <h2 id="cms-heading">Your updates, without a developer</h2>
      <p>Try editing a fictional bakery article. Preview the changes, then simulate publishing. A real CMS would include secure access and saved content; this demo has neither.</p>
    </div>
    <div className="cms-workspace" data-story-cms-workspace>
      <form ref={form} className="cms-editor" data-story-cms-editor aria-label="Fictional article editor" onSubmit={showPreview}>
        <div className="cms-window-bar"><span>Article editor</span><span>01 / Your words</span></div>
        <label className="field" htmlFor="cms-title">Article title<input id="cms-title" name="title" required maxLength={120} value={draft.title} onChange={event => update("title", event.target.value)} /></label>
        <label className="field" htmlFor="cms-body">Article body<textarea id="cms-body" data-lenis-prevent name="body" rows={7} required maxLength={3000} value={draft.body} onChange={event => update("body", event.target.value)} /></label>
        <div className="form-actions">
          <button type="submit" className="button" disabled={!ready}>Preview changes</button>
          <button type="button" className="button-secondary" disabled={!ready} onClick={publish}>Simulate publishing</button>
          <button type="button" className="button-secondary" disabled={!ready} onClick={reset}>Reset demo</button>
        </div>
        <p className="form-note">Page-session demo only. No login, backend, saved content, or real publishing. Reloading clears your changes. Please don’t enter personal information.</p>
        <p className="form-status" role="status" aria-live="polite">{status}</p>
      </form>
      <div className="cms-stage-connector" aria-hidden="true"><span>Edit</span><span>↗</span><span>Preview</span></div>
      <article className="cms-preview" data-story-cms-preview aria-label="Article preview">
        <div className="cms-window-bar"><span>Website preview</span><span>02 / Their screen</span></div>
        <div className="cms-preview-meta"><span>Crumb &amp; Co. / Fictional journal</span><span>{state}</span></div>
        <img src="/images/crumb-bread.webp" srcSet="/images/crumb-bread-640.webp 640w, /images/crumb-bread.webp 1280w" sizes="(max-width: 760px) 90vw, 40vw" alt="Illustrative sourdough loaf for the fictional Crumb and Co. journal" width={1280} height={853} loading="lazy" />
        <h3>{preview.title}</h3>
        <p style={{ whiteSpace: "pre-line" }}>{preview.body}</p>
      </article>
    </div>
    </div>
  </section>;
}
