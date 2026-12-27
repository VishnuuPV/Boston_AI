// One incident as an ordered timeline. The dashed join between steps is the tentative hand-off.
import { Link, useNavigate, useParams } from "react-router";
import { useApi, type Incident } from "../lib/api";
import { INCIDENTS } from "../lib/explain/records";
import { UI } from "../lib/explain/ui";
import { cam, reasonText, sentence, typeName } from "../lib/format";
import { useRun } from "../lib/run";
import { Info } from "../components/Info";
import { CardHead, Chip, Empty, ErrorPanel, GidChips, Hero, Loading, Source, Tentative, Thumb, Verdict } from "../components/ui";
import { incidentTitle, subject } from "./Incidents";

/** The correlator's own figures, read from its stored rationale; null when the text has another form. */
function handOff(rationale: string): string | null {
  const m = /gap ([+-]?)([\d.]+) s, ground distance ([\d.]+), implied ([^;]+)/.exec(rationale);
  if (!m) return null;
  const [, sign, gap, dist, speed] = m;
  const time = Number(gap) === 0 ? "Same instant" : sign === "-" ? `Arrival seen ${gap} s before the departure` : `${gap} s later`;
  // No unit on the distance: the calibration file states none. "simultaneous" (no gap to divide by) is not a speed.
  return `${time}, ground distance ${dist} (calibration units)${speed.includes("m/s") ? `, implied speed ${speed}` : ""}`;
}

export default function IncidentDetail() {
  const { id } = useParams();
  const { run, api } = useRun();
  const incidents = useApi<Incident[]>(api("/incidents"));
  const nav = useNavigate();
  if (!run) return null;
  if (incidents.error) return <ErrorPanel error={incidents.error} />;
  if (!incidents.data) return <Loading />;
  const inc = incidents.data.find((i) => i.incident_id === id);
  if (!inc) return <Empty title="No such incident">Incident <span className="mono">{id}</span> is not in run {run.run_id}. <Link className="linkish" to="/incidents" viewTransition>All incidents</Link></Empty>;
  const first = inc.events[0];
  const follow = [...new Set(inc.events.flatMap((e) => e.tracks))];
  const on = (type: string) => inc.events.filter((e) => e.type === type).map((e) => cam(e.camera)).join(" and ");
  const left = on("object_disappearance"), came = on("object_appearance");
  // The figures belong to one hand-off, so they are written once: where the timeline first turns from leaving to arriving.
  const figures = handOff(inc.rationale);
  const turn = inc.events.findIndex((e, i) => i > 0 && e.type !== inc.events[i - 1].type);

  return (
    <>
      <Hero title={incidentTitle(inc)} info={INCIDENTS.page}
            actions={<>
              {first && <button className="btn primary" onClick={() => nav(`/?t=${first.t_start.toFixed(1)}&follow=${follow.join(",")}`, { viewTransition: true })}>Show on Overview</button>}
              <Link className="btn" to="/incidents" viewTransition>All incidents</Link>
            </>}>
        {figures && left && came
          ? `One ${subject(inc)} was last seen on ${left} and one was first seen on ${came}. They are linked by timing and ground position only.`
          : inc.rationale}
      </Hero>

      <div className="card">
        <CardHead title="Timeline" info={INCIDENTS.timeline}><Tentative /></CardHead>
        <div className="timeline">
          {inc.events.map((e, i) => (
            <div key={e.event_id}>
              {i > 0 && <div className="tl-gap"><div className="cluster">
                {!figures ? "Hand-off by timing and ground position only" : i === turn ? figures : "Same hand-off, seen by another camera"}
                <Tentative />
              </div></div>}
              <div className="tl-node">
                <Thumb camera={e.camera} frame={Math.round(e.t_start * run.fps)} have={run.frames[e.camera]} label={cam(e.camera)} />
                <div>
                  <h3>{sentence(typeName(e.type))}, {cam(e.camera)}</h3>
                  <p className="mb-2">{e.t_start.toFixed(1)}–{e.t_end.toFixed(1)} s</p>
                  <div className="chips">
                    <Chip kind={`p${e.priority}` as "p1"}><Info e={UI.priority}>P{e.priority}</Info></Chip>
                    {e.route === "local" || e.route === "cloud" ? <Verdict v={e.verdict} /> : <Chip>{reasonText(e.reason_code ?? "no_decision")}</Chip>}
                    {e.tracks.map((t) => <Chip key={t} kind="mono">{t}</Chip>)}
                    <GidChips ids={e.global_ids} />
                    <Link className="linkish" to={`/events/${e.event_id}`} viewTransition>Event details</Link>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
        <Source summary="incidents table">
          <p>Incident <span className="mono">{inc.incident_id}</span> of run <span className="mono">{run.run_id}</span>, from
            the <span className="mono">incidents</span> table: same_object {String(inc.same_object)}, identity status {inc.identity_status}.</p>
          <p className="subhead">Rationale, the correlator's own text</p>
          <p>{inc.rationale}</p>
          <p className="subhead">Its events, with the reason each rule recorded</p>
          {inc.events.map((e) => <p key={e.event_id}><span className="mono">{e.event_id}</span><br />{e.reason}</p>)}
          <p>How hand-offs score against the answer key is on the Evaluation page, under Accuracy. That score is for the run
            named in its report, which is not necessarily the run shown here.</p>
        </Source>
      </div>
    </>
  );
}
