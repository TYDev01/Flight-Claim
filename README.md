# FlightClaim — Bitcoin L2 Flight Delay Insurance

FlightClaim represents a paradigm shift in the flight insurance industry, leveraging blockchain technology on the Stacks ecosystem to create a transparent, efficient, and trustless system for flight delay compensation. This innovative platform addresses the longstanding frustrations of traditional flight insurance: complex claim processes, delayed payouts, and lack of transparency. It allows passengers to play a mini game of predicting numbers and winning STX token prizes
## Architecture

```
flightclaim/
├── contracts/                  # Clarity smart contracts
│   ├── redstone-price-feed.clar  # STX/USD price via RedStone oracle
│   ├── flight-oracle.clar        # 3-of-5 multi-signer flight data oracle
│   ├── insured-flights-agency.clar # Core insurance logic
│   ├── lucky-spin.clar           # VRF + commit-reveal roulette game
│   └── battle-ship.clar          # VRF + commit-reveal drone-drop game
├── backend/                    # Node.js oracle service
│   ├── oracle-node.ts            # Polls AviationStack, submits to flight-oracle.clar
│   ├── redstone-relay.ts         # REST endpoint for signed RedStone price packages
│   └── .env.example
├── frontend/                   # React + Stacks frontend
│   └── src/
│       ├── hooks/                # useStacksWallet, useInsurance, useLuckySpin, useBattleShip
│       ├── utils/                # stacksClient.ts, redstoneClient.ts
│       └── routes/               # Home, Dashboard, InsureFlight, Claims, LuckySpin, BattleShip, Wallet
├── tests/                      # Clarinet (vitest) tests
├── deploy/                     # Deployment script
│   └── deploy.ts
└── Clarinet.toml
```


## Branches & CI/CD

| Branch | Contents | CI |
|---|---|---|
| `contracts` | Clarity contracts + tests | Clarinet check → vitest → auto-PR to main |
| `backend` | Oracle service | TypeScript build → auto-PR to main |
| `frontend` | React frontend | TypeScript + Vite build → auto-PR to main |
| `main` | Stable release | Auto-merge PRs when no conflicts |

## Quick Start

### Contracts
```bash
# Install Clarinet: https://docs.hiro.so/clarinet/getting-started
clarinet check
cd tests && npm install && npm test
```

### Backend
```bash
cd backend
cp .env.example .env
# Fill in AVIATIONSTACK_API_KEY, SIGNER_PRIVATE_KEY, etc.
npm install
npm run dev          # Oracle node
npm run dev:relay    # RedStone price relay
```

### Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

### Deploy to Testnet
```bash
cd deploy
npm install
# Set SIGNER_PRIVATE_KEY in backend/.env
npm run deploy
```

## Insurance Flow

1. Oracle nodes independently query AviationStack API every 10 min
2. Each oracle submits findings to `flight-oracle.clar`
3. Contract reaches consensus when 3-of-5 signers agree
4. User calls `insure-flight` — pays 10% of ticket price + 1 STX base fee
5. After departure, oracle checks flight status
6. If delay ≥ 30 min, user calls `claim-insurance`
7. Optionally play prediction game: guess 1–20 → win 2 STX bonus, or lose 50%

## Games

### Lucky Spin (commit-reveal VRF)
1. **Commit**: Pick 5 numbers (1–20), stake up to 2 STX, submit hash(secret + VRF)
2. **Reveal** (next block): reveal secret → contract generates 5 numbers using VRF + secret
3. Match 3 → 5x | Match 4 → 10x | Match 5 → 25x

### BattleShip (commit-reveal VRF)
1. **Commit**: Pick a box (0–15), stake up to 2 STX
2. **Reveal** (next block): contract derives drone drop position from VRF + secret
3. Correct prediction → 2x stake

## Security

- All Clarity error codes are `(err uint)` — no `unwrap-panic` in production paths
- Commit-reveal prevents miner front-running in games
- Oracle requires 3-of-5 trusted signer consensus
- RedStone price timestamps validated to be within 3 minutes
- Re-entrancy prevented: passenger claim status flipped before payout
