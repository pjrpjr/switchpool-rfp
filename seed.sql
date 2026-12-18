// Seed data — 100% factual, publicly verified Nov-Dec 2026 price hikes & EOL waves (zero fabricated pledges)

INSERT OR REPLACE INTO pools (
  id, slug, vendor, category, title, subtitle, hike_summary, hike_pct,
  cliff_at, closes_at, threshold_arr_usd, threshold_count, switch_cost_note,
  source_urls_json, rivals_json, status, created_at
) VALUES (
  'pool-thinkific-2026',
  'thinkific-dec31-cliff',
  'Thinkific',
  'Course & Community SaaS',
  'Thinkific Dec 31 Free-Account Cliff & +102% Entry Hike',
  'Basic ($54/mo, $40/mo annual) closed Nov 1, 2026 after an Aug 13 +10% hike. Free accounts lock on Dec 31, 2026.',
  'Entry public plan jumped from $54/mo ($40 annual) to Start $109/mo ($82 annual, $978/yr). Free accounts lose new enrollments, publishing, and export capability after Dec 31, 2026 (existing students keep 60-day access).',
  101.9,
  '2026-12-31T23:59:59Z',
  '2026-12-29T23:59:59Z',
  50000,
  50,
  'LOW — Rivals offer free concierge migration for courses, videos, members, and payments.',
  '[{"label":"Thinkific Free Accounts FAQ (Dec 31, 2026)","url":"https://support.thinkific.com/hc/en-us/articles/44783822637719-Changes-to-Free-Accounts-FAQ"},{"label":"Thinkific 2026 Plan Pricing Update (+10%, Aug 13)","url":"https://support.thinkific.com/hc/en-us/articles/41582716364567-Thinkific-s-2026-Plan-Pricing-Update-What-It-Means-for-You"},{"label":"PricingSaaS Diff: Basic Retired (Oct 26, 2026)","url":"https://pricingsaas.com/companies/thinkific/diffs/2026W44"},{"label":"Thinkific Live Pricing ($82 annual / $109 mo)","url":"https://www.thinkific.com/pricing/"}]',
  '[{"slug":"circle","name":"Circle","annual_price":1068,"monthly_price":89,"public_offer":"Public switch page offers 30% off Year 1 + free concierge migration (~$748/yr Year 1 on Pro)","migration":"Free concierge (courses, content, payments, members)","url":"https://circle.so/switch-from-thinkific","commission_note":"Partner program: 30% recurring lifetime on Standard plans"},{"slug":"podia","name":"Podia","annual_price":504,"monthly_price":42,"public_offer":"$42/mo billed annually ($504/yr, 5% tx fee) or $84/mo ($1,008/yr, 0% fee) + free migration","migration":"Free migration service on paid plans","url":"https://www.podia.com/switch","commission_note":"Partner program: 30% recurring for 12 months"},{"slug":"teachable","name":"Teachable","annual_price":468,"monthly_price":39,"public_offer":"Starter starts at $39/mo (vs Thinkific $109/mo monthly)","migration":"Self-serve + import guides","url":"https://www.teachable.com/pricing","commission_note":"Partner program: 30% recurring for 12 months"},{"slug":"skool","name":"Skool","annual_price":1188,"monthly_price":99,"public_offer":"Flat community + course platform","migration":"Guided manual import","url":"https://www.skool.com/","commission_note":"Affiliate program: 40% recurring lifetime"}]',
  'OPEN',
  '2026-12-18T19:00:00Z'
);

INSERT OR REPLACE INTO pools (
  id, slug, vendor, category, title, subtitle, hike_summary, hike_pct,
  cliff_at, closes_at, threshold_arr_usd, threshold_count, switch_cost_note,
  source_urls_json, rivals_json, status, created_at
) VALUES (
  'pool-timedoctor-2026',
  'timedoctor-classic-hike',
  'Time Doctor',
  'Workforce Time Tracking',
  'Time Doctor Classic Forced Retirement & +80% Entry Jump',
  'Entry moved from $6.67/user/mo to $12/user/mo ($14 monthly) plus $3-$4 security add-on while Classic retires on a 30-day clock.',
  'SoftwareCompare Dec 2026 index recorded entry pricing collapsing from three plans ($6.67/user/mo) to one plan at $12/user/mo annual ($14 monthly) with Data & Security add-on at $3-$4/user/mo (+80% to +125%). Classic users face a 30-day forced migration window with no historical tracked-time transfer.',
  79.9,
  '2027-01-31T23:59:59Z',
  '2027-01-15T23:59:59Z',
  75000,
  20,
  'LOW — Lightweight desktop agent swap (<1 day rollout; Classic already drops historical tracked time).',
  '[{"label":"Time Doctor Classic Retirement (30-day window)","url":"https://www.timedoctor.com/time-doctor-classic-migration"},{"label":"SoftwareCompare SaaS Price Index (Dec 2026)","url":"https://www.softwarecompare.net/price-index/2026-12"},{"label":"Time Doctor Live Pricing","url":"https://www.timedoctor.com/pricing/"}]',
  '[{"slug":"hubstaff","name":"Hubstaff","annual_price":90,"monthly_price":7.5,"public_offer":"Starter $4.99 / Grow $7.50 / Team $10 per seat/mo billed yearly (2-seat min)","migration":"14-day free trial + CSV/project import","url":"https://hubstaff.com/","commission_note":"PartnerStack: 30% recurring for 12 months (3m hold)"},{"slug":"desktime","name":"DeskTime","annual_price":84,"monthly_price":7,"public_offer":"Team time tracking & productivity suite","migration":"Guided onboarding","url":"https://desktime.com/","commission_note":"Affiliate: 30% recurring for 9 months"}]',
  'OPEN',
  '2026-12-18T19:00:00Z'
);

