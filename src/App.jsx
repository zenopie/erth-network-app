import React, { Suspense, lazy } from "react";
import { BrowserRouter as Router, Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./components/AppShell";
import { WalletProvider } from "./wallet/WalletContext";
import Home from "./pages/Home";
import Wallet from "./pages/Wallet";
import Earn from "./pages/Earn";
import GovernHub from "./pages/GovernHub";
import Network from "./pages/Network";
import Anml from "./pages/Anml";
import Markets from "./pages/Markets";
import StakeErth from "./pages/StakeErth";
import Governance from "./pages/Governance";
import CaretakerFund from "./pages/CaretakerFund";
import GroundworksFund from "./pages/GroundworksFund";
import Handles from "./pages/Handles";
import Referral from "./pages/Referral";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import Explorer from "./pages/Explorer";
import ExplorerBlock from "./pages/ExplorerBlock";
import ExplorerTx from "./pages/ExplorerTx";
import ExplorerAccount from "./pages/ExplorerAccount";
import ExplorerValidators from "./pages/ExplorerValidators";
import ExplorerBurns from "./pages/ExplorerBurns";
import ExplorerShielded from "./pages/ExplorerShielded";

const ExplorerRegistrations = lazy(() => import("./pages/ExplorerRegistrations"));

export default function App() {
  return (
    <WalletProvider>
      <Router>
        <AppShell>
          <Suspense fallback={<div className="page-wrap empty-state">Loading…</div>}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/wallet" element={<Wallet />} />
            <Route path="/earn" element={<Earn />} />
            <Route path="/govern" element={<GovernHub />} />
            <Route path="/network" element={<Network />} />
            <Route path="/anml" element={<Anml />} />
            <Route path="/markets" element={<Markets />} />
            <Route path="/stake-erth" element={<StakeErth />} />
            <Route path="/governance" element={<Governance />} />
            <Route path="/caretaker-fund" element={<CaretakerFund />} />
            <Route path="/groundworks-fund" element={<GroundworksFund />} />
            <Route path="/handles" element={<Handles />} />
            <Route path="/ref/:handle" element={<Referral />} />
            <Route path="/privacy-policy" element={<PrivacyPolicy />} />

            {/* Explorer */}
            <Route path="/explorer" element={<Explorer />} />
            <Route path="/explorer/registrations" element={<ExplorerRegistrations />} />
            <Route path="/explorer/validators" element={<ExplorerValidators />} />
            <Route path="/explorer/burns" element={<ExplorerBurns />} />
            <Route path="/explorer/shielded" element={<ExplorerShielded />} />
            <Route path="/explorer/block/:height" element={<ExplorerBlock />} />
            <Route path="/explorer/tx/:hash" element={<ExplorerTx />} />
            <Route path="/explorer/account/:address" element={<ExplorerAccount />} />

            {/* Backwards-compatible redirects */}
            <Route path="/about" element={<Navigate to="/" replace />} />
            <Route path="/swap-tokens" element={<Navigate to="/markets" replace />} />
            <Route path="/liquidity-auction" element={<Navigate to="/markets" replace />} />
            <Route path="/shield" element={<Navigate to="/explorer/shielded" replace />} />
            <Route path="/anml-claim" element={<Navigate to="/anml" replace />} />
            <Route path="/public-benefit-fund" element={<Navigate to="/caretaker-fund" replace />} />
            <Route path="/deflation-fund" element={<Navigate to="/groundworks-fund" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </AppShell>
      </Router>
    </WalletProvider>
  );
}
