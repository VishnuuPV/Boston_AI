// The guided tour: nine stops across the real pages, in the order the demo script tells the story. A stop names an
// element by its data-tour attribute. The texts quote no figure and no result: the page behind them shows those.
interface Stop { target: string; path: string; title: string; text: string }

/** `t`: a moment of this run with something to see (its first linked event), so the cameras and alerts are not empty. */
export function tourStops(t: number | null): Stop[] {
  const overview = t === null ? "/" : `/?t=${t.toFixed(1)}`;
  return [
    { target: "mode", path: overview, title: "First, what this is",
      text: "This strip always says what you are watching: a recording or a live run, under what conditions it was made, and which detector found the objects. A replay is never shown as live." },
    { target: "boxes", path: overview, title: "Several cameras, one floor",
      text: "Every box is an object the system found and is following. A G number marks what is probably the same person on several cameras. It is a best guess from position, so it is marked tentative." },
    { target: "alerts", path: overview, title: "Rules raise the alerts",
      text: "Simple rules notice when something appears, disappears, stops or enters a zone. Each alert has a priority, and says whether the AI model was asked about it or why not." },
    { target: "why", path: "/how/why", title: "Why not ask the AI about everything?",
      text: "Because it is far too slow. Change the numbers and watch how quickly the answers fall behind the cameras. That one problem shapes the whole design." },
    { target: "loops", path: "/how/loops", title: "So there are two loops",
      text: "The blue line is fast: cheap checks that keep pace with the cameras. The plum line is slow: an AI model that sees only what the Router picks. Press Play to watch the recorded messages move." },
    { target: "follow", path: "/how/follow", title: "One event, end to end",
      text: "This is a real event from the recording. Step through it with Next hop: detected, judged by a rule, routed, described by the model, then checked against what the cameras recorded." },
    { target: "incident", path: "/incidents", title: "Joining the cameras up",
      text: "When someone leaves one view and a person appears in another, the system links the two if the timing and distance make sense. It never claims to recognise a face, so every link is tentative." },
    { target: "ask", path: "/ask", title: "Ask a question",
      text: "Answers come only from what was stored, and you can open how each one was found. If nothing matches, it says so instead of guessing." },
    { target: "evaluation", path: "/scoreboard", title: "How well does it work?",
      text: "Every figure here comes from a measurement report, shown as a count next to the file it came from. What was not measured says so." },
  ];
}
