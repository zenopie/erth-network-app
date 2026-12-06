import { getOr, seg, text as str } from "./rest";
import { UERTH } from "./config";

/**
 * x/gov — the stake chamber (read-only).
 */

const toTally = (t) => ({
  yes: t?.yes_count ?? "0",
  abstain: t?.abstain_count ?? "0",
  no: t?.no_count ?? "0",
  noWithVeto: t?.no_with_veto_count ?? "0",
});

function toProposal(p) {
  return {
    id: Number(p.id ?? 0),
    title: str(p.title) || "(untitled)",
    summary: str(p.summary),
    status: str(p.status),
    expedited: Boolean(p.expedited),
    proposer: str(p.proposer),
    messages: (Array.isArray(p.messages) ? p.messages : []).map((m) => str(m?.["@type"]).split(".").pop()),
    submitTime: str(p.submit_time),
    depositEndTime: str(p.deposit_end_time),
    votingStartTime: str(p.voting_start_time),
    votingEndTime: str(p.voting_end_time),
    totalDeposit: (p.total_deposit ?? []).find((c) => c.denom === UERTH)?.amount ?? "0",
    finalTally: toTally(p.final_tally_result),
  };
}

/** The most recent proposals, newest first. Null when the read fails. */
export async function proposals(limit = 50) {
  const data = await getOr(
    `/cosmos/gov/v1/proposals?pagination.limit=${limit}&pagination.reverse=true`,
    null,
  );
  if (!data) return null;
  return (data.proposals ?? []).map(toProposal).sort((a, b) => b.id - a.id);
}

/** The live stake tally (transparent + private) of a proposal in voting. */
export async function tally(proposalId) {
  const data = await getOr(seg`/cosmos/gov/v1/proposals/${proposalId}/tally`, null);
  return data ? toTally(data.tally) : null;
}

/** Minimum deposit (uerth) and governance thresholds. */
export async function params() {
  const data = await getOr("/cosmos/gov/v1/params/deposit", null);
  const p = data?.params;
  if (!p) return null;
  return {
    minDeposit: (p.min_deposit ?? []).find((c) => c.denom === UERTH)?.amount ?? "0",
    quorum: Number(p.quorum ?? 0),
    threshold: Number(p.threshold ?? 0),
    vetoThreshold: Number(p.veto_threshold ?? 0),
  };
}
