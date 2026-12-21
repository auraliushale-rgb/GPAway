-- Allow Passkey email verification code purposes in gpaway_user_totp_codes
ALTER TABLE public.gpaway_user_totp_codes
  DROP CONSTRAINT IF EXISTS gpaway_user_totp_codes_purpose_check;

ALTER TABLE public.gpaway_user_totp_codes
  ADD CONSTRAINT gpaway_user_totp_codes_purpose_check
  CHECK (purpose IN ('bind', 'disable', 'login_fallback', 'passkey_bind', 'passkey_disable'));
