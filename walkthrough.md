# Security Summary

**Reviewed Files**: 17
**Issues Resolved**: 0

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `server/ai/geminiService.ts` | `GEMINI_API_KEY` and `OPENAQ_API_KEY` are accessed only on the server via `process.env` and never bundled or sent to the browser. |
| Outbound Request Allowlist | `server/security.ts`, `server/providers/environmentalProvider.ts` | Outbound HTTP requests enforce HTTPS and validate hostnames against an explicit environmental provider allowlist (`open-meteo.com`, `api.openaq.org`). |
| Input & Output Schema Validation | `src/domain/validation.ts`, `server/app.ts` | All REST query/body inputs and structured Gemini JSON responses are strictly validated with Zod schemas before use. |
| Prompt Injection & XSS Defense | `server/security.ts`, `server/ai/geminiService.ts` | User inputs are sanitized of HTML brackets and control characters, screened for instruction-override patterns, and delimited from grounded environmental facts; React JSX safe text bindings render all output. |
| Session & Ownership Access Control | `server/security.ts`, `server/store/localStore.ts`, `server/app.ts` | Community post creation and deletion require an HMAC-signed anonymous session token and verify server-side owner hashes (`computeOwnerHash`) to prevent cross-user deletion. |
| File Path Confinement | `server/security.ts`, `server/store/localStore.ts` | Local persistence resolves paths strictly inside `.data/` with `path.resolve` and trailing `path.sep` checks. |
| Rate Limiting & Security Headers | `server/security.ts`, `server/app.ts` | Sliding-window per-IP rate limits protect general, AI, and community-write routes alongside `nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `Content-Security-Policy` headers. |
| Dependency Audit | `package.json`, `bun.lock` | `bun audit` checked 262 packages and found 0 vulnerabilities. |
