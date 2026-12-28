import { tr } from "./languages";
function eventTools() {
  const topics = ["Music", "Travel", "Design", "Coding", "Sports"];
  function state(e) {
    if (e.cancelled) return "Cancelled";
    if (e.hosting) return "Hosting";
    if (e.position > e.capacity)
      return "Waitlist #" + (e.position - e.capacity);
    if (e.position > 0) return "Going";
    const open = e.capacity - e.taken;
    return open > 0
      ? open === 1
        ? "1 spot left"
        : open + " spots left"
      : "Full";
  }
  function overlap(a, b) {
    const t = Date.parse(a.when),
      s = Date.parse(b.when);
    return (
      a.id !== b.id &&
      !b.cancelled &&
      (b.hosting || state(b) === "Going") &&
      t < s + b.minutes * 60000 &&
      s < t + a.minutes * 60000
    );
  }
  function visible(events, plans, topic, now) {
    return events
      .filter(
        (e) =>
          Date.parse(e.when) > now &&
          (plans ? e.position > 0 || e.hosting : !e.cancelled) &&
          (topic === "All" || topic === e.topic),
      )
      .sort((a, b) => Date.parse(a.when) - Date.parse(b.when) || a.id - b.id);
  }
  function calendar(e) {
    const fmt = (t) =>
      new Date(t)
        .toISOString()
        .replace(/[-:]/g, "")
        .replace(/\.\d+Z/, "Z");
    const esc = (s) =>
      String(s)
        .replace(/\\/g, "\\\\")
        .replace(/[\r\n]+/g, "\\n")
        .replace(/([,;])/g, "\\$1");
    const fold = (s) => {
      let line = "",
        n = 0;
      for (const ch of s) {
        const size = encodeURIComponent(ch).replace(/%../g, "x").length;
        if (n + size > 73) {
          line += "\r\n ";
          n = 1;
        }
        n += size;
        line += ch;
      }
      return line;
    };
    return [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//QuadMingle//Events//EN",
      "BEGIN:VEVENT",
      "UID:cc-event-" + e.id + "-" + Date.parse(e.when) + "@campus.local",
      "DTSTAMP:" + fmt(Date.now()),
      "DTSTART:" + fmt(e.when),
      "DTEND:" + fmt(Date.parse(e.when) + e.minutes * 60000),
      "SUMMARY:" + esc(e.title),
      "LOCATION:" + esc(e.venue),
      "DESCRIPTION:" + esc(e.description),
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ]
      .map(fold)
      .join("\r\n");
  }
  return { topics, state, overlap, visible, calendar };
}

