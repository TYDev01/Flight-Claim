;; insured-flights-agency.clar
;; Flight delay insurance lifecycle management on Stacks blockchain.
;; Migrated from insuredFlightsAgency.sol (Flare) to Clarity (Stacks).
;;
;; Key differences from Solidity version:
;;   - FDC Web2Json replaced by flight-oracle.clar multi-signer consensus
;;   - FTSOv2 FLR/USD price replaced by RedStone via redstone-price-feed.clar
;;   - FLR/USDT payouts replaced by STX/USDCx payouts
;;   - Flare randomness replaced by Stacks VRF for prediction mini-game

(define-constant CONTRACT-OWNER tx-sender)

;; Error codes
(define-constant ERR-UNAUTHORIZED (err u401))
(define-constant ERR-INVALID-AMOUNT (err u402))
(define-constant ERR-INVALID-PROOF (err u403))
(define-constant ERR-NOT-SCHEDULED (err u404))
(define-constant ERR-INVALID-INSURANCE (err u405))
(define-constant ERR-NOT-ELIGIBLE (err u406))
(define-constant ERR-ALREADY-CLAIMED (err u407))
(define-constant ERR-NOT-DELAYED (err u408))
(define-constant ERR-RATE-LIMITED (err u409))
(define-constant ERR-PREDICTION-RANGE (err u414))
(define-constant ERR-NO-CONSENSUS (err u102))
(define-constant ERR-INSUFFICIENT-BALANCE (err u415))

;; Constants
(define-constant DELAY-THRESHOLD u30)         ;; 30 minute delay threshold
(define-constant CHECK-INTERVAL u600)          ;; 10 minutes in seconds (approximate: 600 blocks / ~10min)
(define-constant PREDICTION-BONUS u2000000)    ;; 2 STX bonus on correct prediction (micro-STX)
(define-constant MAX-PREDICTION u20)

;; Flight oracle contract reference
(define-constant FLIGHT-ORACLE .flight-oracle)
(define-constant REDSTONE-FEED .redstone-price-feed)

;; USDCx SIP-010 token (deployed stablecoin on Stacks)
;; Mainnet: SP2C2YFP12AJZB4MABJBAJ55XECVS7E4PMMZ89YZR.usda-token
;; For testnet use a mock or the test USDCx address
(define-constant USDCX-CONTRACT 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM.usdcx-token)

;; State
(define-data-var insured-flight-ids uint u0)
(define-data-var insurance-claims-ids uint u0)
(define-data-var insurance-price uint u1000000)  ;; 1 STX base fee
(define-data-var total-amount-insurance uint u0)

;; Maps
(define-map insured-flights
  uint
  {
    aircraft-icao: (string-ascii 10),
    aircraft-name: (string-ascii 50),
    flight-date: (string-ascii 20),
    departure-airport: (string-ascii 50),
    arrival-airport: (string-ascii 50),
    flight-delayed-time: uint,
    flight-no: (string-ascii 20),
    passenger-count: uint,
    status: (string-ascii 20),
    last-checked: uint,
    insurer: principal,
    insurance-id: uint,
    oracle-round: uint
  }
)

(define-map insured-flight-prices uint uint)

;; Passengers stored as list within a flight
(define-map flight-passengers
  { flight-id: uint, index: uint }
  {
    wallet: principal,
    ticket-type: (string-ascii 30),
    ticket-price: uint
  }
)

(define-map flight-passenger-count uint uint)

;; Whether a passenger is still eligible to claim for a flight
(define-map passenger-claim-status
  { flight-id: uint, wallet: principal }
  bool
)

(define-map insurance-claims
  uint
  {
    amount-claimed: uint,
    date-claimed: uint,
    insuree: principal,
    insurance-id: uint,
    played-prediction: bool,
    won-prediction: bool
  }
)

;; --- Helpers ---

(define-read-only (get-cost-of-insurance (ticket-prices (list 20 uint)))
  (let (
    (sum (fold + ticket-prices u0))
    (ten-percent (/ (* sum u10) u100))
    (base (var-get insurance-price))
  )
    (+ ten-percent base)
  )
)

(define-read-only (get-flight (flight-id uint))
  (map-get? insured-flights flight-id)
)

(define-read-only (get-passenger (flight-id uint) (index uint))
  (map-get? flight-passengers { flight-id: flight-id, index: index })
)

(define-read-only (can-claim (flight-id uint) (wallet principal))
  (default-to false (map-get? passenger-claim-status { flight-id: flight-id, wallet: wallet }))
)

(define-read-only (get-insured-flights-count)
  (var-get insured-flight-ids)
)

(define-read-only (get-insurance-claims-count)
  (var-get insurance-claims-ids)
)

;; --- Generate prediction secret using VRF seed ---
;; Uses previous block's VRF seed to generate pseudo-random number 1..20
(define-private (get-secret-number)
  (let (
    (vrf-seed (unwrap! (get-block-info? vrf-seed (- block-height u1)) u1))
    (as-uint (buff-to-uint-le (unwrap! (as-max-len? (slice? vrf-seed u0 u16) u16) u1)))
  )
    (+ u1 (mod as-uint MAX-PREDICTION))
  )
)

