import { useId, useState } from "react";

/** A feature chip: a bare name, or a name with a one-line description shown when the chip is pressed. */
export type StopFeature = string | { title: string; body: string };

interface FeaturePillsProps {
  features: readonly StopFeature[];
  /** Accessible name of the list. */
  label: string;
}

const titleOf = (feature: StopFeature): string => (typeof feature === "string" ? feature : feature.title);
const bodyOf = (feature: StopFeature): string => (typeof feature === "string" ? "" : feature.body);

/** The features a stop uses. Chips with a description open it below the row; one is open at a time. */
export default function FeaturePills({ features, label }: FeaturePillsProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const baseId = useId();
  const open = openIndex === null ? null : features[openIndex];
  const detailId = `${baseId}-detail`;
  return (
    <div className="s3d__featurebox">
      <ul className="s3d__features" aria-label={label}>
        {features.map((feature, index) => {
          const title = titleOf(feature);
          if (!bodyOf(feature)) return <li key={title}>{title}</li>;
          const isOpen = openIndex === index;
          return (
            <li key={title} className="s3d__feature--more">
              <button
                type="button"
                className="s3d__featurebtn"
                aria-expanded={isOpen}
                aria-controls={detailId}
                onClick={() => setOpenIndex(isOpen ? null : index)}
              >
                {title}
                <span aria-hidden="true" className="s3d__featuremark">{isOpen ? "−" : "+"}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {open ? (
        <p id={detailId} className="s3d__featuredetail" role="status">
          <strong>{titleOf(open)}</strong> · {bodyOf(open)}
        </p>
      ) : null}
    </div>
  );
}
