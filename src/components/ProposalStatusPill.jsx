import React from "react";

const STATUS_MAP = {
  PROPOSAL_STATUS_VOTING_PERIOD: { text: "Voting Open", cls: "pill-sprout" },
  PROPOSAL_STATUS_PASSED: { text: "Passed", cls: "pill-sprout" },
  PROPOSAL_STATUS_REJECTED: { text: "Rejected", cls: "pill-danger" },
  PROPOSAL_STATUS_FAILED: { text: "Failed", cls: "pill-danger" },
  PROPOSAL_STATUS_DEPOSIT_PERIOD: { text: "Deposit Period", cls: "pill-warn" },
};

export default function ProposalStatusPill({ status }) {
  const entry = STATUS_MAP[status] ?? {
    text: String(status ?? "")
      .replace("PROPOSAL_STATUS_", "")
      .replaceAll("_", " "),
    cls: "pill-neutral",
  };
  return <span className={`pill ${entry.cls}`}>{entry.text}</span>;
}
