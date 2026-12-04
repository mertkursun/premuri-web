/*
 * Premuri invite pages: https://premuri.app/join/<CODE> (care group, 6 chars) and
 * https://premuri.app/c/<CODE> (emergency contact, 8 chars).
 *
 * - No network calls: the code is never sent to a server, analytics or a third party.
 *   It is only checked for shape here; the app validates it against the server.
 * - Text is set with textContent only (never HTML strings).
 * - Jest can load the pure helpers through module.exports; in the browser it starts itself.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    api.start(root);
  }
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";

  const APP_STORE_URL = "https://apps.apple.com/app/id6836292198";
  const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.premuri.app";
  const ORIGIN = "https://premuri.app";
  const KINDS = {
    join: { kind: "group", length: 6 },
    c: { kind: "contact", length: 8 },
  };
  const MAX_RAW_LENGTH = 32;
  const CLIPBOARD_TIMEOUT_MS = 1000;
  const COPIED_RESET_MS = 2000;

  const STRINGS = {
    tr: {
      title: "Premuri’de bir bakım grubuna davet edildin",
      titleContact: "Acil durum kişisi olarak davet edildin",
      body: "Uygulamayı kur, bu kodla gruba katıl.",
      bodyContact: "Uygulamayı kur, giriş yap ve “Acil durum davetim var” ekranında bu kodu gir.",
      codeLabel: "Davet kodu",
      copy: "Kodu kopyala",
      copied: "Kopyalandı",
      copyHint: "Uygulamada Gruba Katıl’da Yapıştır’a dokun.",
      copyHintContact: "Uygulamada “Acil durum davetim var” ekranında kodu yapıştır.",
      copyFailed: "Kopyalanamadı. Kodu seçtik; uzun basıp kopyalayabilirsin.",
      storeCopied: "Bağlantı kopyalandı. Uygulamayı açınca Yapıştır’a dokun.",
      appStoreAlt: "App Store’dan indirin",
      playAlt: "Google Play’den alın",
      openApp: "Uygulama yüklüyse aç",
      invalidTitle: "Bağlantı eksik ya da hatalı",
      invalidBody:
        "Seni davet eden kişiden bağlantıyı yeniden göndermesini iste. Uygulamayı yine de indirebilirsin.",
    },
    en: {
      title: "You’ve been invited to a care group on Premuri",
      titleContact: "You’ve been invited as an emergency contact",
      body: "Install the app and join the group with this code.",
      bodyContact:
        "Install the app, sign in and enter this code on the “I have an emergency invite” screen.",
      codeLabel: "Invite code",
      copy: "Copy code",
      copied: "Copied",
      copyHint: "In the app, tap Paste on Join Group.",
      copyHintContact: "In the app, paste the code on the “I have an emergency invite” screen.",
      copyFailed: "Couldn’t copy. We selected the code; press and hold to copy it.",
      storeCopied: "Link copied. Open the app and tap Paste.",
      appStoreAlt: "Download on the App Store",
      playAlt: "Get it on Google Play",
      openApp: "Open the app if installed",
      invalidTitle: "This link is incomplete or mistyped",
      invalidBody:
        "Ask the person who invited you to send the link again. You can still download the app.",
    },
  };

  /** "/join/abc-123/" -> { kind: "group", segment: "join", code: "ABC123" }; bad shape -> code null. */
  function parseInvitePath(pathname) {
    const parts = String(pathname || "").split("/").filter(Boolean);
    const config = KINDS[parts[0]] || KINDS.join;
    const segment = KINDS[parts[0]] ? parts[0] : "join";
    const result = { kind: config.kind, segment: segment, code: null };
    if (parts.length !== 2) return result;
    let raw;
    try {
      raw = decodeURIComponent(parts[1]);
    } catch {
      return result; // malformed percent-encoding
    }
    // Check ASCII before upper-casing so Turkish ı/İ never fold into I.
    if (raw.length > MAX_RAW_LENGTH || !/^[A-Za-z0-9\s-]+$/.test(raw)) return result;
    const code = raw.replace(/[\s-]/g, "").toUpperCase();
    if (code.length !== config.length || !/^[A-Z0-9]+$/.test(code)) return result;
    return { kind: config.kind, segment: segment, code: code };
  }

  function pickLanguage(languages) {
    const first = (languages && languages[0]) || "";
    return first.toLowerCase().indexOf("tr") === 0 ? "tr" : "en";
  }

  function detectPlatform(userAgent) {
    const ua = String(userAgent || "");
    if (/android/i.test(ua)) return "android";
    if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && /mobile/i.test(ua))) return "ios";
    return "other";
  }

  function playStoreUrl(invite) {
    if (invite.kind !== "group" || !invite.code) return PLAY_STORE_URL;
    return PLAY_STORE_URL + "&referrer=" + encodeURIComponent("invite_" + invite.code);
  }

  function inviteLink(invite) {
    return ORIGIN + "/" + invite.segment + "/" + invite.code;
  }

  /** What "Copy code" puts on the clipboard: the link for groups, the bare code for contacts. */
  function copyPayload(invite) {
    return invite.kind === "group" ? inviteLink(invite) : invite.code;
  }

  function writeClipboard(win, text) {
    const clipboard = win.navigator.clipboard;
    if (!clipboard || typeof clipboard.writeText !== "function") {
      return Promise.reject(new Error("clipboard unavailable"));
    }
    return clipboard.writeText(text);
  }

  function withTimeout(promise, ms) {
    return new Promise(function (resolve, reject) {
      const timer = setTimeout(function () {
        reject(new Error("timeout"));
      }, ms);
      promise.then(
        function (value) {
          clearTimeout(timer);
          resolve(value);
        },
        function (error) {
          clearTimeout(timer);
          reject(error);
        },
      );
    });
  }

  function start(win) {
    const doc = win.document;
    const invite = parseInvitePath(win.location.pathname);
    const lang = pickLanguage(win.navigator.languages || [win.navigator.language]);
    const view = win.PremuriJoinView;
    doc.documentElement.lang = lang;
    view.render({
      win: win,
      doc: doc,
      invite: invite,
      strings: STRINGS[lang],
      platform: detectPlatform(win.navigator.userAgent),
      appStoreUrl: APP_STORE_URL,
      playUrl: playStoreUrl(invite),
      copyPayload: invite.code ? copyPayload(invite) : null,
      writeClipboard: function (text) {
        return withTimeout(writeClipboard(win, text), CLIPBOARD_TIMEOUT_MS);
      },
      copiedResetMs: COPIED_RESET_MS,
    });
  }

  return {
    parseInvitePath: parseInvitePath,
    pickLanguage: pickLanguage,
    detectPlatform: detectPlatform,
    playStoreUrl: playStoreUrl,
    copyPayload: copyPayload,
    STRINGS: STRINGS,
    start: start,
  };
});
