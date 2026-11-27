# Security Summary

**Reviewed Files**: 22
**Issues Resolved**: 0

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `server/ai/geminiService.ts` | `GEMINI_API_KEY` and `OPENAQ_API_KEY` are accessed only on the server via `process.env` and never bundled or sent to the browser. |
| Outbound Request & Link Allowlist | `server/security.ts`, `server/providers/environmentalProvider.ts`, `server/ai/geminiService.ts` | Outbound HTTP requests enforce HTTPS and validate hostnames against an explicit environmental provider allowlist (`open-meteo.com`, `api.openaq.org`); Maps Grounding URIs are filtered through `isSafeExternalHttpUrl` (`http:`/`https:` only). |
| Input, Output & Payload Limits | `src/domain/validation.ts`, `server/app.ts` | Request JSON bodies are capped at `64kb` (`413 PAYLOAD_TOO_LARGE`), and all REST inputs and structured Gemini JSON responses are strictly validated with Zod schemas before use. |
| Origin CSRF & Prompt Injection Defense | `server/security.ts`, `server/ai/geminiService.ts` | Mutating endpoints verify matching `Origin` headers (`verifySameOriginWriteMiddleware`), sanitize all inputs and AI outputs, block instruction-override patterns, enforce 20s AI request timeouts (`withTimeout`), and render via safe React JSX text bindings. |
| Session, Ownership & Concurrency | `server/security.ts`, `server/store/localStore.ts`, `server/app.ts` | Community post creation and deletion require an HMAC-signed anonymous session token, verify server-side owner hashes (`computeOwnerHash`), and serialize disk writes with `withWriteLock`. |
| File Path Confinement | `server/security.ts`, `server/store/localStore.ts` | Local persistence resolves paths strictly inside `.data/` (or `CLEARAIR_DATA_DIR` in tests) with `path.resolve` and trailing `path.sep` checks. |
| Rate Limiting & Security Headers | `server/security.ts`, `server/app.ts` | Sliding-window per-IP rate limits protect general, AI, and community-write routes alongside `nosniff`, `Referrer-Policy`, `Permissions-Policy`, conditional `Strict-Transport-Security`, and `Content-Security-Policy` (`form-action 'self'`) headers. |
| Dependency Audit | `package.json`, `bun.lock` | `bun audit` checked 262 packages and found 0 vulnerabilities. |
