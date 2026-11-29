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

  var st = {n: 1, drill: "full", reps: "3", speed: "mid", nums: true, nama: false, voice: true, size: 1, script: "sa", iast: false, lg: false, mean: false, auto: false};
  try { var saved = JSON.parse(localStorage.getItem(KEY) || "{}"); for (var k in saved) if (k in st) st[k] = saved[k]; } catch(e) {}
  var POSKEY = "vs-learner-pos-" + (PAGE.page || PAGE.text);
  try { var pos = parseInt(localStorage.getItem(POSKEY), 10); if (pos >= 1 && pos <= SH.length) st.n = pos; else if (PAGE.chapters) st.n = 1; } catch(e) {}
  var fromHash = parseInt((location.hash || "").slice(1), 10);
  if (fromHash >= 1 && fromHash <= SH.length) st.n = fromHash;
  if (!(st.n >= 1 && st.n <= SH.length)) st.n = 1;
  function save(){ try { localStorage.setItem(KEY, JSON.stringify(st)); localStorage.setItem(POSKEY, String(st.n)); } catch(e) {} }
  if (!SC[st.script]) st.script = "sa";
  var SIZES = [.8, .9, 1, 1.15, 1.3, 1.5, 1.75, 2];
  if (SIZES.indexOf(+st.size) < 0) st.size = 1;
  (function(){
    var slot = document.getElementById("tb-slot");
    if (slot) document.querySelectorAll(".bar .sw, .bar .theme-btn").forEach(function(b){ slot.appendChild(b.cloneNode(true)); });
  })();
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
      end.className = "end";
      end._last = last; end._li = li; end._perline = !!s.perline;
      row.appendChild(end);
      stage.appendChild(row);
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
    $("m-n").textContent = m.n ? m.n + " pādas of " + m.len + " aksharas" +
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
    Array.prototype.forEach.call($("pick").options, function(o){ o.textContent = deva(SH[+o.value - 1].label); });
    Array.prototype.forEach.call($("chap").options, function(o){ o.textContent = deva(o.value); });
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
  function widthFit(stage, MAXFS, full){
    stage.style.setProperty("--akfs", MAXFS + "px");
    var avail = stage.clientWidth, need = 0;
    stage.querySelectorAll(".line").forEach(function(r){
      var cs = getComputedStyle(r), kids = Array.prototype.slice.call(r.children);
      if (cs.flexDirection === "column") kids.forEach(function(p){ need = Math.max(need, p.getBoundingClientRect().width); });
      else need = Math.max(need, kids.reduce(function(w, p){ return w + p.getBoundingClientRect().width; }, 0)
                                 + (parseFloat(cs.columnGap) || 0) * (kids.length - 1));
    });
    if (full) avail -= Math.min(60, avail * .05);
    var fs = need > avail ? Math.max(MINFS, Math.floor(MAXFS * (avail - 4) / need * 10) / 10) : MAXFS;
    stage.style.setProperty("--akfs", fs + "px");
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
  function fit(){
    var stage = $("stage"), full = body.classList.contains("l-full"), size = +st.size || 1;
    body.classList.remove("l-stack");
    if (!full) {
      var fs = widthFit(stage, BASEFS * size, false);
      if (size > 1) stackIfLarger(stage, BASEFS * size, false, fs);
      return;
    }
    // full screen: first the size that fills one screen, then the reader's text size applied to that
    body.style.setProperty("--tbh", (document.getElementById("topbar").offsetHeight + 1) + "px");
    var fsFit = widthFit(stage, Math.max(BASEFS, Math.min(96, window.innerHeight / 7.5)), true);
    for (var k = 0; k < 8 && fsFit > MINFS; k++) {          // labels and gaps do not scale evenly: shrink until it fits
      var over = document.documentElement.scrollHeight - window.innerHeight;
      if (over <= 0) break;
      var h = stage.getBoundingClientRect().height;
      fsFit = Math.max(MINFS, Math.floor(fsFit * Math.min(.97, Math.max(.5, (h - over - 8) / h)) * 10) / 10);
      stage.style.setProperty("--akfs", fsFit + "px");
    }
    if (size === 1) return;
    var target = Math.max(MINFS, Math.round(fsFit * size * 10) / 10);
    if (size < 1) { stage.style.setProperty("--akfs", target + "px"); return; }
    stackIfLarger(stage, target, true, widthFit(stage, target, true));   // larger than one screen: the page scrolls
  }

  var fitT;
  window.addEventListener("resize", function(){ clearTimeout(fitT); fitT = setTimeout(fit, 80); });
  function relayout(){ inkFit(); fit(); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", relayout);


  /* ---------- Meaning mode: click a nāma for its meaning and the dictionary (as on the reader page) ---------- */
  var WD = null, wdP = null, LEX = {}, LEXF = {}, lexChunks = {};
  function loadWords(){
    if (wdP) return wdP;
    if (PAGE.wordData) {                                    // a page made by the Learner Page Generator carries its words
      WD = PAGE.wordData; LEXF = PAGE.lexFiles || {};
      return (wdP = Promise.resolve());
    }
    wdP = fetch(PAGE.words).then(function(r){ if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function(d){ WD = {}; d.verses.forEach(function(v){ WD[v.id] = v.words; }); LEXF = d.lex_files || {}; });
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
    $("phase-c").textContent = x.color === "green" && x.of > 1 ? "(" + x.rep + " of " + x.of + ")" : "";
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
    var heard = false;
    try { heard = await voiced(x, cells, g); } catch(e) { stopVoice(); throw e; }
    if (!heard) for (var i = 0; i < cells.length; i++) {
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
    if ($("stage").firstChild) meanFocus();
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
  SH.forEach(function(s){ var o = document.createElement("option"); o.value = s.n; o.textContent = deva(s.label); pick.appendChild(o); });
  if (PAGE.chapters && PAGE.chapters.length > 1) {         // a text with a page per chapter: the chapter picker
    var chap = $("chap");
    PAGE.chapters.forEach(function(c){ var o = document.createElement("option"); o.value = c.key; o.textContent = deva(c.key); o.dataset.href = c.href; chap.appendChild(o); });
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
    var n = parseInt(location.hash.slice(1), 10);
    if (n && n !== st.n) go(n, false);
  });

  /* ---------- full screen: only the shloka, the picker and the buttons ---------- */
  var fsEl = document.documentElement;
  function inFs(){ return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function setFull(on){
    if (on === body.classList.contains("l-full")) return;
    body.classList.toggle("l-full", on);
    document.querySelectorAll("[data-full]").forEach(function(b){
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.setAttribute("aria-label", on ? "Leave full screen" : "Full screen");
      b.title = on ? "Leave full screen (F or Esc)" : "Full screen: only the shloka (F)";
    });
    merge();
    if (on) { window.scrollTo(0, 0); setTimeout(fit, 60); }
    else {                                                // back to the shloka, not the top of the page
      fit();
      $("stage").closest(".stage-card").scrollIntoView({block: "center"});
    }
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
  var tb = $("topbar");
  var bar = document.querySelector(".bar"), slotEl = document.getElementById("tb-slot");
  function merge(){
    var on = body.classList.contains("l-full") || (bar && bar.getBoundingClientRect().bottom < tb.offsetHeight);
    tb.classList.toggle("merged", on);
    if (slotEl) { if (on) slotEl.removeAttribute("inert"); else slotEl.setAttribute("inert", ""); }
  }
  window.addEventListener("scroll", function(){ tb.classList.toggle("scrolled", window.scrollY > 4); merge(); }, {passive: true});
  window.addEventListener("resize", merge);

  if (AU) document.querySelectorAll('[data-sw="voice"]').forEach(function(b){ b.hidden = false; });
  applySize();
  if (PAGE.hasWords === false) document.querySelectorAll('[data-sw="nama"]').forEach(function(b){ b.hidden = true; });
  paintTheme(); applyView(); draw(); applyScript(); steps = plan(); phase(null); progress();
})();
