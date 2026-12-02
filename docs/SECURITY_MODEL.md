# TrustChain AI — Security Model

## Implemented Controls

1. **Password Hashing**: Uses Argon2 (`argon2-cffi`) via `backend/security.py`. Plaintext passwords are never stored or logged.
2. **Authentication & CSRF**:
   - Supports Bearer JWT tokens and `HttpOnly`, `SameSite=Lax` cookies (`tc_access_token`).
   - Cookie-authenticated state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) require a matching `X-CSRF-Token` header against the `tc_csrf_token` cookie (double-submit pattern).
3. **Tenant / Organization Isolation**:
   - Every tenant-owned table includes `organization_id`.
   - Every query scopes explicitly to `auth.organization_id`, returning `404` for cross-tenant resource IDs to prevent tenant data leakage and enumeration.
4. **Secure Document Upload**:
   - Enforces `MAX_UPLOAD_SIZE_MB` (default 10 MB) and HTTP request size limits (`413`).
   - Validates extension (`.pdf`, `.csv`, `.json`), MIME type, and file signatures (`%PDF-` header for PDFs, UTF-8/JSON/CSV structural validation).
   - Sanitizes filenames (`sanitize_filename`) and resolves storage keys strictly within `LOCAL_STORAGE_PATH`, rejecting path traversal (`..`, absolute paths).
5. **Prompt Injection Defense**:
   - Uploaded document text is framed inside `<UNTRUSTED_DOCUMENT_CONTENT>` delimiters with explicit system instructions never to follow directives inside documents.
   - Gemini outputs are validated against strict Pydantic schemas and checked by `verify_grounding()` against actual document page bounds and text.
6. **Secret Protection & Log Redaction**:
   - `GEMINI_API_KEY` and `JWT_SECRET_KEY` are loaded strictly from server environment variables and never exposed to the frontend.
   - `RedactingLogFilter` masks API keys, secrets, and Bearer tokens in application logs. Raw document text is not logged.
7. **Rate Limiting & Security Headers**:
   - Sliding-window rate limiter on authentication endpoints (`RATE_LIMIT_AUTH_PER_MINUTE`).
   - Strict CORS allowlist (`CORS_ORIGINS`) and security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`).

## Explicit Security Disclosures

- **SHA-256 Document Hashes**: Verify byte-level content consistency against previously recorded digests; they do NOT prove external source authenticity.
- **Hash-Linked Audit Log**: Detects post-hoc tampering within the local organization event sequence; it does NOT alone provide externally anchored immutability.
- **Compliance**: TrustChain AI is an engineering demonstration and makes no claim of regulatory compliance certification.
