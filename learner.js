/* Vedic Space Grantha · the Learner page drill (VSS Learner).
   One shloka at a time. A "sweep" lights the aksharas of one or more padas from left to right,
   in red (listen) or green (repeat), then fades: the order follows the teaching slides
   (each pada red once and green N times, then each half, then the whole shloka). */
(function(){
  "use strict";
  var PAGE = JSON.parse(document.getElementById("page").textContent);
  var SH = PAGE.shlokas;
  var KEY = "vs-learner-" + PAGE.text;
  var DEVA_DIGITS = "०१२३४५६७८९";
  var BEAT = {slow: 430, mid: 310, fast: 210};          // ms for a laghu; a guru takes 1.6 beats
  var GURU = 1.6;
  var $ = function(id){ return document.getElementById(id); };
  var root = document.documentElement, body = document.body;

  var st = {n: 1, drill: "full", reps: "3", speed: "mid", nums: true, nama: false, iast: false, lg: false, mean: false, auto: false};
  try { var saved = JSON.parse(localStorage.getItem(KEY) || "{}"); for (var k in saved) if (k in st) st[k] = saved[k]; } catch(e) {}
  var fromHash = parseInt((location.hash || "").slice(1), 10);
  if (fromHash >= 1 && fromHash <= SH.length) st.n = fromHash;
  if (!(st.n >= 1 && st.n <= SH.length)) st.n = 1;
  function save(){ try { localStorage.setItem(KEY, JSON.stringify(st)); } catch(e) {} }
  function deva(n){ return String(n).replace(/\d/g, function(d){ return DEVA_DIGITS[+d]; }); }

  /* ---------- drawing the shloka ---------- */
  var cellsByPada = [];         // [padaIndex] -> [ak elements]
  var padaEls = [];
  function draw(){
    var s = SH[st.n - 1], stage = $("stage");
    stage.innerHTML = ""; cellsByPada = []; padaEls = [];
    var pi = 0;
    s.lines.forEach(function(line, li){
      var row = document.createElement("div");
      row.className = "line" + (li === 1 ? " low" : "");
      line.forEach(function(pada, k){
        var extra = li > 1;
        var box = document.createElement("div");
        box.className = "pada" + (extra ? " extra" : "");
        var lab = document.createElement("div");
        lab.className = "pl";
        lab.textContent = "पाद-" + deva(pi + 1);
        var cells = document.createElement("div");
        cells.className = "cells";
        var list = [];
        pada.forEach(function(a, j){
          var ak = document.createElement("span");
          var ws = j === 0 || pada[j - 1].w !== a.w, we = j === pada.length - 1 || pada[j + 1].w !== a.w;
          ak.className = "ak g" + a.g + (a.sp && j > 0 ? " sp" : "") + (ws ? " ws" : "") + (we ? " we" : "") + (ws && j > 0 ? " wgap" : "");
          ak.innerHTML = '<i class="no"></i><span class="box"><span class="fill"></span><b class="dv"></b></span><i class="tx"></i>';
          ak.querySelector(".no").textContent = j + 1;
          ak._g = a.g; ak._a = a;
          cells.appendChild(ak); list.push(ak);
        });
        box.appendChild(lab); box.appendChild(cells);
        row.appendChild(box);
        cellsByPada.push(list); padaEls.push(box);
        pi++;
      });
      var last = li === s.lines.length - 1;
      var end = document.createElement("span");
      end.className = "end";
      end.textContent = last ? "॥ " + deva(s.n) + " ॥" : (li === 0 ? "।" : "।");
      row.appendChild(end);
      stage.appendChild(row);
    });
    texts(); fit();
    $("pick").value = String(st.n);
    $("prev").disabled = st.n <= 1;
    $("next").disabled = st.n >= SH.length;
    $("mn-iast").textContent = s.iast.join("\n");
    $("mn-tr").textContent = s.tr;
    $("mn-link").href = PAGE.reader + "#" + s.anchor;
    if (history.replaceState) history.replaceState(null, "", "#" + st.n);
    document.title = "Shloka " + st.n + " · VSS (Vishnu Sahasranama Stotram) Learner · Vedic Space";
  }

  /* akshara or nāma view: the nāma view gives a nāma back the consonants that end it (शंभुर्-आदित्यः) */
  function texts(){
    document.querySelectorAll("#stage .ak").forEach(function(ak){
      var a = ak._a, n = st.nama;
      ak.querySelector(".dv").textContent = n && a.nt != null ? a.nt : a.t;
      ak.querySelector(".tx").textContent = n && a.ni != null ? a.ni : a.i;
    });
  }
  /* keep every line inside the card: shrink the aksharas until the widest line fits */
  var MAXFS = 34.4, MINFS = 15;
  function fit(){
    var stage = $("stage");
    stage.style.setProperty("--akfs", MAXFS + "px");
    var avail = stage.clientWidth, need = 0;
    stage.querySelectorAll(".line").forEach(function(r){
      var cs = getComputedStyle(r), kids = Array.prototype.slice.call(r.children);
      if (cs.flexDirection === "column") kids.forEach(function(p){ need = Math.max(need, p.getBoundingClientRect().width); });
      else need = Math.max(need, kids.reduce(function(w, p){ return w + p.getBoundingClientRect().width; }, 0)
                                 + (parseFloat(cs.columnGap) || 0) * (kids.length - 1));
    });
    if (need > avail) stage.style.setProperty("--akfs", Math.max(MINFS, Math.floor(MAXFS * (avail - 4) / need * 10) / 10) + "px");
  }
  var fitT;
  window.addEventListener("resize", function(){ clearTimeout(fitT); fitT = setTimeout(fit, 80); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);

  /* ---------- the drill: a list of sweeps ---------- */
  function plan(){
    var reps = +st.reps, steps = [];
    var nP = cellsByPada.length;                        // 4, or 5 with the closing refrain
    var line1 = [0, 1], line2 = [], all = [];
    for (var i = 2; i < nP; i++) line2.push(i);
    for (i = 0; i < nP; i++) all.push(i);
    function pd(p){ return '<span lang="sa">पाद-' + deva(p + 1) + '</span>'; }
    function add(units, label){
      steps.push({units: units, color: "red", label: label, rep: 0, of: reps});
      for (var r = 1; r <= reps; r++) steps.push({units: units, color: "green", label: label, rep: r, of: reps});
    }
    function once(units, label){
      steps.push({units: units, color: "red", label: label, rep: 0, of: 1});
      steps.push({units: units, color: "green", label: label, rep: 1, of: 1});
    }
    if (st.drill === "full") {
      for (i = 0; i < nP; i++) add([i], pd(i));
      once(line1, "First half"); once(line2, "Second half"); once(all, "Whole shloka");
    } else if (st.drill === "half") {
      add(line1, "First half"); add(line2, "Second half"); once(all, "Whole shloka");
    } else {
      add(all, "Whole shloka");
    }
    return steps;
  }

  var steps = [], at = 0, playing = false, gen = 0, busy = false;
  function progress(){
    var p = $("progress"); p.innerHTML = "";
    steps.forEach(function(x, i){
      var b = document.createElement("i");
      b.className = x.color + (i < at ? " done" : "") + (i === at && busy ? " cur" : "");
      p.appendChild(b);
    });
  }
  function phase(x){
    var el = $("phase");
    el.className = "phase" + (x ? " " + x.color : "");
    if (!x) { $("phase-t").innerHTML = at >= steps.length && steps.length ? "Done · शुभम्" : "Press play"; $("phase-c").textContent = ""; return; }
    $("phase-t").innerHTML = x.label + " · " + (x.color === "red" ? "Listen" : "Repeat");
    $("phase-c").textContent = x.color === "green" && x.of > 1 ? "(" + x.rep + " of " + x.of + ")" : "";
  }
  function clearFills(){
    document.querySelectorAll(".ak").forEach(function(a){ a.classList.remove("on", "out", "c-green"); a.querySelector(".fill").style.transitionDuration = "0s"; });
  }
  function sleep(ms, g){
    return new Promise(function(res, rej){ setTimeout(function(){ g === gen ? res() : rej("stop"); }, ms); });
  }
  async function sweep(x, g){
    var beat = BEAT[st.speed] || BEAT.mid;
    var cells = [];
    x.units.forEach(function(u){ cells = cells.concat(cellsByPada[u]); });
    cells.forEach(function(a){
      a.classList.remove("on", "out", "c-green");
      a.querySelector(".fill").style.transitionDuration = "0s";
      if (x.color === "green") a.classList.add("c-green");
    });
    void document.body.offsetWidth;                       // let the reset take effect before the wipe
    for (var i = 0; i < cells.length; i++) {
      var a = cells[i], d = Math.round(beat * (a._g === 2 ? GURU : 1));
      // a short breath between padas
      if (i > 0 && cells[i - 1].parentNode !== a.parentNode) await sleep(beat * 0.9, g);
      a.querySelector(".fill").style.transitionDuration = d + "ms";
      a.classList.add("on");
      await sleep(d, g);
    }
    await sleep(Math.max(500, beat * 2), g);              // hold the lit pada a moment
    cells.forEach(function(a){ a.classList.add("out"); });
    await sleep(500, g);
    cells.forEach(function(a){ a.classList.remove("on", "out"); a.querySelector(".fill").style.transitionDuration = "0s"; });
  }
  async function runOne(g){
    if (at >= steps.length) return false;
    busy = true;
    var x = steps[at];
    phase(x); progress();
    await sweep(x, g);
    at++; busy = false;
    progress();
    return true;
  }
  async function loop(){
    var g = gen;
    try {
      while (playing && g === gen) {
        var more = await runOne(g);
        if (!more) break;
        if (playing && at < steps.length) await sleep(steps[at].color === "red" ? 650 : 350, g);
      }
      if (g !== gen) return;
      if (at >= steps.length) {
        phase(null);
        if (playing && st.auto && st.n < SH.length) {
          await sleep(1400, g);
          go(st.n + 1, true);
          return;
        }
        setPlaying(false);
      }
    } catch(e) { if (e !== "stop") throw e; }
  }
  function setPlaying(on){
    playing = on;
    var b = $("play");
    b.setAttribute("aria-pressed", on ? "true" : "false");
    b.setAttribute("aria-label", on ? "Pause" : "Play");
  }
  function stop(){ gen++; busy = false; setPlaying(false); clearFills(); }
  function reset(){
    stop(); steps = plan(); at = 0; phase(null); progress();
  }
  function play(){
    if (playing) { setPlaying(false); return; }            // pause: the current sweep finishes
    if (at >= steps.length) { reset(); }
    setPlaying(true);
    if (!busy) loop();
  }
  async function stepOnce(){
    if (busy) return;
    if (playing) setPlaying(false);
    if (at >= steps.length) reset();
    var g = gen;
    try { await runOne(g); if (at >= steps.length) phase(null); } catch(e) { if (e !== "stop") throw e; }
  }
  function go(n, keepPlaying){
    if (n < 1 || n > SH.length) return;
    st.n = n; save();
    var wasPlaying = keepPlaying && playing;
    stop(); draw(); steps = plan(); at = 0; phase(null); progress();
    if (wasPlaying) { setPlaying(true); loop(); }
  }

  /* ---------- options ---------- */
  function applyView(){
    body.classList.toggle("l-nums", !!st.nums);
    body.classList.toggle("l-iast", !!st.iast);
    body.classList.toggle("l-lg", !!st.lg);
    body.classList.toggle("l-nama", !!st.nama);
    if ($("stage").firstChild) { texts(); fit(); }
    $("meaning").hidden = !st.mean;
    document.querySelectorAll(".sw[data-sw]").forEach(function(b){ b.setAttribute("aria-pressed", st[b.dataset.sw] ? "true" : "false"); });
    document.querySelectorAll(".seg").forEach(function(seg){
      seg.querySelectorAll("button").forEach(function(b){ b.setAttribute("aria-pressed", String(st[seg.dataset.opt]) === b.dataset.v ? "true" : "false"); });
    });
  }
  document.querySelectorAll(".sw[data-sw]").forEach(function(b){
    b.addEventListener("click", function(){ st[b.dataset.sw] = !st[b.dataset.sw]; save(); applyView(); });
  });
  document.querySelectorAll(".seg").forEach(function(seg){
    seg.addEventListener("click", function(e){
      var b = e.target.closest("button"); if (!b) return;
      st[seg.dataset.opt] = b.dataset.v; save(); applyView();
      if (seg.dataset.opt !== "speed") reset();            // a new drill or count starts the shloka again
    });
  });

  var pick = $("pick");
  SH.forEach(function(s){ var o = document.createElement("option"); o.value = s.n; o.textContent = deva(s.n); pick.appendChild(o); });
  $("total").textContent = SH.length;
  pick.addEventListener("change", function(){ go(+pick.value, true); });
  $("prev").addEventListener("click", function(){ go(st.n - 1, true); });
  $("next").addEventListener("click", function(){ go(st.n + 1, true); });
  $("play").addEventListener("click", play);
  $("step").addEventListener("click", stepOnce);
  $("restart").addEventListener("click", function(){ var p = playing; reset(); if (p) { setPlaying(true); loop(); } });
  document.addEventListener("keydown", function(e){
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var t = e.target;
    if (t && (t.tagName === "SELECT" || t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
    if (e.key === " " && !(t && t.tagName === "BUTTON")) { e.preventDefault(); play(); }
    else if (e.key === "Enter" && !(t && (t.tagName === "BUTTON" || t.tagName === "A"))) { e.preventDefault(); stepOnce(); }
    else if (e.key === "ArrowRight") { go(st.n + 1, true); }
    else if (e.key === "ArrowLeft") { go(st.n - 1, true); }
    else if (e.key === "r" || e.key === "R") { $("restart").click(); }
  });
  window.addEventListener("hashchange", function(){
    var n = parseInt(location.hash.slice(1), 10);
    if (n && n !== st.n) go(n, false);
  });

  /* ---------- theme switch (same as the reader page) ---------- */
  var dark = window.matchMedia("(prefers-color-scheme: dark)");
  function effective(){ return root.getAttribute("data-theme") || (dark.matches ? "dark" : "light"); }
  function paintTheme(){
    var m = effective();
    document.querySelectorAll("[data-theme-toggle]").forEach(function(b){
      b.setAttribute("data-mode", m);
      var l = m === "dark" ? "Switch to light mode" : "Switch to dark mode";
      b.setAttribute("aria-label", l); b.title = l;
    });
  }
  document.addEventListener("click", function(e){
    if (!e.target.closest("[data-theme-toggle]")) return;
    var next = effective() === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("vs-theme", next); } catch(err) {}
    paintTheme();
  });
  if (dark.addEventListener) dark.addEventListener("change", paintTheme);
  var tb = $("topbar");
  window.addEventListener("scroll", function(){ tb.classList.toggle("scrolled", window.scrollY > 4); }, {passive: true});

  paintTheme(); applyView(); draw(); steps = plan(); phase(null); progress();
})();
