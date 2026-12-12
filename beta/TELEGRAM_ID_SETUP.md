# Telegram login configuration
BotFather OpenID Connect Login:
Redirect URI: https://krugo-beta-tzyr.onrender.com/auth/telegram/callback
Trusted origin: https://krugo-beta-tzyr.onrender.com
Signing algorithm: RS256.
Render environment: TELEGRAM_ID_CLIENT_ID (public bot ID), TELEGRAM_ID_CLIENT_SECRET (OIDC secret, not Bot API token), TELEGRAM_ID_LINK_KEY (stable random 32-byte key as 64 hex characters), TELEGRAM_ID_ENABLED=false, TELEGRAM_ID_PRIVACY_APPROVED=false. Configure secrets only in Render, never Git or chat.
Enable only after authorized real-identity privacy and hosting review, updated notice and consent, then test with a consenting account. Existing password accounts link only; no auto-registration, no Nova linking, no name/email matching. Requests openid only. PKCE, one-time state and browser cookie, nonce, RS256 signature, issuer, audience and expiry checks. Stores only keyed subject and link time, not tokens or personal profile fields. Deletion/unlink removes association. Keep link key stable.
Provider reference: https://core.telegram.org/bots/telegram-login
