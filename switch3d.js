/* =========================================================
   Flazio Switch3D — selettore strumenti in coverflow 3D
   Componente UI standalone condiviso dalla suite.
   Modificando questo file (o switch3d.css) cambia lo switcher di TUTTI
   i progetti che lo caricano da qui.

   Confezionato in UMD: funziona ovunque senza build.
     • <script src="…/switch3d.js">   → window.FlazioSwitch3D
     • import / require (Next, Vite, webpack, CRA…)
     • per React c'è il wrapper in ./react/Switch3D.jsx

   API:
     FlazioSwitch3D.init({ tools, … }) → riceve i dati dall'applicazione host.
   Il componente non conosce Hub, SSO, cataloghi o URL di ambiente.
   Ritorna { open, close, destroy }.
   ========================================================= */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else if (typeof define === "function" && define.amd) define(factory);
  else root.FlazioSwitch3D = factory();
}(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* --- geometria: cambiare qui cambia la resa 3D ovunque --- */
  var GAP = 380;          // distacco in profondità tra le card
  var BROWSE_ROT = -52;   // imbardata del deck (il taglio del coverflow)
  var DOLLY = 300;        // arretramento camera a scena chiusa
  var FACE_FRONT = 0.62;  // quanto la card a fuoco si gira verso la camera
  var FOCUS_SCALE = 0.18; // quanto cresce la card a fuoco
  var HOLD_MS = 220;

  /* --- accenti per card (palette semantica Flazio) --- */
  var ACCENTS = [
    { accent: "#0071f1", tint: "#eaf3fe" },
    { accent: "#00b994", tint: "#e4f8f3" },
    { accent: "#f10071", tint: "#fde7f1" },
    { accent: "#d9a200", tint: "#fbf3dd" },
    { accent: "#495b73", tint: "#eef0f3" }
  ];

  /* --- icone di default per slug: così i progetti non devono passarle --- */
  var S = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">';
  var ICONS = {
    "ads-control": S + '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>',
    "mail-broadcast": S + '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>',
    "user-journey": S + '<line x1="6" x2="6" y1="3" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/></svg>',
    "blog-publisher": S + '<path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8"/><path d="M15 18h-5"/><path d="M10 6h8v4h-8V6Z"/></svg>',
    _lock: S + '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/></svg>',
    _fallback: S + '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>'
  };

  function approach(dt, k) { return 1 - Math.pow(k, dt); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function el(tag, className) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    return node;
  }
  function isEditable(target) {
    return !!(target && target.closest &&
      target.closest("input, textarea, select, [contenteditable='true']"));
  }

  /* Carica il CSS del componente se il progetto non l'ha già incluso.
     Così in un progetto con bundler basta importare il JS. */
  function ensureStyles(href) {
    if (!href || document.querySelector('link[data-fsw3d]')) return;
    if (document.querySelector('style[data-fsw3d], link[href*="switch3d.css"]')) return;
    var link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.setAttribute("data-fsw3d", "");
    document.head.appendChild(link);
  }

  /* Il CSS può arrivare dopo il JS (link iniettato, bundler, rete lenta):
     finché non è applicato l'overlay resterebbe visibile e non stilato —
     card giganti per un istante. Aspettiamo che le nostre regole siano
     attive prima di mostrarlo. `position: fixed` su .fsw3d è il segnale:
     un div non stilato è `static`. Timeout di sicurezza per non restare
     nascosti se il CSS non arriva mai. */
  function whenStyled(node, done) {
    var start = Date.now();
    (function check() {
      var styled = window.getComputedStyle(node).position === "fixed";
      if (styled || Date.now() - start > 3000) { done(); return; }
      requestAnimationFrame(check);
    }());
  }

  function init(options) {
    var opts = options || {};
    var tools = (opts.tools || []).slice();
    if (!tools.length || typeof document === "undefined") return null;
    ensureStyles(opts.cssUrl);

    var holdKey = opts.holdKey || "Alt";
    var accents = opts.accents || ACCENTS;
    var icons = opts.icons || {};
    var total = tools.length;
    var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var isMac = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);
    var keyLabel = holdKey === "Alt" && isMac ? "⌥" : holdKey;

    var active = false, pos = 0, vel = 0, spread = 0, focus = 0;
    var tilt = { x: 0, y: 0, tx: 0, ty: 0 };
    var raf = 0, held = false, holdTimer = null, lastT = 0;

    // Posizione di partenza: lo strumento in uso in questo progetto.
    var startIndex = tools.findIndex(function (t) { return t.current; });
    if (startIndex < 0) startIndex = 0;
    pos = focus = startIndex;

    /* ---------- DOM ---------- */
    var root = el("div", "fsw3d");
    root.setAttribute("aria-hidden", "true");
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Cambia strumento");

    var backdrop = el("button", "fsw3d-backdrop");
    backdrop.type = "button";
    backdrop.setAttribute("aria-label", "Chiudi selettore strumenti");
    backdrop.addEventListener("click", function () { close(); });

    var stage = el("div", "fsw3d-stage");
    var deck = el("div", "fsw3d-deck");
    stage.appendChild(deck);

    var cards = tools.map(function (tool, index) {
      var palette = accents[index % accents.length];
      var card = el("button", "fsw3d-card" + (tool.locked ? " is-locked" : ""));
      card.type = "button";
      card.style.setProperty("--tool-accent", palette.accent);
      card.style.setProperty("--tool-tint", palette.tint);
      card.setAttribute("aria-label", tool.name + (tool.locked
        ? ", accesso non abilitato"
        : tool.current ? ", strumento corrente" : ", apri strumento"));
      if (tool.locked) card.setAttribute("aria-disabled", "true");

      var slab = el("span", "fsw3d-slab");
      var thumb = el("span", "fsw3d-thumb");
      var glyph = el("span", "fsw3d-glyph");
      var art = tool.svg || icons[tool.slug] || ICONS[tool.slug] ||
        (tool.icon ? '<i class="' + tool.icon + '"></i>' : ICONS._fallback);
      glyph.innerHTML = art;
      var idx = el("span", "fsw3d-index");
      idx.textContent = String(index + 1).padStart(2, "0");
      thumb.appendChild(glyph);
      thumb.appendChild(idx);
      if (tool.locked) {
        var lock = el("span", "fsw3d-lock");
        lock.innerHTML = ICONS._lock;
        thumb.appendChild(lock);
      } else if (tool.current) {
        var live = el("span", "fsw3d-live");
        live.textContent = "In uso";
        thumb.appendChild(live);
      }

      var body = el("span", "fsw3d-body");
      var tag = el("span", "fsw3d-tag");
      tag.textContent = tool.tagline || "Flazio Suite";
      var title = el("strong", "fsw3d-title");
      title.textContent = tool.name;
      var desc = el("span", "fsw3d-desc");
      desc.textContent = tool.description || tool.tagline || "";
      var foot = el("span", "fsw3d-foot");
      var action = el("span", tool.locked ? "fsw3d-denied"
        : tool.current ? "fsw3d-here" : "fsw3d-open");
      if (tool.locked) {
        action.innerHTML = ICONS._lock;
        action.appendChild(document.createTextNode("Accesso non abilitato"));
      } else {
        action.textContent = tool.current ? "Sei qui" : "Apri strumento ↗";
      }
      foot.appendChild(action);
      body.appendChild(tag); body.appendChild(title); body.appendChild(desc); body.appendChild(foot);

      slab.appendChild(thumb); slab.appendChild(body);
      card.appendChild(el("span", "fsw3d-edge is-left"));
      card.appendChild(el("span", "fsw3d-edge is-right"));
      card.appendChild(slab);
      card.addEventListener("click", function () { select(index); });
      deck.appendChild(card);
      return { el: card, slab: slab };
    });

    var caption = el("div", "fsw3d-caption");
    var capName = document.createElement("strong");
    var capTag = document.createElement("small");
    caption.appendChild(capName); caption.appendChild(capTag);

    var readout = el("div", "fsw3d-readout");
    var readNum = document.createElement("span");
    var readSep = el("span", "fsw3d-readout-sep");
    readSep.textContent = "/";
    var readTot = document.createElement("span");
    readTot.textContent = String(total).padStart(2, "0");
    readout.appendChild(readNum); readout.appendChild(readSep); readout.appendChild(readTot);

    var hint = el("div", "fsw3d-hint");
    var kbd = document.createElement("kbd");
    kbd.textContent = keyLabel;
    hint.appendChild(kbd);
    hint.appendChild(document.createTextNode(
      " + rotellina per navigare · Invio per aprire · Rilascia " + keyLabel + " per aprire lo strumento"
    ));

    root.appendChild(backdrop); root.appendChild(stage);
    root.appendChild(caption); root.appendChild(readout); root.appendChild(hint);

    // Nascosto finché il CSS non è applicato: evita il lampo di card
    // giganti non stilate al primo caricamento della pagina.
    root.style.display = "none";
    document.body.appendChild(root);
    whenStyled(root, function () {
      root.style.display = "";
      paint();
    });

    /* ---------- rendering ---------- */
    function paint() {
      var focusIdx = Math.round(pos);
      for (var i = 0; i < cards.length; i += 1) {
        var d = i - pos;
        var ad = Math.abs(d);
        var z = -d * GAP * spread;
        var scale = 1 - d * 0.05;
        var op = d >= 0 ? 1 - d * 0.16 : 1 + d * 0.55;
        op = clamp(op, 0, 1);
        var focused = i === focusIdx;
        if (!focused) op *= 0.12 + 0.88 * spread;
        if (spread < 0.02 && focused) op = 1;

        var nearness = clamp(1 - ad, 0, 1);
        var yaw = -BROWSE_ROT * spread * FACE_FRONT * nearness;
        var grow = 1 + FOCUS_SCALE * nearness;

        var node = cards[i].el;
        node.style.transform = "translate(-50%,-50%) translateZ(" + z.toFixed(1) +
          "px) rotateY(" + yaw.toFixed(2) + "deg) scale(" + (scale * grow).toFixed(3) + ")";
        node.style.opacity = op.toFixed(3);
        node.style.zIndex = String(Math.round(1000 - ad * 10));
        node.style.pointerEvents = active && op > 0.06 ? "auto" : "none";
        node.classList.toggle("is-focus", focused);

        var blur = Math.min(ad * 2.2 * spread, 14);
        cards[i].slab.style.filter = blur > 0.05 ? "blur(" + blur.toFixed(2) + "px)" : "none";
      }

      deck.style.transform = "translateZ(" + (-(1 - spread) * DOLLY).toFixed(1) + "px) rotateX(" +
        tilt.x.toFixed(2) + "deg) rotateY(" + (BROWSE_ROT * spread + tilt.y).toFixed(2) + "deg)";

      var current = clamp(focusIdx, 0, total - 1);
      readNum.textContent = String(current + 1).padStart(2, "0");
      capName.textContent = tools[current].name;
      capTag.textContent = tools[current].tagline || "Flazio Suite";
    }

    function frame(t) {
      var dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0.016;
      lastT = t;
      spread += ((active ? 1 : 0) - spread) * approach(dt, 0.0009);

      if (active && vel !== 0) {
        pos += vel * dt * 60;
        vel *= Math.pow(0.04, dt);
        if (Math.abs(vel) < 0.0004) vel = 0;
        focus = clamp(Math.round(pos), 0, total - 1);
      } else {
        pos += (focus - pos) * approach(dt, 0.0012);
      }
      if (pos < 0) { pos += (0 - pos) * approach(dt, 0.002); vel *= 0.6; }
      if (pos > total - 1) { pos += (total - 1 - pos) * approach(dt, 0.002); vel *= 0.6; }

      tilt.x += (tilt.tx - tilt.x) * approach(dt, 0.02);
      tilt.y += (tilt.ty - tilt.y) * approach(dt, 0.02);

      paint();
      if (!active && spread < 0.002 && vel === 0 && Math.abs(focus - pos) < 0.002) { raf = 0; return; }
      raf = requestAnimationFrame(frame);
    }
    function loop() { if (!raf) { lastT = 0; raf = requestAnimationFrame(frame); } }

    /* ---------- apertura / chiusura ---------- */
    function open() {
      if (active || window.matchMedia("(max-width: 767.98px)").matches) return;
      // Si riparte sempre dallo strumento in uso, non da dove si era rimasti
      // l'ultima volta. A scena chiusa (spread 0) le card sono impilate,
      // quindi il salto non si vede: il deck sboccia già sulla card giusta.
      vel = 0;
      pos = focus = startIndex;
      active = true;
      root.classList.add("is-active");
      root.setAttribute("aria-hidden", "false");
      paint();
      loop();
    }
    function close() {
      clearHold();
      active = false; vel = 0;
      root.classList.remove("is-active");
      root.setAttribute("aria-hidden", "true");
      loop();
    }
    function openTool(index) {
      var tool = tools[clamp(index, 0, total - 1)];
      if (!tool || tool.locked) return;   // bloccato: resta aperto, non naviga
      if (tool.current) { close(); return; }
      if (typeof opts.onOpen === "function") { close(); opts.onOpen(tool); return; }
      window.location.assign(tool.url);
    }
    function select(index) {
      if (index !== focus) { vel = 0; focus = index; loop(); return; }
      openTool(index);
    }
    function move(step) { vel = 0; focus = clamp(focus + step, 0, total - 1); loop(); }
    function clearHold() { if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; } }

    /* ---------- input ---------- */
    function onKeyDown(event) {
      if (event.key === holdKey) {
        if (event.repeat || isEditable(event.target) || isEditable(document.activeElement)) return;
        event.preventDefault(); // su Windows/Linux Alt sposta il fuoco sui menu
        held = true;
        clearHold();
        holdTimer = setTimeout(open, HOLD_MS);
        return;
      }
      if (held && !active) clearHold();
      if (!active) return;
      if (event.key === "Escape") { event.preventDefault(); close(); }
      else if (event.key === "ArrowRight" || event.key === "ArrowDown") { event.preventDefault(); move(1); }
      else if (event.key === "ArrowLeft" || event.key === "ArrowUp") { event.preventDefault(); move(-1); }
      else if (event.key === "Enter") { event.preventDefault(); openTool(focus); }
    }
    function onKeyUp(event) {
      if (event.key !== holdKey) return;
      held = false;
      if (active) { openTool(focus); return; }
      close();
    }
    function onWheel(event) {
      var modifier = holdKey === "Alt" ? event.altKey
        : holdKey === "Control" ? event.ctrlKey
          : holdKey === "Shift" ? event.shiftKey : false;
      if (!held && !modifier) return;
      held = true;
      event.preventDefault();
      if (!active) { clearHold(); open(); }
      var raw = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
      vel = clamp(vel + raw * 0.0011, -0.9, 0.9);
      loop();
    }
    function onPointerMove(event) {
      if (reduceMotion || !active) return;
      tilt.ty = (event.clientX / window.innerWidth - 0.5) * 7;
      tilt.tx = -(event.clientY / window.innerHeight - 0.5) * 5;
    }
    function onBlur() { held = false; close(); }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("blur", onBlur);
    window.addEventListener("pointermove", onPointerMove);

    paint();

    return {
      open: open,
      close: close,
      destroy: function () {
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("keyup", onKeyUp);
        window.removeEventListener("wheel", onWheel);
        window.removeEventListener("blur", onBlur);
        window.removeEventListener("pointermove", onPointerMove);
        if (raf) cancelAnimationFrame(raf);
        if (root.parentNode) root.parentNode.removeChild(root);
      }
    };
  }

  return { init: init, icons: ICONS, accents: ACCENTS };
}));
