# VK ID setup — staged, disabled by default
Register a Web application named KruGo at https://id.vk.com/business/go.
Base domain: krugo-beta-tzyr.onrender.com
Trusted redirect URL: https://krugo-beta-tzyr.onrender.com/auth/vk/callback
Do not use the download-site domain as the callback.
Required server environment: VK_ID_CLIENT_ID (public app ID), VK_ID_LINK_KEY (stable, random 32-byte key encoded as 64 hex characters; never put it in Git or chat), VK_ID_ENABLED=true and VK_ID_PRIVACY_APPROVED=true.
The last two flags MUST remain off until a real-identity privacy and hosting review is complete, the applicable notices have been updated, and the owner has authorized real VK use. The current pilot uses fictional profiles only. VK-linked identifiers are still personal data even when pseudonymized.
First phase: existing password accounts only. Link from Profile with current password and explicit consent; then sign in with VK ID. No automatic registration, no matching by display name or email, and Nova cannot be linked. Users retain password sign-in and can unlink with their password. Deletion removes the association and pending link flows. No VK profile, email, phone, access or refresh token is retained. The stable keyed subject is the only external identity reference.
OAuth2.1 authorization-code + PKCE, one-time database state bound to an HttpOnly SameSite=Lax browser cookie, ten-minute flow expiry, fixed callback, server token exchange. The actual provider callback and TWA browser navigation must be tested with a registered app before enabling. The SDK's public exchange API was used as the protocol reference, not a third-party JavaScript dependency.
