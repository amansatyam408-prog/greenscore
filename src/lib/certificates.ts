import { ACTION_TYPE_DETAILS, type ActionType } from "./action-types";
import { formatDate } from "./dates";
import { getTier, type TierId } from "./scoring";

type CertificateSubject = {
  tier: TierId | null;
  points: number;
  actionCount: number;
  createdAt: Date;
  action: {
    type: ActionType;
    locationName: string;
    occurredOn: string;
    participants: number;
  } | null;
};

/** What a certificate is for, in the same words on the certificate and on the check page. */
export function describeCertificate({
  tier,
  points,
  actionCount,
  createdAt,
  action,
}: CertificateSubject): { title: string; facts: { label: string; value: string }[] } {
  const score = { label: "Points", value: points.toLocaleString("en-IN") };
  const issued = { label: "Issued", value: formatDate(createdAt) };

  if (action) {
    return {
      title: `${ACTION_TYPE_DETAILS[action.type].label}, ${action.locationName}`,
      facts: [
        { label: "Date of the work", value: formatDate(action.occurredOn) },
        { label: "People involved", value: String(action.participants) },
        score,
        issued,
      ],
    };
  }
  return {
    title: `${getTier(tier!).name} tier`,
    facts: [{ label: "Approved actions", value: String(actionCount) }, score, issued],
  };
}
