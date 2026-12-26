/*
 * DOM drawing for the "recommend Premuri" invite page (loaded before referral.js, which calls render()).
 * Text goes through textContent only; nothing here touches the network.
 */
(function (root) {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const ICON_COPY = ["M8 8h12v12H8z", "M4 16V4h12"];
  const ICON_CHECK = ["M20 6 9 17l-5-5"];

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

  /** The code in one selectable line; screen readers get it character by character. */
  function codeBlock(doc, ctx) {
    const wrap = el(doc, "div", "code-wrap");
    wrap.appendChild(el(doc, "p", "label", ctx.strings.codeLabel));
    const spoken = ctx.displayCode.replace(/-/g, "").split("").join(" ");
    wrap.appendChild(el(doc, "span", "visually-hidden", spoken));
    const plate = el(doc, "p", "code-plate", ctx.displayCode);
    plate.setAttribute("aria-hidden", "true");
    plate.translate = false;
    wrap.appendChild(plate);
    return { node: wrap, plate: plate };
  }

  function selectNode(doc, node) {
    const selection = doc.getSelection();
    if (!selection) return;
    const range = doc.createRange();
    range.selectNodeContents(node);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function copyButton(doc, ctx, plate, status) {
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
      ctx.writeClipboard(ctx.displayCode).then(
        function () {
          button.classList.add("is-copied");
          label.textContent = ctx.strings.copied;
          status.textContent = ctx.strings.copyDone;
          clearTimeout(resetTimer);
          resetTimer = setTimeout(function () {
            button.classList.remove("is-copied");
            label.textContent = ctx.strings.copy;
          }, ctx.copiedResetMs);
        },
        function () {
          plate.removeAttribute("aria-hidden");
          selectNode(doc, plate);
          status.textContent = ctx.strings.copyFailed;
        },
      );
    });
    return button;
  }

  /** The store address never carries the code, so a plain click copies it before leaving. */
  function storeLink(doc, ctx, status, text, url) {
    const link = el(doc, "a", "btn-store", text);
    link.href = url;
    if (!ctx.displayCode) return link;
    link.addEventListener("click", function (event) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const go = function () {
        ctx.navigate(url);
      };
      ctx.writeClipboard(ctx.displayCode).then(function () {
        status.textContent = ctx.strings.copyDone;
        go();
      }, go);
    });
    return link;
  }

  function storeLinks(doc, ctx, status) {
    const list = el(doc, "div", "stores");
    const appStore = storeLink(doc, ctx, status, ctx.strings.appStore, ctx.appStoreUrl);
    const play = storeLink(doc, ctx, status, ctx.strings.play, ctx.playUrl);
    const ordered = ctx.platform === "android" ? [play, appStore] : [appStore, play];
    ordered.forEach(function (link) {
      list.appendChild(link);
    });
    return list;
  }

  function stepsCard(doc, ctx) {
    const card = el(doc, "section", "card");
    card.setAttribute("aria-labelledby", "steps-title");
    const heading = el(doc, "h2", "steps-title", ctx.strings.stepsTitle);
    heading.id = "steps-title";
    card.appendChild(heading);
    const list = el(doc, "ol", "steps");
    list.setAttribute("role", "list"); // Safari drops list semantics with list-style: none
    ctx.steps.forEach(function (step) {
      list.appendChild(el(doc, "li", "", step));
    });
    card.appendChild(list);
    if (ctx.note) card.appendChild(el(doc, "p", "note", ctx.note));
    card.appendChild(el(doc, "p", "fine", ctx.strings.fine));
    return card;
  }

  function render(ctx) {
    const doc = ctx.doc;
    const s = ctx.strings;
    const valid = Boolean(ctx.displayCode);
    const app = doc.getElementById("app");
    const title = valid ? s.title : s.invalidTitle;
    doc.title = "Premuri · " + title;

    const card = el(doc, "section", "card");
    card.setAttribute("aria-labelledby", "invite-title");
    const heading = stagger(el(doc, "h1", "title", title), 0);
    heading.id = "invite-title";
    card.appendChild(heading);
    card.appendChild(stagger(el(doc, "p", "body", valid ? s.body : s.invalidBody), 1));
    const status = el(doc, "p", "status");
    status.setAttribute("role", "status");

    if (valid) {
      const block = codeBlock(doc, ctx);
      card.appendChild(stagger(block.node, 2));
      card.appendChild(stagger(copyButton(doc, ctx, block.plate, status), 3));
      card.appendChild(status);
    }
    app.appendChild(stagger(card, 0));
    app.appendChild(stagger(storeLinks(doc, ctx, status), 4));

    if (valid) {
      const open = el(doc, "a", "open-app", s.openApp);
      open.href = ctx.appLink;
      app.appendChild(stagger(open, 5));
      app.appendChild(stagger(stepsCard(doc, ctx), 6));
    }
  }

  root.PremuriReferralView = { render: render };
})(window);
