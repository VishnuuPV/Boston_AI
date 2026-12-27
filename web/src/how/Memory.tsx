// Section 7, Memory and Query: Memory writes what the agents report to SQLite; the chat answers only from those rows. Ask one
// of two questions (or type one) and watch it become filters, SQL, rows and an answer built from the rows. One of the
// two has no matching rows, to show the no-records path: no model is called and nothing is made up.
import { useState } from "react";
import { Link } from "react-router";
import { postJson, useApi, type ChatAnswer, type HowMemory } from "../lib/api";
import { MEMORY } from "../lib/explain/design-answers";
import { cam, sentence, typeName } from "../lib/format";
import { useRun } from "../lib/run";
import { HBars } from "../charts/charts";
import { CardHead, Chip, ErrorPanel, Loading, Thumb } from "../components/ui";

export default function Memory() {
  const { api, run } = useRun();
  const mem = useApi<HowMemory>(api("/how/memory"));
  const cams = run?.cameras ?? [];
  // One camera of the run, and one number past the last camera of the run: the second has no rows by construction.
  const withRows = cams.length ? `What happened on camera ${parseInt(cams[cams.length - 1].replace(/\D/g, ""), 10)}?` : "";
  const without = `What happened on camera ${cams.length + 3}?`;
  const [q, setQ] = useState(withRows);
  const [ans, setAns] = useState<ChatAnswer | null>(null);
  const [err, setErr] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const ask = async (text: string) => {
    setQ(text); setBusy(true); setErr(null);
    try { setAns(await postJson<ChatAnswer>(api("/chat")!, { question: text, phrase: false })); }
    catch (e) { setErr(e as Error); setAns(null); }
    finally { setBusy(false); }
  };
  const empty = mem.data?.tables.filter((t) => !t.rows).map((t) => t.table) ?? [];

  return (
    <div className="split">
      <div className="card">
        <CardHead title="Ask, and watch the answer get built" info={MEMORY.ask}>
          <Link className="linkish" to="/ask" viewTransition>Open the Query page</Link></CardHead>
        <div className="suggest">
          {[withRows, without].filter(Boolean).map((s) => <button key={s} onClick={() => ask(s)} disabled={busy}>{s}</button>)}
        </div>
        <form className="composer" onSubmit={(e) => { e.preventDefault(); if (q.trim()) ask(q.trim()); }}>
          <label className="sr-only" htmlFor="how-q">Question</label>
          <input id="how-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask about this run" />
          <button className="btn primary" disabled={busy || !q.trim()}>{busy ? "Asking…" : "Ask"}</button>
        </form>
        {err && <ErrorPanel error={err} />}
        {ans && <div className="pipeline">
          <div className="flow-step"><h3 className="step-k">1. Understood as</h3>
            <ul className="answer-list">{ans.parsed.map((p, i) => <li key={i}>{p}</li>)}</ul></div>
          <div className="flow-step"><h3 className="step-k">2. Search run on the database (SQL)</h3>
            {ans.sql.map((x, i) => <div className="mb-3" key={i}><p className="muted">{x.purpose}</p>
              <pre className="code" style={{ maxHeight: 200 }}>{x.sql}{"\n-- args: "}{JSON.stringify(x.args)}</pre></div>)}</div>
          <div className="flow-step"><h3 className="step-k">3. Rows returned</h3>
            {ans.rows.length === 0 ? <Chip kind="warn">No records</Chip> :
              <ul className="answer-list">{ans.rows.slice(0, 6).map((r) => (
                <li key={r.event_id}><b>{r.t_start.toFixed(1)} s</b> {sentence(typeName(r.type))}, {r.cameras.map(cam).join(", ")} <span className="muted">({r.status})</span></li>))}
                {ans.rows.length > 6 && <li className="muted">and {ans.rows.length - 6} more{ans.total !== null ? ` (${ans.total} in all)` : ""}</li>}</ul>}</div>
          <div className="flow-step"><h3 className="step-k">4. The answer</h3>
            <div className="chips mb-2">
              <Chip kind={ans.model_called ? "warn" : "ok"}>{ans.model_called ? "a model phrased it" : "no model called"}</Chip>
              <span className="muted">{ans.cited.length} of {ans.retrieved.length} rows cited, answer source: {ans.source}</span></div>
            <pre className="code" style={{ maxHeight: 260 }}>{ans.answer}</pre>
            {ans.evidence.length > 0 && <div className="thumbs mt-3">
              {ans.evidence.slice(0, 4).map((e) => <Thumb key={`${e.camera_id}-${e.frame_index}`} camera={e.camera_id} frame={e.frame_index}
                                                          have={run?.frames[e.camera_id]} label={`${cam(e.camera_id)}, ${e.t_s.toFixed(1)} s`} />)}</div>}
          </div>
        </div>}
        {!ans && !err && <p className="muted">Pick a question. The answer is built from stored rows only.</p>}
        <p className="source">services/chatbot_service.py{mem.data ? `, reading ${mem.data.db}` : ""}</p>
      </div>
      <div className="card">
        <CardHead title="What Memory wrote for this run" info={MEMORY.tables} />
        {mem.error ? <ErrorPanel error={mem.error} /> : !mem.data ? <Loading /> : <>
          <HBars log items={mem.data.tables.filter((t) => t.rows > 0).map((t) => ({ label: t.table, value: t.rows, color: "var(--series-4)" }))} />
          {empty.length > 0 && <p className="muted">No rows for this run: {empty.join(", ")}.</p>}
          <p className="source">{mem.data.db}, rows per table, log scale</p>
        </>}
      </div>
    </div>
  );
}
