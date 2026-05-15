;; redstone-price-feed.clar
;; Helper contract that verifies RedStone signed price data for STX/USD

(define-constant CONTRACT-OWNER tx-sender)
(define-constant ERR-UNAUTHORIZED (err u401))
(define-constant ERR-STALE-PRICE (err u410))
(define-constant ERR-INVALID-PROOF (err u411))
(define-constant ERR-ZERO-PRICE (err u412))

;; 3-minute staleness window in seconds
(define-constant MAX-PRICE-AGE u180)

;; Testnet RedStone verifier
(define-constant REDSTONE-VERIFIER 'STDBEG5X8XD50SPM1JJH0E5CTXGDV5NJTJTTH7YB.redstone-verify)

;; Cache the latest verified price to avoid re-verification within same block
(define-map price-cache
  { block: uint }
  { price: uint, timestamp: uint }
)

(define-read-only (get-cached-price (block uint))
  (map-get? price-cache { block: block })
)

;; Verify and return the STX/USD price with 8 decimal places.
;; Validates that the timestamp is not older than MAX-PRICE-AGE seconds.
;; Returns (ok price) where price has 8 decimal places (e.g. 120000000 = $1.20)
(define-public (get-stx-usd-price
    (timestamp uint)
    (entries (list 10 { data-feed-id: (buff 32), value: uint }))
    (signature (buff 65))
  )
  (let (
    ;; Validate timestamp freshness (block-time is not available in Clarity, use burn-block-height as proxy)
    ;; We store submitted timestamp and compare with the latest known block time approximation
    (current-time (unwrap! (get-block-info? time (- block-height u1)) (err u413)))
    (age (if (>= current-time timestamp) (- current-time timestamp) u0))
    (stale (> age MAX-PRICE-AGE))
  )
    (asserts! (not stale) ERR-STALE-PRICE)
    ;; Call RedStone verifier contract
    (let (
      (verify-result (unwrap!
        (contract-call? REDSTONE-VERIFIER verify-price-data timestamp entries signature)
        ERR-INVALID-PROOF))
      (price (get price verify-result))
    )
      (asserts! (> price u0) ERR-ZERO-PRICE)
      ;; Cache the result for this block
      (map-set price-cache { block: block-height } { price: price, timestamp: timestamp })
      (ok price)
    )
  )
)

;; Read-only helper: get the last cached price (may be stale, for display only)
(define-read-only (get-last-price)
  (map-get? price-cache { block: block-height })
)
