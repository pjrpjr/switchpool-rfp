# SwitchPool — Non-Custodial Conditional Reverse-RFP for SaaS Price Hikes

Live deployment: **https://switchpool.fastmesh.dev**

SwitchPool turns sudden SaaS price hikes, discontinued entry plans, and forced legacy retirements into verified, zero-PII collective switching pools.

## Core Design
1. **Browser-Local Zero-PII Receipt Redactor**: Drop or paste an invoice snippet (`.txt`/`.csv`/`.eml`/`.html`). Emails, phone numbers, card numbers, and invoice IDs are stripped **locally in browser JavaScript** before computing a SHA-256 commitment hash. Raw invoices never leave your device.
2. **Tabarrok Threshold-Locked Conditional Switching**: Every pledge costs **$0** and includes a unique invite link (`?ref=...`). If a pool reaches its verified ARR threshold before close, sealed rival offers unlock. If it misses, all pledges auto-dissolve at **$0 cost** (plus optional vendor-sponsored consolation perks).
3. **Antitrust-Safe Blind Reverse-RFP (`/bid`)**: Rival vendors submit sealed Cohort Switch Offers against anonymized demand totals (`pledge_count`, `weighted_arr_usd`, `renewal_windows`, zero PII). Competing quotes are never revealed to other bidders.
4. **Zero Custody & Zero Affiliate Cashback Violation**: SwitchPool never holds user funds and never rebates affiliate commissions as cashback. Any cohort discount comes directly from the winning vendor's authorized offer on their own checkout.
5. **Deterministic Zero-LLM Price-Hike Radar (`price_hike_radar.py`)**: Scans HN Algolia, SoftwareCompare SaaS Price Index, and official vendor pricing URLs with SHA-256 receipts, scoring waves by `hike_delta × (1 / switching_friction) × urgency`.

## Active December 2026 Exit Pools
- **Thinkific Dec 31 Free-Account Cliff & +102% Entry Hike** (`/pool/thinkific-dec31-cliff`)
- **Time Doctor Classic Retirement & +80% Entry Jump** (`/pool/timedoctor-classic-hike`)
- **LearnWorlds Starter +83% Hike (+ $5/enrollment)** (`/pool/learnworlds-starter-hike`)

## License
MIT
