/*
 * Nichelle Imports | Bloqueio da assinatura Groomb inserida dinamicamente.
 * Abrange tambem o host gs-* de Shadow DOM fechado do tema 4433.
 * Preserva os demais iframes, modais e creditos nativos da plataforma.
 */
(function () {
  "use strict";
  if (window.__N27_GROOMB_CREDIT_GUARD__?.version === "3.2.0") return;

  // Usa var no escopo externo porque a Loja Integrada reescreve este bundle
  // durante a minificação e pode mover declarações function para fora de blocos.
  var popover = 'div.t[popover="manual"]';
  var logo = 'img[src*="groomb-logo.png" i]';
  var platform = 'img[src*="li-pro.png" i]';
  var legacy = 'a[href*="groomb.com.br" i], ' + logo;
  var group = popover + ':has(' + logo + '):has(' + platform + ')';
  var embedded = 'iframe[srcdoc*="groomb-logo.png" i][srcdoc*="li-pro.png" i]';
  var guard = window.__N27_GROOMB_CREDIT_GUARD__ = { version: "3.2.0", hidden: 0 };
  var roots = new WeakSet(), frames = new WeakSet(), hidden = new WeakSet();
  var css = group + ', ' + embedded + ', [data-n27-groom-hidden="1"]{display:none!important;visibility:hidden!important;pointer-events:none!important}';

  function hide(el) {
    if (!el || el.nodeType !== 1) return;
    if (!hidden.has(el)) {
      hidden.add(el);
      guard.hidden++;
      el.dataset.n27GroomHidden = "1";
      // Watch only confirmed credit elements; no global style observer.
      new MutationObserver(() => hide(el)).observe(el, {
        attributes: true, attributeFilter: ["style", "hidden"]
      });
    }
    try { if (el.matches(":popover-open")) el.hidePopover(); } catch (_) {}
    if (!el.hidden) el.hidden = true;
    for (const [key, value] of [["display", "none"], ["visibility", "hidden"], ["pointer-events", "none"]]) {
      if (el.style.getPropertyValue(key) !== value || el.style.getPropertyPriority(key) !== "important") {
        el.style.setProperty(key, value, "important");
      }
    }
  }

  // O tema 4433 insere o host gs-* no body ou dentro do rodapé nativo.
  // O popover no Shadow DOM fechado entra na camada superior do navegador.
  // Desconectar o host retira o popover dessa camada.
  function inspectClosedHost(el) {
    if (!el.ownerDocument.body?.contains(el) ||
        !/^gs-[a-z0-9]{6}$/.test(el.localName) ||
        el.shadowRoot || el.childNodes.length || el.constructor !== HTMLElement) return;

    if (!hidden.has(el)) {
      hidden.add(el);
      guard.hidden++;
    }
    el.remove();
  }

  function inspectGroup(el, frame) {
    if (!el?.matches(group)) return;
    hide(el);
    // Hide the host iframe only if its body contains just the credit popover.
    if (frame) {
      const body = el.ownerDocument.body;
      const content = body ? Array.from(body.children).filter(n => !n.matches("script,style,link,template")) : [];
      if (content.length === 1 && content[0] === el) hide(frame);
    }
  }

  function inspectFrame(frame) {
    if (frame.matches(embedded)) { hide(frame); return; }
    if (!frames.has(frame)) {
      frames.add(frame);
      frame.addEventListener("load", () => inspectFrame(frame));
    }
    try {
      const doc = frame.contentDocument;
      if (doc?.documentElement) monitor(doc, frame);
    } catch (_) { /* cross-origin frame: do not hide without a positive signature */ }
  }

  function scan(node, frame) {
    if (!node || ![1, 9, 11].includes(node.nodeType)) return;
    if (node.nodeType === 1) {
      inspectClosedHost(node);
      inspectGroup(node.closest(popover), frame);
      if (node.matches(legacy)) hide(node.matches("img") ? node.closest("a") || node : node);
      if (node.matches("iframe")) inspectFrame(node);
      if (node.shadowRoot) monitor(node.shadowRoot, frame);
    }
    node.querySelectorAll(group).forEach(el => inspectGroup(el, frame));
    node.querySelectorAll(legacy).forEach(el => hide(el.matches("img") ? el.closest("a") || el : el));
    node.querySelectorAll("iframe").forEach(inspectFrame);
    node.querySelectorAll("*").forEach(el => {
      inspectClosedHost(el);
      if (el.shadowRoot) monitor(el.shadowRoot, frame);
    });
  }

  function monitor(root, frame) {
    if (roots.has(root)) return;
    roots.add(root);
    const doc = root.nodeType === 9 ? root : root.ownerDocument;
    const target = root.nodeType === 9 ? root.documentElement : root;
    const style = doc.createElement("style");
    style.textContent = css;
    (root.nodeType === 9 ? root.head || target : root).appendChild(style);
    new MutationObserver(changes => {
      for (const change of changes) {
        if (change.type === "attributes") scan(change.target, frame);
        else {
          change.addedNodes.forEach(node => scan(node, frame));
          if (change.target.nodeType === 1) inspectGroup(change.target.closest(popover), frame);
        }
      }
    }).observe(target, {
      subtree: true, childList: true, attributes: true,
      attributeFilter: ["href", "src", "srcdoc", "popover", "class"]
    });
    scan(root, frame);
  }

  function refresh() { monitor(document, null); scan(document, null); return guard.hidden; }
  guard.scan = refresh;
  if (document.documentElement) refresh();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", refresh, { once: true });
  window.addEventListener("load", refresh, { once: true });
  // Bounded follow-up for widgets that attach an open shadow root after load.
  [350, 1200, 3000].forEach(ms => setTimeout(refresh, ms));
})();
