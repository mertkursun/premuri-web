/*
 * "Recommend Premuri" invite page: https://premuri.app/i/PRMXXXXXXXX.
 * Separate from join.js so /join and /c stay exactly as they are.
 *
 * - No network calls: the code is never sent to a server, analytics, a store or a third party.
 *   Only its shape is checked here; the app validates it once the account exists.
 * - Text is set with textContent only (never HTML strings).
 * - Tests load the pure helpers through module.exports; in the browser it starts itself.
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
  const APP_LINK = "premuri://i/";
  const PATH_SEGMENT = "i";
  /* Same rule as the app (lib/referral/code.ts): PRM + 8 characters, no I, O, 0 or 1. */
  const CODE = /^PRM[A-HJ-NP-Z2-9]{8}$/;
  /* ASCII before upper-casing, so Turkish ı/İ never fold into I. */
  const RAW_CODE = /^[A-Za-z0-9\s\u2010-\u2015-]+$/;
  const SEPARATORS = /[\s\u2010-\u2015-]/g;
  const MAX_RAW_LENGTH = 32;
  const CLIPBOARD_TIMEOUT_MS = 1000;
  const COPIED_RESET_MS = 2000;

  const STRINGS = {
    tr: {
      title: "Premuri’ye davet edildin",
      body: "Uygulamayı indir, hesabını açarken bu kodu gir.",
      codeLabel: "Davet kodu",
      copy: "Kodu kopyala",
      copied: "Kopyalandı",
      copyDone: "Kod kopyalandı. Hesabını açarken davet kodu kutusuna yapıştır.",
      copyFailed: "Kopyalanamadı. Kodu seçtik; uzun basıp kopyalayabilirsin.",
      appStore: "App Store’dan indirin",
      play: "Google Play’den alın",
      openApp: "Uygulama yüklüyse aç",
      stepsTitle: "Nasıl çalışır?",
      stepInstall: "Premuri’yi indir.",
      stepCode: "Hesabını açarken davet kodunu gir.",
      stepGift:
        "İlk ilacını ya da ölçümünü ekleyince veya ilk grubunu kurunca bir aylık hediyen hazır olur.",
      stepStart: "İlk ilacını ya da ölçümünü ekle veya ilk grubunu kur.",
      noteAndroid:
        "Hediyeler şimdilik yalnız iPhone’da alınabiliyor. Android’de de kodunu gir; kazandığın hediye hesabında bekler.",
      noteOther:
        "Hediye şimdilik yalnız iPhone’da alınabiliyor. Android’de girilen kodun hediyesi hesapta bekler.",
      fine: "Kod 30 gün geçerlidir, bir kez ve yalnız yeni hesapta kullanılır. Kayıtta girmediysen 7 gün içinde Profil’deki “Premuri’yi öner” ekranından ekleyebilirsin.",
      invalidTitle: "Bağlantı eksik ya da hatalı",
      invalidBody:
        "Seni davet eden kişiden bağlantıyı yeniden göndermesini iste. Uygulamayı yine de indirebilirsin.",
    },
    en: {
      title: "You’ve been invited to Premuri",
      body: "Download the app and enter this code while creating your account.",
      codeLabel: "Invite code",
      copy: "Copy code",
      copied: "Copied",
      copyDone: "Code copied. Paste it into the invite code box while creating your account.",
      copyFailed: "Couldn’t copy. We selected the code; press and hold to copy it.",
      appStore: "Download on the App Store",
      play: "Get it on Google Play",
      openApp: "Open the app if installed",
      stepsTitle: "How it works",
      stepInstall: "Download Premuri.",
      stepCode: "Enter the invite code while creating your account.",
      stepGift:
        "Your one-month gift is ready once you add a first medication or measurement, or create a first group.",
      stepStart: "Add a first medication or measurement, or create a first group.",
      noteAndroid:
        "For now, gifts can only be claimed on iPhone. Enter your code on Android too; any gift you earn will wait in your account.",
      noteOther:
        "For now, the gift can only be claimed on iPhone. If the code is entered on Android, the gift waits in the account.",
      fine: "The code is valid for 30 days and works once, on a new account only. If you didn’t enter it at sign-up, you can add it within 7 days on the “Recommend Premuri” screen in Profile.",
      invalidTitle: "This link is incomplete or mistyped",
      invalidBody:
        "Ask the person who invited you to send the link again. You can still download the app.",
    },
  };

  /** "/i/prm-abcd-efgh/" -> "PRMABCDEFGH"; any other shape -> null. */
  function parseReferralPath(pathname) {
    const parts = String(pathname || "").split("/").filter(Boolean);
    if (parts.length !== 2 || parts[0].toLowerCase() !== PATH_SEGMENT) return null;
    let raw;
    try {
      raw = decodeURIComponent(parts[1]);
    } catch {
      return null; // malformed percent-encoding
    }
    if (raw.length > MAX_RAW_LENGTH || !RAW_CODE.test(raw)) return null;
    const code = raw.replace(SEPARATORS, "").toUpperCase();
    return CODE.test(code) ? code : null;
  }

  /** "PRMABCDEFGH" -> "PRM-ABCD-EFGH". */
  function formatCode(code) {
    return [code.slice(0, 3), code.slice(3, 7), code.slice(7)].join("-");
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

  /** Android cannot claim gifts yet, so its last step promises nothing; the note says why. */
  function stepsFor(strings, platform) {
    const last = platform === "android" ? strings.stepStart : strings.stepGift;
    return [strings.stepInstall, strings.stepCode, last];
  }

  function noteFor(strings, platform) {
    if (platform === "ios") return null;
    return platform === "android" ? strings.noteAndroid : strings.noteOther;
  }

  /** Rejects when the clipboard is missing, refuses or does not answer in time. */
  function writeClipboard(win, text) {
    const clipboard = win.navigator.clipboard;
    if (!clipboard || typeof clipboard.writeText !== "function") {
      return Promise.reject(new Error("clipboard unavailable"));
    }
    return new Promise(function (resolve, reject) {
      const timer = setTimeout(function () {
        reject(new Error("timeout"));
      }, CLIPBOARD_TIMEOUT_MS);
      clipboard.writeText(text).then(resolve, reject).finally(function () {
        clearTimeout(timer);
      });
    });
  }

  function start(win) {
    const doc = win.document;
    const code = parseReferralPath(win.location.pathname);
    const lang = pickLanguage(win.navigator.languages || [win.navigator.language]);
    const platform = detectPlatform(win.navigator.userAgent);
    const strings = STRINGS[lang];
    doc.documentElement.lang = lang;
    win.PremuriReferralView.render({
      doc: doc,
      strings: strings,
      platform: platform,
      displayCode: code ? formatCode(code) : null,
      appLink: code ? APP_LINK + code : null,
      steps: stepsFor(strings, platform),
      note: noteFor(strings, platform),
      appStoreUrl: APP_STORE_URL,
      playUrl: PLAY_STORE_URL,
      writeClipboard: function (text) {
        return writeClipboard(win, text);
      },
      navigate: function (url) {
        win.location.href = url;
      },
      copiedResetMs: COPIED_RESET_MS,
    });
  }

  return {
    parseReferralPath: parseReferralPath,
    formatCode: formatCode,
    pickLanguage: pickLanguage,
    detectPlatform: detectPlatform,
    stepsFor: stepsFor,
    noteFor: noteFor,
    STRINGS: STRINGS,
    start: start,
  };
});
