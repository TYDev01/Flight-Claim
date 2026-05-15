;; flight-oracle.clar
;; Multi-signer oracle that replaces Flare FDC Web2Json for flight data.
;; 3-of-5 threshold consensus from trusted oracle nodes.

(define-constant CONTRACT-OWNER tx-sender)
(define-constant ERR-UNAUTHORIZED (err u401))
(define-constant ERR-NOT-TRUSTED (err u403))
(define-constant ERR-NO-CONSENSUS (err u102))
(define-constant ERR-ALREADY-SUBMITTED (err u420))
(define-constant ERR-INVALID-SIGNER (err u421))
(define-constant ERR-MAX-SIGNERS (err u422))

(define-constant REQUIRED-SIGNATURES u3)
(define-constant MAX-SIGNERS u10)

;; Trusted oracle signer list
(define-map trusted-signers principal bool)
(define-data-var signer-count uint u0)

;; Per flight+round+signer submissions
(define-map oracle-submissions
  { flight-id: uint, round: uint, signer: principal }
  { status: (string-ascii 20), delay-minutes: uint, signed: bool }
)

;; Consensus cache: once consensus is reached, store the result
(define-map consensus-results
  { flight-id: uint, round: uint }
  { status: (string-ascii 20), delay-minutes: uint, confirmed-at: uint }
)

;; Count signers that agree on a specific status+delay combination
(define-map consensus-tally
  { flight-id: uint, round: uint, status: (string-ascii 20), delay-minutes: uint }
  { count: uint }
)

;; Initialize owner as the first trusted signer
(map-set trusted-signers CONTRACT-OWNER true)
(var-set signer-count u1)

;; --- Owner functions ---

(define-public (add-signer (signer principal))
  (begin
    (asserts! (is-eq tx-sender CONTRACT-OWNER) ERR-UNAUTHORIZED)
    (asserts! (< (var-get signer-count) MAX-SIGNERS) ERR-MAX-SIGNERS)
    (asserts! (is-none (map-get? trusted-signers signer)) ERR-ALREADY-SUBMITTED)
    (map-set trusted-signers signer true)
    (var-set signer-count (+ (var-get signer-count) u1))
    (ok true)
  )
)

(define-public (remove-signer (signer principal))
  (begin
    (asserts! (is-eq tx-sender CONTRACT-OWNER) ERR-UNAUTHORIZED)
    (asserts! (not (is-eq signer CONTRACT-OWNER)) ERR-INVALID-SIGNER)
    (asserts! (is-some (map-get? trusted-signers signer)) ERR-INVALID-SIGNER)
    (map-delete trusted-signers signer)
    (var-set signer-count (- (var-get signer-count) u1))
    (ok true)
  )
)

;; --- Oracle node submission ---

(define-public (submit-flight-data
    (flight-id uint)
    (round uint)
    (status (string-ascii 20))
    (delay-minutes uint)
  )
  (let (
    (is-trusted (default-to false (map-get? trusted-signers tx-sender)))
    (existing (map-get? oracle-submissions { flight-id: flight-id, round: round, signer: tx-sender }))
    (tally-key { flight-id: flight-id, round: round, status: status, delay-minutes: delay-minutes })
    (current-tally (default-to { count: u0 } (map-get? consensus-tally tally-key)))
    (new-count (+ (get count current-tally) u1))
  )
    (asserts! is-trusted ERR-NOT-TRUSTED)
    (asserts! (is-none existing) ERR-ALREADY-SUBMITTED)
    ;; Store this signer's submission
    (map-set oracle-submissions
      { flight-id: flight-id, round: round, signer: tx-sender }
      { status: status, delay-minutes: delay-minutes, signed: true }
    )
    ;; Update tally for this status+delay combo
    (map-set consensus-tally tally-key { count: new-count })
    ;; If consensus reached, cache the result
    (if (>= new-count REQUIRED-SIGNATURES)
      (map-set consensus-results
        { flight-id: flight-id, round: round }
        { status: status, delay-minutes: delay-minutes, confirmed-at: block-height }
      )
      false
    )
    (print { event: "flight-data-submitted", flight-id: flight-id, round: round, signer: tx-sender, status: status, delay-minutes: delay-minutes })
    (ok new-count)
  )
)

;; --- Read functions ---

(define-read-only (get-verified-flight-status (flight-id uint) (round uint))
  (match (map-get? consensus-results { flight-id: flight-id, round: round })
    result (ok result)
    ERR-NO-CONSENSUS
  )
)

(define-read-only (get-submission (flight-id uint) (round uint) (signer principal))
  (map-get? oracle-submissions { flight-id: flight-id, round: round, signer: signer })
)

(define-read-only (is-trusted-signer (signer principal))
  (default-to false (map-get? trusted-signers signer))
)

(define-read-only (get-signer-count)
  (var-get signer-count)
)

(define-read-only (get-tally (flight-id uint) (round uint) (status (string-ascii 20)) (delay-minutes uint))
  (default-to { count: u0 }
    (map-get? consensus-tally { flight-id: flight-id, round: round, status: status, delay-minutes: delay-minutes })
  )
)
