/* Vedic Space Grantha · the Learner page drill (any text: see config/learners.json and pipeline/learner/build_learner.py).
   One shloka at a time. A "sweep" lights the aksharas of one or more padas from left to right,
   in red (listen) or green (repeat), then fades: the order follows the teaching slides
   (each pada red once and green N times, then each half, then the whole shloka). */
(function(){
  "use strict";
  var PAGE = JSON.parse(document.getElementById("page").textContent);
  var SH = PAGE.shlokas;
  var KEY = "vs-learner-" + PAGE.text;
  var SC = PAGE.scripts || {};
  var LANG = {sa: "sa-Deva", iast: "sa-Latn", kn: "sa-Knda", te: "sa-Telu", ta: "sa-Taml", ml: "sa-Mlym",
              gu: "sa-Gujr", bn: "sa-Beng", as: "sa-Beng", or: "sa-Orya", pa: "sa-Guru"};
  var CODE = {sa: "DEV", iast: "IAST", kn: "KN", te: "TE", ta: "TA", ml: "ML", gu: "GU", bn: "BN", as: "AS", or: "OR", pa: "PA"};
  var BEAT = {slow: 430, mid: 310, fast: 210};          // ms for a laghu; a guru takes 1.6 beats
  var GURU = 1.6;
  var $ = function(id){ return document.getElementById(id); };
  var root = document.documentElement, body = document.body;

  var st = {n: 1, drill: "full", reps: "3", speed: "mid", nums: true, nama: false, voice: true, size: 1, script: "sa", iast: false, lg: false, mean: false, auto: false, hear: false, ask: false};
  try { var saved = JSON.parse(localStorage.getItem(KEY) || "{}"); for (var k in saved) if (k in st) st[k] = saved[k]; } catch(e) {}
  st.hear = false;                                          // the microphone is switched on by the learner on every visit
  var POSKEY = "vs-learner-pos-" + (PAGE.page || PAGE.text);
  try { var pos = parseInt(localStorage.getItem(POSKEY), 10); if (pos >= 1 && pos <= SH.length) st.n = pos; else if (PAGE.chapters) st.n = 1; } catch(e) {}
  // #12 = the 12th shloka of the page; #v32 = the shloka numbered 32 (links from Ask on another chapter's page)
  function hashN(h){
    h = (h || "").replace(/^#/, "");
    if (h.charAt(0) === "v") { for (var i = 0; i < SH.length; i++) if (SH[i].label === h.slice(1)) return i + 1; return 0; }
    return parseInt(h, 10);
  }
  var fromHash = hashN(location.hash);
  if (fromHash >= 1 && fromHash <= SH.length) st.n = fromHash;
  if (!(st.n >= 1 && st.n <= SH.length)) st.n = 1;
  function save(){ try { localStorage.setItem(KEY, JSON.stringify(st)); localStorage.setItem(POSKEY, String(st.n)); } catch(e) {} }
  if (!SC[st.script]) st.script = "sa";
  var SIZES = [.8, .9, 1, 1.15, 1.3, 1.5, 1.75, 2];
  if (SIZES.indexOf(+st.size) < 0) st.size = 1;
  function deva(n){ var dg = (SC[st.script] || SC.sa).digits; return String(n).replace(/\d/g, function(d){ return dg[+d]; }); }
  function padaWord(){ return (SC[st.script] || SC.sa).pada; }

  /* ---------- drawing the shloka ---------- */
  var cellsByPada = [];         // [padaIndex] -> [ak elements]
  var padaEls = [], padaLine = [];
  function draw(){
    var s = SH[st.n - 1], stage = $("stage");
    stage.innerHTML = ""; cellsByPada = []; padaEls = []; padaLine = [];
    var pi = 0, ki = 0;
    s.lines.forEach(function(line, li){
      var row = document.createElement("div");
      row.className = "line" + (li === 1 ? " low" : "");
      line.forEach(function(pada, k){
        var extra = li > 1 && !s.perline;
        var box = document.createElement("div");
        box.className = "pada" + (extra ? " extra" : "");
        var lab = document.createElement("div");
        lab.className = "pl";
        lab._p = pi;
        var cells = document.createElement("div");
        cells.className = "cells";
        var list = [];
        pada.forEach(function(a, j){
          var ak = document.createElement("span");
          var ws = j === 0 || pada[j - 1].w !== a.w, we = j === pada.length - 1 || pada[j + 1].w !== a.w;
          ak.className = "ak g" + a.g + (a.sp && j > 0 ? " sp" : "") + (ws ? " ws" : "") + (we ? " we" : "") + (ws && j > 0 ? " wgap" : "");
          ak.innerHTML = '<i class="no"></i><span class="box"><span class="fill"></span><b class="dv"></b></span><i class="tx"></i>';
          ak.querySelector(".no").textContent = j + 1;
          ak._g = a.g; ak._a = a; ak._k = ki++;
          cells.appendChild(ak); list.push(ak);
        });
        box.appendChild(lab); box.appendChild(cells);
        row.appendChild(box);
        cellsByPada.push(list); padaEls.push(box); padaLine.push(li);
        pi++;
      });
      var last = li === s.lines.length - 1;
      var end = document.createElement("span");
      end.className = "end" + (last ? " fin" : "");
      end._last = last; end._li = li; end._perline = !!s.perline;
      stage.appendChild(row);
      (last ? stage : row).appendChild(end);                // "॥ ३१ ॥" under the shloka: the lines keep the width
    });
    texts(); fit(); loadVoice(); meanFocus();
    $("pick").value = String(st.n);
    $("prev").disabled = st.n <= 1;
    $("next").disabled = st.n >= SH.length;
    $("mn-iast").textContent = s.iast.join("\n");
    $("mn-tr").textContent = s.tr;
    if (PAGE.reader) $("mn-link").href = PAGE.reader + (s.anchor ? "#" + s.anchor : "");
    $("mn-link").hidden = !PAGE.reader;
    if (history.replaceState) history.replaceState(null, "", "#" + st.n);
    document.title = "Shloka " + (s.ch && PAGE.chapters ? s.ch + "." : "") + s.label + " · " + PAGE.title + " · Vedic Space";
  }

  /* akshara or nāma view: the nāma view gives a nāma back the consonants that end it (शंभुर्-आदित्यः) */
  var splitCache = {};
  function scriptList(s, nama){
    var key = s.n + ":" + st.script + ":" + (nama ? 1 : 0);
    if (!splitCache[key]) {
      var src = nama && s.xn && s.xn[st.script] ? s.xn[st.script] : (s.x || {})[st.script];
      splitCache[key] = src ? src.split("|") : null;
    }
    return splitCache[key];
  }
  function texts(){
    var s = SH[st.n - 1], sc = st.script, n = st.nama;
    var list = sc === "sa" || sc === "iast" ? null : scriptList(s, n);
    document.querySelectorAll("#stage .ak").forEach(function(ak){
      var a = ak._a;
      var t = n && a.nt != null ? a.nt : a.t, i = n && a.ni != null ? a.ni : a.i;
      ak.querySelector(".dv").textContent = sc === "iast" ? i : (list ? list[ak._k] : t);
      ak.querySelector(".tx").textContent = i;
    });
    document.querySelectorAll("#stage .pl").forEach(function(l){ l.textContent = padaWord() + " " + deva(l._p + 1); });
    document.querySelectorAll("#stage .end").forEach(function(e){ e.textContent = e._last ? "॥ " + deva(s.label) + " ॥" : (e._perline && e._li !== 1 ? "" : "।"); });
    verseInfo(s);
    inkFit();
  }
  /* make every box hold its whole akshara: measure the ink of each one in the font in use (a subscript
     consonant may reach past the letter's advance, or above / below the line) and pad in em */
  var meter = document.createElement("canvas").getContext("2d");
  function inkFit(){
    var stage = $("stage"), dvs = stage.querySelectorAll(".dv");
    if (!dvs.length || !meter || !meter.measureText) return;
    var cs = getComputedStyle(dvs[0]), fs = parseFloat(cs.fontSize) || 16;
    meter.font = cs.fontStyle + " " + cs.fontWeight + " " + fs + "px " + cs.fontFamily;
    var lh = parseFloat(cs.lineHeight) || fs * 1.5, top = 0, bot = 0;
    Array.prototype.forEach.call(dvs, function(d){
      var m = meter.measureText(d.textContent);
      if (m.actualBoundingBoxRight == null) return;
      var l = Math.max(0, m.actualBoundingBoxLeft), r = Math.max(0, m.actualBoundingBoxRight - m.width);
      d.style.setProperty("--pl", l ? ((l + 1) / fs).toFixed(3) + "em" : "0");
      d.style.setProperty("--pr", r ? ((r + 1) / fs).toFixed(3) + "em" : "0");
      if (m.fontBoundingBoxAscent != null) {
        var half = (lh - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
        top = Math.max(top, m.actualBoundingBoxAscent - m.fontBoundingBoxAscent - half);
        bot = Math.max(bot, m.actualBoundingBoxDescent - m.fontBoundingBoxDescent - half);
      }
    });
    stage.style.setProperty("--ptop", top > 0 ? ((top + 2) / fs).toFixed(3) + "em" : "0");
    stage.style.setProperty("--pbot", bot > 0 ? ((bot + 2) / fs).toFixed(3) + "em" : "0");
  }
  /* the verse's metre (from its own padas) and its speaker ("धृतराष्ट्र उवाच"), in the chosen script */
  function verseInfo(s){
    var c = SC[st.script] || SC.sa, m = s.metre || {}, ia = SC.iast || {};
    var name = (c.metres || {})[m.key], iname = (ia.metres || {})[m.key];
    $("m-d").textContent = name ? name + " " + c.chandas : "";
    $("m-d").lang = LANG[st.script] || "sa";
    $("m-i").textContent = iname ? iname.charAt(0).toUpperCase() + iname.slice(1) + " " + ia.chandas : "";
    if ($("m-n")) $("m-n").textContent = m.n ? m.n + " pādas of " + m.len + " aksharas" +
      (m.odd && m.odd.length ? " (here also " + m.odd.join(", ") + ")" : "") : "";
    var spk = s.spk ? (s.spk[st.script] || s.spk.sa) : "";
    $("spk").textContent = spk; $("spk").hidden = !spk; $("spk").lang = LANG[st.script] || "sa";
  }
  /* ---------- script menu (as on Heritage IITK: a chip in the top bar, a list of scripts) ---------- */
  var loadedFonts = {};
  function applyScript(){
    var c = SC[st.script] || SC.sa;
    if (!loadedFonts[c.font] && st.script !== "sa" && st.script !== "iast") {
      var l = document.createElement("link");
      l.rel = "stylesheet";
      l.href = "https://fonts.googleapis.com/css2?family=" + c.font.replace(/ /g, "+") + "&display=swap";
      document.head.appendChild(l);
      loadedFonts[c.font] = true;
      if (document.fonts && document.fonts.load) document.fonts.load("1em \"" + c.font + "\"").then(relayout, function(){});
    }
    root.style.setProperty("--deva", st.script === "iast" ? "var(--latin)" : "\"" + c.font + "\",\"Tiro Devanagari Sanskrit\",\"Noto Serif\",serif");
    body.classList.toggle("l-roman", st.script === "iast");
    var lang = LANG[st.script] || "sa";
    document.querySelectorAll("[data-sc]").forEach(function(el){ el.textContent = c[el.getAttribute("data-sc")]; el.lang = lang; });
    $("stage").lang = lang;
    $("lang-g").textContent = c.glyph; $("lang-c").textContent = CODE[st.script] || "";
    $("lang-btn").title = "Script: " + c.name + (c.own ? " — " + c.own : "");
    Array.prototype.forEach.call($("pick").options, function(o){ o.textContent = SH[+o.value - 1].label; });   // English numerals
    Array.prototype.forEach.call($("chap").options, function(o){ o.textContent = o.value; });
    document.querySelectorAll("#lang-menu [data-v]").forEach(function(b){ b.setAttribute("aria-checked", b.dataset.v === st.script ? "true" : "false"); });
    if ($("stage").firstChild) { texts(); fit(); }
  }
  function buildMenu(){
    var m = $("lang-menu");
    var groups = [["Original", ["sa"]], ["Roman", ["iast"]],
                  ["Indian scripts", Object.keys(SC).filter(function(c){ return c !== "sa" && c !== "iast"; })]];
    groups.forEach(function(g){
      var h = document.createElement("p"); h.className = "lm-h"; h.textContent = g[0]; m.appendChild(h);
      g[1].forEach(function(code){
        var c = SC[code], b = document.createElement("button");
        b.type = "button"; b.setAttribute("role", "menuitemradio"); b.dataset.v = code;
        b.innerHTML = "<span class=\"lm-n\"></span><span class=\"lm-o\"></span>";
        b.querySelector(".lm-n").textContent = c.name;
        if (c.own) { b.querySelector(".lm-o").textContent = c.own; b.querySelector(".lm-o").lang = LANG[code]; }
        m.appendChild(b);
      });
    });
    function open(on){
      m.hidden = !on; $("lang-btn").setAttribute("aria-expanded", on ? "true" : "false");
      if (on) { (m.querySelector("[aria-checked=\"true\"]") || m.querySelector("button")).focus(); }
    }
    $("lang-btn").addEventListener("click", function(e){ e.stopPropagation(); open(m.hidden); });
    m.addEventListener("click", function(e){
      var b = e.target.closest("button[data-v]"); if (!b) return;
      st.script = b.dataset.v; save(); applyScript(); open(false); $("lang-btn").focus();
    });
    m.addEventListener("keydown", function(e){
      var items = Array.prototype.slice.call(m.querySelectorAll("button")), i = items.indexOf(document.activeElement);
      if (e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length].focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
      else if (e.key === "Escape") { e.preventDefault(); open(false); $("lang-btn").focus(); }
      e.stopPropagation();
    });
    document.addEventListener("click", function(e){ if (!m.hidden && !e.target.closest("#lang")) open(false); });
  }
  /* keep every line inside the card: shrink the aksharas until the widest line fits */
  var BASEFS = 34.4, MINFS = 15;
  function widthNeed(stage){
    var need = 0;
    stage.querySelectorAll(".line").forEach(function(r){
      var cs = getComputedStyle(r), kids = Array.prototype.slice.call(r.children);
      if (cs.flexDirection === "column") kids.forEach(function(p){ need = Math.max(need, p.getBoundingClientRect().width); });
      else need = Math.max(need, kids.reduce(function(w, p){ return w + p.getBoundingClientRect().width; }, 0)
                                 + (parseFloat(cs.columnGap) || 0) * (kids.length - 1));
    });
    return need;
  }
  function widthFit(stage, MAXFS, full){
    stage.style.setProperty("--akfs", MAXFS + "px");
    var avail = stage.clientWidth, fs = MAXFS;
    if (full) avail -= Math.min(60, avail * .05);
    for (var k = 0; k < 5; k++) {                           // frames and labels do not scale evenly: measure again
      var need = widthNeed(stage);
      if (need <= avail || fs <= MINFS) break;
      fs = Math.max(MINFS, Math.floor(fs * Math.min(.98, (avail - 4) / need) * 10) / 10);
      stage.style.setProperty("--akfs", fs + "px");
    }
    return fs;
  }
  // a larger size that two padas side by side cannot reach: try one pada to a row and keep whichever is larger
  function stackIfLarger(stage, target, full, fs){
    var rows = stage.querySelector(".line") && getComputedStyle(stage.querySelector(".line")).flexDirection !== "column";
    if (!rows || fs >= target * .9) return fs;
    body.classList.add("l-stack");
    var fs2 = widthFit(stage, target, full);
    if (fs2 > fs * 1.08) return fs2;
    body.classList.remove("l-stack");
    return widthFit(stage, target, full);
  }
  // the aksharas fill the card: as large as the room between the top bar and the dock allows (both its width and
  // its height), then the reader's text size on top of that (larger than the room: the shloka scrolls)
  function fill(stage, main){
    var fs = widthFit(stage, Math.max(MINFS, Math.min(92, main.clientHeight / 4.2)), false);
    for (var k = 0; k < 10 && fs > MINFS; k++) {             // labels and gaps do not scale evenly: shrink until it fits
      var over = main.scrollHeight - main.clientHeight;
      if (over <= 0) break;
      var h = stage.getBoundingClientRect().height;
      fs = Math.max(MINFS, Math.floor(fs * Math.min(.97, Math.max(.5, (h - over - 8) / h)) * 10) / 10);
      stage.style.setProperty("--akfs", fs + "px");
    }
    return fs;
  }
  function fit(){
    var stage = $("stage"), main = $("app-main"), size = +st.size || 1;
    body.classList.remove("l-stack");
    if (!main || !main.clientHeight) { widthFit(stage, BASEFS * size, false); return; }
    var line = stage.querySelector(".line"), rows = line && getComputedStyle(line).flexDirection !== "column";
    var fsFit = fill(stage, main);
    if (rows) {                                             // tall and narrow room: one pada to a row may be larger
      var spill = widthNeed(stage) > stage.clientWidth;     // two padas do not fit side by side even at the smallest size
      body.classList.add("l-stack");
      var fs2 = fill(stage, main);
      if (spill || fs2 > fsFit * 1.12) fsFit = fs2;
      else { body.classList.remove("l-stack"); fsFit = fill(stage, main); }
    }
    if (size === 1) return;
    var target = Math.max(MINFS, Math.round(fsFit * size * 10) / 10);
    if (size < 1) { stage.style.setProperty("--akfs", target + "px"); return; }
    // larger: the same rows, using the width there is (the card scrolls if they grow taller than the room);
    // one pada to a row only once two side by side fall well short of the size asked for (150% and up)
    var fs = widthFit(stage, target, false);
    if (!body.classList.contains("l-stack") && size >= 1.5 && target > fs * 1.1) { body.classList.add("l-stack"); widthFit(stage, target, false); }
  }

  var fitT;
  window.addEventListener("resize", function(){ clearTimeout(fitT); fitT = setTimeout(fit, 80); });
  function relayout(){ inkFit(); fit(); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", relayout);


  /* ---------- Meaning mode: click a nāma for its meaning and the dictionary (as on the reader page) ---------- */
  var WD = null, WN = {}, wdP = null, LEX = {}, LEXF = {}, lexChunks = {};
  function loadWords(){
    if (wdP) return wdP;
    if (PAGE.wordData) {                                    // a page made by the Learner Page Generator carries its words
      WD = PAGE.wordData; WN = PAGE.wordNotes || {}; LEXF = PAGE.lexFiles || {};
      return (wdP = Promise.resolve());
    }
    wdP = fetch(PAGE.words).then(function(r){ if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function(d){ WD = {}; d.verses.forEach(function(v){ WD[v.id] = v.words; WN[v.id] = v.notes || []; }); LEXF = d.lex_files || {}; });
    wdP.catch(function(){ wdP = null; });
    return wdP;
  }
  function loadHeads(heads){
    var names = [];
    heads.forEach(function(k){ if (!LEX[k] && LEXF[k] && names.indexOf(LEXF[k]) < 0) names.push(LEXF[k]); });
    return Promise.all(names.map(function(n){
      if (!lexChunks[n]) lexChunks[n] = fetch("lex/" + n + ".json").then(function(r){ if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function(data){ Object.keys(data).forEach(function(k){ LEX[k] = data[k]; }); })
        .catch(function(e){ delete lexChunks[n]; throw e; });
      return lexChunks[n];
    }));
  }
  function esc(t){ return String(t == null ? "" : t).replace(/[&<>"]/g, function(c){ return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]; }); }
  var dback = $("dict-back"), dShowing = null, dLast = null;
  function namaCells(w){ return Array.prototype.filter.call(document.querySelectorAll("#stage .ak"), function(a){ return a._a.w === w; }); }
  function failMsg(){
    return '<p class="none">The meanings could not be loaded. ' + (location.protocol === "file:"
      ? "The pop-up needs the page to be opened from the website, not from a folder." : "Please check the connection and click the " + (PAGE.word || "word") + " again.") + "</p>";
  }
  function openNama(ak){
    var s = SH[st.n - 1], w = ak._a.w, key = s.n + ":" + w;
    var cells = namaCells(w), sc = st.script, nl = sc === "sa" || sc === "iast" ? null : (scriptList(s, true) || scriptList(s, false));
    var shown = cells.map(function(a){                      // the nāma in the chosen script, as a whole name (शंभुर्, not शंभु)
      return sc === "iast" ? (a._a.ni || a._a.i) : nl ? nl[a._k] : (a._a.nt || a._a.t);
    }).join("");
    $("dict-w").textContent = shown; $("dict-w").lang = LANG[st.script] || "sa";
    $("dict-i").textContent = (s.names || [])[w] || "";
    $("dict-m").textContent = ""; $("dict-g").textContent = "";
    $("dict-body").innerHTML = '<p class="none">Loading…</p>';
    dShowing = key; dLast = ak;
    dback.classList.add("open");
    $("dict-x").focus();
    loadWords().then(function(){
      if (dShowing !== key) return;
      var wd = (WD[s.id] || [])[w];
      if (!wd) { $("dict-body").innerHTML = '<p class="none">No word data for this ' + esc(PAGE.word || "word") + '.</p>'; return; }
      var lem = wd.lemma && wd.lemma.iast && wd.lemma.iast !== wd.pada.iast ? "  ·  " + wd.lemma.iast : "";
      if (st.script === "sa") $("dict-w").textContent = wd.pada.deva.replace(/-/g, "");
      $("dict-i").textContent = wd.pada.iast + lem;
      $("dict-m").textContent = wd.meaning || "";
      var gr = wd.grammar || {};
      $("dict-g").innerHTML = gr.sa_deva || gr.en ? '<span lang="sa">' + esc(wd.lemma.deva) + " · " + esc(gr.sa_deva || "") + "</span>" + (gr.en ? " · " + esc(gr.en) : "") : "";
      var heads = wd.dict || [];
      return loadHeads(heads).then(function(){ if (dShowing === key) fillDict(heads); });
    }).catch(function(){ if (dShowing === key) $("dict-body").innerHTML = failMsg(); });
  }
  function fillDict(heads){
    var out = [];
    if (!heads.length) out.push('<p class="none">No entry in Monier-Williams or Apte for this form.</p>');
    heads.forEach(function(k){
      var e = LEX[k]; if (!e) return;
      out.push('<h3><span lang="sa">' + esc(e.d) + "</span><i>" + esc(k) + "</i></h3>");
      out.push("<h4>Monier-Williams</h4>");
      if (e.m.length) e.m.forEach(function(r){ out.push("<p>" + (r[0] ? '<span class="lx">' + esc(r[0]) + "</span>" : "") + esc(r[1]) + "</p>"); });
      else out.push('<p class="none">No entry.</p>');
      out.push("<h4>Apte</h4>");
      if (e.a.length) e.a.forEach(function(t){ out.push("<p>" + esc(t) + "</p>"); });
      else out.push('<p class="none">No entry.</p>');
      if (e.more) out.push('<p class="more">Long entry, shortened here.</p>');
    });
    $("dict-body").innerHTML = out.join(""); $("dict-body").scrollTop = 0;
  }
  function closeNama(){
    if (!dback.classList.contains("open")) return false;
    dback.classList.remove("open"); dShowing = null;
    if (dLast && dLast.isConnected) dLast.focus();
    return true;
  }
  dback.addEventListener("click", function(e){ if (e.target === dback || e.target.closest("#dict-x")) closeNama(); });
  $("stage").addEventListener("click", function(e){
    if (!st.mean || PAGE.hasWords === false) return;
    var ak = e.target.closest(".ak"); if (ak) openNama(ak);
  });
  $("stage").addEventListener("keydown", function(e){
    if (!st.mean || (e.key !== "Enter" && e.key !== " ")) return;
    var ak = e.target.closest && e.target.closest(".ak"); if (!ak) return;
    e.preventDefault(); e.stopPropagation(); openNama(ak);
  });
  // the whole nāma lights up under the pointer
  $("stage").addEventListener("mouseover", function(e){
    if (!st.mean || PAGE.hasWords === false) return;
    var ak = e.target.closest(".ak");
    document.querySelectorAll("#stage .ak.hl").forEach(function(a){ a.classList.remove("hl"); });
    if (ak) namaCells(ak._a.w).forEach(function(a){ a.classList.add("hl"); });
  });
  $("stage").addEventListener("mouseleave", function(){ document.querySelectorAll("#stage .ak.hl").forEach(function(a){ a.classList.remove("hl"); }); });
  function meanFocus(){                                     // one tab stop per nāma while Meaning is on
    document.querySelectorAll("#stage .ak").forEach(function(a){
      var first = a.classList.contains("ws");
      if (st.mean && first && PAGE.hasWords !== false) { a.tabIndex = 0; a.setAttribute("role", "button"); a.setAttribute("aria-label", "Meaning of this " + (PAGE.word || "word")); }
      else { a.removeAttribute("tabindex"); a.removeAttribute("role"); a.removeAttribute("aria-label"); }
    });
  }

  /* ---------- the drill: a list of sweeps ---------- */
  function plan(){
    var reps = +st.reps, steps = [];
    var nP = cellsByPada.length, all = [], groups = [];
    for (var i = 0; i < nP; i++) all.push(i);
    padaLine.forEach(function(li, p){
      var g = groups.length ? groups[groups.length - 1] : null;
      var single = padaLine.filter(function(x){ return x === li; }).length === 1;
      if (g && (g.li === li || (li >= 2 && single))) g.units.push(p); else groups.push({li: li, units: [p]});
    });
    // a verse written a pada to a line (śikhariṇī, vasantatilakā …): its halves are lines 1–2 and 3–4
    if (groups.length >= 4 && groups.length % 2 === 0 && groups.every(function(g){ return g.units.length === 1; })) {
      var paired = [];
      for (var gi = 0; gi < groups.length; gi += 2) paired.push({li: groups[gi].li, units: groups[gi].units.concat(groups[gi + 1].units)});
      groups = paired;
    }
    var names = groups.length === 2 ? ["First half", "Second half"] : groups.map(function(g, k){ return "Line " + (k + 1); });
    function pd(p){ return '<span lang="sa">' + padaWord() + '-' + deva(p + 1) + '</span>'; }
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
      if (groups.length > 1) groups.forEach(function(g, k){ once(g.units, names[k]); });
      once(all, "Whole shloka");
    } else if (st.drill === "half") {
      groups.forEach(function(g, k){ add(g.units, names[k]); });
      if (groups.length > 1) once(all, "Whole shloka");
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
    $("phase-c").textContent = x.again ? "(again)" : x.color === "green" && x.of > 1 ? "(" + x.rep + " of " + x.of + ")" : "";
  }
  function clearFills(){
    document.querySelectorAll(".ak").forEach(function(a){ a.classList.remove("on", "out", "c-green"); a.querySelector(".fill").style.transitionDuration = "0s"; });
  }
  function sleep(ms, g){
    return new Promise(function(res, rej){ setTimeout(function(){ g === gen ? res() : rej("stop"); }, ms); });
  }
  /* ---------- the recorded voice (red sweeps): one file per shloka, the start and end of each pada ---------- */
  var AU = PAGE.audio, player = null, RATE = {slow: .8, mid: 1, fast: 1.2};
  function voiceFor(n){ return AU && SH[n - 1] && AU.shlokas[SH[n - 1].id]; }
  function loadVoice(){
    var v = voiceFor(st.n);
    if (!v) { if (player) player.removeAttribute("src"); return; }
    if (!player) { player = new Audio(); player.preload = "auto"; }
    var src = AU.base + v.file;
    if (player.getAttribute("src") !== src) { player.src = src; player.load(); }
  }
  function stopVoice(){ if (player && !player.paused) player.pause(); }
  // plays the units' stretch of the take and lights each akshara as the voice reaches it; false if it cannot play
  async function voiced(x, cells, g){
    var v = voiceFor(st.n);
    if (!v || !st.voice || x.color !== "red" || !player) return false;
    var segs = x.units.map(function(u){ return v.padas[u]; });
    if (segs.some(function(p){ return !p; })) return false;
    var plan = [];                                          // [cell, start, duration] in seconds of the take
    x.units.forEach(function(u, k){
      var list = cellsByPada[u], p = segs[k], w = list.map(function(c){ return c._g === 2 ? GURU : 1; });
      var W = w.reduce(function(a, b){ return a + b; }, 0), t = p[0];
      list.forEach(function(c, i){ var d = (p[1] - p[0]) * w[i] / W; plan.push([c, t, d]); t += d; });
    });
    var start = segs[0][0], end = segs[segs.length - 1][1], rate = RATE[st.speed] || 1;
    try {
      player.playbackRate = rate;
      player.currentTime = start;
      await player.play();
    } catch(e) { return false; }
    for (var i = 0; i < plan.length; i++) {
      while (player.currentTime < plan[i][1] - .02 && !player.paused) await sleep(15, g);
      plan[i][0].querySelector(".fill").style.transitionDuration = Math.round(plan[i][2] / rate * 1000) + "ms";
      plan[i][0].classList.add("on");
    }
    while (player.currentTime < end && !player.paused) await sleep(15, g);
    player.pause();
    return true;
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
    var ear = x.color === "green" && st.hear && MIC.ready ? listen() : null, expect = 0;
    cells.forEach(function(a, i){
      expect += beat * (a._g === 2 ? GURU : 1) + (i > 0 && cells[i - 1].parentNode !== a.parentNode ? beat * 0.9 : 0);
    });
    var heard = false;
    try { heard = await voiced(x, cells, g); } catch(e) { stopVoice(); if (ear) ear.cancel(); throw e; }
    if (!heard) for (var i = 0; i < cells.length; i++) {
      var a = cells[i], d = Math.round(beat * (a._g === 2 ? GURU : 1));
      // a short breath between padas
      if (i > 0 && cells[i - 1].parentNode !== a.parentNode) await sleep(beat * 0.9, g);
      a.querySelector(".fill").style.transitionDuration = d + "ms";
      a.classList.add("on");
      await sleep(d, g);
    }
    try {
      await sleep(Math.max(500, beat * 2), g);            // hold the lit pada a moment
      cells.forEach(function(a){ a.classList.add("out"); });
      await sleep(500, g);
      cells.forEach(function(a){ a.classList.remove("on", "out"); a.querySelector(".fill").style.transitionDuration = "0s"; });
      if (ear) judge(x, await ear.finish(g), expect);
    } catch(e) { if (ear) ear.cancel(); throw e; }
  }

  /* ---------- Check me: in the green sweeps the microphone listens. It says only whether the learner was
     heard through the pada and at about the sweep's pace; it does not judge pronunciation. Nothing is
     recorded or sent anywhere: the sound level is read in the browser and forgotten. ---------- */
  var MIC = {ready: false, stream: null, ctx: null, an: null, buf: null, floor: 0.004};
  function micLevel(){
    MIC.an.getFloatTimeDomainData(MIC.buf);
    var s = 0; for (var i = 0; i < MIC.buf.length; i++) s += MIC.buf[i] * MIC.buf[i];
    return Math.sqrt(s / MIC.buf.length);
  }
  function micThreshold(){ return Math.max(0.012, MIC.floor * 3.5); }
  async function micOn(){
    if (MIC.ready) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false;
    try {
      MIC.stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true, autoGainControl: true}});
      MIC.ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (MIC.ctx.state === "suspended") await MIC.ctx.resume();
      MIC.an = MIC.ctx.createAnalyser(); MIC.an.fftSize = 1024;
      MIC.ctx.createMediaStreamSource(MIC.stream).connect(MIC.an);
      MIC.buf = new Float32Array(MIC.an.fftSize);
      var lv = [];                                          // the room's quiet level, from half a second of listening
      for (var i = 0; i < 20; i++) { lv.push(micLevel()); await new Promise(function(r){ setTimeout(r, 25); }); }
      lv.sort(function(a, b){ return a - b; });
      MIC.floor = Math.max(0.002, lv[10]);
      MIC.ready = true;
      return true;
    } catch(e) { micOff(); return false; }
  }
  function micOff(){
    if (MIC.stream) MIC.stream.getTracks().forEach(function(t){ t.stop(); });
    if (MIC.ctx && MIC.ctx.close) MIC.ctx.close().catch(function(){});
    MIC.ready = false; MIC.stream = MIC.ctx = MIC.an = null;
    $("ph-mic").hidden = true;
  }
  // listens from the start of a green sweep; finish() waits while the learner is still chanting (up to 4 s more)
  function listen(){
    var t0 = Date.now(), frames = [], meter = $("ph-mic"), last = -1;
    meter.hidden = false;
    var iv = setInterval(function(){
      if (!MIC.ready) return;
      var l = micLevel(), on = l > micThreshold(), t = Date.now() - t0;
      if (!on) MIC.floor = MIC.floor * 0.97 + l * 0.03;
      frames.push([t, on]); if (on) last = t;
      meter.style.setProperty("--lv", Math.min(1, l / (micThreshold() * 4)).toFixed(2));
      meter.classList.toggle("on", on);
    }, 25);
    function done(){ clearInterval(iv); meter.classList.remove("on"); meter.style.setProperty("--lv", "0"); }
    return {
      cancel: done,
      finish: async function(g){
        var tail = Date.now() - t0 + 4000;
        while (Date.now() - t0 < tail && last >= 0 && Date.now() - t0 - last < 450) await sleep(50, g);
        done();
        return voicing(frames);
      }
    };
  }
  // frames [ms, voiced?] -> how long the voice sounded, and from its start (a stretch of 60 ms or more,
  // not a click) to its end; measured by the clock, so a slowed timer does not shorten it
  function voicing(frames){
    var onset = -1, offset = -1, runStart = -1, voiced = 0;
    frames.forEach(function(f, i){
      var dt = i ? f[0] - frames[i - 1][0] : 25;
      if (f[1]) {
        voiced += dt;
        if (runStart < 0) runStart = f[0] - dt;
        if (onset < 0 && f[0] - runStart >= 60) onset = runStart;
        offset = f[0];
      } else runStart = -1;
    });
    return {voiced: voiced, span: onset < 0 ? 0 : offset - onset};
  }
  function judge(x, r, expect){
    var el = $("phase-h"), msg, cls;
    if (r.voiced < Math.max(400, expect * 0.25)) {
      if (!x.again) {                                       // not heard: the same green sweep once more
        steps.splice(at + 1, 0, {units: x.units, color: "green", label: x.label, rep: x.rep, of: x.of, again: true});
        msg = "Not heard · once more"; cls = "miss";
      } else { msg = "Not heard"; cls = "miss"; }
    } else if (r.span < expect * 0.6) { msg = "Heard · a little slower"; cls = "near"; }
    else if (r.span > expect * 1.8) { msg = "Heard · keep pace with the sweep"; cls = "near"; }
    else { msg = "Heard ✓"; cls = "ok"; }
    el.textContent = msg; el.className = "ph-h " + cls;
    clearTimeout(judge.t); judge.t = setTimeout(function(){ el.textContent = ""; el.className = "ph-h"; }, 4000);
  }
  function setHear(on){
    if (!on) { if (MIC.ready) micOff(); return; }
    if (MIC.ready || MIC.pending) return;
    MIC.pending = true;
    micOn().then(function(ok){
      MIC.pending = false;
      if (ok && !st.hear) { micOff(); return; }
      if (ok || !st.hear) return;
      st.hear = false; applyView();
      var el = $("phase-h");
      el.textContent = "The microphone could not be used" + (location.protocol === "file:" ? " (open the page from the website)" : "");
      el.className = "ph-h miss";
    });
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
  function stop(){ gen++; busy = false; setPlaying(false); clearFills(); stopVoice(); }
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
    body.classList.toggle("l-mean", !!st.mean);
    if (st.mean) loadWords();
    setHear(!!st.hear);
    $("meaning").hidden = !st.mean;
    $("ask").hidden = !st.ask || PAGE.hasWords === false;
    body.classList.toggle("l-ask", !$("ask").hidden);
    if ($("stage").firstChild) meanFocus();
    if ($("stage").firstChild) { texts(); fit(); }
    document.querySelectorAll("[data-sw]").forEach(function(b){ b.setAttribute("aria-pressed", st[b.dataset.sw] ? "true" : "false"); });
    document.querySelectorAll(".seg").forEach(function(seg){
      seg.querySelectorAll("button").forEach(function(b){ b.setAttribute("aria-pressed", String(st[seg.dataset.opt]) === b.dataset.v ? "true" : "false"); });
    });
  }
  document.querySelectorAll("[data-sw]").forEach(function(b){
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
  SH.forEach(function(s){ var o = document.createElement("option"); o.value = s.n; o.textContent = s.label; pick.appendChild(o); });
  if (PAGE.chapters && PAGE.chapters.length > 1) {         // a text with a page per chapter: the chapter picker
    var chap = $("chap");
    PAGE.chapters.forEach(function(c){ var o = document.createElement("option"); o.value = c.key; o.textContent = c.key; o.dataset.href = c.href; chap.appendChild(o); });
    chap.value = PAGE.chapter; $("ch-pick").hidden = false;
    chap.addEventListener("change", function(){ var o = chap.options[chap.selectedIndex]; stop(); location.href = o.dataset.href; });
  }
  buildMenu();
  $("total").textContent = SH.length;
  pick.addEventListener("change", function(){ go(+pick.value, true); });
  $("prev").addEventListener("click", function(){ go(st.n - 1, true); });
  $("next").addEventListener("click", function(){ go(st.n + 1, true); });
  $("play").addEventListener("click", play);
  $("step").addEventListener("click", stepOnce);
  $("restart").addEventListener("click", function(){ var p = playing; reset(); if (p) { setPlaying(true); loop(); } });
  document.addEventListener("keydown", function(e){
    if (dback.classList.contains("open")) { if (e.key === "Escape") { e.preventDefault(); closeNama(); } return; }
    if (e.key === "Escape" && !$("opts").hidden) { e.preventDefault(); showOpts(false); $("opts-btn").focus(); return; }
    if (e.key === "Escape" && st.ask && !body.classList.contains("l-full")) { e.preventDefault(); st.ask = false; save(); applyView(); $("ask-tg").focus(); return; }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var t = e.target;
    if (t && (t.tagName === "SELECT" || t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
    if (e.key === " " && !(t && t.tagName === "BUTTON")) { e.preventDefault(); play(); }
    else if (e.key === "Enter" && !(t && (t.tagName === "BUTTON" || t.tagName === "A"))) { e.preventDefault(); stepOnce(); }
    else if (e.key === "ArrowRight") { go(st.n + 1, true); }
    else if (e.key === "ArrowLeft") { go(st.n - 1, true); }
    else if (e.key === "r" || e.key === "R") { $("restart").click(); }
    else if (e.key === "f" || e.key === "F") { toggleFull(); }
    else if (e.key === "+" || e.key === "=") { stepSize(1); }
    else if (e.key === "-" || e.key === "_") { stepSize(-1); }
    else if (e.key === "Escape" && body.classList.contains("l-full") && !inFs()) { setFull(false); }
  });
  window.addEventListener("hashchange", function(){
    var n = hashN(location.hash);
    if (n && n !== st.n) go(n, false);
  });

  /* ---------- full screen: the same one screen, the browser's own chrome gone ---------- */
  var fsEl = document.documentElement;
  function inFs(){ return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function setFull(on){
    if (on === body.classList.contains("l-full")) return;
    body.classList.toggle("l-full", on);
    document.querySelectorAll("[data-full]").forEach(function(b){
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.setAttribute("aria-label", on ? "Leave full screen" : "Full screen");
      b.title = on ? "Leave full screen (F or Esc)" : "Full screen (F)";
    });
    setTimeout(fit, 60);
  }
  function toggleFull(){
    var on = !body.classList.contains("l-full");
    if (on) {
      var req = fsEl.requestFullscreen || fsEl.webkitRequestFullscreen;
      if (req) { try { var r = req.call(fsEl); if (r && r.catch) r.catch(function(){}); } catch(e) {} }
      setFull(true);                                      // on phones without the API the page still focuses
    } else {
      if (inFs()) { var ex = document.exitFullscreen || document.webkitExitFullscreen; if (ex) ex.call(document); }
      setFull(false);
    }
  }
  function onFsChange(){ if (!inFs() && body.classList.contains("l-full")) setFull(false); else fit(); }
  document.addEventListener("fullscreenchange", onFsChange);
  document.addEventListener("webkitfullscreenchange", onFsChange);
  document.addEventListener("click", function(e){ if (e.target.closest("[data-full]")) toggleFull(); });

  /* ---------- text size of the shloka: the frame widens with it ---------- */
  function applySize(){
    body.style.setProperty("--lsize", st.size);
    document.querySelectorAll("[data-size]").forEach(function(b){
      var i = SIZES.indexOf(+st.size);
      b.disabled = +b.dataset.size < 0 ? i <= 0 : i >= SIZES.length - 1;
    });
    if ($("size-v")) $("size-v").textContent = Math.round(st.size * 100) + "%";
    if ($("stage").firstChild) { inkFit(); fit(); }
  }
  function stepSize(d){
    var i = Math.max(0, Math.min(SIZES.length - 1, SIZES.indexOf(+st.size) + d));
    if (SIZES[i] === +st.size) return;
    st.size = SIZES[i]; save(); applySize();
  }
  document.addEventListener("click", function(e){ var b = e.target.closest("[data-size]"); if (b) stepSize(+b.dataset.size); });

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
  var tl = document.querySelector(".tb-t");                 // no reader page for the text: the title is not a link
  if (tl && !tl.getAttribute("href")) tl.removeAttribute("href");

  /* ---------- Options: a panel above the dock ---------- */
  function showOpts(on){
    $("opts").hidden = !on; $("opts-btn").setAttribute("aria-expanded", on ? "true" : "false");
    if (on) { var f = $("opts").querySelector(".sw:not([hidden]), button"); if (f) f.focus({preventScroll: true}); }
  }
  $("opts-btn").addEventListener("click", function(e){ e.stopPropagation(); showOpts($("opts").hidden); });
  $("opts-x").addEventListener("click", function(){ showOpts(false); $("opts-btn").focus(); });
  document.addEventListener("click", function(e){ if (!$("opts").hidden && !e.target.closest("#opts, #opts-btn")) showOpts(false); });

  /* ---------- the room for the shloka changes (window, Ask, Meaning): size it again ---------- */
  if (window.ResizeObserver) { var roT; new ResizeObserver(function(){ clearTimeout(roT); roT = setTimeout(fit, 30); }).observe($("app-main")); }

  /* ---------- a phone: swipe the shloka left or right for the next or the previous one ---------- */
  (function(){
    var card = $("stage-card"), x0 = null, y0 = 0;
    card.addEventListener("touchstart", function(e){ if (e.touches.length === 1) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; } else x0 = null; }, {passive: true});
    card.addEventListener("touchend", function(e){
      if (x0 == null) return;
      var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > 1.6 * Math.abs(dy)) go(st.n + (dx < 0 ? 1 : -1), true);
    }, {passive: true});
  })();

  /* ---------- Ask: a nāma (typed or spoken, in any spelling), a shloka number, or an English word of a meaning.
     The answers are the page's own word meanings and Śaṅkara notes, nothing else; the English meaning can be
     read aloud by the browser's voice, the Sanskrit only by the recorded voice. ---------- */
  var IDX = null, VN = {};                                  // VN: Śaṅkara's notes on a verse as a whole, by verse id
  function notesHtml(title, list){
    return list.length ? '<details class="aa-n"><summary>' + title + "</summary>" +
      list.map(function(n){ return "<p>" + esc(n) + "</p>"; }).join("") + "</details>" : "";
  }
  function fold(t){                                         // keśava, Keshav, KESHAVA -> kesav
    t = String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z]/g, "").replace(/w/g, "v").replace(/ee/g, "i").replace(/oo/g, "u").replace(/aa/g, "a")
      .replace(/ri/g, "r").replace(/([bcdgjkpst])h/g, "$1").replace(/(.)\1+/g, "$1");
    return t.replace(/[hm]$/, "").replace(/a$/, "");
  }
  function lev(a, b){
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) d[i] = [i];
    for (j = 0; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  function sim(a, b){ return !a || !b ? 0 : a === b ? 1 : 1 - lev(a, b) / Math.max(a.length, b.length); }
  function devaPlain(t){ return String(t || "").replace(/[-\s]/g, "").replace(/[ःंँ्।॥]+$/, ""); }
  function buildIndex(){
    IDX = [];
    SH.forEach(function(s){ s.ord = s.n; indexVerse(s, WD[s.id] || [], WN[s.id] || []); });
  }
  function indexVerse(s, words, notes){
    (function(){
      var mine = words.map(function(){ return []; }), prev = -1, whole = [];
      notes.forEach(function(nt){                         // "Śaṅkara: hṛṣīkeśaḥ: …" belongs to that nāma; "…, on the same:" to the one before
        if (!/^Śaṅkara/.test(nt)) return;                   // notes on the edition's readings are not for Ask
        var m = /^Śaṅkara(, on the same)?:\s*(?:([^:]{1,60}?):\s*)?/.exec(nt), k = -1, named = false;
        if (m && m[1]) k = prev;
        else if (m && m[2]) {
          var f = fold(m[2]), best = 0.7;
          words.forEach(function(w, i){ var sc = Math.max(sim(f, fold(w.pada.iast)), sim(f, fold(w.lemma && w.lemma.iast))); if (sc > best) { best = sc; k = i; named = true; } });
        }
        if (k >= 0) {                                       // the nāma is the heading already: its name is not repeated
          var body = named ? nt.slice(m[0].length) : nt.replace(/^Śaṅkara(, on the same)?:\s*/, "");
          mine[k].push(body.charAt(0).toUpperCase() + body.slice(1)); prev = k;
        } else {                                            // on the verse as a whole (most Gītā notes); the heading names Śaṅkara
          var w0 = nt.replace(/^Śaṅkara,?:?\s*/, "");
          whole.push(w0.charAt(0).toUpperCase() + w0.slice(1)); prev = -1;
        }
      });
      VN[s.id] = whole;
      words.forEach(function(w, k){
        IDX.push({s: s, k: k, w: w, notes: mine[k],
                  keys: [fold(w.pada.iast), fold(w.lemma && w.lemma.iast)],
                  deva: [devaPlain(w.pada.deva), devaPlain(w.lemma && w.lemma.deva)]});
      });
    })();
  }
  /* the other chapters (a text with a page per chapter): their words, read from the same data files as the
     reader page, so that Ask can find a word or a shloka (4.32) in any chapter and open its page */
  var CHD = {};
  function chapters(){ return (PAGE.chapters || []).filter(function(c){ return String(c.key) !== String(PAGE.chapter); }); }
  function loadChapter(c){
    if (CHD[c.key]) return CHD[c.key];
    var ci = (PAGE.chapters || []).indexOf(c);
    CHD[c.key] = !c.words ? Promise.resolve([]) : fetch(c.words).then(function(r){ if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function(d){
        return d.verses.map(function(v, i){
          var tr = (v.translations || []).filter(function(t){ return t.lang === "en"; })[0];
          var s = {id: v.id, label: String(v.number), ch: c.key, href: c.href, tr: tr ? tr.text : "", ord: 100000 + ci * 1000 + i};
          indexVerse(s, v.words || [], v.notes || []);
          return s;
        });
      });
    CHD[c.key].catch(function(){ delete CHD[c.key]; });
    return CHD[c.key];
  }
  function allChapters(){
    return Promise.all(chapters().map(function(c){ return loadChapter(c).catch(function(){ return []; }); }));
  }
  var STOP = ("what whats does do did mean means meaning meant of the a an is are who whom why how called call name names nama " +
              "naam word words tell me about explain please in which that this for to and or by with shloka sloka verse number say " +
              "pronounce chant hear").split(" ");
  function ask(q){
    q = (q || "").trim();
    var out = $("ask-a");
    if (!q) { out.innerHTML = ""; return; }
    out.innerHTML = '<p class="none">Looking…</p>';
    loadWords().then(function(){
      if (!IDX) buildIndex();
      var cv = PAGE.chapters && PAGE.chapters.length > 1 &&
        (/(\d{1,3})\s*[.:]\s*(\d{1,3})/.exec(q) || /(?:chapter|adhyaya|adhyāya)\s*(\d{1,3})\D+(\d{1,3})/i.exec(q));
      if (cv) {                                             // 4.32: chapter 4, shloka 32
        if (+cv[1] === +PAGE.chapter) return showShloka(SH.filter(function(x){ return x.label === cv[2]; })[0], cv[2]);
        var c = PAGE.chapters.filter(function(x){ return +x.key === +cv[1]; })[0];
        if (!c) { out.innerHTML = '<p class="none">There is no chapter ' + esc(cv[1]) + ".</p>"; return; }
        return loadChapter(c).then(function(list){
          var s = list.filter(function(x){ return x.label === cv[2]; })[0];
          if (!s && !c.words) s = {id: "", label: cv[2], ch: c.key, href: c.href, tr: ""};   // no word data here: the link alone
          showShloka(s, cv[1] + "." + cv[2]);
        });
      }
      if (chapters().some(function(c){ return c.words && !CHD[c.key]; })) out.innerHTML = '<p class="none">Looking in every chapter…</p>';
      return allChapters().then(function(){ find(q); });
    }).catch(function(){ out.innerHTML = failMsg(); });
  }
  function find(q){
    var out = $("ask-a");
    (function(){
      var num = /^\s*(?:(?:shloka|sloka|verse|śloka)\s*)?(\d{1,4})\s*$/i.exec(q) || /(?:shloka|sloka|verse|śloka)\s*(?:no\.?|number)?\s*(\d{1,4})/i.exec(q);
      if (num) {
        var s = SH.filter(function(x){ return x.label === num[1]; })[0];
        return showShloka(s, num[1]);
      }
      var hits = [];
      if (/[ऀ-ॿ]/.test(q)) {                      // typed in Devanāgarī
        var dq = devaPlain(q.replace(/[?।]/g, ""));
        IDX.forEach(function(e){ var sc = Math.max(sim(dq, e.deva[0]), sim(dq, e.deva[1])); if (sc >= 0.7) hits.push([sc, e]); });
      } else {
        var toks = q.toLowerCase().replace(/[‘’'"?.,!]/g, " ").split(/\s+/).filter(function(t){ return t && STOP.indexOf(t) < 0; });
        var cands = toks.slice();                          // a nāma said in two parts: "bhoot krit"
        for (var i = 0; i + 1 < toks.length; i++) cands.push(toks[i] + toks[i + 1]);
        if (toks.length > 2) cands.push(toks.join(""));
        cands = cands.map(fold).filter(function(c){ return c.length >= 2; });
        IDX.forEach(function(e){
          var sc = 0;
          cands.forEach(function(c){ e.keys.forEach(function(k){ sc = Math.max(sc, sim(c, k)); }); });
          if (sc >= 0.72) hits.push([sc, e]);
        });
        var top = hits.reduce(function(m, h){ return Math.max(m, h[0]); }, 0);
        if (top < 0.8) {                                   // no nāma close enough: an English word of the meaning ("protector", "lotus")
          var en = toks.map(function(t){ return t.replace(/[^a-z]/g, ""); }).filter(function(t){ return t.length >= 3; }), mh = [];
          IDX.forEach(function(e){
            var m = (e.w.meaning || "").toLowerCase(), n = 0;
            en.forEach(function(t){ if (new RegExp("\\b" + t).test(m)) n++; });
            if (n) mh.push([n, e]);
          });
          if (mh.length) {
            mh.sort(function(a, b){ return b[0] - a[0] || a[1].s.ord - b[1].s.ord; });
            return showList(mh.map(function(h){ return h[1]; }), q);
          }
        }
      }
      hits.sort(function(a, b){ return b[0] - a[0] || a[1].s.ord - b[1].s.ord; });
      var seen = {}, uniq = [];
      hits.forEach(function(h){ var id = h[1].s.id + ":" + h[1].k; if (!seen[id]) { seen[id] = 1; uniq.push(h[1]); } });
      if (!uniq.length) {
        out.innerHTML = '<p class="none">Nothing found for “' + esc(q) + '”. Try the ' + esc(PAGE.word || "word") +
          ' as it sounds (Keshava, bhootakrit), a shloka number, or an English word of its meaning.</p>';
        return;
      }
      showOne(uniq[0], uniq.slice(1, 6));
    })();
  }
  function nameDeva(w){ return w.lemma && w.lemma.deva || devaPlain(w.pada.deva); }   // the nāma as it is cited: हृषीकेश, not हृषीक-ईशः
  function voiceOf(e){ return AU && AU.shlokas[e.s.id]; }
  function shlokaName(s){ return "Shloka " + (s.ch && PAGE.chapters ? s.ch + "." : "") + s.label; }
  function showOne(e, also){
    var w = e.w, out = $("ask-a"), h = [];
    h.push('<div class="aa"><p class="aa-w" lang="sa">' + esc(nameDeva(w)) + '</p>');
    h.push('<p class="aa-i">' + esc(w.lemma && w.lemma.iast || w.pada.iast) + (w.lemma && w.lemma.iast && w.lemma.iast !== w.pada.iast ? " · " + esc(w.pada.iast) : "") + "</p>");
    h.push('<p class="aa-m">' + esc(w.meaning || "No meaning recorded.") + "</p>");
    h.push(e.notes.length ? notesHtml("Śaṅkara’s explanation", e.notes)
                          : notesHtml("Śaṅkara on this shloka", VN[e.s.id] || []));
    h.push('<p class="aa-at">' + esc(shlokaName(e.s)) + ", " + esc(PAGE.word || "word") + " " + (e.k + 1) + "</p>");
    h.push('<p class="aa-b">' + (e.s.href ? '<button type="button" class="ab" data-a="open">Open ' + esc(shlokaName(e.s)) + "</button>"
      : '<button type="button" class="ab" data-a="show">Show in the shloka</button>') +
      (!e.s.href && voiceOf(e) ? '<button type="button" class="ab" data-a="hear">Hear it chanted</button>' : "") +
      ("speechSynthesis" in window && w.meaning ? '<button type="button" class="ab" data-a="say">Read the meaning aloud</button>' : "") + "</p></div>");
    if (also && also.length) h.push('<p class="aa-also">Also: ' + also.map(function(x, i){
      return '<button type="button" class="ac" data-i="' + i + '"><span lang="sa">' + esc(nameDeva(x.w)) + "</span> · " + esc(shlokaName(x.s)) + "</button>"; }).join(" ") + "</p>");
    out.innerHTML = h.join("");
    out._e = e; out._list = also || [];
  }
  function showList(list, q){
    var out = $("ask-a"), more = list.length > 12;
    list = list.slice(0, 12);
    out.innerHTML = '<p class="aa-at">' + esc((PAGE.word || "word").replace(/^./, function(c){ return c.toUpperCase(); })) + "s whose meaning has “" + esc(q) + "”" + (more ? " (the first 12)" : "") + ":</p>" +
      '<ul class="aa-l">' + list.map(function(x, i){
        return '<li><button type="button" class="ac" data-i="' + i + '"><span lang="sa">' + esc(nameDeva(x.w)) + "</span> " +
          esc(x.w.lemma && x.w.lemma.iast || x.w.pada.iast) + "</button> " + esc(x.w.meaning) + ' <span class="aa-s">' + esc(shlokaName(x.s)) + "</span></li>"; }).join("") + "</ul>";
    out._e = null; out._list = list;
  }
  function showShloka(s, n){
    var out = $("ask-a");
    if (!s) { out.innerHTML = '<p class="none">There is no shloka ' + esc(n) + (String(n).indexOf(".") < 0 ? " on this page (1–" + SH[SH.length - 1].label + ")" : "") + ".</p>"; return; }
    var list = IDX.filter(function(e){ return e.s === s; });
    out.innerHTML = '<p class="aa-at">' + esc(shlokaName(s)) + ' <button type="button" class="ab" data-a="go" ' +
      (s.href ? 'data-href="' + esc(s.href + "#v" + s.label) + '"' : 'data-n="' + s.n + '"') + ">Go to it</button></p>" +
      (s.tr ? '<p class="aa-tr">' + esc(s.tr) + "</p>" : "") +
      notesHtml("Śaṅkara on this shloka", VN[s.id] || []) +
      '<ul class="aa-l">' + list.map(function(x, i){
        return '<li><button type="button" class="ac" data-i="' + i + '"><span lang="sa">' + esc(nameDeva(x.w)) + "</span></button> " + esc(x.w.meaning) + "</li>"; }).join("") + "</ul>";
    out._e = null; out._list = list;
  }
  function flash(k){
    var cells = namaCells(k);
    cells.forEach(function(a){ a.classList.add("flash"); });
    setTimeout(function(){ cells.forEach(function(a){ a.classList.remove("flash"); }); }, 2600);
  }
  function showInShloka(e){
    if (st.n !== e.s.n) go(e.s.n, false);
    $("stage-card").scrollIntoView({block: "nearest", behavior: "smooth"});
    flash(e.k);
  }
  async function hearIt(e){
    if (st.n !== e.s.n) go(e.s.n, false); else stop();
    $("stage-card").scrollIntoView({block: "nearest", behavior: "smooth"});
    var p = cellsByPada.findIndex(function(list){ return list.some(function(c){ return c._a.w === e.k; }); });
    if (p < 0) return;
    flash(e.k);
    var g = gen, was = st.voice; st.voice = true;
    try { await sweep({units: [p], color: "red", label: "", rep: 0, of: 1}, g); } catch(err) { if (err !== "stop") throw err; }
    finally { st.voice = was; }
  }
  function say(t){
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(String(t).replace(/[‘’“”]/g, ""));
      u.lang = "en-IN"; u.rate = 0.95;
      speechSynthesis.speak(u);
    } catch(err) {}
  }
  $("ask-f").addEventListener("submit", function(ev){ ev.preventDefault(); ask($("ask-q").value); });
  $("ask-a").addEventListener("click", function(ev){
    var out = $("ask-a"), b = ev.target.closest("button"); if (!b) return;
    if (b.dataset.i != null) { var x = out._list[+b.dataset.i]; if (x) { showOne(x); $("ask-a").scrollIntoView({block: "nearest"}); } return; }
    var e = out._e;
    if (b.dataset.a === "go" && b.dataset.href) { location.href = b.dataset.href; return; }
    if (e && b.dataset.a === "open") { location.href = e.s.href + "#v" + e.s.label; return; }
    if (b.dataset.a === "go") { go(+b.dataset.n, false); $("stage-card").scrollIntoView({block: "nearest", behavior: "smooth"}); }
    else if (e && b.dataset.a === "show") showInShloka(e);
    else if (e && b.dataset.a === "hear") hearIt(e);
    else if (e && b.dataset.a === "say") say(e.w.meaning);
  });
  (function(){                                              // a spoken question, where the browser can hear one
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition, mic = $("ask-mic");
    if (!SR) return;
    mic.hidden = false;
    var rec = null;
    mic.addEventListener("click", function(){
      if (rec) { rec.stop(); return; }
      rec = new SR(); rec.lang = "en-IN"; rec.interimResults = false; rec.maxAlternatives = 1;
      mic.setAttribute("aria-pressed", "true"); $("ask-q").placeholder = "Listening…";
      rec.onresult = function(ev){ var t = ev.results[0][0].transcript; $("ask-q").value = t; ask(t); };
      rec.onerror = function(ev){ $("ask-a").innerHTML = '<p class="none">' + (ev.error === "not-allowed" ? "The microphone is not allowed for this page." : "Nothing was heard. Please try again, or type the question.") + "</p>"; };
      rec.onend = function(){ rec = null; mic.setAttribute("aria-pressed", "false"); $("ask-q").placeholder = $("ask-q").dataset.ph; };
      try { rec.start(); } catch(err) { rec = null; mic.setAttribute("aria-pressed", "false"); }
    });
  })();
  $("ask-q").dataset.ph = $("ask-q").placeholder;
  if (PAGE.hasWords === false) document.querySelectorAll('[data-sw="ask"]').forEach(function(b){ b.hidden = true; });
  document.addEventListener("click", function(ev){         // Ask switched on: straight to the question box
    var b = ev.target.closest('[data-sw="ask"]');
    if (b && st.ask) setTimeout(function(){ $("ask-q").focus({preventScroll: true}); }, 0);
  });

  if (AU) document.querySelectorAll('[data-sw="voice"]').forEach(function(b){ b.hidden = false; });
  applySize();
  if (PAGE.hasWords === false) document.querySelectorAll('[data-sw="nama"]').forEach(function(b){ b.hidden = true; });
  paintTheme(); applyView(); draw(); applyScript(); steps = plan(); phase(null); progress();

  /* ---------- phones: keep Ask above the on-screen keyboard. The keyboard covers the page without shrinking it
     (iOS, and Android unless the viewport resizes): the page then takes the height left above the keyboard, and
     while a field is being typed in, Ask has all of it (the shloka and the dock come back when the keyboard goes). */
  (function(){
    var vv = window.visualViewport; if (!vv) return;
    var tall = window.innerHeight;
    function typing(){ var a = document.activeElement; return !!a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA"); }
    function onVV(){
      if (!typing()) tall = Math.max(window.innerHeight, vv.height);
      var kb = typing() && tall - vv.height > 120;
      body.classList.toggle("l-kb", kb);
      if (kb) { body.style.height = Math.round(vv.height) + "px"; if (window.scrollY) window.scrollTo(0, 0); }
      else body.style.height = "";
      if (typeof fit === "function") { clearTimeout(onVV.t); onVV.t = setTimeout(fit, 60); }
    }
    vv.addEventListener("resize", onVV);
    vv.addEventListener("scroll", onVV);
    document.addEventListener("focusin", function(){ setTimeout(onVV, 30); setTimeout(onVV, 350); });
    document.addEventListener("focusout", function(){ setTimeout(onVV, 30); setTimeout(onVV, 350); });
    window.addEventListener("orientationchange", function(){ tall = 0; setTimeout(onVV, 400); });
  })();
})();