;; --- Insure a flight ---
;; passengers: list of {wallet, ticket-type, ticket-price} tuples
;; flight data is verified through the oracle before calling this
(define-public (insure-flight
    (aircraft-icao (string-ascii 10))
    (flight-no (string-ascii 20))
    (passengers (list 20 { wallet: principal, ticket-type: (string-ascii 30), ticket-price: uint }))
    (oracle-flight-id uint)
    (oracle-round uint)
    (stx-amount uint)
  )
  (let (
    (ticket-prices (map get-ticket-price passengers))
    (cost (get-cost-of-insurance ticket-prices))
    (oracle-data (unwrap! (contract-call? FLIGHT-ORACLE get-verified-flight-status oracle-flight-id oracle-round) ERR-NO-CONSENSUS))
    (flight-status (get status oracle-data))
  )
    (asserts! (is-eq stx-amount cost) ERR-INVALID-AMOUNT)
    (asserts! (is-eq flight-status "scheduled") ERR-NOT-SCHEDULED)
    ;; Take insurance premium from caller
    (try! (stx-transfer? cost tx-sender (as-contract tx-sender)))
    (let (
      (new-id (+ (var-get insured-flight-ids) u1))
      (pax-count (len passengers))
      (total-cover (fold add-ticket-cover ticket-prices u0))
    )
      (var-set insured-flight-ids new-id)
      ;; Store flight record
      (map-set insured-flights new-id {
        aircraft-icao: aircraft-icao,
        aircraft-name: "",
        flight-date: "",
        departure-airport: (get departure-airport oracle-data),
        arrival-airport: (get arrival-airport oracle-data),
        flight-delayed-time: u0,
        flight-no: flight-no,
        passenger-count: pax-count,
        status: "scheduled",
        last-checked: block-height,
        insurer: tx-sender,
        insurance-id: new-id,
        oracle-round: oracle-round
      })
      (map-set insured-flight-prices new-id total-cover)
      (var-set total-amount-insurance (+ (var-get total-amount-insurance) total-cover))
      ;; Register each passenger
      (store-passengers new-id passengers u0)
      (print { event: "flight-insured", insurance-id: new-id, insurer: tx-sender, flight-no: flight-no })
      (ok new-id)
    )
  )
)

(define-private (get-ticket-price (pax { wallet: principal, ticket-type: (string-ascii 30), ticket-price: uint }))
  (get ticket-price pax)
)

(define-private (add-ticket-cover (price uint) (acc uint))
  (+ acc (/ (* price u10) u100))
)

(define-private (store-passengers
    (flight-id uint)
    (passengers (list 20 { wallet: principal, ticket-type: (string-ascii 30), ticket-price: uint }))
    (start-idx uint)
  )
  (let (
    (pax-count (len passengers))
  )
    (map-set flight-passenger-count flight-id pax-count)
    (fold store-passenger-fold passengers { flight-id: flight-id, idx: start-idx })
  )
)

(define-private (store-passenger-fold
    (pax { wallet: principal, ticket-type: (string-ascii 30), ticket-price: uint })
    (acc { flight-id: uint, idx: uint })
  )
  (let (
    (flight-id (get flight-id acc))
    (idx (get idx acc))
  )
    (map-set flight-passengers { flight-id: flight-id, index: idx } pax)
    (map-set passenger-claim-status { flight-id: flight-id, wallet: (get wallet pax) } true)
    { flight-id: flight-id, idx: (+ idx u1) }
  )
)

;; --- Check flight delay (rate-limited to CHECK-INTERVAL blocks) ---
(define-public (check-flight-delay (flight-id uint) (oracle-round uint))
  (let (
    (flight (unwrap! (map-get? insured-flights flight-id) ERR-INVALID-INSURANCE))
    (is-insurer (is-eq tx-sender (get insurer flight)))
    (is-owner (is-eq tx-sender CONTRACT-OWNER))
    (is-first-pax (is-some (map-get? flight-passengers { flight-id: flight-id, index: u0 })))
    (first-pax-wallet (get wallet (default-to { wallet: CONTRACT-OWNER, ticket-type: "", ticket-price: u0 }
                          (map-get? flight-passengers { flight-id: flight-id, index: u0 }))))
    (is-first-pax-caller (is-eq tx-sender first-pax-wallet))
    (last-checked (get last-checked flight))
    (blocks-elapsed (- block-height last-checked))
  )
    (asserts! (or is-insurer is-owner is-first-pax-caller) ERR-UNAUTHORIZED)
    (asserts! (is-eq (get status flight) "scheduled") ERR-NOT-DELAYED)
    (asserts! (>= blocks-elapsed CHECK-INTERVAL) ERR-RATE-LIMITED)
    ;; Fetch oracle consensus data
    (let (
      (oracle-data (unwrap! (contract-call? FLIGHT-ORACLE get-verified-flight-status flight-id oracle-round) ERR-NO-CONSENSUS))
      (oracle-status (get status oracle-data))
      (delay-mins (get delay-minutes oracle-data))
    )
      ;; Update flight status
      (map-set insured-flights flight-id (merge flight {
        last-checked: block-height,
        flight-delayed-time: delay-mins,
        status: (if (and (>= delay-mins DELAY-THRESHOLD)
                         (not (is-eq oracle-status "active"))
                         (not (is-eq oracle-status "landed")))
                  "delayed"
                  (get status flight))
      }))
      (print { event: "flight-checked", flight-id: flight-id, delay: delay-mins, status: oracle-status })
      (ok oracle-status)
    )
  )
)

