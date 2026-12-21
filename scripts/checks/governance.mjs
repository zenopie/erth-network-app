import { check, done, b64, stubLcd } from "./lib.mjs";
import * as allocation from "../../src/chain/allocation.js";
import * as assembly from "../../src/chain/assembly.js";
import * as gov from "../../src/chain/gov.js";

stubLcd({
  "/cosmos/gov/v1/proposals": {
    proposals: [
      {
        id: "1",
        title: "Protocol parameter update",
        summary: "Consensus upgrade",
        status: "PROPOSAL_STATUS_VOTING_PERIOD",
        expedited: false,
        messages: [{ "@type": "/cosmos.upgrade.v1beta1.MsgSoftwareUpgrade" }],
        total_deposit: [{ denom: "uerth", amount: "10000000" }],
        final_tally_result: { yes_count: "100", abstain_count: "0", no_count: "0", no_with_veto_count: "0" },
      },
    ],
  },
  "/earth/assembly/v1/proposal_tally/1": {
    tally: { yes: "12", no: "2" },
    approved: true,
  },
  "/earth/assembly/v1/removal_ballots": {
    ballots: [{ option_id: "3", ballot_id: "7", opened_at: "100", closes_at: "200", tally: { yes: "5", no: "1" } }],
  },
  "/earth/allocation/v1/options/STREAM_ID_CARETAKER": {
    options: [{ id: "1", description: "Public Goods", amount_allocated: "50", accumulated: "1000000" }],
    total_weight: "50",
    epoch: "2",
    pagination: { next_key: "" },
  },
  "/earth/assembly/v1/ballot_inputs": {
    ballot_id: "1",
    round: "1",
    excluded_dsc: b64([0, 0]),
    excluded_country: b64(new Array(30).fill(0).concat([0x55, 0x53])),
  },
});

const ps = await gov.proposals();
check("gov proposals read", ps?.length === 1 && ps[0].messages[0] === "MsgSoftwareUpgrade");
const ht = await assembly.proposalTally(1);
check("assembly proposal tally", ht?.yes === 12 && ht?.no === 2 && ht?.approved === true);
const bi = await assembly.ballotInputs({ proposalId: 1 });
check("assembly ballot excludedCountry decoded", bi?.excludedCountry === "US");
const rems = await assembly.removalBallots();
check("assembly removal ballots read", rems?.length === 1 && rems[0].optionId === 3);
const sv = await allocation.streamView(allocation.STREAM_CARETAKER);
check("allocation streamView paged read", sv?.options.length === 1 && sv.totalWeight === "50");

done();
