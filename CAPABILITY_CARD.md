---
name: price-hike-radar
description: 把「分散在 HN Algolia、SoftwareCompare SaaS Price Index 与各厂商定价页里的隐蔽涨价、砍入门档和强制退市事件」变成「带 SHA-256 证据摘要、按迁移摩擦×紧迫度×涨价幅度排序的结构化逆向招标候选池 JSON」。
---

# 确定性零 LLM SaaS 涨价雷达（price-hike-radar）

状态：尚未核验（待绑定真实 Episode A Gap 并经 `independent_verifier.py` 独立读回 Receipt 晋升）
来源：WS07-RAGE-FUTURES 自举构建（2026-12-19，源码：`https://github.com/pjrpjr/switchpool-rfp/blob/main/price_hike_radar.py`，线上输出：`https://switchpool.fastmesh.dev/api/radar`）

| 字段 | 内容 |
|---|---|
| P 前置 | Python 3.10+ 标准库即可运行（零第三方依赖、零密钥、零 LLM Token）；可访问公网 `hn.algolia.com`、`softwarecompare.net` 及目标厂商公开定价页。 |
| U 输入 | CLI 参数 `--days 60`、`--index-url <URL>`、`--probe-urls <URL...>`、`--out <path>`。 |
| F 转移机制 | 并行采集 HN Algolia 近期涨价/改条款/EOL 帖子与 SoftwareCompare 月度 SaaS 涨价索引表，提取前后美元价差百分比，按 `hike_delta * (1/migration_friction) * urgency_cliff` 计算反向招标可行性分数，并对官方定价页拉取字节数与 SHA-256 前 16 位存证。 |
| O 观测 | 标准 JSON 报告 `{ok, generated_at_utc, hn_stories[], softwarecompare_hikes[], url_receipts[]}`；同步线上只读 Feed：`GET https://switchpool.fastmesh.dev/api/radar`。 |
| T 时间 | 单次全量扫描约 15–30 秒（零 LLM 推理耗时）。 |
| C 资源 | `$0`（全部为公开零鉴权只读端点）。 |
| A 授权 | 仅读取公开定价页与公开 API；严禁绕过反爬/CAPTCHA/登录墙。 |
| V 核验 | 干净进程运行 `python3 price_hike_radar.py --probe-urls https://www.thinkific.com/pricing/` 并校验 `ok == true`、`len(softwarecompare_hikes) >= 10` 及 `url_receipts[0].http_status == 200` 与非空 `sha256_16`；线上独立回读 `GET https://switchpool.fastmesh.dev/api/radar`。 |