function poster(topic) {
  const art = {
    Music: `<rect width="400" height="214" fill="#6142de"/><path d="M-4 190Q145 116 195 140T420 45V230H0" fill="#8667ff"/>
    <path d="M50 260Q188 167 229 177T432 101" fill="none" stroke="#ad96ff" stroke-width="27"/>
    <g transform="translate(246,124) rotate(-27)">
      <circle r="108" fill="#211645"/>
      ${Array.from({ length: 11 }, (_, i) => '<circle r="' + (45 + i * 5.6) + '" stroke="#4e4184" fill="none"/>').join("")}
      <path d="M0 0L-57 -91A108 108 0 0 1 13 -107ZM0 0L61 88A108 108 0 0 1 -8 107Z" fill="#c8b3ff" opacity=".19"/>
      <circle r="36" fill="#ff99bf"/><circle r="8" fill="#201644"/>
    </g>
    <path d="M320 11H364V89L314 139" fill="none" stroke="#fbdf7f" stroke-width="8" stroke-linejoin="round"/>
    <path d="M321 132l-17 17" stroke="#fff" stroke-width="14"/>
    <path fill="#ffe788" d="M109 39Q110 77 152 81Q112 86 109 125Q103 84 67 81Q104 75 109 39M58 105Q60 127 83 129Q60 133 58 157Q55 133 34 129Q55 126 58 105"/>
    <circle cx="145" cy="35" r="6" fill="#ffadd0"/>`,
    Travel: `<rect width="400" height="214" fill="#ffba79"/><circle cx="255" cy="78" r="54" fill="#fff0b2"/>
    <path fill="#ec8055" d="M0 149L68 125L155 57L191 103L233 86L275 119L332 69L400 113V228H0Z"/>
    <path fill="#923f56" d="M0 162L102 80L171 133L223 109L298 139L400 84V227H0Z"/>
    <path fill="#272542" d="M0 148Q87 189 195 166T400 118V220H0"/>
    <path fill="#ffe8ad" d="M123 214Q195 192 288 175Q339 163 302 158Q366 165 315 178Q245 196 208 214"/>
    ${[28, 60, 82, 370, 384].map((x, i) => '<path transform="translate(' + x + " " + (150 + (i % 3) * 7) + ") scale(" + (i % 2 ? 1.1 : 0.8) + ')" fill="#272542" d="M0 -80L-18 -40H-9L-23 -16H-13L-27 10H25L12 -16H22L9 -40H17Z"/>').join("")}
    <path d="M161 47q8 0 13 7q5-7 13-7M189 32q6 0 10 5q4-5 10-5" fill="none" stroke="#692c43" stroke-width="3"/>`,
    Design: `<rect width="400" height="214" fill="#ff90b0"/>
    <g transform="translate(200 110) rotate(-13)"><rect x="-122" y="-80" width="245" height="204" rx="3" fill="#ffe898"/>
    <rect x="-95" y="-72" width="184" height="205" fill="#fff5d9" transform="rotate(22)"/>
    <g transform="translate(20 10)">${Array.from({ length: 12 }, (_, i) => '<ellipse cy="-42" ry="44" rx="15" transform="rotate(' + i * 30 + ')" fill="#e93562"/>').join("")}
    <circle r="37" fill="#ffcc47"/><path d="M-13 3Q0 23 13 3M-7 -12v8m14-8v8" stroke="#371b31" stroke-width="4" stroke-linecap="round" fill="none"/></g>
    <circle cx="-88" cy="-57" r="15" fill="#2949ab"/></g>
    <path d="M314 209l66-158" stroke="#303f9c" stroke-width="12"/>`,
    Coding: `<rect width="400" height="214" fill="#18296a"/>
    ${Array.from({ length: 16 }, (_, i) => '<path d="M' + i * 28 + " 0v214M0 " + i * 28 + 'h400" stroke="#284794"/>').join("")}
    <g transform="translate(99 40) rotate(-5 100 70)"><rect x="9" y="9" width="213" height="140" rx="12" fill="#8054fe"/>
    <rect width="213" height="140" rx="12" fill="#101d44" stroke="#acdaff" stroke-width="4"/>
    <path d="M0 30H213" stroke="#acdaff" stroke-width="3"/><path d="M16 15h36" stroke="#ff9685" stroke-width="8" stroke-dasharray="7"/>
    <path d="M78 65L52 86L78 107M135 65L161 86L135 107M116 53L96 117" fill="none" stroke="#63f8c5" stroke-width="10" stroke-linejoin="round"/></g>`,
    Sports: `<rect width="400" height="214" fill="#1c916c"/>
    <g fill="none" stroke="#a6f2b8" stroke-width="4"><path d="M0 53h74a68 68 0 010 136H0M90 0v214M320 0v214"/>
    <circle cx="319" cy="107" r="57"/></g><g transform="translate(218 112) rotate(-26)">
    <circle cx="7" cy="15" r="89" fill="#135b54"/><circle r="89" fill="#ff9045"/>
    <path d="M-89 0H89M0-89V89M-51 -73Q-15 0 -51 73M51 -73Q15 0 51 73" stroke="#592c40" stroke-width="5" fill="none"/></g>`,
  };
  return (
    '<svg aria-hidden="true" viewBox="0 0 400 214" preserveAspectRatio="xMidYMid slice">' +
    (art[topic] || art.Design) +
    "</svg>"
  );
}