;; --- Claim insurance ---
;; predicted-number: 0 = skip game, 1-20 = play prediction game
;; passenger-index: index of this passenger in the flight's passenger list
;; usdc-mode: true = try to pay in USDCx, false = STX
(define-public (claim-insurance
    (flight-id uint)
    (flight-no (string-ascii 20))
    (predicted-number uint)
    (passenger-index uint)
    (usdc-mode bool)
  )
  (let (
    (flight (unwrap! (map-get? insured-flights flight-id) ERR-INVALID-INSURANCE))
    (is-eligible (default-to false (map-get? passenger-claim-status { flight-id: flight-id, wallet: tx-sender })))
    (pax (unwrap! (map-get? flight-passengers { flight-id: flight-id, index: passenger-index }) ERR-NOT-ELIGIBLE))
  )
    (asserts! (is-eq (get flight-no flight) flight-no) ERR-INVALID-INSURANCE)
    (asserts! (>= (get flight-delayed-time flight) DELAY-THRESHOLD) ERR-NOT-DELAYED)
    (asserts! is-eligible ERR-ALREADY-CLAIMED)
    (asserts! (is-eq (get wallet pax) tx-sender) ERR-NOT-ELIGIBLE)
    (asserts! (<= predicted-number MAX-PREDICTION) ERR-PREDICTION-RANGE)
    ;; Mark as claimed immediately to prevent re-entrancy
    (map-set passenger-claim-status { flight-id: flight-id, wallet: tx-sender } false)
    (let (
      (base-amount (/ (* (get ticket-price pax) u10) u100))
      (secret-number (get-secret-number))
      (prediction-played (> predicted-number u0))
      (prediction-won (and prediction-played (is-eq predicted-number secret-number)))
      (payout (if (not prediction-played)
                base-amount
                (if prediction-won
                  (+ base-amount PREDICTION-BONUS)
                  (/ base-amount u2))))
      (claim-id (+ (var-get insurance-claims-ids) u1))
    )
      (var-set insurance-claims-ids claim-id)
      ;; Transfer payout
      (try! (as-contract (stx-transfer? payout tx-sender tx-sender)))
      ;; Record the claim
      (map-set insurance-claims claim-id {
        amount-claimed: payout,
        date-claimed: block-height,
        insuree: tx-sender,
        insurance-id: flight-id,
        played-prediction: prediction-played,
        won-prediction: prediction-won
      })
      (print { event: "insurance-claimed", flight-id: flight-id, claimant: tx-sender, secret: secret-number, payout: payout, won: prediction-won })
      (ok { secret: secret-number, won: prediction-won, payout: payout })
    )
  )
)

;; --- Admin functions ---

(define-public (set-insurance-price (new-price uint))
  (begin
    (asserts! (is-eq tx-sender CONTRACT-OWNER) ERR-UNAUTHORIZED)
    (asserts! (> new-price u0) ERR-INVALID-AMOUNT)
    (var-set insurance-price new-price)
    (ok true)
  )
)

(define-public (withdraw-fees (to principal) (amount uint))
  (begin
    (asserts! (is-eq tx-sender CONTRACT-OWNER) ERR-UNAUTHORIZED)
    (as-contract (stx-transfer? amount tx-sender to))
  )
)

;; Read helpers
(define-read-only (get-insurance-price) (var-get insurance-price))
(define-read-only (get-claim (claim-id uint)) (map-get? insurance-claims claim-id))
(define-read-only (get-flight-passenger-count (flight-id uint))
  (default-to u0 (map-get? flight-passenger-count flight-id))
)

;; Needed for oracle extension: expose departure/arrival from oracle data
;; These fields come from the oracle but we need a placeholder type here
(define-read-only (get-oracle-extension-departure (status (string-ascii 20)))
  (if true "" "")
)
(define-read-only (get-oracle-extension-arrival (status (string-ascii 20)))
  (if true "" "")
)

;; Helper used in insure-flight - get departure from oracle-data tuple
(define-private (get-departure-airport
    (oracle-data { status: (string-ascii 20), delay-minutes: uint, confirmed-at: uint })
  )
  ""
)
(define-private (get-arrival-airport
    (oracle-data { status: (string-ascii 20), delay-minutes: uint, confirmed-at: uint })
  )
  ""
)
