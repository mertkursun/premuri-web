/**
 * The ready-made family message (no model): its own words in the six message languages, because the message language
 * is chosen per relative and is not the panel language. Numbers and names are put in by `template.ts`.
 */
export const MESSAGE_LANGUAGES = ["tr", "en", "de", "fr", "es", "it"] as const;
export type MessageLanguage = (typeof MESSAGE_LANGUAGES)[number];

export interface TemplateWords {
  greeting: string;
  visitLead: string;
  dayLead: string;
  incidentLead: string;
  visit: string;
  visitOpen: string;
  taskDone: string;
  taskSkipped: string;
  doses: string;
  care: string;
  careCategory: Record<"nutrition" | "hygiene" | "mobilization" | "fluid", string>;
  status: Record<"on_leave" | "in_hospital" | "away", string>;
  incident: string;
  incidentKind: Record<"fall" | "injury" | "missing" | "medication_error" | "other", string>;
  told: string;
  toldWho: Record<"family" | "doctor" | "ambulance" | "manager" | "police", string>;
  description: string;
  closing: string;
}

export const TEMPLATE_WORDS: Record<MessageLanguage, TemplateWords> = {
  tr: {
    greeting: "Merhaba {name},",
    visitLead: "{patient} için yapılan ziyaretin özeti:",
    dayLead: "{patient} için {date} günü özeti:",
    incidentLead: "{patient} ile ilgili bir olayı bildirmek istiyoruz.",
    visit: "Ziyaret: {date}, {from}–{to}.",
    visitOpen: "Ziyaret: {date}, başlangıç {from}.",
    taskDone: "Yapıldı: {title}.",
    taskSkipped: "Yapılamadı: {title}.",
    doses: "İlaç: planlanan {planned}, verilen {given}, verilmeyen {not_given}.",
    care: "{category}: planlanan {planned}, yapılan {done}.",
    careCategory: { nutrition: "Beslenme", hygiene: "Hijyen", mobilization: "Hareket", fluid: "Sıvı" },
    status: { on_leave: "Bugün izinde.", in_hospital: "Bugün hastanede.", away: "Bugün tesiste değil." },
    incident: "Olay: {kind}, {date} {time}.",
    incidentKind: { fall: "düşme", injury: "yaralanma", missing: "kayıp durumu", medication_error: "ilaç hatası", other: "diğer" },
    told: "Bilgi verilenler: {who}.",
    toldWho: { family: "aile", doctor: "hekim", ambulance: "ambulans", manager: "yönetici", police: "polis" },
    description: "Açıklama: {text}",
    closing: "Sorularınız için bize ulaşabilirsiniz.",
  },
  en: {
    greeting: "Hello {name},",
    visitLead: "A summary of the visit for {patient}:",
    dayLead: "A summary of {date} for {patient}:",
    incidentLead: "We would like to tell you about an incident concerning {patient}.",
    visit: "Visit: {date}, {from}–{to}.",
    visitOpen: "Visit: {date}, started at {from}.",
    taskDone: "Done: {title}.",
    taskSkipped: "Not done: {title}.",
    doses: "Medication: {planned} planned, {given} given, {not_given} not given.",
    care: "{category}: {planned} planned, {done} done.",
    careCategory: { nutrition: "Nutrition", hygiene: "Hygiene", mobilization: "Mobility", fluid: "Fluids" },
    status: { on_leave: "On leave today.", in_hospital: "In hospital today.", away: "Not at the facility today." },
    incident: "Incident: {kind}, {date} {time}.",
    incidentKind: { fall: "a fall", injury: "an injury", missing: "a missing person case", medication_error: "a medication error", other: "other" },
    told: "Informed: {who}.",
    toldWho: { family: "family", doctor: "doctor", ambulance: "ambulance", manager: "manager", police: "police" },
    description: "Description: {text}",
    closing: "Please contact us if you have any questions.",
  },
  de: {
    greeting: "Guten Tag {name},",
    visitLead: "Zusammenfassung des Besuchs bei {patient}:",
    dayLead: "Zusammenfassung des {date} für {patient}:",
    incidentLead: "Wir möchten Sie über ein Ereignis informieren, das {patient} betrifft.",
    visit: "Besuch: {date}, {from}–{to}.",
    visitOpen: "Besuch: {date}, Beginn {from}.",
    taskDone: "Erledigt: {title}.",
    taskSkipped: "Nicht erledigt: {title}.",
    doses: "Medikamente: {planned} geplant, {given} gegeben, {not_given} nicht gegeben.",
    care: "{category}: {planned} geplant, {done} erledigt.",
    careCategory: { nutrition: "Ernährung", hygiene: "Körperpflege", mobilization: "Mobilisation", fluid: "Flüssigkeit" },
    status: { on_leave: "Heute beurlaubt.", in_hospital: "Heute im Krankenhaus.", away: "Heute nicht in der Einrichtung." },
    incident: "Ereignis: {kind}, {date} {time}.",
    incidentKind: { fall: "Sturz", injury: "Verletzung", missing: "Vermisstenfall", medication_error: "Medikationsfehler", other: "Sonstiges" },
    told: "Informiert: {who}.",
    toldWho: { family: "Familie", doctor: "Arzt", ambulance: "Rettungsdienst", manager: "Leitung", police: "Polizei" },
    description: "Beschreibung: {text}",
    closing: "Bei Fragen melden Sie sich gern bei uns.",
  },
  fr: {
    greeting: "Bonjour {name},",
    visitLead: "Résumé de la visite auprès de {patient} :",
    dayLead: "Résumé du {date} pour {patient} :",
    incidentLead: "Nous souhaitons vous informer d’un incident concernant {patient}.",
    visit: "Visite : {date}, {from}–{to}.",
    visitOpen: "Visite : {date}, début à {from}.",
    taskDone: "Fait : {title}.",
    taskSkipped: "Non fait : {title}.",
    doses: "Médicaments : {planned} prévus, {given} donnés, {not_given} non donnés.",
    care: "{category} : {planned} prévus, {done} faits.",
    careCategory: { nutrition: "Alimentation", hygiene: "Hygiène", mobilization: "Mobilisation", fluid: "Hydratation" },
    status: { on_leave: "En sortie aujourd’hui.", in_hospital: "À l’hôpital aujourd’hui.", away: "Absent de l’établissement aujourd’hui." },
    incident: "Incident : {kind}, {date} à {time}.",
    incidentKind: { fall: "chute", injury: "blessure", missing: "disparition", medication_error: "erreur de médicament", other: "autre" },
    told: "Personnes informées : {who}.",
    toldWho: { family: "famille", doctor: "médecin", ambulance: "ambulance", manager: "direction", police: "police" },
    description: "Description : {text}",
    closing: "N’hésitez pas à nous contacter pour toute question.",
  },
  es: {
    greeting: "Hola, {name}:",
    visitLead: "Resumen de la visita a {patient}:",
    dayLead: "Resumen del {date} sobre {patient}:",
    incidentLead: "Queremos informarle de un incidente relacionado con {patient}.",
    visit: "Visita: {date}, {from}–{to}.",
    visitOpen: "Visita: {date}, inicio a las {from}.",
    taskDone: "Hecho: {title}.",
    taskSkipped: "No hecho: {title}.",
    doses: "Medicación: {planned} previstas, {given} dadas, {not_given} no dadas.",
    care: "{category}: {planned} previstos, {done} hechos.",
    careCategory: { nutrition: "Alimentación", hygiene: "Higiene", mobilization: "Movilidad", fluid: "Líquidos" },
    status: { on_leave: "Hoy está de permiso.", in_hospital: "Hoy está en el hospital.", away: "Hoy no está en el centro." },
    incident: "Incidente: {kind}, {date} a las {time}.",
    incidentKind: { fall: "caída", injury: "lesión", missing: "desaparición", medication_error: "error de medicación", other: "otro" },
    told: "Personas informadas: {who}.",
    toldWho: { family: "familia", doctor: "médico", ambulance: "ambulancia", manager: "dirección", police: "policía" },
    description: "Descripción: {text}",
    closing: "Si tiene alguna pregunta, póngase en contacto con nosotros.",
  },
  it: {
    greeting: "Buongiorno {name},",
    visitLead: "Riepilogo della visita per {patient}:",
    dayLead: "Riepilogo del {date} per {patient}:",
    incidentLead: "Desideriamo informarla di un evento che riguarda {patient}.",
    visit: "Visita: {date}, {from}–{to}.",
    visitOpen: "Visita: {date}, inizio alle {from}.",
    taskDone: "Fatto: {title}.",
    taskSkipped: "Non fatto: {title}.",
    doses: "Farmaci: {planned} previsti, {given} somministrati, {not_given} non somministrati.",
    care: "{category}: {planned} previsti, {done} fatti.",
    careCategory: { nutrition: "Alimentazione", hygiene: "Igiene", mobilization: "Mobilizzazione", fluid: "Liquidi" },
    status: { on_leave: "Oggi è in permesso.", in_hospital: "Oggi è in ospedale.", away: "Oggi non è in struttura." },
    incident: "Evento: {kind}, {date} alle {time}.",
    incidentKind: { fall: "caduta", injury: "lesione", missing: "scomparsa", medication_error: "errore di terapia", other: "altro" },
    told: "Persone informate: {who}.",
    toldWho: { family: "famiglia", doctor: "medico", ambulance: "ambulanza", manager: "direzione", police: "polizia" },
    description: "Descrizione: {text}",
    closing: "Per qualsiasi domanda può contattarci.",
  },
};
