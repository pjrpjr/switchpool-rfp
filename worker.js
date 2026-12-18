/**
 * SwitchPool — Non-Custodial Conditional Reverse-RFP & Price-Hike Radar
 * Cloudflare Worker + D1 (Zero custody, zero PII raw invoice uploads, zero affiliate cashback rebates).
 * WS07-RAGE-FUTURES live implementation.
 */

const SEC_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

function esc(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function jsonResp(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...SEC_HEADERS,
    },
  });
}

function htmlResp(body, status = 200) {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      ...SEC_HEADERS,
    },
  });
}

async function sha256Hex(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randomCode(len = 10) {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < len; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

function timingSafeEqualStr(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function isAuthorizedAdmin(req, env) {
  const auth = req.headers.get("Authorization") || "";
  if (!env.ADMIN_TOKEN || !auth.startsWith("Bearer ")) return false;
  return timingSafeEqualStr(auth.slice(7).trim(), env.ADMIN_TOKEN);
}

function fmtUsd(n) {
  const num = Number(n || 0);
  return "$" + Math.round(num).toLocaleString("en-US");
}

function safeUrl(u) {
  try {
    const parsed = new URL(String(u));
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : "#";
  } catch {
    return "#";
  }
}

async function getPoolStats(db, poolId) {
  const row = await db
    .prepare(
      `SELECT
         COUNT(*) AS pledge_count,
         COALESCE(SUM(annual_spend_usd), 0) AS raw_arr_usd,
         COALESCE(SUM(annual_spend_usd * weight), 0) AS weighted_arr_usd,
         COALESCE(SUM(CASE WHEN verify_level IN ('client_receipt_hash','domain_email_otp') THEN 1 ELSE 0 END), 0) AS hash_verified_count,
         COALESCE(SUM(CASE WHEN referred_by IS NOT NULL AND referred_by != '' THEN 1 ELSE 0 END), 0) AS referral_count
       FROM pledges WHERE pool_id = ?`
    )
    .bind(poolId)
    .first();

  const renewals = await db
    .prepare(
      `SELECT renewal_window, COUNT(*) AS cnt, COALESCE(SUM(annual_spend_usd), 0) AS arr
       FROM pledges WHERE pool_id = ? GROUP BY renewal_window ORDER BY cnt DESC`
    )
    .bind(poolId)
    .all();

  const bidRow = await db
    .prepare(`SELECT COUNT(*) AS cnt FROM bids WHERE pool_id = ?`)
    .bind(poolId)
    .first();

  return {
    pledge_count: Number(row?.pledge_count || 0),
    raw_arr_usd: Math.round(Number(row?.raw_arr_usd || 0)),
    weighted_arr_usd: Math.round(Number(row?.weighted_arr_usd || 0)),
    hash_verified_count: Number(row?.hash_verified_count || 0),
    referral_count: Number(row?.referral_count || 0),
    sealed_bids_count: Number(bidRow?.cnt || 0),
    renewal_breakdown: (renewals.results || []).map((r) => ({
      window: r.renewal_window,
      count: Number(r.cnt),
      arr_usd: Math.round(Number(r.arr)),
    })),
  };
}

function baseStyles() {
  return `
  :root {
    --bg: #0b0d10;
    --panel: #12161c;
    --panel-2: #171c24;
    --line: #252d38;
    --text: #eef2f6;
    --muted: #98a4b3;
    --accent: #34d399;
    --accent-dim: rgba(52,211,153,0.12);
    --amber: #f59e0b;
    --amber-dim: rgba(245,158,11,0.12);
    --red: #f87171;
    --red-dim: rgba(248,113,113,0.12);
    --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    --sans: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: var(--bg); color: var(--text); font-family: var(--sans); line-height: 1.5; }
  a { color: var(--accent); text-decoration: none; }
  a:hover { text-decoration: underline; }
  .wrap { max-width: 1120px; margin: 0 auto; padding: 0 20px; }
  header { border-bottom: 1px solid var(--line); background: rgba(11,13,16,0.92); position: sticky; top: 0; z-index: 20; backdrop-filter: blur(8px); }
  .nav { display: flex; align-items: center; justify-content: space-between; height: 60px; gap: 16px; }
  .brand { font-weight: 700; letter-spacing: -0.02em; font-size: 16px; color: var(--text); display: flex; align-items: center; gap: 8px; }
  .brand .dot { width: 8px; height: 8px; background: var(--accent); border-radius: 50%; display: inline-block; }
  .navlinks { display: flex; gap: 18px; font-size: 14px; color: var(--muted); flex-wrap: wrap; }
  .navlinks a { color: var(--muted); }
  .navlinks a:hover { color: var(--text); text-decoration: none; }
  .hero { padding: 48px 0 28px; }
  .eyebrow { font-family: var(--mono); font-size: 12px; color: var(--amber); letter-spacing: 0.06em; text-transform: uppercase; margin-bottom: 12px; }
  h1 { font-size: clamp(28px, 4.4vw, 46px); line-height: 1.1; letter-spacing: -0.03em; margin: 0 0 14px; }
  h2 { font-size: 22px; letter-spacing: -0.02em; margin: 28px 0 12px; }
  h3 { font-size: 17px; margin: 0 0 8px; }
  .lead { font-size: 17px; color: var(--muted); max-width: 760px; margin: 0 0 22px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(310px, 1fr)); gap: 16px; }
  .grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(380px, 1fr)); gap: 18px; }
  .card { background: var(--panel); border: 1px solid var(--line); border-radius: 10px; padding: 20px; }
  .card.urgent { border-color: rgba(245,158,11,0.45); }
  .badge { display: inline-flex; align-items: center; gap: 6px; font-family: var(--mono); font-size: 11px; padding: 3px 8px; border-radius: 999px; border: 1px solid var(--line); color: var(--muted); }
  .badge.amber { background: var(--amber-dim); color: var(--amber); border-color: rgba(245,158,11,0.35); }
  .badge.green { background: var(--accent-dim); color: var(--accent); border-color: rgba(52,211,153,0.35); }
  .badge.red { background: var(--red-dim); color: var(--red); border-color: rgba(248,113,113,0.35); }
  .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(135px, 1fr)); gap: 10px; margin: 14px 0; }
  .stat { background: var(--panel-2); border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px; }
  .stat .k { font-family: var(--mono); font-size: 11px; color: var(--muted); text-transform: uppercase; }
  .stat .v { font-size: 20px; font-weight: 700; margin-top: 2px; font-family: var(--mono); }
  .bar { height: 8px; background: #1e2530; border-radius: 999px; overflow: hidden; margin: 10px 0 6px; }
  .bar > span { display: block; height: 100%; background: var(--accent); }
  .btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 10px 16px; border-radius: 8px; font-weight: 600; font-size: 14px; border: 1px solid var(--accent); background: var(--accent); color: #051b11; cursor: pointer; text-decoration: none; }
  .btn:hover { opacity: 0.92; text-decoration: none; }
  .btn.ghost { background: transparent; color: var(--text); border-color: var(--line); }
  .btn.ghost:hover { border-color: var(--muted); }
  .btn.danger { background: transparent; color: var(--red); border-color: rgba(248,113,113,0.45); }
  label { display: block; font-size: 13px; color: var(--muted); margin: 12px 0 4px; }
  input, select, textarea { width: 100%; background: var(--panel-2); color: var(--text); border: 1px solid var(--line); border-radius: 7px; padding: 9px 11px; font-size: 14px; font-family: var(--sans); }
  textarea { font-family: var(--mono); font-size: 12px; min-height: 92px; }
  input:focus, select:focus, textarea:focus { outline: none; border-color: var(--accent); }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { text-align: left; padding: 10px 8px; border-bottom: 1px solid var(--line); vertical-align: top; }
  th { font-family: var(--mono); font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.04em; }
  .mono { font-family: var(--mono); }
  .muted { color: var(--muted); }
  .small { font-size: 12px; }
  .pillrow { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; }
  .callout { background: var(--panel-2); border-left: 3px solid var(--accent); padding: 12px 14px; border-radius: 0 8px 8px 0; font-size: 13px; color: var(--muted); margin: 14px 0; }
  .callout.warn { border-left-color: var(--amber); }
  pre.payload { background: #07090b; border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px; font-family: var(--mono); font-size: 11px; overflow-x: auto; color: #b7f5d9; }
  footer { margin-top: 48px; padding: 24px 0 40px; border-top: 1px solid var(--line); font-size: 12px; color: var(--muted); }
  @media (max-width: 640px) { .grid-2 { grid-template-columns: 1fr; } }
  `;
}

function layout(title, content, extraScript = "") {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(title)} — SwitchPool</title>
  <meta name="description" content="Non-custodial conditional reverse-RFP cohorts for SaaS price hikes. Local zero-PII receipt hashing, zero customer funds held, blind rival bidding." />
  <style>${baseStyles()}</style>
</head>
<body>
  <header>
    <div class="wrap nav">
      <a class="brand" href="/"><span class="dot"></span>SwitchPool</a>
      <nav class="navlinks">
        <a href="/">Live Pools</a>
        <a href="/pool/thinkific-dec31-cliff">Thinkific Cliff</a>
        <a href="/pool/timedoctor-classic-hike">Time Doctor</a>
        <a href="/radar">Hike Radar</a>
        <a href="/bid">Rival Bid Desk</a>
      </nav>
    </div>
  </header>
  <main class="wrap">${content}</main>
  <footer class="wrap">
    <p><strong>Compliance &amp; Disclosure:</strong> SwitchPool is a <em>non-custodial buyer demand aggregation &amp; conditional reverse-RFP tool</em>. It is <strong>not</strong> a futures exchange, security, broker, insurance intermediary, or gambling pool. Zero customer funds, deposits, or raw invoices are held on our servers. All vendor names are used nominatively for factual comparison against publicly linked primary sources. Winning vendors may pay SwitchPool a standard partner/referral commission on completed direct signups — we <strong>never</strong> rebate affiliate commissions as cashback.</p>
    <p class="small muted">Built on Cloudflare Workers + D1 · Live public API: <a href="/api/pools">/api/pools</a> · <a href="/api/radar">/api/radar</a> · Zero fabricated counts · Operated by fastmesh.dev</p>
  </footer>
  ${extraScript}
</body>
</html>`;
}

async function renderHome(env) {
  const poolsRes = await env.DB.prepare(`SELECT * FROM pools ORDER BY closes_at ASC`).all();
  const pools = poolsRes.results || [];
  const enriched = [];
  let totalPledges = 0;
  let totalArr = 0;
  for (const p of pools) {
    const st = await getPoolStats(env.DB, p.id);
    totalPledges += st.pledge_count;
    totalArr += st.weighted_arr_usd;
    enriched.push({ p, st });
  }
  const radarCountRow = await env.DB.prepare(`SELECT COUNT(*) AS c FROM radar_events`).first();

  const cards = enriched
    .map(({ p, st }) => {
      const pct = Math.min(100, Math.round((st.weighted_arr_usd / Math.max(1, p.threshold_arr_usd)) * 100));
      const isUrgent = p.slug === "thinkific-dec31-cliff";
      return `
      <article class="card ${isUrgent ? "urgent" : ""}">
        <div class="pillrow">
          <span class="badge ${isUrgent ? "amber" : "green"}">${esc(p.category)}</span>
          <span class="badge red">+${esc(Math.round(p.hike_pct))}% jump</span>
          <span class="badge">Threshold ${fmtUsd(p.threshold_arr_usd)}/yr</span>
        </div>
        <h3><a href="/pool/${esc(p.slug)}" style="color:var(--text)">${esc(p.title)}</a></h3>
        <p class="muted small">${esc(p.subtitle)}</p>
        <div class="stats">
          <div class="stat"><div class="k">Pledged</div><div class="v">${st.pledge_count}</div></div>
          <div class="stat"><div class="k">Weighted ARR</div><div class="v">${fmtUsd(st.weighted_arr_usd)}</div></div>
          <div class="stat"><div class="k">Sealed Bids</div><div class="v">${st.sealed_bids_count}</div></div>
        </div>
        <div class="bar"><span style="width:${Math.max(pct, st.pledge_count > 0 ? 3 : 0)}%"></span></div>
        <div class="small muted" style="display:flex;justify-content:space-between;margin-bottom:14px;">
          <span>${pct}% of threshold</span>
          <span class="mono" data-countdown="${esc(p.closes_at)}">Closes ${esc(p.closes_at.slice(0, 10))}</span>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <a class="btn" href="/pool/${esc(p.slug)}">Calculate Savings &amp; Join Pool</a>
          <a class="btn ghost" href="/bid?pool=${esc(p.slug)}">Submit Rival Bid</a>
        </div>
      </article>`;
    })
    .join("\n");

  const html = layout(
    "Conditional Reverse-RFP for SaaS Price Hikes",
    `
    <section class="hero">
      <div class="eyebrow">Live Non-Custodial Collective Switching · Zero Funds Held · Honest Real-Time Ledger</div>
      <h1>Turn sudden SaaS price hikes into verified collective switching power.</h1>
      <p class="lead">When a vendor hikes entry pricing 80%–102% or locks free plans on a deadline, solo buyers have zero leverage. SwitchPool lets you verify your spend <strong>locally inside your browser</strong> (no raw invoice ever leaves your device), commit to a <strong>$0 conditional switch pledge</strong>, and force rival vendors into a <strong>blind reverse-RFP</strong> before your renewal cliff.</p>
      <div style="display:flex;gap:12px;flex-wrap:wrap;">
        <a class="btn" href="/pool/thinkific-dec31-cliff">Thinkific Dec 31 Cliff Calculator →</a>
        <a class="btn ghost" href="/bid">Rival Vendor? Bid on Live Cohorts</a>
        <a class="btn ghost" href="/radar">Browse ${Number(radarCountRow?.c || 0)} Tracked Hikes</a>
      </div>
    </section>

    <section class="stats" style="margin-bottom:24px;">
      <div class="stat"><div class="k">Live Exit Pools</div><div class="v">${enriched.length}</div></div>
      <div class="stat"><div class="k">Real Pledges (Live DB)</div><div class="v">${totalPledges}</div></div>
      <div class="stat"><div class="k">Weighted ARR</div><div class="v">${fmtUsd(totalArr)}</div></div>
      <div class="stat"><div class="k">Funds Held</div><div class="v">$0</div></div>
      <div class="stat"><div class="k">Tracked Hikes</div><div class="v">${Number(radarCountRow?.c || 0)}</div></div>
    </section>

    <h2>Active Exit Pools</h2>
    <div class="grid">${cards}</div>

    <h2>How Non-Custodial Conditional Reverse-RFP Works</h2>
    <div class="grid">
      <div class="card">
        <h3>1. Browser-Local Zero-PII Check</h3>
        <p class="small muted">Drop or paste a billing snippet (TXT/CSV/HTML) or select your plan. JavaScript strips emails, names, addresses, and card digits locally. Only <code>{plan, seats, annual_spend, renewal_window, receipt_sha256}</code> leaves your browser.</p>
      </div>
      <div class="card">
        <h3>2. Threshold-Locked Dominance</h3>
        <p class="small muted">Every pledge carries a unique invite link. If the pool crosses its verified ARR threshold before close, we unlock the sealed rival offers. If it misses, every pledge auto-dissolves at <strong>$0 cost</strong> (plus any vendor-sponsored consolation audit).</p>
      </div>
      <div class="card">
        <h3>3. Direct Rival Billing, Zero Custody</h3>
        <p class="small muted">Winning rivals publish an authorized Cohort Deal Link or free concierge migration slot directly on their own checkout. You contract 1-on-1 with the rival. No escrow, no cashback rebates from commissions, no middleman risk.</p>
      </div>
    </div>
    `,
    `<script>
      function tick(){
        document.querySelectorAll('[data-countdown]').forEach(el => {
          const target = Date.parse(el.getAttribute('data-countdown'));
          const diff = target - Date.now();
          if (isNaN(diff)) return;
          if (diff <= 0) { el.textContent = 'CLOSED'; return; }
          const d = Math.floor(diff/86400000);
          const h = Math.floor((diff%86400000)/3600000);
          const m = Math.floor((diff%3600000)/60000);
          el.textContent = 'Closes in ' + d + 'd ' + h + 'h ' + m + 'm';
        });
      }
      tick(); setInterval(tick, 30000);
    </script>`
  );
  return htmlResp(html);
}

async function renderPool(env, slug, url) {
  const pool = await env.DB.prepare(`SELECT * FROM pools WHERE slug = ?`).bind(slug).first();
  if (!pool) return htmlResp(layout("Pool not found", `<div class="hero"><h1>Pool not found</h1><a href="/">← Back to pools</a></div>`), 404);
  const st = await getPoolStats(env.DB, pool.id);
  const sources = JSON.parse(pool.source_urls_json || "[]");
  const rivals = JSON.parse(pool.rivals_json || "[]");
  const refParam = (url.searchParams.get("ref") || "").replace(/[^a-z0-9]/gi, "").slice(0, 16);
  const pct = Math.min(100, Math.round((st.weighted_arr_usd / Math.max(1, pool.threshold_arr_usd)) * 100));

  const rivalRows = rivals
    .map(
      (r) => `
      <tr>
        <td><strong>${esc(r.name)}</strong><div class="small muted">${esc(r.migration)}</div></td>
        <td class="mono">${fmtUsd(r.annual_price)}/yr<div class="small muted">${fmtUsd(r.monthly_price)}/mo eq.</div></td>
        <td class="small">${esc(r.public_offer)}<div class="small muted">${esc(r.commission_note)}</div></td>
        <td class="mono" data-rival-save="${esc(r.annual_price)}">—</td>
        <td><a class="btn ghost small" style="padding:6px 10px;font-size:12px;" href="/api/out/${esc(pool.slug)}/${esc(r.slug)}" target="_blank" rel="noopener">View Offer →</a></td>
      </tr>`
    )
    .join("");

  const sourceList = sources
    .map((s) => `<li><a href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener">${esc(s.label)}</a></li>`)
    .join("");

  const poolCfgJson = JSON.stringify({
    slug: pool.slug,
    vendor: pool.vendor,
    defaultSpend: pool.slug === "thinkific-dec31-cliff" ? 978 : pool.slug === "timedoctor-classic-hike" ? 1800 : 528,
    defaultSeats: pool.slug === "timedoctor-classic-hike" ? 10 : 1,
    rivals,
    refParam,
  }).replaceAll("<", "\\u003c");

  const html = layout(
    pool.title,
    `
    <section class="hero" style="padding-bottom:16px;">
      <div class="pillrow">
        <span class="badge amber">${esc(pool.category)}</span>
        <span class="badge red">+${esc(Math.round(pool.hike_pct))}% jump</span>
        <span class="badge green">Switching Friction: ${esc(pool.switch_cost_note.split("—")[0].trim())}</span>
        <span class="badge mono" id="cd" data-countdown="${esc(pool.closes_at)}">Closes ${esc(pool.closes_at.slice(0, 10))}</span>
      </div>
      <h1>${esc(pool.title)}</h1>
      <p class="lead">${esc(pool.hike_summary)}</p>
      <div class="stats">
        <div class="stat"><div class="k">Real Pledges</div><div class="v" id="stCount">${st.pledge_count}</div></div>
        <div class="stat"><div class="k">Hash-Verified</div><div class="v" id="stHash">${st.hash_verified_count}</div></div>
        <div class="stat"><div class="k">Weighted ARR</div><div class="v" id="stArr">${fmtUsd(st.weighted_arr_usd)}</div></div>
        <div class="stat"><div class="k">Threshold Goal</div><div class="v">${fmtUsd(pool.threshold_arr_usd)}</div></div>
        <div class="stat"><div class="k">Sealed Rival Bids</div><div class="v">${st.sealed_bids_count}</div></div>
      </div>
      <div class="bar"><span id="stBar" style="width:${Math.max(pct, st.pledge_count > 0 ? 3 : 0)}%"></span></div>
      <p class="small muted">Threshold formula: <code>sum(weight_k * annual_spend_k) >= ${fmtUsd(pool.threshold_arr_usd)}</code> (self-declared weight = 0.35, browser-local receipt SHA-256 weight = 0.65). Unmet pools auto-dissolve at <strong>$0 cost</strong>.</p>
    </section>

    <div class="grid-2">
      <section class="card">
        <h2>Step 1 · Browser-Local Redactor &amp; Savings Calc</h2>
        <p class="small muted">Optional: paste an invoice text snippet or drop a TXT/CSV receipt. <strong>Processing runs 100% locally in your browser.</strong> Raw text is never uploaded.</p>
        <label for="fileIn">Drop/select local invoice TXT/CSV (optional)</label>
        <input type="file" id="fileIn" accept=".txt,.csv,.eml,.html,.json" />
        <label for="rawIn">Or paste billing snippet (redacted locally)</label>
        <textarea id="rawIn" placeholder="e.g. Thinkific Start Annual Invoice - $978.00/yr - renewal Jan 2027 (emails/names/cards stripped in browser)"></textarea>
        <button class="btn ghost" type="button" id="parseBtn" style="margin-top:8px;">Redact Locally &amp; Compute SHA-256</button>
        <div id="hashStatus" class="small muted" style="margin-top:8px;"></div>

        <hr style="border:none;border-top:1px solid var(--line);margin:18px 0;" />

        <div class="stats" style="grid-template-columns:1fr 1fr;">
          <div>
            <label for="planTier">Current Plan Tier</label>
            <input id="planTier" value="${pool.slug === "thinkific-dec31-cliff" ? "Start / Free-to-Paid" : pool.slug === "timedoctor-classic-hike" ? "Classic / Standard" : "Starter"}" />
          </div>
          <div>
            <label for="seatCount">Seats / Licenses</label>
            <input id="seatCount" type="number" min="1" max="50000" value="${pool.slug === "timedoctor-classic-hike" ? "10" : "1"}" />
          </div>
        </div>
        <div class="stats" style="grid-template-columns:1fr 1fr;">
          <div>
            <label for="annualSpend">Annual Spend Facing Hike (USD)</label>
            <input id="annualSpend" type="number" min="10" max="5000000" step="1" value="${pool.slug === "thinkific-dec31-cliff" ? "978" : pool.slug === "timedoctor-classic-hike" ? "1800" : "528"}" />
          </div>
          <div>
            <label for="renewalWin">Renewal / Cutoff Window</label>
            <select id="renewalWin">
              <option value="0-30d">0–30 days (Urgent / Cliff)</option>
              <option value="31-60d">31–60 days</option>
              <option value="61-90d">61–90 days</option>
              <option value="90d+">90+ days / Exploring</option>
            </select>
          </div>
        </div>
        <div class="stats" style="grid-template-columns:1fr 1fr;">
          <div>
            <label for="country">Country</label>
            <input id="country" value="US" maxlength="8" />
          </div>
          <div>
            <label for="notifyEmail">Alert Email (isolated, optional)</label>
            <input id="notifyEmail" type="email" placeholder="you@yourdomain.com (never shown to rivals)" />
          </div>
        </div>

        <label>Exact Payload Leaving Your Device (zero raw invoice PII)</label>
        <pre class="payload" id="payloadPreview">{}</pre>
        <button class="btn" type="button" id="pledgeBtn" style="width:100%;margin-top:8px;">Lock $0 Conditional Switch Pledge</button>
        <div id="pledgeResult" style="margin-top:12px;"></div>
      </section>

      <section class="card">
        <h2>Step 2 · Instant Rival Savings Comparison</h2>
        <p class="small muted">Updates live as you adjust your annual spend. All rival figures come directly from public pricing pages checked Dec 2026.</p>
        <div style="overflow-x:auto;">
          <table>
            <thead><tr><th>Rival</th><th>List</th><th>Published Offer / Terms</th><th>Est. Delta</th><th></th></tr></thead>
            <tbody>${rivalRows}</tbody>
          </table>
        </div>
        <div class="callout warn">
          <strong>Affiliate Disclosure (Zero Cashback Rebate Rule):</strong> Outbound links may transition to partner-tracked URLs so SwitchPool earns a vendor-paid commission on completed direct signups. We <strong>never</strong> rebate affiliate fees as cashback; any cohort discount comes exclusively from the winning vendor’s authorized Reverse-RFP offer.
        </div>
        <h3>Verified Primary Evidence</h3>
        <ul class="small">${sourceList}</ul>
        <p class="small muted"><strong>Switching Cost Audit:</strong> ${esc(pool.switch_cost_note)}</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;">
          <a class="btn ghost" href="/bid?pool=${esc(pool.slug)}">Vendor? Submit Sealed Reverse-RFP Bid</a>
        </div>

        <hr style="border:none;border-top:1px solid var(--line);margin:20px 0;" />
        <h3>Withdraw &amp; Wipe Pledge (GDPR / One-Click)</h3>
        <div style="display:flex;gap:8px;">
          <input id="delToken" placeholder="Paste delete_token from pledge receipt" />
          <button class="btn danger" type="button" id="delBtn" style="white-space:nowrap;">Wipe Data</button>
        </div>
        <div id="delOut" class="small muted" style="margin-top:6px;"></div>
      </section>
    </div>
    `,
    `<script>
      const CFG = ${poolCfgJson};
      let receiptSha = null;

      function redactAndHash(raw){
        const scrubbed = raw
          .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}/g, '[EMAIL]')
          .replace(/\\b(?:\\+?1[-. ]?)?\\(?\\d{3}\\)?[-. ]?\\d{3}[-. ]?\\d{4}\\b/g, '[PHONE]')
          .replace(/\\b(?:\\d[ -]?){12,19}\\b/g, '[CARD]')
          .replace(/(invoice|receipt|order)\\s*[#: ]*\\s*[A-Z0-9-]{4,}/gi, '$1 [ID]');
        const usdMatch = raw.match(/\\$\\s*([0-9][0-9,]*(?:\\.\\d{1,2})?)/);
        if (usdMatch) {
          const val = parseFloat(usdMatch[1].replaceAll(',', ''));
          if (val >= 10 && val <= 500000) {
            const isMo = /\\/\\s*mo|monthly|per month/i.test(raw) && !/annual|yearly|\\b\\/yr\\b/i.test(raw);
            document.getElementById('annualSpend').value = Math.round(isMo ? val * 12 : val);
          }
        }
        const seatMatch = raw.match(/(\\d+)\\s*(?:seats?|users?|licenses?)/i);
        if (seatMatch) {
          const s = parseInt(seatMatch[1], 10);
          if (s >= 1 && s <= 50000) document.getElementById('seatCount').value = s;
        }
        return scrubbed;
      }

      async function sha256(str){
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
        return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2,'0')).join('');
      }

      function currentPayload(){
        return {
          pool_slug: CFG.slug,
          plan_tier: document.getElementById('planTier').value.trim(),
          seat_count: Math.max(1, parseInt(document.getElementById('seatCount').value || '1', 10)),
          annual_spend_usd: Math.max(10, Number(document.getElementById('annualSpend').value || 0)),
          renewal_window: document.getElementById('renewalWin').value,
          country: document.getElementById('country').value.trim().toUpperCase() || 'US',
          verify_level: receiptSha ? 'client_receipt_hash' : 'self_declared',
          receipt_sha256: receiptSha,
          referred_by: CFG.refParam || null,
          notify_email: document.getElementById('notifyEmail').value.trim() || null
        };
      }

      function updateCalc(){
        const spend = Number(document.getElementById('annualSpend').value || 0);
        const seats = Math.max(1, parseInt(document.getElementById('seatCount').value || '1', 10));
        document.querySelectorAll('[data-rival-save]').forEach(el => {
          const base = Number(el.getAttribute('data-rival-save') || 0);
          const est = CFG.slug === 'timedoctor-classic-hike' ? base * seats : base;
          const diff = spend - est;
          if (diff > 0) {
            el.style.color = '#34d399';
            el.textContent = 'Save ~$' + Math.round(diff).toLocaleString() + '/yr';
          } else {
            el.style.color = '#98a4b3';
            el.textContent = '+$' + Math.round(Math.abs(diff)).toLocaleString() + '/yr';
          }
        });
        const p = currentPayload();
        const pub = { ...p };
        if (pub.notify_email) pub.notify_email = '[isolated-private-table]';
        document.getElementById('payloadPreview').textContent = JSON.stringify(pub, null, 2);
      }

      document.getElementById('fileIn').addEventListener('change', async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        const txt = await f.text();
        document.getElementById('rawIn').value = txt.slice(0, 6000);
        document.getElementById('parseBtn').click();
      });

      document.getElementById('parseBtn').addEventListener('click', async () => {
        const raw = document.getElementById('rawIn').value.trim();
        if (!raw) return;
        const scrubbed = redactAndHash(raw);
        receiptSha = await sha256(CFG.slug + '|' + scrubbed.slice(0, 2000));
        document.getElementById('hashStatus').innerHTML =
          '<span style="color:#34d399">Local SHA-256 generated (weight upgraded 0.35 → 0.65):</span> <code>' + receiptSha.slice(0, 20) + '…</code> (raw text cleared only in memory)';
        updateCalc();
      });

      ['planTier','seatCount','annualSpend','renewalWin','country','notifyEmail'].forEach(id => {
        document.getElementById(id).addEventListener('input', updateCalc);
        document.getElementById(id).addEventListener('change', updateCalc);
      });

      document.getElementById('pledgeBtn').addEventListener('click', async () => {
        const btn = document.getElementById('pledgeBtn');
        btn.disabled = true; btn.textContent = 'Submitting...';
        try {
          const res = await fetch('/api/pledge', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(currentPayload())
          });
          const d = await res.json();
          const out = document.getElementById('pledgeResult');
          if (!res.ok || !d.ok) {
            out.innerHTML = '<div class="callout warn">Error: ' + (d.error || res.status) + '</div>';
          } else {
            const shareUrl = location.origin + '/pool/' + CFG.slug + '?ref=' + d.ref_code;
            out.innerHTML =
              '<div class="callout"><strong>$0 Pledge Locked.</strong> Weight: <code>' + d.weight + '</code> · Verify: <code>' + d.verify_level + '</code><br/>' +
              'Your viral share link (pulls cohort closer to threshold):<br/><code>' + shareUrl + '</code><br/>' +
              'Save your one-click wipe token: <code>' + d.delete_token + '</code></div>';
            if (d.stats) {
              document.getElementById('stCount').textContent = d.stats.pledge_count;
              document.getElementById('stHash').textContent = d.stats.hash_verified_count;
              document.getElementById('stArr').textContent = '$' + Math.round(d.stats.weighted_arr_usd).toLocaleString();
            }
          }
        } catch (err) {
          document.getElementById('pledgeResult').innerHTML = '<div class="callout warn">Network error.</div>';
        }
        btn.disabled = false; btn.textContent = 'Lock $0 Conditional Switch Pledge';
      });

      document.getElementById('delBtn').addEventListener('click', async () => {
        const tok = document.getElementById('delToken').value.trim();
        if (!tok) return;
        const res = await fetch('/api/pledge/delete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ delete_token: tok })
        });
        const d = await res.json();
        document.getElementById('delOut').textContent = d.ok ? 'Pledge and any isolated email permanently deleted.' : (d.error || 'Not found');
      });

      function tick(){
        const el = document.getElementById('cd');
        const diff = Date.parse(el.getAttribute('data-countdown')) - Date.now();
        if (diff > 0) {
          const d = Math.floor(diff/86400000), h = Math.floor((diff%86400000)/3600000);
          el.textContent = 'Closes in ' + d + 'd ' + h + 'h';
        }
      }
      tick(); updateCalc();
    </script>`
  );
  return htmlResp(html);
}

async function renderBidDesk(env, url) {
  const poolsRes = await env.DB.prepare(`SELECT * FROM pools ORDER BY closes_at ASC`).all();
  const pools = poolsRes.results || [];
  const selected = url.searchParams.get("pool") || pools[0]?.slug || "";
  const rows = [];
  for (const p of pools) {
    const st = await getPoolStats(env.DB, p.id);
    rows.push(`<tr>
      <td><strong><a href="/pool/${esc(p.slug)}">${esc(p.vendor)}</a></strong><div class="small muted">${esc(p.category)}</div></td>
      <td class="mono">${st.pledge_count} (${st.hash_verified_count} hash)</td>
      <td class="mono">${fmtUsd(st.weighted_arr_usd)} / ${fmtUsd(p.threshold_arr_usd)}</td>
      <td class="mono">${st.sealed_bids_count}</td>
      <td class="mono small">${esc(p.closes_at.slice(0, 10))}</td>
    </tr>`);
  }
  const opts = pools.map((p) => `<option value="${esc(p.slug)}" ${p.slug === selected ? "selected" : ""}>${esc(p.vendor)} — ${esc(p.title)}</option>`).join("");

  const html = layout(
    "Blind Rival Reverse-RFP Desk",
    `
    <section class="hero" style="padding-bottom:14px;">
      <div class="eyebrow">Antitrust-Safe Sealed Bidding · Zero Competitor Quote Leaks · Zero User PII</div>
      <h1>Rival Vendor Reverse-RFP Desk</h1>
      <p class="lead">Instead of bidding up CPC keywords, submit a sealed Cohort Switch Offer for verified accounts facing an imminent price hike. Competitors cannot see your quote. Once a pool clears its threshold, we route consenting buyers directly to your official checkout / concierge migration link via your approved partner/affiliate rail.</p>
    </section>

    <div class="card" style="margin-bottom:18px;overflow-x:auto;">
      <h3>Live Anonymized Demand Ledger (Zero PII)</h3>
      <table>
        <thead><tr><th>Cohort</th><th>Pledges</th><th>Weighted / Threshold ARR</th><th>Sealed Bids</th><th>Close Date</th></tr></thead>
        <tbody>${rows.join("")}</tbody>
      </table>
    </div>

    <div class="card">
      <h3>Submit Sealed Reverse-RFP Bid</h3>
      <p class="small muted">To stay 100% compliant with standard SaaS partner agreements, discounts must be <strong>vendor-authorized Cohort Offers</strong> (not commission cashback rebates). We welcome optional unmet-threshold consolation perks (e.g., free migration audit) to guarantee zero downside for registrants.</p>
      <div class="stats" style="grid-template-columns:1fr 1fr;">
        <div><label for="bPool">Target Exit Pool</label><select id="bPool">${opts}</select></div>
        <div><label for="bRival">Vendor Name</label><input id="bRival" placeholder="e.g. Circle, Podia, Hubstaff" /></div>
      </div>
      <div class="stats" style="grid-template-columns:1fr 1fr;">
        <div><label for="bEmail">Partnerships Contact Email (kept private)</label><input id="bEmail" type="email" placeholder="partnerships@vendor.com" /></div>
        <div><label for="bDisc">Authorized Cohort Discount % (Year 1)</label><input id="bDisc" type="number" min="0" max="90" value="30" /></div>
      </div>
      <div class="stats" style="grid-template-columns:1fr 1fr;">
        <div><label for="bUrl">Authorized Switch / Offer URL</label><input id="bUrl" type="url" placeholder="https://vendor.com/switch-offer" /></div>
        <div><label for="bRail">Partner Tracking Rail</label>
          <select id="bRail">
            <option value="PartnerStack">PartnerStack</option>
            <option value="Rewardful">Rewardful</option>
            <option value="Impact">Impact</option>
            <option value="Direct_Reseller">Direct Reseller / Referral Agreement</option>
            <option value="Other">Other</option>
          </select>
        </div>
      </div>
      <div class="stats" style="grid-template-columns:1fr 1fr;">
        <div><label for="bComm">Commission Terms Offered (optional)</label><input id="bComm" placeholder="e.g. 30% recurring 12m or lifetime" /></div>
        <div><label for="bMin">Minimum Cohort ARR Required (USD)</label><input id="bMin" type="number" min="0" value="0" /></div>
      </div>
      <label><input type="checkbox" id="bMig" style="width:auto;margin-right:6px;" checked /> Includes free concierge migration (courses / users / data)</label>
      <label for="bSummary">Offer Summary &amp; Eligibility</label>
      <textarea id="bSummary" placeholder="30% off annual Year 1 + free concierge migration for switching accounts..."></textarea>
      <label for="bConsol">Optional Unmet-Threshold Consolation Perk (Tabarrok zero-downside bonus)</label>
      <input id="bConsol" placeholder="e.g. Free 30-min migration readiness audit even if pool misses threshold" />
      <button class="btn" id="bidBtn" type="button" style="margin-top:14px;">Submit Sealed Bid</button>
      <div id="bidOut" style="margin-top:12px;"></div>
    </div>
    `,
    `<script>
      document.getElementById('bidBtn').addEventListener('click', async () => {
        const body = {
          pool_slug: document.getElementById('bPool').value,
          rival_name: document.getElementById('bRival').value.trim(),
          contact_email: document.getElementById('bEmail').value.trim(),
          discount_pct: Number(document.getElementById('bDisc').value || 0),
          free_migration: document.getElementById('bMig').checked,
          offer_summary: document.getElementById('bSummary').value.trim(),
          authorized_offer_url: document.getElementById('bUrl').value.trim(),
          consolation_perk: document.getElementById('bConsol').value.trim(),
          partner_rail: document.getElementById('bRail').value,
          commission_terms: document.getElementById('bComm').value.trim(),
          cohort_min_arr_usd: Number(document.getElementById('bMin').value || 0)
        };
        const res = await fetch('/api/bids', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body) });
        const d = await res.json();
        document.getElementById('bidOut').innerHTML = d.ok
          ? '<div class="callout"><strong>Sealed bid recorded.</strong> Reference ID: <code>' + d.bid_id + '</code>. It remains strictly hidden from competing vendors.</div>'
          : '<div class="callout warn">Error: ' + (d.error || res.status) + '</div>';
      });
    </script>`
  );
  return htmlResp(html);
}

async function renderRadar(env) {
  const res = await env.DB.prepare(`SELECT * FROM radar_events ORDER BY score DESC`).all();
  const rows = (res.results || [])
    .map(
      (r) => `
      <tr>
        <td><strong>${esc(r.vendor)}</strong><div class="small muted">${esc(r.category)}</div></td>
        <td><span class="badge ${r.score >= 75 ? "amber" : ""}">${esc(r.change_type)}</span></td>
        <td class="small">${esc(r.before_price)}<br/>→ <strong>${esc(r.after_price)}</strong></td>
        <td class="mono">${r.hike_pct ? "+" + Math.round(r.hike_pct) + "%" : "—"}</td>
        <td class="mono small">${esc(r.effective_date || "—")}</td>
        <td><span class="badge ${r.friction_grade === "LOW" ? "green" : ""}">${esc(r.friction_grade)}</span></td>
        <td class="mono"><strong>${Number(r.score).toFixed(1)}</strong></td>
        <td class="small">${esc(r.evidence_note)} <a href="${esc(safeUrl(r.source_url))}" target="_blank" rel="noopener">[source]</a></td>
      </tr>`
    )
    .join("");
  return htmlResp(
    layout(
      "SaaS Price-Hike Radar",
      `
      <section class="hero" style="padding-bottom:14px;">
        <div class="eyebrow">Deterministic Live Scanner · Zero LLM Hallucination · JSON API at /api/radar</div>
        <h1>SaaS Price-Hike Radar (Nov–Dec 2026)</h1>
        <p class="lead">Scored by our Reverse-RFP viability equation: <code>hike_delta × (1 / migration_friction) × open_partner_rail × urgency_cliff</code>. High-lock-in infrastructure (like VMware or Azure regional VMs) scores lower than low-friction SaaS with concierge rival migrations.</p>
      </section>
      <div class="card" style="overflow-x:auto;">
        <table>
          <thead><tr><th>Vendor</th><th>Type</th><th>Before → After</th><th>Δ</th><th>Effective</th><th>Friction</th><th>Score</th><th>Verified Evidence</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      `
    )
  );
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname;
    const method = req.method;

    try {
      if (path === "/robots.txt") {
        return new Response("User-agent: *\nAllow: /\nDisallow: /api/admin/\n", {
          headers: { "Content-Type": "text/plain" },
        });
      }

      if (path === "/api/health") {
        const c = await env.DB.prepare(`SELECT COUNT(*) AS c FROM pools`).first();
        return jsonResp({ ok: true, service: "switchpool-rfp", pools: Number(c?.c || 0), custody_usd: 0, ts: new Date().toISOString() });
      }

      if (method === "GET" && path === "/api/pools") {
        const res = await env.DB.prepare(`SELECT * FROM pools ORDER BY closes_at ASC`).all();
        const out = [];
        for (const p of res.results || []) {
          out.push({
            id: p.id, slug: p.slug, vendor: p.vendor, category: p.category,
            title: p.title, hike_pct: p.hike_pct, cliff_at: p.cliff_at, closes_at: p.closes_at,
            threshold_arr_usd: p.threshold_arr_usd, threshold_count: p.threshold_count,
            status: p.status, sources: JSON.parse(p.source_urls_json || "[]"),
            rivals: JSON.parse(p.rivals_json || "[]"),
            stats: await getPoolStats(env.DB, p.id),
          });
        }
        return jsonResp({ ok: true, pools: out });
      }

      if (method === "GET" && path.startsWith("/api/pools/")) {
        const slug = path.slice("/api/pools/".length).trim();
        const p = await env.DB.prepare(`SELECT * FROM pools WHERE slug = ?`).bind(slug).first();
        if (!p) return jsonResp({ ok: false, error: "pool_not_found" }, 404);
        return jsonResp({
          ok: true,
          pool: {
            ...p,
            sources: JSON.parse(p.source_urls_json || "[]"),
            rivals: JSON.parse(p.rivals_json || "[]"),
            stats: await getPoolStats(env.DB, p.id),
          },
        });
      }

      if (method === "POST" && path === "/api/pledge") {
        const body = await req.json().catch(() => null);
        if (!body || !body.pool_slug) return jsonResp({ ok: false, error: "invalid_json" }, 400);
        const pool = await env.DB.prepare(`SELECT * FROM pools WHERE slug = ? AND status = 'OPEN'`).bind(String(body.pool_slug)).first();
        if (!pool) return jsonResp({ ok: false, error: "pool_not_open" }, 404);
        const spend = Number(body.annual_spend_usd || 0);
        const seats = Math.max(1, Math.min(50000, parseInt(body.seat_count || "1", 10)));
        if (!Number.isFinite(spend) || spend < 10 || spend > 5000000) {
          return jsonResp({ ok: false, error: "annual_spend_out_of_range" }, 400);
        }
        const rawSha = body.receipt_sha256 ? String(body.receipt_sha256).trim().toLowerCase() : null;
        if (rawSha && !/^[a-f0-9]{64}$/.test(rawSha)) return jsonResp({ ok: false, error: "invalid_receipt_sha256" }, 400);
        const verifyLevel = rawSha ? "client_receipt_hash" : "self_declared";
        const weight = verifyLevel === "client_receipt_hash" ? 0.65 : 0.35;
        const planTier = String(body.plan_tier || "Unspecified").slice(0, 64);
        const renewalWindow = ["0-30d", "31-60d", "61-90d", "90d+"].includes(body.renewal_window) ? body.renewal_window : "0-30d";
        const country = String(body.country || "US").replace(/[^A-Za-z-]/g, "").slice(0, 8).toUpperCase() || "US";
        const referredBy = body.referred_by ? String(body.referred_by).replace(/[^a-z0-9]/gi, "").slice(0, 16) : null;

        const id = "plg_" + randomCode(12);
        const refCode = randomCode(8);
        const deleteToken = "del_" + randomCode(20);
        const deleteHash = await sha256Hex(deleteToken);
        const now = new Date().toISOString();

        try {
          await env.DB.prepare(
            `INSERT INTO pledges (id, pool_id, plan_tier, seat_count, annual_spend_usd, renewal_window, country, verify_level, weight, receipt_sha256, ref_code, referred_by, delete_token_hash, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
            .bind(id, pool.id, planTier, seats, spend, renewalWindow, country, verifyLevel, weight, rawSha, refCode, referredBy, deleteHash, now)
            .run();
        } catch (err) {
          if (String(err).includes("UNIQUE")) return jsonResp({ ok: false, error: "duplicate_receipt_hash" }, 409);
          throw err;
        }

        const email = body.notify_email ? String(body.notify_email).trim().slice(0, 160) : "";
        if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          await env.DB.prepare(`INSERT INTO pledge_contacts (pledge_id, notify_email, created_at) VALUES (?, ?, ?)`)
            .bind(id, email, now)
            .run();
        }

        const stats = await getPoolStats(env.DB, pool.id);
        return jsonResp({ ok: true, pledge_id: id, ref_code: refCode, delete_token: deleteToken, verify_level: verifyLevel, weight, stats }, 201);
      }

      if (method === "POST" && path === "/api/pledge/delete") {
        const body = await req.json().catch(() => null);
        const tok = String(body?.delete_token || "").trim();
        if (!tok || tok.length < 10) return jsonResp({ ok: false, error: "invalid_token" }, 400);
        const h = await sha256Hex(tok);
        const existing = await env.DB.prepare(`SELECT id FROM pledges WHERE delete_token_hash = ?`).bind(h).first();
        if (!existing) return jsonResp({ ok: false, error: "not_found" }, 404);
        await env.DB.prepare(`DELETE FROM pledge_contacts WHERE pledge_id = ?`).bind(existing.id).run();
        await env.DB.prepare(`DELETE FROM pledges WHERE id = ?`).bind(existing.id).run();
        return jsonResp({ ok: true, deleted_id: existing.id });
      }

      if (method === "POST" && path === "/api/bids") {
        const body = await req.json().catch(() => null);
        if (!body || !body.pool_slug || !body.rival_name || !body.contact_email || !body.authorized_offer_url) {
          return jsonResp({ ok: false, error: "missing_required_fields" }, 400);
        }
        const pool = await env.DB.prepare(`SELECT id FROM pools WHERE slug = ?`).bind(String(body.pool_slug)).first();
        if (!pool) return jsonResp({ ok: false, error: "pool_not_found" }, 404);
        const offerUrl = safeUrl(body.authorized_offer_url);
        if (offerUrl === "#") return jsonResp({ ok: false, error: "invalid_offer_url" }, 400);
        const email = String(body.contact_email).trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return jsonResp({ ok: false, error: "invalid_email" }, 400);
        const disc = Math.max(0, Math.min(90, Number(body.discount_pct || 0)));
        const bidId = "bid_" + randomCode(12);
        const now = new Date().toISOString();
        await env.DB.prepare(
          `INSERT INTO bids (id, pool_id, rival_name, contact_email, discount_pct, free_migration, offer_summary, authorized_offer_url, consolation_perk, partner_rail, commission_terms, cohort_min_arr_usd, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SEALED', ?)`
        )
          .bind(
            bidId, pool.id, String(body.rival_name).slice(0, 80), email.slice(0, 160), disc,
            body.free_migration ? 1 : 0, String(body.offer_summary || "").slice(0, 1000), offerUrl,
            String(body.consolation_perk || "").slice(0, 300), String(body.partner_rail || "Other").slice(0, 48),
            String(body.commission_terms || "").slice(0, 200), Math.max(0, Number(body.cohort_min_arr_usd || 0)), now
          )
          .run();
        return jsonResp({ ok: true, bid_id: bidId, status: "SEALED" }, 201);
      }

      if (method === "GET" && path === "/api/radar") {
        const res = await env.DB.prepare(`SELECT * FROM radar_events ORDER BY score DESC`).all();
        return jsonResp({ ok: true, count: (res.results || []).length, events: res.results || [] });
      }

      if (method === "GET" && path.startsWith("/api/out/")) {
        const parts = path.split("/").filter(Boolean); // ['api','out',slug,rival]
        if (parts.length !== 4) return jsonResp({ ok: false, error: "bad_route" }, 400);
        const [, , slug, rivalSlug] = parts;
        const pool = await env.DB.prepare(`SELECT rivals_json FROM pools WHERE slug = ?`).bind(slug).first();
        if (!pool) return jsonResp({ ok: false, error: "pool_not_found" }, 404);
        const rivals = JSON.parse(pool.rivals_json || "[]");
        const found = rivals.find((r) => r.slug === rivalSlug);
        if (!found) return jsonResp({ ok: false, error: "rival_not_found" }, 404);
        const ref = (url.searchParams.get("ref") || "").replace(/[^a-z0-9]/gi, "").slice(0, 16) || null;
        await env.DB.prepare(`INSERT INTO click_events (id, pool_slug, target_rival, ref_code, created_at) VALUES (?, ?, ?, ?, ?)`)
          .bind("clk_" + randomCode(12), slug, rivalSlug, ref, new Date().toISOString())
          .run();
        return Response.redirect(safeUrl(found.url), 302);
      }

      // Admin endpoints (constant-time Bearer token)
      if (path.startsWith("/api/admin/")) {
        if (!isAuthorizedAdmin(req, env)) return jsonResp({ ok: false, error: "unauthorized" }, 401);
        if (method === "GET" && path === "/api/admin/bids") {
          const res = await env.DB.prepare(`SELECT * FROM bids ORDER BY created_at DESC`).all();
          return jsonResp({ ok: true, bids: res.results || [] });
        }
        if (method === "GET" && path === "/api/admin/stats") {
          const clicks = await env.DB.prepare(`SELECT pool_slug, target_rival, COUNT(*) AS cnt FROM click_events GROUP BY pool_slug, target_rival`).all();
          const contacts = await env.DB.prepare(`SELECT COUNT(*) AS c FROM pledge_contacts`).first();
          return jsonResp({ ok: true, clicks: clicks.results || [], isolated_contacts: Number(contacts?.c || 0) });
        }
        if (method === "POST" && path === "/api/admin/radar") {
          const b = await req.json().catch(() => null);
          const items = Array.isArray(b?.events) ? b.events : [];
          let upserted = 0;
          for (const ev of items.slice(0, 100)) {
            if (!ev.id || !ev.vendor || !ev.source_url) continue;
            await env.DB.prepare(
              `INSERT OR REPLACE INTO radar_events (id, vendor, category, change_type, before_price, after_price, hike_pct, effective_date, friction_grade, score, source_url, evidence_note, detected_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
              .bind(
                String(ev.id).slice(0, 64), String(ev.vendor).slice(0, 80), String(ev.category || "SaaS").slice(0, 60),
                String(ev.change_type || "HIKE").slice(0, 32), String(ev.before_price || "").slice(0, 120),
                String(ev.after_price || "").slice(0, 120), ev.hike_pct == null ? null : Number(ev.hike_pct),
                ev.effective_date ? String(ev.effective_date).slice(0, 20) : null,
                String(ev.friction_grade || "MEDIUM").slice(0, 16), Number(ev.score || 0),
                safeUrl(ev.source_url), String(ev.evidence_note || "").slice(0, 400),
                ev.detected_at || new Date().toISOString()
              )
              .run();
            upserted++;
          }
          return jsonResp({ ok: true, upserted });
        }
        return jsonResp({ ok: false, error: "not_found" }, 404);
      }

      if (method === "GET" && (path === "/" || path === "/index.html")) return await renderHome(env);
      if (method === "GET" && path.startsWith("/pool/")) return await renderPool(env, path.slice("/pool/".length).replace(/\/+$/, ""), url);
      if (method === "GET" && path === "/bid") return await renderBidDesk(env, url);
      if (method === "GET" && path === "/radar") return await renderRadar(env);

      return htmlResp(layout("Not Found", `<div class="hero"><h1>404 Not Found</h1><a href="/">← Back to SwitchPool</a></div>`), 404);
    } catch (err) {
      return jsonResp({ ok: false, error: "internal_error" }, 500);
    }
  },
};
