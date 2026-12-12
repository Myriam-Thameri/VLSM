import { useEffect, useState } from "react";
import { post } from "../api";

export default function AiPanel({ result, onSubnets }) {
  const [text, setText] = useState("");
  const [notes, setNotes] = useState([]);
  const [audit, setAudit] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => setAudit(null), [result]);

  async function run(task) {
    setBusy(true);
    setNotes([]);
    try { await task(); } catch (e) { setNotes([e.message]); }
    setBusy(false);
  }

  return (
    <section>
      <h2>Assistant IA</h2>
      <label>Décrivez votre architecture
        <textarea rows="3" value={text} onChange={(e) => setText(e.target.value)}
          placeholder="Un siège avec 80 postes, 30 téléphones, 6 serveurs…" />
      </label>
      <button disabled={busy || text.length < 10} onClick={() => run(async () => {
        const r = await post("ai/interpret", { description: text });
        onSubnets(r.subnets);
        setNotes(r.assumptions);
      })}>Remplir le formulaire</button>{" "}
      <button disabled={busy || !result} onClick={() => run(async () =>
        setAudit(await post("ai/audit", result.request)))}>Auditer le plan</button>
      {busy && <p>Analyse en cours…</p>}
      <ul>{notes.map((n) => <li key={n}>{n}</li>)}</ul>
      {audit && result && (
        <article>
          <p>{audit.summary}</p>
          <h3>Constats</h3><ul>{audit.findings.map((f) => <li key={f}>{f}</li>)}</ul>
          <h3>Améliorations</h3><ul>{audit.suggestions.map((s) => <li key={s}>{s}</li>)}</ul>
          <h3>Configuration (à relire avant application)</h3><pre className="scroll">{audit.config}</pre>
        </article>
      )}
    </section>
  );
}
