import { Component, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/ui/Button";
import { Notice } from "../../components/ui/Notice";

interface PageBoundaryProps {
  children: ReactNode;
}

/**
 * A page that cannot be drawn (its code did not arrive after a release or on a broken connection, or it threw) leaves
 * the shell standing with a way out, instead of an empty window. Keyed by the path, so another page starts clean.
 */
export class PageBoundary extends Component<PageBoundaryProps, { hasFailed: boolean }> {
  state = { hasFailed: false };

  static getDerivedStateFromError(): { hasFailed: boolean } {
    return { hasFailed: true };
  }

  render(): ReactNode {
    return this.state.hasFailed ? <PageFailed /> : this.props.children;
  }
}

/** A failed code request stays failed for this document, so the way out is a fresh one. */
function PageFailed() {
  const { t } = useTranslation("console");
  return (
    <Notice
      tone="error"
      action={
        <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
          {t("pageError.reload")}
        </Button>
      }
    >
      <strong>{t("pageError.title")}</strong> {t("pageError.body")}
    </Notice>
  );
}
