;; lucky-spin.clar
;; LuckySpin roulette game on Stacks blockchain.
;; Uses VRF + commit-reveal for verifiable, manipulation-resistant randomness.
;; Migrated from LuckySpin.sol (Flare Secure Randomness) to Stacks native VRF.

(define-constant CONTRACT-OWNER tx-sender)

;; Error codes
(define-constant ERR-UNAUTHORIZED (err u401))
(define-constant ERR-ZERO-VALUE (err u430))
(define-constant ERR-MAX-STAKE (err u431))
(define-constant ERR-WRONG-COUNT (err u432))
(define-constant ERR-OUT-OF-RANGE (err u433))
(define-constant ERR-ALREADY-COMMITTED (err u434))
(define-constant ERR-NOT-COMMITTED (err u435))
(define-constant ERR-WRONG-SECRET (err u436))
(define-constant ERR-TOO-EARLY (err u437))
(define-constant ERR-PAYOUT-FAILED (err u438))
(define-constant ERR-ALREADY-REVEALED (err u439))

;; Game constants
(define-constant MAX-STAKE-AMOUNT u2000000)  ;; 2 STX in micro-STX
(define-constant MAX-NUM-PER-SPIN u20)
(define-constant MAX-PREDICTIONS u5)

;; Commit-reveal: user commits in block N, reveals in block N+1 or later
(define-map pending-commits
  principal
  {
    commitment: (buff 32),
    stake: uint,
    predictions: (list 5 uint),
    commit-block: uint,
    revealed: bool
  }
)

;; Spin history per user
(define-map user-spin-count principal uint)
(define-map user-spins
  { player: principal, index: uint }
  {
    predictions: (list 5 uint),
    targets: (list 5 uint),
    matches: uint,
    won: bool,
    stake: uint,
    prize: uint,
    block: uint
  }
)

(define-map unpaid-wins principal uint)

;; --- Commit phase ---
;; User commits: hash(concat(user-secret, vrf-seed-of-current-block))
;; stake + predictions stored for the reveal phase
(define-public (commit-spin
    (commitment (buff 32))
    (predictions (list 5 uint))
    (stake uint)
  )
  (let (
    (existing (map-get? pending-commits tx-sender))
  )
    (asserts! (is-none existing) ERR-ALREADY-COMMITTED)
    (asserts! (> stake u0) ERR-ZERO-VALUE)
    (asserts! (<= stake MAX-STAKE-AMOUNT) ERR-MAX-STAKE)
    (asserts! (is-eq (len predictions) MAX-PREDICTIONS) ERR-WRONG-COUNT)
    (asserts! (validate-predictions predictions) ERR-OUT-OF-RANGE)
    ;; Collect stake
    (try! (stx-transfer? stake tx-sender (as-contract tx-sender)))
    (map-set pending-commits tx-sender {
      commitment: commitment,
      stake: stake,
      predictions: predictions,
      commit-block: block-height,
      revealed: false
    })
    (print { event: "spin-committed", player: tx-sender, commit-block: block-height })
    (ok true)
  )
)