INSERT OR REPLACE INTO pools (
  id, slug, vendor, category, title, subtitle, hike_summary, hike_pct,
  cliff_at, closes_at, threshold_arr_usd, threshold_count, switch_cost_note,
  source_urls_json, rivals_json, status, created_at
) VALUES (
  'pool-learnworlds-2026',
  'learnworlds-starter-hike',
  'LearnWorlds',
  'Online Academy / LMS',
  'LearnWorlds Starter +83% Hike (+ $5 / Enrollment Fee)',
  'Starter rose from $24/mo to $44/mo annual ($49 monthly) while retaining $5 per course enrollment.',
  'SoftwareCompare Dec 2026 index verified LearnWorlds Starter climbing from $24/mo yearly ($29 monthly) to $44/mo yearly ($49 monthly) plus $5 per enrollment tax. Pro Trainer is $79/mo billed yearly.',
  83.3,
  '2027-01-31T23:59:59Z',
  '2027-01-15T23:59:59Z',
  35000,
  35,
  'LOW-MEDIUM — Course exports + rival concierge migrations remove most setup labor.',
  '[{"label":"LearnWorlds Live Pricing ($44/mo + $5/enrollment)","url":"https://www.learnworlds.com/pricing/"},{"label":"SoftwareCompare SaaS Price Index (Dec 2026)","url":"https://www.softwarecompare.net/price-index/2026-12"},{"label":"LearnWorlds vs Thinkific Dec 2026 Breakdown","url":"https://mentr.me/blog/learnworlds-vs-thinkific/"}]',
  '[{"slug":"podia","name":"Podia","annual_price":504,"monthly_price":42,"public_offer":"$42/mo billed annually + free migration","migration":"Free migration service on paid plans","url":"https://www.podia.com/switch","commission_note":"Partner program: 30% recurring for 12 months"},{"slug":"circle","name":"Circle","annual_price":1068,"monthly_price":89,"public_offer":"$89/mo Pro with courses + community, zero per-enrollment fee","migration":"Free concierge migration on eligible plans","url":"https://circle.so/migration/courses","commission_note":"Partner program: 30% recurring lifetime"},{"slug":"teachable","name":"Teachable","annual_price":468,"monthly_price":39,"public_offer":"Starter at $39/mo","migration":"Self-serve import","url":"https://www.teachable.com/pricing","commission_note":"Partner program: 30% recurring for 12 months"}]',
  'OPEN',
  '2026-12-18T19:00:00Z'
);

