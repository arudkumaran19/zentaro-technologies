# Cloudflare Edge Architecture & AI Crawler Configuration (Pending Deployment Approval)

## Current Production Architecture (`2026-12-12` Verified)
- **DNS:** Managed by Cloudflare (`harlee.ns.cloudflare.com`, `seamus.ns.cloudflare.com`), proxied `A` records (`104.21.34.41`, `172.67.196.249`).
- **Frontend & API Origin:** Static Vite SPA (`vercel.json`) + Express API backend (`/api/*`).
- **Why an Edge Worker Bridges the Gap:** Because `/` and `/insights/*` currently return the static 4,038-byte SPA shell behind Cloudflare Cache while `/api/*` reaches the Express backend, `cloudflare/ai-edge-worker.ts` routes `Accept: text/markdown` requests directly to `/api/ai-markdown?path=...` while maintaining separate cache keys (`__rep=markdown` vs `__rep=html`) and `Vary: Accept`.

## Recommended Cloudflare Dashboard Settings (Do Not Apply Without Approval)
1. **Cache Rules:** Ensure Cache Rules include the `Accept` header in the custom cache key for `zentarotechs.com/*` (or deploy `cloudflare/ai-edge-worker.ts` on `zentarotechs.com/*` which enforces `__rep` cache-key separation).
2. **AI Crawl Control / Bot Management:**
   - Permit verified search/discovery crawlers (`Googlebot`, `Bingbot`, `Applebot`, `OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`, `Perplexity-User`, `Claude-SearchBot`, `Claude-User`) on public routes (`/`).
   - Keep `/admin` and `/api/*` blocked for crawlers and protected by WAF rate limiting.
   - Verify OpenAI IPs (`openai.com/searchbot.json`, `openai.com/gptbot.json`, `openai.com/chatgpt-user.json`), Anthropic IPs (`claude.com/crawling/bots.json`), and RFC 9421 Web Bot Auth signatures (`Signature`, `Signature-Input`, `Signature-Agent`).
3. **DNS:** Keep DNS strictly for domain resolution (`A`/`AAAA`/`CNAME`/`TXT`). IETF DNS-AID (`SVCB` / `_agent._mcp.*`) is unnecessary until Zentaro exposes a public MCP or A2A server endpoint.
