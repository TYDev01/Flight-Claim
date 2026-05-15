;; battle-ship.clar
;; BattleShip drone-drop prediction game on Stacks blockchain.
;; Uses VRF + commit-reveal for verifiable randomness.
;; Migrated from BattleShip.sol (Flare Secure Randomness) to Stacks native VRF.

(define-constant CONTRACT-OWNER tx-sender)

;; Error codes
(define-constant ERR-UNAUTHORIZED (err u401))
(define-constant ERR-ZERO-VALUE (err u450))
(define-constant ERR-MAX-STAKE (err u451))
(define-constant ERR-OUT-OF-RANGE (err u452))
(define-constant ERR-ALREADY-COMMITTED (err u453))
(define-constant ERR-NOT-COMMITTED (err u454))
(define-constant ERR-WRONG-SECRET (err u455))
(define-constant ERR-TOO-EARLY (err u456))
(define-constant ERR-PAYOUT-FAILED (err u457))
(define-constant ERR-ALREADY-REVEALED (err u458))

;; Game constants
(define-constant MAX-DROP-AMOUNT u2000000)  ;; 2 STX in micro-STX
(define-constant MAX-BOXES u15)              ;; 0..15 inclusive (16 boxes)

;; Commit-reveal map
(define-map pending-commits
  principal
  {
    commitment: (buff 32),
    stake: uint,
    prediction: uint,
    commit-block: uint,
    revealed: bool
  }
)

;; Battle history
(define-map user-battle-count principal uint)
(define-map user-battles
  { player: principal, index: uint }
  {
    prediction: uint,
    target: uint,
    hit: bool,
    stake: uint,
    prize: uint,
    block: uint
  }
)

(define-map unpaid-wins principal uint)

;; --- Commit phase ---
(define-public (commit-drop
    (commitment (buff 32))
    (prediction uint)
    (stake uint)
  )
  (let (
    (existing (map-get? pending-commits tx-sender))
  )
    (asserts! (is-none existing) ERR-ALREADY-COMMITTED)
    (asserts! (> stake u0) ERR-ZERO-VALUE)
    (asserts! (<= stake MAX-DROP-AMOUNT) ERR-MAX-STAKE)
    (asserts! (<= prediction MAX-BOXES) ERR-OUT-OF-RANGE)
    (try! (stx-transfer? stake tx-sender (as-contract tx-sender)))
    (map-set pending-commits tx-sender {
      commitment: commitment,
      stake: stake,
      prediction: prediction,
      commit-block: block-height,
      revealed: false
    })
    (print { event: "drop-committed", player: tx-sender, prediction: prediction, commit-block: block-height })
    (ok true)
  )
)

;; --- Reveal phase ---
(define-public (reveal-drop (user-secret (buff 32)))
  (let (
    (commit (unwrap! (map-get? pending-commits tx-sender) ERR-NOT-COMMITTED))
    (commit-block (get commit-block commit))
    (stake (get stake commit))
    (prediction (get prediction commit))
  )
    (asserts! (not (get revealed commit)) ERR-ALREADY-REVEALED)
    (asserts! (> block-height commit-block) ERR-TOO-EARLY)
    (let (
      (reveal-block (+ commit-block u1))
      (vrf-seed (unwrap! (get-block-info? vrf-seed reveal-block) ERR-TOO-EARLY))
      (commit-vrf (unwrap! (get-block-info? vrf-seed commit-block) ERR-TOO-EARLY))
      (expected-commit (sha256 (concat user-secret commit-vrf)))
    )
      (asserts! (is-eq expected-commit (get commitment commit)) ERR-WRONG-SECRET)
      (let (
        (combined-seed (sha256 (concat user-secret vrf-seed)))
        (seed-uint (buff-to-uint-le (unwrap-panic (as-max-len? (unwrap-panic (slice? combined-seed u0 u16)) u16))))
        (target (mod seed-uint (+ MAX-BOXES u1)))
        (hit (is-eq prediction target))
        (prize (if hit (* stake u2) u0))
        (battle-idx (default-to u0 (map-get? user-battle-count tx-sender)))
      )
        (map-set pending-commits tx-sender (merge commit { revealed: true }))
        (map-set user-battles { player: tx-sender, index: battle-idx } {
          prediction: prediction,
          target: target,
          hit: hit,
          stake: stake,
          prize: prize,
          block: block-height
        })
        (map-set user-battle-count tx-sender (+ battle-idx u1))
        ;; Payout on hit
        (if hit
          (if (>= (stx-get-balance (as-contract tx-sender)) prize)
            (try! (as-contract (stx-transfer? prize tx-sender tx-sender)))
            (map-set unpaid-wins tx-sender (+ (default-to u0 (map-get? unpaid-wins tx-sender)) prize))
          )
          false
        )
        (map-delete pending-commits tx-sender)
        (print { event: "drop-revealed", player: tx-sender, prediction: prediction, target: target, hit: hit, prize: prize })
        (ok { target: target, hit: hit, prize: prize })
      )
    )
  )
)

;; --- Claim unpaid wins ---
(define-public (claim-wins (amount uint))
  (let (
    (owed (default-to u0 (map-get? unpaid-wins tx-sender)))
  )
    (asserts! (> amount u0) ERR-ZERO-VALUE)
    (asserts! (<= amount owed) ERR-MAX-STAKE)
    (asserts! (>= (stx-get-balance (as-contract tx-sender)) amount) ERR-PAYOUT-FAILED)
    (map-set unpaid-wins tx-sender (- owed amount))
    (as-contract (stx-transfer? amount tx-sender tx-sender))
  )
)

;; --- Admin ---
(define-public (withdraw-all)
  (begin
    (asserts! (is-eq tx-sender CONTRACT-OWNER) ERR-UNAUTHORIZED)
    (let ((bal (stx-get-balance (as-contract tx-sender))))
      (as-contract (stx-transfer? bal tx-sender CONTRACT-OWNER))
    )
  )
)

;; --- Read-only ---
(define-read-only (get-pending-commit (player principal))
  (map-get? pending-commits player)
)

(define-read-only (get-unpaid-wins (player principal))
  (default-to u0 (map-get? unpaid-wins player))
)

(define-read-only (get-battle-count (player principal))
  (default-to u0 (map-get? user-battle-count player))
)

(define-read-only (get-battle (player principal) (index uint))
  (map-get? user-battles { player: player, index: index })
)
