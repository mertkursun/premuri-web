/*
 * Premuri public emergency card page (https://premuri.app/card#t=<token>).
 *
 * - The token lives in the URL fragment: it never reaches a server log or Referer.
 * - One POST to the medical-card-view Edge Function; the result is drawn with DOM APIs and
 *   textContent only (never HTML strings), so card text cannot inject markup.
 * - 404 / 410 / 429 / errors show a status text and no card data.
 * No dependencies, no build step. Jest loads it through module.exports
 * (__tests__/web/cardPage.test.ts); in the browser it starts itself.
 */
(function (root, factory) {
  let api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.PremuriCard = api;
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
      pageTitle: "Emergency medical card",
      loading: "Loading the card…",
      notice: "This information was entered by the family. It is not a medical record.",
      birthYear: "Born {{year}}",
      birthDate: "Born {{date}}",
      bloodType: "Blood type {{type}}",
      allergies: "Allergies",
      conditions: "Conditions",
      surgeries: "Past surgeries",
      smoking: "Smoking",
      smokingNever: "Never smoked",
      smokingFormer: "Former smoker",
      smokingCurrent: "Current smoker",
      medications: "Current medications",
      doctor: "Doctor",
      contacts: "Emergency contacts",
      directive: "Medical directive",
      call: "Call",
      callLabel: "Call {{name}}",
      updated: "Last updated {{date}}",
      validUntil: "Link valid until {{date}}",
      print: "Print",
      noToken: "This link is incomplete. Please scan the QR code again.",
      notFound: "This card could not be found. Please check the link.",
      expired: "This card is no longer valid.",
      rateLimited: "Too many requests. Please try again in a few minutes.",
      error: "The card could not be loaded. Check your connection and try again.",
      retry: "Try again",
      pregnancy: "Pregnancy",
      pregnant: "Pregnant",
      pregnantTwins: "Pregnant (twins)",
      pregnantMultiple: "Pregnant (triplets or more)",
      pregnancyWeek: "Week {{week}}",
      pregnancyWeekOver: "Week 40+",
      pregnancyDue: "Estimated due date {{date}}",
      pregnancyHospital: "Planned hospital: {{name}}",
    },
    de: {
      pageTitle: "Medizinische Notfallkarte",
      loading: "Karte wird geladen…",
      notice: "Diese Angaben wurden von der Familie eingetragen. Sie sind keine ärztliche Akte.",
      birthYear: "Geboren {{year}}",
      birthDate: "Geboren am {{date}}",
      bloodType: "Blutgruppe {{type}}",
      allergies: "Allergien",
      conditions: "Erkrankungen",
      surgeries: "Frühere Operationen",
      smoking: "Rauchen",
      smokingNever: "Nie geraucht",
      smokingFormer: "Ehemals Raucher/in",
      smokingCurrent: "Raucher/in",
      medications: "Aktuelle Medikamente",
      doctor: "Arzt / Ärztin",
      contacts: "Notfallkontakte",
      directive: "Patientenverfügung",
      call: "Anrufen",
      callLabel: "{{name}} anrufen",
      updated: "Zuletzt aktualisiert {{date}}",
      validUntil: "Link gültig bis {{date}}",
      print: "Drucken",
      noToken: "Dieser Link ist unvollständig. Bitte scannen Sie den QR-Code erneut.",
      notFound: "Diese Karte wurde nicht gefunden. Bitte prüfen Sie den Link.",
      expired: "Diese Karte ist nicht mehr gültig.",
      rateLimited: "Zu viele Anfragen. Bitte versuchen Sie es in einigen Minuten erneut.",
      error:
        "Die Karte konnte nicht geladen werden. Prüfen Sie die Verbindung und versuchen Sie es erneut.",
      retry: "Erneut versuchen",
      pregnancy: "Schwangerschaft",
      pregnant: "Schwanger",
      pregnantTwins: "Schwanger (Zwillinge)",
      pregnantMultiple: "Schwanger (Drillinge oder mehr)",
      pregnancyWeek: "Woche {{week}}",
      pregnancyWeekOver: "Woche 40+",
      pregnancyDue: "Errechneter Geburtstermin {{date}}",
      pregnancyHospital: "Geplante Klinik: {{name}}",
    },
    fr: {
      pageTitle: "Carte médicale d'urgence",
      loading: "Chargement de la carte…",
      notice: "Ces informations ont été saisies par la famille. Ce n'est pas un dossier médical.",
      birthYear: "Né(e) en {{year}}",
      birthDate: "Né(e) le {{date}}",
      bloodType: "Groupe sanguin {{type}}",
      allergies: "Allergies",
      conditions: "Maladies",
      surgeries: "Antécédents chirurgicaux",
      smoking: "Tabagisme",
      smokingNever: "Non-fumeur",
      smokingFormer: "Ancien fumeur",
      smokingCurrent: "Fumeur actuel",
      medications: "Médicaments actuels",
      doctor: "Médecin",
      contacts: "Contacts d'urgence",
      directive: "Directives médicales",
      call: "Appeler",
      callLabel: "Appeler {{name}}",
      updated: "Dernière mise à jour {{date}}",
      validUntil: "Lien valable jusqu'au {{date}}",
      print: "Imprimer",
      noToken: "Ce lien est incomplet. Veuillez scanner à nouveau le QR code.",
      notFound: "Cette carte est introuvable. Veuillez vérifier le lien.",
      expired: "Cette carte n'est plus valable.",
      rateLimited: "Trop de demandes. Veuillez réessayer dans quelques minutes.",
      error: "Impossible de charger la carte. Vérifiez votre connexion et réessayez.",
      retry: "Réessayer",
      pregnancy: "Grossesse",
      pregnant: "Enceinte",
      pregnantTwins: "Enceinte (jumeaux)",
      pregnantMultiple: "Enceinte (triplés ou plus)",
      pregnancyWeek: "Semaine {{week}}",
      pregnancyWeekOver: "Semaine 40+",
      pregnancyDue: "Terme prévu le {{date}}",
      pregnancyHospital: "Maternité prévue : {{name}}",
    },
    es: {
      pageTitle: "Tarjeta médica de emergencia",
      loading: "Cargando la tarjeta…",
      notice: "Esta información la ha introducido la familia. No es un historial médico.",
      birthYear: "Nacido/a en {{year}}",
      birthDate: "Nacido/a el {{date}}",
      bloodType: "Grupo sanguíneo {{type}}",
      allergies: "Alergias",
      conditions: "Enfermedades",
      surgeries: "Cirugías anteriores",
      smoking: "Tabaquismo",
      smokingNever: "Nunca ha fumado",
      smokingFormer: "Exfumador",
      smokingCurrent: "Fumador actual",
      medications: "Medicación actual",
      doctor: "Médico",
      contacts: "Contactos de emergencia",
      directive: "Instrucciones médicas",
      call: "Llamar",
      callLabel: "Llamar a {{name}}",
      updated: "Última actualización {{date}}",
      validUntil: "Enlace válido hasta el {{date}}",
      print: "Imprimir",
      noToken: "Este enlace está incompleto. Vuelve a escanear el código QR.",
      notFound: "No se ha encontrado esta tarjeta. Revisa el enlace.",
      expired: "Esta tarjeta ya no es válida.",
      rateLimited: "Demasiadas solicitudes. Inténtalo de nuevo en unos minutos.",
      error: "No se pudo cargar la tarjeta. Revisa tu conexión e inténtalo de nuevo.",
      retry: "Reintentar",
      pregnancy: "Embarazo",
      pregnant: "Embarazada",
      pregnantTwins: "Embarazada (gemelos)",
      pregnantMultiple: "Embarazada (trillizos o más)",
      pregnancyWeek: "Semana {{week}}",
      pregnancyWeekOver: "Semana 40+",
      pregnancyDue: "Fecha prevista de parto: {{date}}",
      pregnancyHospital: "Hospital previsto: {{name}}",
    },
    it: {
      pageTitle: "Scheda medica di emergenza",
      loading: "Caricamento della scheda…",
      notice:
        "Queste informazioni sono state inserite dalla famiglia. Non sono una cartella clinica.",
      birthYear: "Nato/a nel {{year}}",
      birthDate: "Nato/a il {{date}}",
      bloodType: "Gruppo sanguigno {{type}}",
      allergies: "Allergie",
      conditions: "Patologie",
      surgeries: "Interventi chirurgici precedenti",
      smoking: "Fumo",
      smokingNever: "Mai fumato",
      smokingFormer: "Ex fumatore",
      smokingCurrent: "Fumatore attuale",
      medications: "Farmaci attuali",
      doctor: "Medico",
      contacts: "Contatti di emergenza",
      directive: "Disposizioni mediche",
      call: "Chiama",
      callLabel: "Chiama {{name}}",
      updated: "Ultimo aggiornamento {{date}}",
      validUntil: "Link valido fino al {{date}}",
      print: "Stampa",
      noToken: "Questo link è incompleto. Scansiona di nuovo il codice QR.",
      notFound: "Questa scheda non è stata trovata. Controlla il link.",
      expired: "Questa scheda non è più valida.",
      rateLimited: "Troppe richieste. Riprova tra qualche minuto.",
      error: "Impossibile caricare la scheda. Controlla la connessione e riprova.",
      retry: "Riprova",
      pregnancy: "Gravidanza",
      pregnant: "Incinta",
      pregnantTwins: "Incinta (gemelli)",
      pregnantMultiple: "Incinta (tre o più)",
      pregnancyWeek: "Settimana {{week}}",
      pregnancyWeekOver: "Settimana 40+",
      pregnancyDue: "Data presunta del parto: {{date}}",
      pregnancyHospital: "Ospedale previsto: {{name}}",
    },
    tr: {
      pageTitle: "Acil tıbbi kart",
      loading: "Kart yükleniyor…",
      notice: "Bu bilgiler aile tarafından girilmiştir; tıbbi kayıt değildir.",
      birthYear: "Doğum yılı {{year}}",
      birthDate: "Doğum tarihi {{date}}",
      bloodType: "Kan grubu {{type}}",
      allergies: "Alerjiler",
      conditions: "Kronik hastalıklar",
      surgeries: "Geçmiş ameliyatlar",
      smoking: "Sigara kullanımı",
      smokingNever: "Hiç içmedi",
      smokingFormer: "Bırakmış",
      smokingCurrent: "Halen içiyor",
      medications: "Kullandığı ilaçlar",
      doctor: "Doktor",
      contacts: "Acil durum kişileri",
      directive: "Tıbbi talimat",
      call: "Ara",
      callLabel: "Ara: {{name}}",
      updated: "Son güncelleme {{date}}",
      validUntil: "Bağlantı {{date}} tarihine kadar geçerli",
      print: "Yazdır",
      noToken: "Bu bağlantı eksik. Lütfen QR kodu yeniden tarayın.",
      notFound: "Bu kart bulunamadı. Lütfen bağlantıyı kontrol edin.",
      expired: "Bu kart artık geçerli değil.",
      rateLimited: "Çok fazla istek. Lütfen birkaç dakika sonra yeniden deneyin.",
      error: "Kart yüklenemedi. Bağlantınızı kontrol edip yeniden deneyin.",
      retry: "Yeniden dene",
      pregnancy: "Gebelik",
      pregnant: "Gebe",
      pregnantTwins: "Gebe (ikiz)",
      pregnantMultiple: "Gebe (üçüz ve üzeri)",
      pregnancyWeek: "{{week}}. hafta",
      pregnancyWeekOver: "40+ hafta",
      pregnancyDue: "Tahmini doğum tarihi {{date}}",
      pregnancyHospital: "Doğum için seçilen hastane: {{name}}",
    },
  };

  let LANGUAGES = ["en", "de", "fr", "es", "it", "tr"];
  let TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
  let STATUS_KEYS = { 404: "notFound", 410: "expired", 429: "rateLimited" };
  let SMOKING_KEYS = { never: "smokingNever", former: "smokingFormer", current: "smokingCurrent" };

  /** First supported browser language, else English. */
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

  function translator(lang) {
    let dict = STRINGS[lang] || STRINGS.en;
    return function t(key, vars) {
      let text = dict[key] || STRINGS.en[key] || key;
      return text.replace(/\{\{(\w+)\}\}/g, function (_m, name) {
        return vars && vars[name] !== undefined ? String(vars[name]) : "";
      });
    };
  }

  /** The token from "#t=<token>" (also tolerates other fragment params). */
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

  function el(doc, tag, className, text) {
    let node = doc.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function formatDate(value, lang) {
    let date = new Date(value);
    if (isNaN(date.getTime())) return "";
    try {
      return date.toLocaleDateString(lang, { year: "numeric", month: "long", day: "numeric" });
    } catch (_e) {
      return date.toISOString().slice(0, 10);
    }
  }

  function telHref(phone) {
    return "tel:" + String(phone).replace(/[^0-9+]/g, "");
  }

  function textSection(doc, title, text, extraClass) {
    let section = el(doc, "section", extraClass || null);
    section.appendChild(el(doc, "h2", null, title));
    section.appendChild(el(doc, "p", null, text));
    return section;
  }

  function contactRow(doc, t, name, detail, phone) {
    let row = el(doc, "div", "contact");
    let info = el(doc, "div", null);
    info.appendChild(el(doc, "strong", null, name));
    if (detail) info.appendChild(el(doc, "div", "facts", detail));
    info.appendChild(el(doc, "div", null, phone));
    row.appendChild(info);
    let link = el(doc, "a", "call", t("call"));
    link.setAttribute("href", telHref(phone));
    link.setAttribute("aria-label", t("callLabel", { name: name }));
    row.appendChild(link);
    return row;
  }

  /** "Week 24" or "Week 40+" once the due date has passed (the server caps the week at 40). */
  function pregnancyWeekText(t, pregnancy, todayKey) {
    if (todayKey > pregnancy.edd) return t("pregnancyWeekOver");
    return t("pregnancyWeek", { week: pregnancy.week });
  }

  function pregnancyStatusText(t, fetusCount) {
    if (fetusCount >= 3) return t("pregnantMultiple");
    if (fetusCount === 2) return t("pregnantTwins");
    return t("pregnant");
  }

  /** F14 line, drawn only when the server sent it (switch on, consent current, not stale). */
  function pregnancySection(doc, t, pregnancy, lang, todayKey) {
    let section = el(doc, "section", "section-pregnancy");
    section.appendChild(el(doc, "h2", null, t("pregnancy")));
    let status = [
      pregnancyStatusText(t, pregnancy.fetusCount),
      pregnancyWeekText(t, pregnancy, todayKey),
    ];
    section.appendChild(el(doc, "p", "pregnancy-status", status.join(" · ")));
    let due = formatDate(pregnancy.edd + "T12:00:00", lang);
    if (due) section.appendChild(el(doc, "p", null, t("pregnancyDue", { date: due })));
    if (pregnancy.hospital) {
      section.appendChild(el(doc, "p", null, t("pregnancyHospital", { name: pregnancy.hospital })));
    }
    return section;
  }

  function localTodayKey(now) {
    let month = String(now.getMonth() + 1).padStart(2, "0");
    let day = String(now.getDate()).padStart(2, "0");
    return now.getFullYear() + "-" + month + "-" + day;
  }

  function isPregnancy(value) {
    return (
      value !== null &&
      typeof value === "object" &&
      typeof value.week === "number" &&
      typeof value.edd === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(value.edd) &&
      typeof value.fetusCount === "number"
    );
  }

  function isIsoDay(value) {
    return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
  }

  /** Builds the card DOM (textContent only) into `container`. */
  function renderCard(doc, container, card, t, lang) {
    container.replaceChildren();
    container.appendChild(el(doc, "p", "notice", t("notice")));
    if (card.patientName) container.appendChild(el(doc, "h1", "patient", card.patientName));

    let facts = [];
    // A personal space's card carries the full date of birth; any other card only the year.
    let birthDate = isIsoDay(card.birthDate) ? formatDate(card.birthDate + "T12:00:00", lang) : "";
    if (birthDate) facts.push(t("birthDate", { date: birthDate }));
    else if (card.birthYear) facts.push(t("birthYear", { year: card.birthYear }));
    if (card.bloodType) facts.push(t("bloodType", { type: card.bloodType }));
    if (facts.length) container.appendChild(el(doc, "p", "facts", facts.join(" · ")));

    // Above the allergies, as on the phone's own card: it changes what a first responder does.
    if (isPregnancy(card.pregnancy)) {
      container.appendChild(
        pregnancySection(doc, t, card.pregnancy, lang, localTodayKey(new Date())),
      );
    }

    if (card.allergies) {
      container.appendChild(textSection(doc, t("allergies"), card.allergies, "section-allergies"));
    }
    if (card.conditions) container.appendChild(textSection(doc, t("conditions"), card.conditions));
    if (card.surgeries) container.appendChild(textSection(doc, t("surgeries"), card.surgeries));
    let smokingKey = Object.prototype.hasOwnProperty.call(SMOKING_KEYS, card.smokingHistory)
      ? SMOKING_KEYS[card.smokingHistory]
      : null;
    if (smokingKey) container.appendChild(textSection(doc, t("smoking"), t(smokingKey)));

    if (card.medications && card.medications.length) {
      let meds = el(doc, "section", null);
      meds.appendChild(el(doc, "h2", null, t("medications")));
      let list = el(doc, "ul", null);
      card.medications.forEach(function (med) {
        list.appendChild(
          el(doc, "li", null, med.dosage ? med.name + " — " + med.dosage : med.name),
        );
      });
      meds.appendChild(list);
      container.appendChild(meds);
    }

    if (card.contacts && card.contacts.length) {
      let contacts = el(doc, "section", null);
      contacts.appendChild(el(doc, "h2", null, t("contacts")));
      card.contacts.forEach(function (c) {
        contacts.appendChild(contactRow(doc, t, c.name, c.relationship, c.phone));
      });
      container.appendChild(contacts);
    }

    if (card.doctor && (card.doctor.name || card.doctor.phone)) {
      let doctor = el(doc, "section", null);
      doctor.appendChild(el(doc, "h2", null, t("doctor")));
      if (card.doctor.phone) {
        doctor.appendChild(
          contactRow(doc, t, card.doctor.name || t("doctor"), null, card.doctor.phone),
        );
      } else {
        doctor.appendChild(el(doc, "p", null, card.doctor.name));
      }
      container.appendChild(doctor);
    }

    if (card.directiveNote)
      container.appendChild(textSection(doc, t("directive"), card.directiveNote));

    let meta = [];
    if (card.updatedAt) meta.push(t("updated", { date: formatDate(card.updatedAt, lang) }));
    if (card.expiresAt) meta.push(t("validUntil", { date: formatDate(card.expiresAt, lang) }));
    if (meta.length) container.appendChild(el(doc, "p", "meta", meta.join(" · ")));
  }

  function renderStatus(doc, container, message, isError, onRetry, t) {
    container.replaceChildren();
    let p = el(doc, "p", isError ? "status is-error" : "status", message);
    p.setAttribute("role", isError ? "alert" : "status");
    container.appendChild(p);
    if (onRetry) {
      let actions = el(doc, "div", "actions");
      let retry = el(doc, "button", null, t("retry"));
      retry.setAttribute("type", "button");
      retry.addEventListener("click", onRetry);
      actions.appendChild(retry);
      container.appendChild(actions);
    }
  }

  function addPrintButton(doc, container, win, t) {
    if (!win || typeof win.print !== "function") return;
    let actions = el(doc, "div", "actions");
    let button = el(doc, "button", null, t("print"));
    button.setAttribute("type", "button");
    button.addEventListener("click", function () {
      win.print();
    });
    actions.appendChild(button);
    container.appendChild(actions);
  }

  /**
   * Entry point. env = { window, document, fetch, config: { functionsBaseUrl, anonKey } }.
   * Returns a promise resolving to the shown state: "ok" | "no_token" | "not_found" |
   * "expired" | "rate_limited" | "error".
   */
  function start(env) {
    let doc = env.document;
    let win = env.window;
    let lang = pickLanguage(win && win.navigator);
    let t = translator(lang);
    let container = doc.getElementById("app");
    let config = env.config || {};

    doc.documentElement.setAttribute("lang", lang);
    doc.title = "Premuri · " + t("pageTitle");
    let title = doc.getElementById("title");
    if (title) title.textContent = t("pageTitle");

    function done(state) {
      container.setAttribute("aria-busy", "false");
      return state;
    }

    let token = tokenFromHash(win && win.location ? win.location.hash : "");
    if (!token) {
      renderStatus(doc, container, t("noToken"), true, null, t);
      return Promise.resolve(done("no_token"));
    }

    function load() {
      container.setAttribute("aria-busy", "true");
      renderStatus(doc, container, t("loading"), false, null, t);
      let headers = { "Content-Type": "application/json" };
      if (config.anonKey) {
        headers.apikey = config.anonKey;
        headers.Authorization = "Bearer " + config.anonKey;
      }
      return env
        .fetch(String(config.functionsBaseUrl || "") + "/medical-card-view", {
          method: "POST",
          headers: headers,
          body: JSON.stringify({ token: token }),
          cache: "no-store",
          credentials: "omit",
          referrerPolicy: "no-referrer",
        })
        .then(function (res) {
          if (res.status === 200) {
            return res.json().then(function (body) {
              if (!body || body.status !== "ok" || !body.card) throw new Error("bad body");
              renderCard(doc, container, body.card, t, lang);
              addPrintButton(doc, container, win, t);
              return done("ok");
            });
          }
          let key = STATUS_KEYS[res.status];
          if (key) {
            renderStatus(doc, container, t(key), true, null, t);
            return done(
              key === "notFound" ? "not_found" : key === "expired" ? "expired" : "rate_limited",
            );
          }
          throw new Error("HTTP " + res.status);
        })
        .catch(function () {
          renderStatus(doc, container, t("error"), true, load, t);
          return done("error");
        });
    }

    return load();
  }

  return {
    STRINGS: STRINGS,
    LANGUAGES: LANGUAGES,
    pickLanguage: pickLanguage,
    tokenFromHash: tokenFromHash,
    renderCard: renderCard,
    start: start,
  };
});
