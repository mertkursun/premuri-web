import { useTranslation } from "react-i18next";
import { TextField } from "../../../console/components/ui/TextField";
import { SelectField } from "../../../console/components/ui/SelectField";
import { BODY_MAX, type Draft, type Language, LANGUAGES, PLANS, PLATFORMS, REQUIRED_LANGUAGES, TITLE_MAX } from "./model";

interface CampaignFormProps {
  draft: Draft;
  onChange: (draft: Draft) => void;
}

function Checks({ legend, name, values, selected, onChange }: {
  legend: string;
  name: string;
  values: readonly string[];
  selected: string[];
  onChange: (selected: string[]) => void;
}) {
  const { t } = useTranslation();
  return (
    <fieldset className="pc-checks">
      <legend className="pc-field__label">{legend}</legend>
      {values.map((value) => (
        <label className="pc-check" key={value}>
          <input type="checkbox" checked={selected.includes(value)}
            onChange={(event) => onChange(event.target.checked ? [...selected, value] : selected.filter((entry) => entry !== value))} />
          <span>{t(`campaigns.${name}.${value}`)}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function CampaignForm({ draft, onChange }: CampaignFormProps) {
  const { t } = useTranslation();
  const set = (patch: Partial<Draft>) => onChange({ ...draft, ...patch });
  const setText = (language: Language, field: "title" | "body", value: string) => {
    const current = draft.texts[language] ?? { title: "", body: "" };
    set({ texts: { ...draft.texts, [language]: { ...current, [field]: value } } });
  };
  const options = (name: string, values: readonly string[]) =>
    values.map((value) => ({ value, label: t(`campaigns.${name}.${value}`) }));

  return (
    <div className="pc-stack">
      <TextField id="campaign-name" label={t("campaigns.form.name")} hint={t("campaigns.form.nameHint")} value={draft.name}
        maxLength={80} onChange={(event) => set({ name: event.target.value })} />
      <p>{t("campaigns.form.textRules")}</p>
      {LANGUAGES.map((language) => {
        const label = t(`campaigns.languages.${language}`);
        const isRequired = REQUIRED_LANGUAGES.includes(language);
        return (
          <fieldset className="pc-checks pc-checks--texts" key={language}>
            <legend className="pc-field__label">{isRequired ? label : t("campaigns.form.optional", { language: label })}</legend>
            <TextField id={`title-${language}`} label={t("campaigns.form.title", { language: label })} lang={language}
              value={draft.texts[language]?.title ?? ""} maxLength={TITLE_MAX}
              onChange={(event) => setText(language, "title", event.target.value)} />
            <TextField id={`body-${language}`} label={t("campaigns.form.body", { language: label })} lang={language}
              value={draft.texts[language]?.body ?? ""} maxLength={BODY_MAX}
              onChange={(event) => setText(language, "body", event.target.value)} />
          </fieldset>
        );
      })}
      <SelectField id="campaign-slot" label={t("campaigns.form.slot")} value={draft.slot} options={options("slot", ["morning", "evening"])}
        onChange={(value) => set({ slot: value as Draft["slot"] })} />
      <SelectField id="campaign-target" label={t("campaigns.form.target")} value={draft.target} options={options("target", ["none", "invite"])}
        onChange={(value) => set({ target: value as Draft["target"] })} />
      <Checks legend={t("campaigns.form.plans")} name="plan" values={PLANS} selected={draft.plans} onChange={(plans) => set({ plans })} />
      <Checks legend={t("campaigns.form.platforms")} name="platform" values={PLATFORMS} selected={draft.platforms}
        onChange={(platforms) => set({ platforms })} />
      <TextField id="campaign-min" type="number" min={0} label={t("campaigns.form.minDays")} value={draft.minAccountDays}
        onChange={(event) => set({ minAccountDays: event.target.value })} />
      <TextField id="campaign-max" type="number" min={0} label={t("campaigns.form.maxDays")} hint={t("campaigns.form.maxDaysHint")}
        value={draft.maxAccountDays} onChange={(event) => set({ maxAccountDays: event.target.value })} />
      <TextField id="campaign-window" type="number" min={1} max={168} label={t("campaigns.form.window")} value={draft.windowHours}
        onChange={(event) => set({ windowHours: event.target.value })} />
    </div>
  );
}
