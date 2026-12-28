import { createInstance } from "i18next";
import tr from "./tr.json";

/** The panel's own instance: Turkish only, nothing shared with the site's texts. */
export const adminI18n = createInstance();
void adminI18n.init({ lng: "tr", fallbackLng: "tr", defaultNS: "admin", resources: { tr: { admin: tr } }, interpolation: { escapeValue: false }, initAsync: false });
