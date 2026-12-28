// Hero demo: an illustrative replay of the HGV travel assistant.
// Scene 1 checks availability. Scene 2 plans a trip and opens the itinerary canvas.
// Everything is scripted; no network calls. Reduced motion shows final states instantly.
(function () {
  var root = document.getElementById("demo");
  if (!root) return;

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var log = root.querySelector(".demo-log");
  var chat = root.querySelector(".demo-chat");
  var canvas = root.querySelector(".demo-canvas");
  var tabs = root.querySelectorAll("[data-scene]");
  var replay = root.querySelector(".demo-replay");
  var run = 0;

  // ---------- small helpers ----------
  function wait(ms, token) {
    return new Promise(function (resolve, reject) {
      setTimeout(function () { token === run ? resolve() : reject("stale"); }, reduce ? 0 : ms);
    });
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function add(node) {
    log.appendChild(node);
    log.scrollTop = log.scrollHeight;
    return node;
  }
  function typeInto(node, text, token) {
    if (reduce) { node.textContent = text; return Promise.resolve(); }
    var i = 0;
    return new Promise(function (resolve, reject) {
      (function step() {
        if (token !== run) return reject("stale");
        node.textContent = text.slice(0, ++i);
        log.scrollTop = log.scrollHeight;
        i < text.length ? setTimeout(step, 18) : resolve();
      })();
    });
  }
  function userSays(text, token) {
    var b = add(el("div", "msg msg-user"));
    return typeInto(b, text, token);
  }
  function memory(text) {
    var m = el("div", "note note-memory");
    m.appendChild(el("span", "note-label", "Memory"));
    m.appendChild(el("span", "", text));
    return add(m);
  }
  function tool(name, args) {
    var t = el("div", "note note-tool is-running");
    var head = el("span", "note-label");
    head.appendChild(el("code", "", name));
    t.appendChild(head);
    t.appendChild(el("span", "tool-args", args));
    t.appendChild(el("span", "tool-time", ""));
    return add(t);
  }
  function finish(t, ms, result) {
    t.classList.remove("is-running");
    t.classList.add("is-done");
    t.querySelector(".tool-time").textContent = (ms / 1000).toFixed(1) + "s";
    if (result) t.querySelector(".tool-args").textContent = result;
  }
  function botSays(text) { return add(el("div", "msg msg-bot", text)); }

  function setTab(scene) {
    tabs.forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-scene") === scene ? "true" : "false"); });
  }
  function showChat() { root.classList.remove("show-canvas"); canvas.setAttribute("aria-hidden", "true"); chat.removeAttribute("aria-hidden"); }
  function showCanvas() { root.classList.add("show-canvas"); canvas.removeAttribute("aria-hidden"); chat.setAttribute("aria-hidden", "true"); }

  // ---------- scenes ----------
  function availability(token) {
    setTab("availability");
    return userSays("Is the Grand Islander open March 9 to 13 for the two of us?", token)
      .then(function () { return wait(450, token); })
      .then(function () { memory("Travels as 2 adults, prefers an ocean view"); return wait(600, token); })
      .then(function () {
        var t = tool("check_availability", "Grand Islander, Mar 9 to 13, 2 adults");
        return wait(1100, token).then(function () { finish(t, 820, "Ocean-view 1 bedroom, 4 nights open"); });
      })
      .then(function () { return wait(400, token); })
      .then(function () {
        var b = botSays("It's open. There's an ocean-view one bedroom for March 9 to 13, which matches what you usually book.");
        var card = el("div", "stay");
        card.appendChild(el("strong", "", "Grand Islander"));
        card.appendChild(el("span", "", "Mar 9 to 13, 4 nights, ocean view"));
        var btn = el("button", "stay-book", "Book this stay");
        btn.type = "button";
        btn.addEventListener("click", function () { btn.textContent = "Demo only. The real button opens booking."; });
        card.appendChild(btn);
        b.appendChild(card);
        log.scrollTop = log.scrollHeight;
      });
  }

  function planning(token) {
    setTab("plan");
    return userSays("Great. Plan the week around it. We love snorkeling, slow mornings and early dinners.", token)
      .then(function () { return wait(450, token); })
      .then(function () { memory("Ocean view, 2 adults, no late nights"); return wait(550, token); })
      .then(function () {
        // three calls start together
        var a = tool("search_places", "snorkel spots, breakfast, dinner on Oahu");
        var b = tool("create_trip", "Oahu, Mar 9 to 13, 2 adults");
        var c = tool("check_availability", "Grand Islander, cached");
        return wait(700, token).then(function () { finish(c, 40); })
          .then(function () { return wait(350, token); }).then(function () { finish(b, 310); })
          .then(function () { return wait(550, token); }).then(function () { finish(a, 1900, "14 places, ranked"); });
      })
      .then(function () { return wait(300, token); })
      .then(function () {
        var d = tool("add_segments", "13 stops across 4 days");
        return wait(900, token).then(function () { finish(d, 640, "13 stops saved and verified"); });
      })
      .then(function () { return wait(400, token); })
      .then(function () {
        var b = botSays("Your Oahu week is saved. Snorkeling on three days, nothing before 9:30, dinner by 7. Drive times are on the map.");
        var btn = el("button", "open-canvas", "Open the trip");
        btn.type = "button";
        btn.addEventListener("click", function () { showCanvas(); selectDay(1); });
        b.appendChild(btn);
        log.scrollTop = log.scrollHeight;
        return wait(1400, token);
      })
      .then(function () { showCanvas(); selectDay(1); });
  }

  // when jumping straight to planning, show the earlier turn without animating it
  function availabilityInstant() {
    add(el("div", "msg msg-user", "Is the Grand Islander open March 9 to 13 for the two of us?"));
    botSays("It's open. There's an ocean-view one bedroom for March 9 to 13.");
  }

  function start(scene) {
    var token = ++run;
    log.textContent = "";
    showChat();
    var p;
    if (scene === "availability") p = availability(token);
    else if (scene === "plan") { availabilityInstant(); p = planning(token); }
    else p = availability(token).then(function () { return wait(900, token); }).then(function () { return planning(token); });
    p.catch(function () { /* a newer run replaced this one */ });
  }

  tabs.forEach(function (b) {
    b.addEventListener("click", function () { start(b.getAttribute("data-scene")); });
  });
  replay.addEventListener("click", function () { start("both"); });
  root.querySelector(".canvas-back").addEventListener("click", showChat);

  // ---------- itinerary canvas ----------
  var P = {
    resort:   { name: "Grand Islander", x: 206, y: 196 },
    duke:     { name: "Duke's Waikiki", x: 212, y: 201 },
    leonards: { name: "Leonard's Bakery", x: 218, y: 190 },
    hanauma:  { name: "Hanauma Bay", x: 262, y: 205 },
    diamond:  { name: "Diamond Head summit", x: 229, y: 207 },
    kailua:   { name: "Kailua town breakfast", x: 240, y: 146 },
    lanikai:  { name: "Lanikai Beach", x: 252, y: 158 },
    kualoa:   { name: "Kualoa Ranch", x: 214, y: 92 },
    haleiwa:  { name: "Matsumoto Shave Ice", x: 104, y: 50 },
    sharks:   { name: "Shark's Cove", x: 126, y: 36 },
    laniakea: { name: "Laniakea Beach", x: 114, y: 44 },
    kahala:   { name: "Early dinner, Kahala", x: 238, y: 196 }
  };
  var DAYS = [
    { label: "Mon", date: "Mar 9", stops: [
      { p: "resort", time: "3:00 PM", what: "Check in", kind: "stay" },
      { p: "duke", time: "5:30 PM", what: "Sunset dinner on the beach", kind: "food", leg: "5 min walk" }
    ]},
    { label: "Tue", date: "Mar 10", stops: [
      { p: "leonards", time: "9:30 AM", what: "Malasadas for breakfast", kind: "food", leg: "10 min drive" },
      { p: "hanauma", time: "11:00 AM", what: "Snorkel the reef", kind: "sea", leg: "20 min drive" },
      { p: "diamond", time: "3:30 PM", what: "Short hike, big view", kind: "walk", leg: "15 min drive" },
      { p: "kahala", time: "6:30 PM", what: "Early dinner", kind: "food", leg: "10 min drive" }
    ]},
    { label: "Wed", date: "Mar 11", stops: [
      { p: "kailua", time: "9:30 AM", what: "Pancakes in Kailua", kind: "food", leg: "30 min drive" },
      { p: "lanikai", time: "11:00 AM", what: "Swim and snorkel", kind: "sea", leg: "5 min drive" },
      { p: "kualoa", time: "2:30 PM", what: "Valley tour", kind: "walk", leg: "30 min drive" }
    ]},
    { label: "Thu", date: "Mar 12", stops: [
      { p: "haleiwa", time: "10:00 AM", what: "Shave ice in Haleiwa", kind: "food", leg: "55 min drive" },
      { p: "sharks", time: "11:30 AM", what: "Tide-pool snorkeling", kind: "sea", leg: "10 min drive" },
      { p: "laniakea", time: "2:00 PM", what: "Sea turtles on the sand", kind: "sea", leg: "5 min drive" }
    ]}
  ];

  var dayTabs = canvas.querySelector(".day-tabs");
  var list = canvas.querySelector(".stops");
  var svg = canvas.querySelector(".map-svg");
  var routeG = svg.querySelector(".route");
  var land = svg.querySelector(".land");
  var pinsG = svg.querySelector(".pins");
  var NS = "http://www.w3.org/2000/svg";

  DAYS.forEach(function (d, i) {
    var b = el("button", "day-tab");
    b.type = "button";
    b.appendChild(el("span", "day-name", d.label));
    b.appendChild(el("span", "day-date", d.date));
    b.addEventListener("click", function () { selectDay(i); });
    dayTabs.appendChild(b);
  });

  function svgEl(tag, attrs, text) {
    var n = document.createElementNS(NS, tag);
    Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }

  // zoom the map to fit the day's stops, then draw the route at the new scale
  var VW = 300, VH = 240, drawTimer;
  function frameFor(points) {
    var xs = points.map(function (p) { return p.x; }), ys = points.map(function (p) { return p.y; });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    var y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    var pad = 26, w = Math.max(x1 - x0 + pad * 2, 80), h = Math.max(y1 - y0 + pad * 2, 64);
    if (w / h > VW / VH) h = w * VH / VW; else w = h * VW / VH;
    var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    return { x: cx - w / 2, y: cy - h / 2, s: VW / w };
  }

  function selectDay(i) {
    var day = DAYS[i];
    dayTabs.querySelectorAll(".day-tab").forEach(function (b, j) { b.setAttribute("aria-pressed", j === i ? "true" : "false"); });
    list.textContent = "";
    routeG.textContent = "";
    pinsG.textContent = "";
    clearTimeout(drawTimer);

    var path = [P.resort].concat(day.stops.map(function (s) { return P[s.p]; }));
    var f = frameFor(path);
    land.style.transform = "matrix(" + f.s + ",0,0," + f.s + "," + (-f.x * f.s) + "," + (-f.y * f.s) + ")";
    function T(p) { return { x: (p.x - f.x) * f.s, y: (p.y - f.y) * f.s }; }

    // the list renders right away; the route draws once the zoom settles
    day.stops.forEach(function (s, k) {
      if (s.leg) list.appendChild(el("li", "leg-row", s.leg + (k === 0 ? " from the resort" : "")));
      var li = el("li", "stop-row kind-" + s.kind);
      var btn = el("button", "stop-btn");
      btn.type = "button";
      btn.appendChild(el("span", "stop-num", String(k + 1)));
      var body = el("span", "stop-body");
      body.appendChild(el("span", "stop-time", s.time));
      body.appendChild(el("span", "stop-name", P[s.p].name));
      body.appendChild(el("span", "stop-what", s.what));
      btn.appendChild(body);
      btn.addEventListener("mouseenter", function () { focusStop(k); });
      btn.addEventListener("focus", function () { focusStop(k); });
      btn.addEventListener("click", function () { focusStop(k); });
      li.appendChild(btn);
      list.appendChild(li);
    });

    drawTimer = setTimeout(function () {
      var pts = path.map(T);
      var line = svgEl("path", { d: "M" + pts.map(function (p) { return p.x.toFixed(1) + " " + p.y.toFixed(1); }).join(" L"), "class": "route-line" });
      routeG.appendChild(line);
      if (!reduce) {
        var len = line.getTotalLength();
        line.style.strokeDasharray = len;
        line.style.strokeDashoffset = len;
        line.getBoundingClientRect();
        line.style.transition = "stroke-dashoffset 800ms ease-out";
        line.style.strokeDashoffset = 0;
      }
      day.stops.forEach(function (s, k) {
        if (!s.leg) return;
        var a = pts[k], b = pts[k + 1];
        var dx = b.x - a.x, dy = b.y - a.y, len = Math.sqrt(dx * dx + dy * dy);
        // place the label beside the segment, not on top of it
        var nx = -dy / len, ny = dx / len;
        var g = svgEl("g", { "class": "leg", "data-k": k, "data-len": len.toFixed(0) });
        g.appendChild(svgEl("text", {
          x: ((a.x + b.x) / 2 + nx * 10).toFixed(1), y: ((a.y + b.y) / 2 + ny * 10 + 3).toFixed(1), "text-anchor": "middle"
        }, s.leg.replace(" drive", "")));
        routeG.appendChild(g);
      });
      var home = pts[0];
      pinsG.appendChild(svgEl("circle", { cx: home.x, cy: home.y, r: 6, "class": "pin-home" }));
      pinsG.appendChild(svgEl("text", { x: home.x + 9, y: home.y + 16, "class": "home-label" }, "Resort"));
      day.stops.forEach(function (s, k) {
        var p = pts[k + 1];
        var g = svgEl("g", { "class": "pin", "data-k": k });
        g.appendChild(svgEl("circle", { cx: p.x, cy: p.y, r: 9 }));
        g.appendChild(svgEl("text", { x: p.x, y: p.y + 3.2 }, String(k + 1)));
        g.addEventListener("mouseenter", function () { focusStop(k); });
        g.addEventListener("click", function () { focusStop(k); });
        pinsG.appendChild(g);
      });
      var legs = [].slice.call(routeG.querySelectorAll(".leg"));
      legs.sort(function (a, b) { return b.getAttribute("data-len") - a.getAttribute("data-len"); });
      if (legs[0]) legs[0].classList.add("is-default");
    }, reduce ? 0 : 520);
    focusStop(-1);
  }

  function focusStop(k) {
    routeG.classList.toggle("has-focus", k >= 0);
    routeG.querySelectorAll(".leg").forEach(function (g) { g.classList.toggle("is-on", +g.getAttribute("data-k") === k); });
    pinsG.querySelectorAll(".pin").forEach(function (g) { g.classList.toggle("is-on", +g.getAttribute("data-k") === k); });
    list.querySelectorAll(".stop-btn").forEach(function (b, j) { b.classList.toggle("is-on", j === k); });
  }

  // play once the demo is on screen
  if ("IntersectionObserver" in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) { io.disconnect(); start("both"); }
    }, { threshold: 0.35 });
    io.observe(root);
  } else {
    start("both");
  }
  selectDay(1);
})();
