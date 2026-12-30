import { rankResources, type Resource } from "./resources.ts";
import type { ReviewedQuestion } from "./review.ts";

type Props = {
  resources: Resource[];
  questions: ReviewedQuestion[];
  onChange: (resources: Resource[]) => void;
};

export function ResourceReview({ resources, questions, onChange }: Props) {
  const ranking = rankResources(resources, questions.filter(({ prompt }) => prompt.trim()).map(({ id }) => id));

  function change(id: string, patch: Partial<Resource>) {
    onChange(resources.map((resource) => resource.id === id ? { ...resource, ...patch } : resource));
  }

  return (
    <section className="resource-review" aria-labelledby="resource-heading">
      <h3 id="resource-heading">What will you need offline?</h3>
      <p>Review links, mark which questions need them, and save any readings or notes you can use offline.</p>
      {ranking.length > 0 && (
        <div className="plan" aria-label="Last five minutes">
          <h4>Last five minutes</h4>
          <ol>{ranking.map(({ resource, affected, unlocked }, index) => (
            <li key={resource.id}>
              <a href={`#resource-${resource.id}`}>{resource.label.trim() || `Resource ${index + 1}`}</a>
              <span>{affected ? `Unlocks ${unlocked} of ${affected} linked ${affected === 1 ? "question" : "questions"}` : "Choose affected questions"}</span>
            </li>
          ))}</ol>
        </div>
      )}
      {resources.map((resource, index) => (
        <details key={resource.id} id={`resource-${resource.id}`} open={resources.length < 3 || undefined}>
          <summary>{resource.label.trim() || `Resource ${index + 1}`}</summary>
          {resource.url && <p className="source"><code>{resource.url}</code>{resource.page && <a href={`#page-${resource.page}`}> · Page {resource.page}</a>}</p>}
          <label>Resource name<input value={resource.label} onChange={(event) => change(resource.id, { label: event.target.value })} /></label>
          <label>Is it needed?
            <select value={resource.status} onChange={(event) => change(resource.id, { status: event.target.value as Resource["status"] })}>
              <option value="review">Needs review</option><option value="required">Required</option><option value="optional">Optional</option>
            </select>
          </label>
          {resource.status === "required" && <fieldset>
            <legend>Questions that need it</legend>
            {questions.map((question, qIndex) => (
              <label className="checkbox" key={question.id}>
                <input type="checkbox" checked={resource.questionIds.includes(question.id)} onChange={(event) => change(resource.id, {
                  questionIds: event.target.checked ? [...resource.questionIds, question.id] : resource.questionIds.filter((id) => id !== question.id),
                })} /> Question {qIndex + 1}
              </label>
            ))}
          </fieldset>}
          <label>Offline notes or readings<textarea rows={2} value={resource.notes}
            onChange={(event) => change(resource.id, { notes: event.target.value })} /></label>
          <button type="button" className="subtle" onClick={() => onChange(resources.filter(({ id }) => id !== resource.id))}>Remove resource</button>
        </details>
      ))}
      <button type="button" onClick={() => onChange([...resources, {
        id: crypto.randomUUID(), label: "", status: "review", questionIds: [], notes: "",
      }])}>Add a resource</button>
    </section>
  );
}