;; --- Reveal phase ---
;; User reveals their secret; contract combines with VRF seed to resolve
(define-public (reveal-spin (user-secret (buff 32)))
  (let (
    (commit (unwrap! (map-get? pending-commits tx-sender) ERR-NOT-COMMITTED))
    (commit-block (get commit-block commit))
    (stake (get stake commit))
    (predictions (get predictions commit))
  )
    (asserts! (not (get revealed commit)) ERR-ALREADY-REVEALED)
    ;; Must reveal at least 1 block after commit
    (asserts! (> block-height commit-block) ERR-TOO-EARLY)
    ;; Get VRF seed from the block AFTER commit to prevent commit-block manipulation
    (let (
      (reveal-block (+ commit-block u1))
      (vrf-seed (unwrap! (get-block-info? vrf-seed reveal-block) ERR-TOO-EARLY))
      ;; Verify the commitment: sha256(concat(user-secret, vrf-seed-at-commit-block))
      (commit-vrf (unwrap! (get-block-info? vrf-seed commit-block) ERR-TOO-EARLY))
      (expected-commit (sha256 (concat user-secret commit-vrf)))
    )
      (asserts! (is-eq expected-commit (get commitment commit)) ERR-WRONG-SECRET)
      ;; Generate 5 unique random numbers using VRF + user-secret
      (let (
        (combined-seed (sha256 (concat user-secret vrf-seed)))
        (targets (generate-targets combined-seed))
        (match-count (count-matches predictions targets))
        (prize (calculate-prize stake match-count))
        (spin-idx (default-to u0 (map-get? user-spin-count tx-sender)))
      )
        ;; Mark revealed
        (map-set pending-commits tx-sender (merge commit { revealed: true }))
        ;; Record spin
        (map-set user-spins { player: tx-sender, index: spin-idx } {
          predictions: predictions,
          targets: targets,
          matches: match-count,
          won: (> prize u0),
          stake: stake,
          prize: prize,
          block: block-height
        })
        (map-set user-spin-count tx-sender (+ spin-idx u1))
        ;; Pay out or track unpaid
        (if (> prize u0)
          (if (>= (stx-get-balance (as-contract tx-sender)) prize)
            (try! (as-contract (stx-transfer? prize tx-sender tx-sender)))
            (map-set unpaid-wins tx-sender (+ (default-to u0 (map-get? unpaid-wins tx-sender)) prize))
          )
          false
        )
        (map-delete pending-commits tx-sender)
        (print { event: "spin-revealed", player: tx-sender, matches: match-count, prize: prize })
        (ok { targets: targets, matches: match-count, prize: prize, won: (> prize u0) })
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

;; --- Private helpers ---

(define-private (validate-predictions (predictions (list 5 uint)))
  (fold check-prediction-range predictions true)
)

(define-private (check-prediction-range (n uint) (acc bool))
  (and acc (and (>= n u1) (<= n MAX-NUM-PER-SPIN)))
)

;; Generate 5 unique numbers 1-20 using the combined seed
(define-private (generate-targets (seed (buff 32)))
  (let (
    (b0 (slice-byte seed u0))
    (b1 (slice-byte seed u1))
    (b2 (slice-byte seed u2))
    (b3 (slice-byte seed u3))
    (b4 (slice-byte seed u4))
    (t0 (+ u1 (mod (buff-to-uint-le b0) MAX-NUM-PER-SPIN)))
    ;; Simple dedup: if collision, shift by 1 (mod range)
    (t1 (dedupe (+ u1 (mod (buff-to-uint-le b1) MAX-NUM-PER-SPIN)) t0 none none none))
    (t2 (dedupe (+ u1 (mod (buff-to-uint-le b2) MAX-NUM-PER-SPIN)) t0 (some t1) none none))
    (t3 (dedupe (+ u1 (mod (buff-to-uint-le b3) MAX-NUM-PER-SPIN)) t0 (some t1) (some t2) none))
    (t4 (dedupe (+ u1 (mod (buff-to-uint-le b4) MAX-NUM-PER-SPIN)) t0 (some t1) (some t2) (some t3)))
  )
    (list t0 t1 t2 t3 t4)
  )
)

;; Extract a single byte as a 1-byte buffer from a 32-byte buffer
(define-private (slice-byte (buf (buff 32)) (offset uint))
  (unwrap-panic (as-max-len? (unwrap-panic (slice? buf offset (+ offset u1))) u1))
)

;; Ensure candidate doesn't collide with already-used values; if it does, increment (with wrap)
(define-private (dedupe (candidate uint) (a uint) (b (optional uint)) (c (optional uint)) (d (optional uint)))
  (let (
    (bump1 (if (is-eq candidate a) (wrap-inc candidate) candidate))
    (bump2 (if (is-some b) (if (is-eq bump1 (unwrap-panic b)) (wrap-inc bump1) bump1) bump1))
    (bump3 (if (is-some c) (if (is-eq bump2 (unwrap-panic c)) (wrap-inc bump2) bump2) bump2))
    (bump4 (if (is-some d) (if (is-eq bump3 (unwrap-panic d)) (wrap-inc bump3) bump3) bump3))
  )
    bump4
  )
)

(define-private (wrap-inc (n uint))
  (if (>= n MAX-NUM-PER-SPIN) u1 (+ n u1))
)

;; Count how many predictions match the targets
(define-private (count-matches (predictions (list 5 uint)) (targets (list 5 uint)))
  (fold match-folder predictions { targets: targets, count: u0 })
  |> (lambda (result) (get count result))
)

;; Can't use |> in Clarity — use let instead
(define-private (count-matches-result (predictions (list 5 uint)) (targets (list 5 uint)))
  (get count (fold match-folder predictions { targets: targets, count: u0 }))
)

(define-private (match-folder
    (pred uint)
    (acc { targets: (list 5 uint), count: uint })
  )
  (if (is-in-list pred (get targets acc))
    { targets: (get targets acc), count: (+ (get count acc) u1) }
    acc
  )
)

(define-private (is-in-list (n uint) (lst (list 5 uint)))
  (> (len (filter is-eq-n (map (partial-eq n) lst))) u0)
)

;; Workaround: curry n into a comparison
(define-private (partial-eq (n uint) (m uint)) (is-eq n m))
(define-private (is-eq-n (b bool)) b)

(define-private (calculate-prize (stake uint) (matches uint))
  (if (is-eq matches u5)
    (* stake u25)
    (if (is-eq matches u4)
      (* stake u10)
      (if (is-eq matches u3)
        (* stake u5)
        u0)))
)

;; --- Read-only ---
(define-read-only (get-pending-commit (player principal))
  (map-get? pending-commits player)
)

(define-read-only (get-unpaid-wins (player principal))
  (default-to u0 (map-get? unpaid-wins player))
)

(define-read-only (get-spin-count (player principal))
  (default-to u0 (map-get? user-spin-count player))
)

(define-read-only (get-spin (player principal) (index uint))
  (map-get? user-spins { player: player, index: index })
)