export function mountEvents(root, send) {
  const { topics, visible, state, calendar, overlap } = eventTools();
  let events = [],
    tab = "discover",
    topic = "All",
    expanded = 0,
    confirming = 0,
    feedback = "",
    busy = false,
    disposed = false,
    ready = false;
  const clean = (v) =>
    String(v).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const date = (iso, opt) =>
    new Date(iso).toLocaleString(
      document.documentElement.lang === "hi" ? "hi-IN" : "en-US",
      opt,
    );
  const stamp = (iso) =>
    date(iso, { weekday: "short", month: "short", day: "numeric" }) +
    " · " +
    date(iso, { hour: "numeric", minute: "2-digit" });
  const button = (act, label, id = 0, style = "") =>
    `<button type="button" class="${style}" data-action="${act}" data-id="${id}">${clean(tr(label))}</button>`;
  const icon = (kind) =>
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
    (kind === "time"
      ? '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>'
      : '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0116 0Z"/><circle cx="12" cy="10" r="2.6"/>') +
    "</svg>";
  function renderCard(e) {
    const { id, capacity, position, hosting, cancelled } = e;
    const opened = id === expanded,
      wait = position > capacity,
      available = capacity > e.taken;
    const conflict = events.find((b) => overlap(e, b));
    const signUp = available ? "Reserve a spot" : "Join waitlist";
    const remove = hosting
      ? "Cancel event"
      : wait
        ? "Leave waitlist"
        : "Leave event";
    const options = cancelled
      ? ""
      : confirming === id
        ? button("keep", "Go back", id) +
          button(
            hosting ? "cancel" : "leave",
            "Confirm · " + remove,
            id,
            "ev-end",
          )
        : position || hosting
          ? button("confirm", remove, id, "ev-end")
          : button("join", signUp, id, "ev-go");
    const extra =
      opened &&
      !cancelled &&
      confirming !== id &&
      ((position && !wait) || hosting
        ? button("calendar", "Add to calendar", id, "ev-invite")
        : "");
    return `<article class="ev-entry ${opened ? "ev-full" : ""}" data-card="${id}">
      <div class="ev-art">${poster(e.topic)}
        <div class="ev-badge"><span>${date(e.when, { month: "short" })}</span>${date(e.when, { day: "numeric" })}</div>
      </div>
      <div class="ev-body">
        <div class="ev-line"><span class="ev-topic">${clean(tr(e.topic))}</span><span class="${wait || (!position && !hosting && !available) || cancelled ? "ev-wait" : ""}">${clean(
          tr(state(e))
            .replace("spots left", tr("spots left"))
            .replace("Waitlist #", tr("Waitlist") + " #"),
        )}</span></div>
        <h3>${clean(e.title)}</h3>
        <div class="ev-info">${icon("time")}${stamp(e.when)}</div>
        <div class="ev-info">${icon("pin")}${clean(e.venue)}</div>
        ${opened ? `<p class="ev-desc">${clean(e.description)}</p><div class="ev-when">${e.demo ? "Sample · " : ""}Hosted by ${clean(e.host)} · ${e.minutes} min · ${e.taken}/${capacity} seats filled</div>` : ""}
        ${conflict && !cancelled ? `<p class="ev-warning">Overlaps with ${clean(conflict.title)}</p>` : ""}
        ${wait && !cancelled ? '<p class="ev-warning">You move up automatically when someone leaves.</p>' : ""}
        ${confirming === id && hosting ? '<p class="ev-warning">Everyone who joined will see this cancellation in My plans.</p>' : ""}
        <div class="ev-actions">${button("details", opened ? "Less" : "Details", id)}${options}</div>${extra || ""}
      </div></article>`;
  }
  function editor() {
    const soon = new Date(Date.now() + 60000);
    const min = new Date(+soon - soon.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
    return `<form class="ev-form">
      <h3>${tr("Host an event")}</h3>
      <label>${tr("Event name")}<input required name="title" maxlength="80" placeholder="e.g. Sunset photo walk"></label>
      <div class="ev-pair"><label>${tr("Category")}<select name="topic">${topics.map((t) => `<option value="${t}">${tr(t)}</option>`).join("")}</select></label>
      <label>${tr("Seats for guests")}<input required name="capacity" type="number" min="1" max="500" value="12"></label></div>
      <label>${tr("Start time · your local time")}<input type="datetime-local" min="${min}" required name="start"></label>
      <div class="ev-pair"><label>${tr("Duration")}<select name="minutes">${[30, 45, 60, 90, 120, 180].map((t) => `<option value="${t}" ${t === 60 ? "selected" : ""}>${t} min</option>`).join("")}</select></label>
      <label>${tr("Meeting point")}<input required name="venue" maxlength="100" placeholder="Library steps"></label></div>
      <label>${tr("What should people know?")}<textarea name="description" maxlength="650" required placeholder="Who can join? What should they bring?"></textarea></label>
      <p class="ev-when">${tr("All members will see your name and these event details. Only you see your own agenda.")}</p>
      <div class="ev-actions">${button("discover", "Cancel")}<button type="submit" class="ev-go">${tr("Publish event")}</button></div>
    </form>`;
  }
  function draw() {
    const planning = tab === "plans",
      creating = tab === "create",
      plans = visible(events, true, "All", Date.now());
    const cards = visible(events, planning, topic, Date.now());
    const empty =
      topic !== "All"
        ? button("clear", "Show all categories")
        : planning
          ? button("discover", "Discover events")
          : button("create", "Host the first event");
    root.innerHTML = `<div class="ev-shell"><div class="ev-head">
      <div><span class="ev-over">QuadMingle</span><h2>${tr("Events")}</h2></div>
      ${!creating ? button("create", "+ New event", 0, "ev-go") : ""}</div>
      ${
        creating
          ? ""
          : `<div class="ev-tools"><div class="ev-tabs">
        <button type="button" data-action="discover" aria-pressed="${!planning}">${tr("Discover")}</button>
        <button type="button" data-action="plans" aria-pressed="${planning}">${tr("My plans")} · ${plans.length}</button>
        </div><select aria-label="Filter by category" name="category">${["All", ...topics].map((t) => `<option value="${t}" ${t === topic ? "selected" : ""}>${tr(t === "All" ? "All categories" : t)}</option>`).join("")}</select></div>`
      }
      <div role="status" aria-live="polite">${feedback ? `<span class="ev-notice">${clean(feedback)}</span>` : ""}</div>
      ${
        creating
          ? editor()
          : !ready
            ? "<p>Checking upcoming events…</p>"
            : cards.length
              ? `<div class="ev-grid">${cards.map(renderCard).join("")}</div>`
              : `<div class="ev-blank"><h3>${planning ? "No upcoming plans here" : "No upcoming events here"}</h3>${empty}</div>`
      }
      <div role="alert"></div>
      ${!creating ? button("list", "Refresh events", 0, "ev-invite") : ""}
      </div>`;
  }
  function focus(id, act) {
    const el =
      root.querySelector(`[data-card="${id}"] button`) ||
      root.querySelector(`[data-action="${act}"]`) ||
      root.querySelector("form input");
    el?.focus({ preventScroll: true });
  }
  async function commit(op, data = {}, silent = false) {
    if (busy || disposed) return;
    busy = true;
    if (!silent) root.setAttribute("aria-busy", "true");
    try {
      const before = events;
      const response = await send(op, data);
      if (disposed) return;
      if (silent && (tab === "create" || confirming)) return;
      if (silent && JSON.stringify(response) === JSON.stringify(events)) return;
      events = response;
      const promoted = events.find(
        (e) =>
          state(e) === "Going" &&
          before.some((b) => b.id === e.id && b.position > b.capacity),
      );
      const target = events.find((e) => e.id === data.id);
      if (op === "join") {
        expanded = data.id;
        feedback =
          target?.position > target?.capacity
            ? "You’re on the waitlist. Check My plans for your position."
            : "Spot reserved. You’ll find it in My plans.";
      } else if (op === "leave") {
        feedback = "You’ve left the event.";
        expanded = 0;
      } else if (op === "cancel") {
        feedback = "Event cancelled.";
        expanded = 0;
      } else if (op === "create") {
        feedback = "Your event is live.";
        tab = "plans";
        topic = "All";
        expanded = 0;
      } else if (op === "list" && ready && !silent)
        feedback = "Events refreshed.";
      if (promoted)
        feedback = "A spot opened up. You’re going to " + promoted.title + "!";
      ready = true;
      confirming = 0;
      draw();
      if (!silent && op !== "list") focus(data.id, "plans");
    } catch (err) {
      if (!disposed) {
        const error = root.querySelector('[role="alert"]');
        error.textContent =
          err.message || "Unable to update events. Please try again.";
        if (!ready) {
          root.querySelector(".ev-shell > p").textContent =
            "Events unavailable.";
        }
        if (!silent) error.scrollIntoView({ block: "nearest" });
      }
    } finally {
      busy = false;
      root.removeAttribute("aria-busy");
    }
  }
  function click(ev) {
    const b = ev.target.closest("button[data-action]");
    if (!b || busy) return;
    const op = b.dataset.action,
      id = Number(b.dataset.id);
    if (op === "calendar") {
      const event = events.find((e) => e.id === id);
      const link = document.createElement("a");
      link.download = "campus-event-" + id + ".ics";
      link.href = URL.createObjectURL(
        new Blob([calendar(event)], { type: "text/calendar;charset=utf-8" }),
      );
      link.hidden=true;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 3000);
      return;
    }
    if (["list", "join", "leave", "cancel"].includes(op)) {
      commit(op, op === "list" ? {} : { id });
      return;
    }
    feedback = "";
    confirming = 0;
    if (["discover", "plans", "create"].includes(op)) {
      tab = op;
      expanded = 0;
      topic = "All";
    }
    if (op === "clear") topic = "All";
    if (op === "confirm") confirming = id;
    if (op === "details") expanded = expanded === id ? 0 : id;
    draw();
    focus(id, op);
  }
  function change(ev) {
    if (ev.target.name !== "category" || busy) return;
    topic = ev.target.value;
    confirming = 0;
    expanded = 0;
    feedback = "";
    draw();
    root.querySelector('[name="category"]').focus({ preventScroll: true });
  }
  function submit(ev) {
    ev.preventDefault();
    if (busy) return;
    const f = Object.fromEntries(new FormData(ev.target));
    const t = new Date(f.start);
    if (
      !(t.getTime() > Date.now()) ||
      !f.title.trim() ||
      !f.venue.trim() ||
      !f.description.trim()
    ) {
      root.querySelector('[role="alert"]').textContent =
        "Complete every field and choose a future time.";
      return;
    }
    commit("create", {
      title: f.title.trim(),
      venue: f.venue.trim(),
      topic: f.topic,
      description: f.description.trim(),
      when: t.toISOString(),
      minutes: Number(f.minutes),
      capacity: Number(f.capacity),
    });
  }
  root.addEventListener("click", click);
  root.addEventListener("change", change);
  root.addEventListener("submit", submit);
  draw();
  commit("list");
  const timer = setInterval(() => {
    if (
      !document.hidden &&
      tab !== "create" &&
      !confirming &&
      !root.querySelector("form")
    )
      commit("list", {}, true);
  }, 20000);
  return () => {
    disposed = true;
    if (timer) clearInterval(timer);
    root.removeEventListener("click", click);
    root.removeEventListener("change", change);
    root.removeEventListener("submit", submit);
  };
}
