import { useState } from "react";
import { useImportText } from "../../hooks/import/useImportText";
import { Button } from "../ui/Button";

/** No question first: the part on its way is finished and what was made stays. */
export function StopButton({ onStop }: { onStop: () => void }) {
  const { tx } = useImportText();
  const [isAsked, setIsAsked] = useState(false);
  return (
    <Button
      variant="outline"
      isLoading={isAsked}
      loadingLabel={tx("run.stopping")}
      onClick={() => {
        if (isAsked) return;
        setIsAsked(true);
        onStop();
      }}
    >
      {tx("run.stop")}
    </Button>
  );
}
