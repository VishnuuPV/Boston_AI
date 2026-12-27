// INCIDENTS: events on different cameras joined into one story. Identity across cameras is always TENTATIVE.
import { Fragment, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useApi, type EventRow, type Incident } from "../lib/api";
import { INCIDENTS } from "../lib/explain/records";
import { cam, outcome, sentence, typeName, VERDICT_COLOR } from "../lib/format";
import { useRun } from "../lib/run";
import { Legend, Swimlane } from "../charts/charts";
import { Icon } from "../components/Icon";
import { CardHead, Chip, Empty, ErrorPanel, Hero, Loading, Source, Tabs, Thumb } from "../components/ui";

export const subject = (inc: Incident) => inc.rationale.split(":")[0];
export const incidentTitle = (inc: Incident) => `${sentence(subject(inc))} across ${inc.cameras.map(cam).join(", ")}`;

function IncidentPath({ inc }: { inc: Incident }) {
  return (
    <div className="path">
      {inc.events.map((e, i) => (
        <Fragment key={e.event_id}>
          {i > 0 && <span className="arrow"><Icon name="right" /><span className="sr-only">then</span></span>}
          <span>{cam(e.camera)} <span className="faint">{typeName(e.type)} {e.t_start.toFixed(1)} s</span></span>
        </Fragment>
      ))}
    </div>
  );
}

export default function Incidents() {
  const { run, api } = useRun();
  const incidents = useApi<Incident[]>(api("/incidents"));
  const events = useApi<EventRow[]>(api("/events"));
  const [tab, setTab] = useState<"incidents" | "events">("incidents");
  const nav = useNavigate();
  if (!run) return null;
  const span = Math.max(...Object.values(run.frames), 1) / run.fps;
  const count = (rows: unknown[] | undefined) => (rows ? ` (${rows.length})` : "");

  return (
    <>
      <Hero title="Incidents" info={INCIDENTS.page}>Something left one camera and something like it turned up on another.</Hero>
      <Tabs label="Incidents view" value={tab} onChange={setTab}
            tabs={[{ id: "incidents", label: `Incidents${count(incidents.data)}` }, { id: "events", label: `All events${count(events.data)}` }]} />

      {tab === "incidents" && (incidents.error ? <ErrorPanel error={incidents.error} />
        : !incidents.data ? <Loading />
        : incidents.data.length === 0 ? <Empty title="No incident">This run joined no events across cameras.</Empty>
        : <div className="tiles-grid">
          {incidents.data.map((inc, i) => {
            const first = inc.events[0];
            return (
              <Link key={inc.incident_id} to={`/incidents/${inc.incident_id}`} className="card" viewTransition data-tour={i === 0 ? "incident" : undefined}>
                {first && <Thumb camera={first.camera} frame={Math.round(first.t_start * run.fps)} have={run.frames[first.camera]}
                                 label={`${cam(first.camera)}, ${first.t_start.toFixed(1)} s`} />}
                <h3>{incidentTitle(inc)}</h3>
                <IncidentPath inc={inc} />
                {/* Plain chip, not <Tentative>: its pop-up button cannot sit inside a link. */}
                <div className="chips mt-3">
                  <Chip kind="tentative">{["TENTATIVE identity", ...(inc.global_ids ?? [])].join(", ")}</Chip>
                  <Chip>{inc.events.length} events, {inc.cameras.length} cameras</Chip>
                </div>
              </Link>
            );
          })}
        </div>)}

      {tab === "events" && (events.error ? <ErrorPanel error={events.error} />
        : !events.data ? <Loading />
        : <div className="card">
          <CardHead title="Every event, per camera, over scene time" info={INCIDENTS.events} />
          <Legend items={Object.entries(VERDICT_COLOR).map(([label, color]) => ({ label, color }))} />
          <Swimlane events={events.data} lanes={run.cameras} span={span} color={(e) => VERDICT_COLOR[outcome(e)]}
                    onPick={(e) => nav(`/events/${e.event_id}`, { viewTransition: true })} />
          <Source summary="events table. Triangle up: appearance. Triangle down: disappearance. Square: zone entry. Open square: zone exit. Circle: stationary.">
            <p>Events of run <span className="mono">{run.run_id}</span> from the <span className="mono">events</span> table.</p>
          </Source>
        </div>)}
    </>
  );
}
