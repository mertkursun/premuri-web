/*
 * Premuri escalation confirmation page (https://premuri.app/ack#t=<token>), opened from the
 * SMS sent to an emergency contact when a patient missed their check-in.
 *
 * Opening the page sends NOTHING (SMS apps pre-open links for previews). Only a tap on
 * "I'm on it" POSTs the token once to the escalation-ack Edge Function. textContent only.
 * Jest: __tests__/web/ackPage.test.ts (module.exports); the browser starts it itself.
 */
(function (root, factory) {
  let api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.PremuriAck = api;
    api.start({
      window: root,
      document: root.document,
      fetch: root.fetch.bind(root),
      config: root.PREMURI_CONFIG || {},
    });
  }
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";

  let STRINGS = {
    en: {
      title: "Check-in alert",
      intro:
        "Someone in your family has not checked in today. Tap the button if you are taking care of it — the others will be told.",
      button: "I'm on it",
      sending: "Sending…",
      acknowledged: "Thank you. The family has been told that you are taking care of it.",
      alreadyHandled: "Thank you. Someone has already confirmed, or the check-in has been done.",
      used: "This confirmation was already sent.",
      expired: "This link has expired.",
      rateLimited: "Too many attempts. Please try again in a few minutes.",
      invalid: "This link is not valid. Please use the link from the text message.",
      error: "Could not send. Check your connection and try again.",
    },
    de: {
      title: "Check-in-Warnung",
      intro:
        "Ein Familienmitglied hat sich heute nicht gemeldet. Tippen Sie auf die Schaltfläche, wenn Sie sich darum kümmern – die anderen werden informiert.",
      button: "Ich kümmere mich",
      sending: "Wird gesendet…",
      acknowledged: "Danke. Die Familie wurde informiert, dass Sie sich kümmern.",
      alreadyHandled: "Danke. Jemand hat bereits bestätigt oder der Check-in ist erfolgt.",
      used: "Diese Bestätigung wurde bereits gesendet.",
      expired: "Dieser Link ist abgelaufen.",
      rateLimited: "Zu viele Versuche. Bitte versuchen Sie es in einigen Minuten erneut.",
      invalid: "Dieser Link ist ungültig. Bitte verwenden Sie den Link aus der SMS.",
      error: "Senden fehlgeschlagen. Prüfen Sie die Verbindung und versuchen Sie es erneut.",
    },
    fr: {
      title: "Alerte de check-in",
      intro:
        "Un membre de votre famille n'a pas fait son check-in aujourd'hui. Appuyez sur le bouton si vous vous en occupez : les autres seront prévenus.",
      button: "Je m'en occupe",
      sending: "Envoi…",
      acknowledged: "Merci. La famille a été prévenue que vous vous en occupez.",
      alreadyHandled: "Merci. Quelqu'un a déjà confirmé ou le check-in a été fait.",
      used: "Cette confirmation a déjà été envoyée.",
      expired: "Ce lien a expiré.",
      rateLimited: "Trop de tentatives. Veuillez réessayer dans quelques minutes.",
      invalid: "Ce lien n'est pas valide. Veuillez utiliser le lien du SMS.",
      error: "Envoi impossible. Vérifiez votre connexion et réessayez.",
    },
    es: {
      title: "Aviso de check-in",
      intro:
        "Un familiar no ha hecho el check-in hoy. Pulsa el botón si te estás ocupando: se avisará a los demás.",
      button: "Me ocupo yo",
      sending: "Enviando…",
      acknowledged: "Gracias. Se ha avisado a la familia de que te estás ocupando.",
      alreadyHandled: "Gracias. Alguien ya lo ha confirmado o ya se ha hecho el check-in.",
      used: "Esta confirmación ya se envió.",
      expired: "Este enlace ha caducado.",
      rateLimited: "Demasiados intentos. Inténtalo de nuevo en unos minutos.",
      invalid: "Este enlace no es válido. Usa el enlace del SMS.",
      error: "No se pudo enviar. Revisa tu conexión e inténtalo de nuevo.",
    },
    it: {
      title: "Avviso check-in",
      intro:
        "Un familiare non ha fatto il check-in oggi. Tocca il pulsante se te ne stai occupando: gli altri verranno avvisati.",
      button: "Me ne occupo io",
      sending: "Invio…",
      acknowledged: "Grazie. La famiglia è stata avvisata che te ne stai occupando.",
      alreadyHandled: "Grazie. Qualcuno ha già confermato oppure il check-in è stato fatto.",
      used: "Questa conferma è già stata inviata.",
      expired: "Questo link è scaduto.",
      rateLimited: "Troppi tentativi. Riprova tra qualche minuto.",
      invalid: "Questo link non è valido. Usa il link dell'SMS.",
      error: "Invio non riuscito. Controlla la connessione e riprova.",
    },
    tr: {
      title: "Check-in uyarısı",
      intro:
        "Ailenizden biri bugün check-in yapmadı. İlgileniyorsanız düğmeye dokunun; diğerlerine haber verilir.",
      button: "Ben ilgileniyorum",
      sending: "Gönderiliyor…",
      acknowledged: "Teşekkürler. Aileye sizin ilgilendiğiniz bildirildi.",
      alreadyHandled: "Teşekkürler. Başka biri zaten onayladı ya da check-in yapıldı.",
      used: "Bu onay zaten gönderildi.",
      expired: "Bu bağlantının süresi doldu.",
      rateLimited: "Çok fazla deneme. Lütfen birkaç dakika sonra yeniden deneyin.",
      invalid: "Bu bağlantı geçerli değil. Lütfen SMS'teki bağlantıyı kullanın.",
      error: "Gönderilemedi. Bağlantınızı kontrol edip yeniden deneyin.",
    },
  };

  let LANGUAGES = ["en", "de", "fr", "es", "it", "tr"];
  let TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
  let RESULT_KEYS = {
    acknowledged: "acknowledged",
    already_handled: "alreadyHandled",
    used: "used",
    expired: "expired",
    rate_limited: "rateLimited",
    invalid: "invalid",
  };

  function pickLanguage(navigatorLike) {
    let list = (navigatorLike && (navigatorLike.languages || [navigatorLike.language])) || [];
    for (let i = 0; i < list.length; i += 1) {
      let base = String(list[i] || "")
        .toLowerCase()
        .split("-")[0];
      if (LANGUAGES.indexOf(base) !== -1) return base;
    }
    return "en";
  }

  function tokenFromHash(hash) {
    let params = String(hash || "")
      .replace(/^#/, "")
      .split("&");
    for (let i = 0; i < params.length; i += 1) {
      let pair = params[i].split("=");
      if (pair[0] === "t" && TOKEN_RE.test(pair[1] || "")) return pair[1];
    }
    return null;
  }

  /**
   * Wires the page. No request is made here; returns { confirm } where confirm() is what the
   * button runs (resolves to the shown result key, or null when ignored).
   */
  function start(env) {
    let doc = env.document;
    let win = env.window;
    let lang = pickLanguage(win && win.navigator);
    let dict = STRINGS[lang];
    let config = env.config || {};
    let button = doc.getElementById("ack-button");
    let result = doc.getElementById("result");
    let token = tokenFromHash(win && win.location ? win.location.hash : "");
    let inFlight = false;
    let finished = false;

    doc.documentElement.setAttribute("lang", lang);
    doc.title = "Premuri · " + dict.title;
    doc.getElementById("title").textContent = dict.title;
    doc.getElementById("intro").textContent = dict.intro;
    button.textContent = dict.button;

    function show(key) {
      result.textContent = dict[key];
      return key;
    }

    if (!token) {
      button.disabled = true;
      show("invalid");
      return {
        confirm: function () {
          return Promise.resolve(null);
        },
      };
    }

    function confirm() {
      if (inFlight || finished) return Promise.resolve(null);
      inFlight = true;
      button.disabled = true;
      show("sending");
      let headers = { "Content-Type": "application/json" };
      if (config.anonKey) {
        headers.apikey = config.anonKey;
        headers.Authorization = "Bearer " + config.anonKey;
      }
      return env
        .fetch(String(config.functionsBaseUrl || "") + "/escalation-ack", {
          method: "POST",
          headers: headers,
          body: JSON.stringify({ token: token }),
          cache: "no-store",
          credentials: "omit",
          referrerPolicy: "no-referrer",
        })
        .then(function (res) {
          return res.json().catch(function () {
            return null;
          });
        })
        .then(function (body) {
          const key = body && RESULT_KEYS[body.status];
          if (!key) throw new Error("unexpected response");
          if (key === "rateLimited") {
            button.disabled = false;
          } else {
            finished = true;
          }
          return show(key);
        })
        .catch(function () {
          button.disabled = false;
          return show("error");
        })
        .then(function (key) {
          inFlight = false;
          return key;
        });
    }

    button.addEventListener("click", function () {
      confirm();
    });
    return { confirm: confirm };
  }

  return {
    STRINGS: STRINGS,
    LANGUAGES: LANGUAGES,
    pickLanguage: pickLanguage,
    tokenFromHash: tokenFromHash,
    start: start,
  };
});
