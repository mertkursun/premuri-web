import type { AdminCall } from "../../services/call";
import { PaymentsSection } from "./PaymentsSection";
import { SubscriptionList } from "./SubscriptionList";

export function SubscriptionsPage({ call }: { call: AdminCall }) {
  return (
    <div className="pc-stack">
      <SubscriptionList call={call} />
      <PaymentsSection call={call} />
    </div>
  );
}
