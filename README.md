# Earth Network Website (`erth.network`)

The official read-only landing site, live network dashboard, handle directory, and chain explorer for **Earth Network** (`earth-2`).

> **People are private; power and public money are public.**

## Why Read-Only

Every private action on Earth—passport proof-of-personhood registration, daily ANML claims, shielded transfers, private staking, Caretaker splits, and human Assembly votes—requires an on-device zero-knowledge proof generated inside **Earth Wallet** (Android & iOS).

By keeping the web interface strictly read-only:
- **Zero wallet connections or transaction signing** (no Keplr, no generated protos, no JS Poseidon2/encryption duplication)
- **Zero cookies, zero `localStorage`, zero analytics, zero third-party scripts or fonts**
- **Direct public reads** from `lcd.erth.network`, `rpc.erth.network`, and `api.erth.network`

## Routes

- `/` — Flagship landing page with live chain metrics, interactive Earth Wallet preview, the Four Pillars, privacy boundary, and mobile app download showcase (`/#get-app`)
- `/earn` — Live staking APR, active validators, liquidity pools, and exact swap quote preview (`?tab=liquidity`)
- `/govern` — Unified governance hub for Caretaker Fund, Groundworks Fund, and chain proposals (`?tab=groundworks`, `?tab=proposals`)
- `/network` — Unified live network overview
- `/anml` — ANML supply, shielded turnstile, spot price, and daily buyback-burn details
- `/markets` — Hub-and-spoke AMM pools, APR breakdown, read-only swap quote simulator, POL schedules, and auction status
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
npm run check      # run all read-only chain checks
npm run build      # production bundle -> build/
```

Point dev proxies at mainnet with:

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