INSERT OR REPLACE INTO radar_events (id, vendor, category, change_type, before_price, after_price, hike_pct, effective_date, friction_grade, score, source_url, evidence_note, detected_at) VALUES
('rad-thinkific-free', 'Thinkific', 'Course SaaS', 'CLIFF+PLAN_REMOVAL', 'Basic $40/mo yr ($54 mo) + Free', 'Start $82/mo yr ($109 mo)', 101.9, '2026-12-31', 'LOW', 96.4, 'https://support.thinkific.com/hc/en-us/articles/44783822637719-Changes-to-Free-Accounts-FAQ', 'Double hit: +10% Aug 13, Basic removed Nov 1, Free accounts restricted Dec 31. Circle offers 30% off Y1 + free migration.', '2026-12-18T19:00:00Z'),
('rad-timedoctor', 'Time Doctor', 'Time Tracking', 'HIKE+FORCED_EOL', '$6.67/user/mo (3 plans)', '$12/user/mo + $3 security add-on', 79.9, '2026-12-07', 'LOW', 88.2, 'https://www.timedoctor.com/time-doctor-classic-migration', 'Entry jumped ~80% (+125% w/ security add-on) while Classic retires on 30-day window without historical tracked time.', '2026-12-18T19:00:00Z'),
('rad-learnworlds', 'LearnWorlds', 'Online Academy', 'HIKE', '$24/mo yr ($29 mo)', '$44/mo yr ($49 mo) + $5/enroll', 83.3, '2026-11-24', 'LOW', 81.7, 'https://www.learnworlds.com/pricing/', 'Starter jumped 83% annual; Podia/Circle/Teachable all run 30% recurring affiliate rails.', '2026-12-18T19:00:00Z'),
('rad-adobe-acrobat', 'Adobe Acrobat Pro 2020', 'PDF / Docs', 'PERPETUAL_EOL', 'One-time perpetual license', 'Subscription annual-only', 100.0, '2026-12-03', 'LOW', 79.5, 'https://news.ycombinator.com/item?id=50747415', 'HN 346 pts / 248 comments (Dec 3, 2026). Perpetual activations dropped; PDFelement offers 30-50% tiered affiliate.', '2026-12-18T19:00:00Z'),
('rad-planoly', 'Planoly', 'Social Scheduling', 'HIKE', '$14/$24/$47 yr ($16/$28/$55 mo)', '$24/$38/$64 yr ($29/$48/$79 mo)', 71.4, '2026-12-01', 'LOW', 76.0, 'https://www.planoly.com/pricing', 'Confirmed live banner: prices increased Dec 1, 2026 (+44% to +81% depending on tier/billing).', '2026-12-18T19:00:00Z'),
('rad-budibase', 'Budibase Cloud', 'Internal Tools', 'RESTRUCTURE', '$19/mo + $5/end user', '$299/mo (2 creators, 20 users)', 150.0, '2026-11-23', 'MEDIUM', 68.3, 'https://budibase.com/pricing/', 'Self-hosted stays free; Cloud entry jumped steeply for small teams.', '2026-12-18T19:00:00Z'),
('rad-houzz-pro', 'Houzz Pro', 'Field / Design SaaS', 'PLAN_REMOVAL', 'Design $99/mo', 'Pro $199/mo (1 user)', 101.0, '2026-11-24', 'MEDIUM', 64.0, 'https://www.softwarecompare.net/price-index/2026-12', 'Design plan discontinued; cheapest paid tier doubled.', '2026-12-18T19:00:00Z'),
('rad-marq', 'Marq', 'Brand Design SaaS', 'PLAN_REMOVAL', 'Team $10/user/mo yr', 'Business $16.67/user/mo yr ($20 mo)', 66.7, '2026-12-07', 'LOW-MED', 61.5, 'https://www.softwarecompare.net/price-index/2026-12', 'Team plan removed; Business is now minimum team tier.', '2026-12-18T19:00:00Z'),
('rad-bitrix24', 'Bitrix24 On-Premise', 'CRM / ERP', 'HIKE', 'Current list', '+20% On-Premise license', 20.0, '2027-01-01', 'HIGH', 58.2, 'https://helpdesk.bitrix24.com/open/26114371', '13-day cliff (Jan 1, 2027). High ACV but high ERP migration friction.', '2026-12-18T19:00:00Z'),
('rad-azure-eu', 'Microsoft Azure (EU & v1/v2)', 'Cloud IaaS', 'HIKE', '2026 list', '+8-17% EU / +25% legacy v1-v2', 25.0, '2027-02-01', 'HIGH', 54.0, 'https://www.qovery.com/blog/azure-price-increase-2027-europe-portable-infrastructure', 'Confirmed Feb 1, 2027 regional & legacy VM hike; high cloud lock-in lowers short-window conversion.', '2026-12-18T19:00:00Z'),
('rad-mighty', 'Mighty Networks', 'Community SaaS', 'RESTRUCTURE', '$79/$209/$419 yearly shown', '$95/$251/$503 monthly shown', 20.3, '2026-12-07', 'LOW', 52.8, 'https://www.softwarecompare.net/price-index/2026-12', 'Yearly discount pricing removed from public pricing page.', '2026-12-18T19:00:00Z'),
('rad-jetbrains', 'JetBrains IDEs', 'Dev Tools', 'HIKE', 'IntelliJ $199 yr1', 'IntelliJ $219 yr1 (~+9-10%)', 10.0, '2027-02-01', 'MEDIUM', 38.0, 'https://blog.jetbrains.com/blog/2026/11/30/jetbrains-subscription-prices-will-increase-on-february-1-2027', 'Second hike in 16 months; HN Dec 2026 thread (163 comments), but 10% delta may not overcome IDE habit lock-in.', '2026-12-18T19:00:00Z');
