/*
 * DOM drawing for the invite pages (loaded before join.js, which calls render()).
 * Text goes through textContent only; nothing here touches the network.
 */
(function (root) {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const ICON_COPY = ["M8 8h12v12H8z", "M4 16V4h12"];
  const ICON_CHECK = ["M20 6 9 17l-5-5"];
  const CONTACT_SPLIT_AT = 4;

  function el(doc, tag, className, text) {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function icon(doc, paths, className) {
    const svg = doc.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", className);
    paths.forEach(function (d) {
      const path = doc.createElementNS(SVG_NS, "path");
      path.setAttribute("d", d);
      svg.appendChild(path);
    });
    return svg;
  }

  function stagger(node, index) {
    node.classList.add("enter");
    node.style.setProperty("--i", String(index));
    return node;
  }

  function codeBlock(doc, ctx) {
    const wrap = el(doc, "div", "code-wrap");
    wrap.appendChild(el(doc, "p", "label", ctx.strings.codeLabel));
    const spoken = el(doc, "span", "visually-hidden", ctx.invite.code.split("").join(" "));
    const cells = el(doc, "p", ctx.invite.kind === "contact" ? "code code-contact" : "code");
    cells.setAttribute("aria-hidden", "true");
    ctx.invite.code.split("").forEach(function (char, index) {
      const split = ctx.invite.kind === "contact" && index === CONTACT_SPLIT_AT;
      cells.appendChild(el(doc, "span", split ? "cell cell-split" : "cell", char));
    });
    wrap.appendChild(spoken);
    wrap.appendChild(cells);
    return { node: wrap, cells: cells };
  }

  function selectNode(win, node) {
    const selection = win.getSelection && win.getSelection();
    if (!selection) return;
    const range = win.document.createRange();
    range.selectNodeContents(node);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function hintFor(ctx) {
    return ctx.invite.kind === "group" ? ctx.strings.copyHint : ctx.strings.copyHintContact;
  }

  function copyButton(doc, ctx, cells, status) {
    const hint = hintFor(ctx);
    const button = el(doc, "button", "btn-primary");
    button.type = "button";
    const icons = el(doc, "span", "icon-swap");
    icons.appendChild(icon(doc, ICON_COPY, "icon icon-copy"));
    icons.appendChild(icon(doc, ICON_CHECK, "icon icon-check"));
    const label = el(doc, "span", "", ctx.strings.copy);
    button.appendChild(icons);
    button.appendChild(label);
    let resetTimer = null;
    button.addEventListener("click", function () {
      ctx.writeClipboard(ctx.copyPayload).then(
        function () {
          button.classList.add("is-copied");
          label.textContent = ctx.strings.copied;
          status.textContent = ctx.strings.copied + ". " + hint;
          clearTimeout(resetTimer);
          resetTimer = setTimeout(function () {
            button.classList.remove("is-copied");
            label.textContent = ctx.strings.copy;
          }, ctx.copiedResetMs);
        },
        function () {
          cells.removeAttribute("aria-hidden");
          selectNode(ctx.win, cells);
          status.textContent = ctx.strings.copyFailed;
        },
      );
    });
    return button;
  }

  function storeLinks(doc, ctx, status) {
    const list = el(doc, "div", "stores");
    const appStore = el(doc, "a", "btn-store", ctx.strings.appStoreAlt);
    appStore.href = ctx.appStoreUrl;
    const play = el(doc, "a", "btn-store", ctx.strings.playAlt);
    play.href = ctx.playUrl;
    if (ctx.invite.kind === "group" && ctx.copyPayload) {
      // iOS has no install referrer: put the link on the clipboard so the app can offer Paste.
      appStore.addEventListener("click", function (event) {
        event.preventDefault();
        const go = function () {
          ctx.win.location.href = ctx.appStoreUrl;
        };
        ctx.writeClipboard(ctx.copyPayload).then(function () {
          status.textContent = ctx.strings.storeCopied;
          go();
        }, go);
      });
    }
    const ordered = ctx.platform === "android" ? [play, appStore] : [appStore, play];
    ordered.forEach(function (link) {
      list.appendChild(link);
    });
    return list;
  }

  function render(ctx) {
    const doc = ctx.doc;
    const s = ctx.strings;
    const isContact = ctx.invite.kind === "contact";
    const valid = Boolean(ctx.invite.code);
    const app = doc.getElementById("app");
    const title = valid ? (isContact ? s.titleContact : s.title) : s.invalidTitle;
    doc.title = "Premuri · " + title;

    const card = el(doc, "section", "card");
    card.setAttribute("aria-labelledby", "invite-title");
    const heading = stagger(el(doc, "h1", "title", title), 0);
    heading.id = "invite-title";
    card.appendChild(heading);
    card.appendChild(
      stagger(el(doc, "p", "body", valid ? (isContact ? s.bodyContact : s.body) : s.invalidBody), 1),
    );
    const status = el(doc, "p", "status");
    status.setAttribute("role", "status");

    if (valid) {
      const block = codeBlock(doc, ctx);
      card.appendChild(stagger(block.node, 2));
      card.appendChild(stagger(copyButton(doc, ctx, block.cells, status), 3));
      status.textContent = hintFor(ctx);
      card.appendChild(status);
    }
    app.appendChild(stagger(card, 0));
    app.appendChild(stagger(storeLinks(doc, ctx, status), 4));

    if (valid) {
      const open = el(doc, "a", "open-app", s.openApp);
      open.href = "premuri://" + ctx.invite.segment + "/" + ctx.invite.code;
      app.appendChild(stagger(open, 5));
    }
  }

  root.PremuriJoinView = { render: render };
})(window);
