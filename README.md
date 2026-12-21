# Earth Network Web App (`erth.network`)

The official website, live network dashboard, handle directory, chain explorer, and Earth Wallet browser companion for **Earth Network** (`earth-3`).

> **People are private; power and public money are public.**

## Architecture & Privacy

Every private action on Earth—passport proof-of-personhood registration, daily ANML claims, shielded transfers, private staking, Caretaker splits, and human Assembly votes—is proven locally on-device with UltraHonk zero-knowledge proofs inside **Earth Wallet** (iOS, Android, or Chrome browser extension).

- **Read-only by default:** Browse live chain metrics, pools, governance, handles, and the block explorer with zero cookies, zero `localStorage`, zero analytics, and zero third-party scripts or fonts.
- **Optional non-custodial browser wallet (`window.earth`):** When Earth Wallet browser extension is installed and explicitly approved by the user, `/wallet`, `/markets`, `/anml`, `/govern`, and `/handles` delegate shielded transactions and `erthpay1…` payment disclosure verification directly to the extension. Spend keys (`ask`, `id_secret`) and recovery phrases never leave the wallet.
- **Direct public reads** from `lcd.erth.network`, `rpc.erth.network`, and `api.erth.network` (`earth-3`).

## Routes

- `/` — Flagship landing page with live chain metrics, interactive Earth Wallet preview, the Four Pillars, privacy boundary, and app showcase (`/#get-app`)
- `/wallet` — Connect Earth Wallet browser extension (`window.earth`), view shielded & public balances, send/shield tokens, and verify `erthpay1…` payment disclosures
- `/earn` — Live staking APR, active validators, liquidity pools, and exact swap quote preview (`?tab=liquidity`)
- `/govern` — Unified governance hub for Caretaker Fund, Groundworks Fund, and chain proposals (`?tab=groundworks`, `?tab=proposals`)
- `/network` — Unified live network overview
- `/anml` — ANML supply, shielded turnstile, spot price, and daily buyback-burn details
- `/markets` — Hub-and-spoke AMM pools, APR breakdown, swap quote simulator, POL schedules, and auction status
- `/stake-erth` — Validators, epoch clock, and private staking (`derth`) books
- `/governance` — Bicameral proposals (`x/gov` stake tally + `x/assembly` human tally) and removal ballots
- `/caretaker-fund` & `/groundworks-fund` — Live allocation slates for both 1 ERTH/sec collective streams
- `/handles` — Full-directory client-side `@handle` lookup verified against the chain
- `/explorer` (+ `/registrations`, `/shielded`, `/validators`, `/burns`, `/block/:height`, `/tx/:hash`, `/account/:address`)
- `/ref/:handle` — Referral landing page (zero network lookup; opens Earth Wallet via App Links / universal links when installed)
- `/privacy-policy` — Plain-English privacy policy

## Development

```bash
npm install
npm run dev        # http://localhost:3000
npm run lint       # ESLint check
npm run check      # run all chain, AMM, handle & viewing-key checks
npm run build      # production bundle -> build/
```

Point dev proxies at mainnet (`earth-3`) with:

```bash
EARTH_LCD=https://lcd.erth.network EARTH_RPC=https://rpc.erth.network EARTH_API=https://api.erth.network npm run dev
```

### Optional Environment Variables

| Variable | Purpose | Default |
| --- | --- | --- |
| `VITE_EARTH_LCD` | Production LCD endpoint | `https://lcd.erth.network` |
| `VITE_EARTH_RPC` | Production CometBFT RPC | `https://rpc.erth.network` |
| `VITE_EARTH_API` | Privacy backend (handle directory stream) | `https://api.erth.network` |
| `VITE_PLAY_STORE_URL` | Direct Google Play link for Earth Wallet | Google Play Store listing |
| `VITE_APP_STORE_URL` | Direct Apple App Store link for Earth Wallet | Empty (falls back to `VITE_MOBILE_RELEASES_URL`) |
| `VITE_MOBILE_RELEASES_URL` | Fallback mobile releases URL | `https://github.com/zenopie/earth-network-mobile/releases` |
| `VITE_DOCS_URL` | Documentation URL | `https://docs.erth.network` |
| `VITE_GITHUB_URL` | Chain repository URL | `https://github.com/zenopie/earth-network-chain` |
