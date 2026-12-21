-- GPAway Admin: Phase 2 permanent lockdown (Passkey + TOTP required, no email setup codes, no enrollment grant)
update public.gpaway_admins
  set auth_mode = 'locked',
      passkey_setup_allowed = false
  where totp_enabled = true
    and exists (
      select 1 from public.gpaway_admin_passkeys p
      where p.admin_id = public.gpaway_admins.id and p.revoked_at is null
    )
    and exists (
      select 1 from public.gpaway_admin_recovery_codes r
      where r.admin_id = public.gpaway_admins.id and r.used_at is null
    );

delete from public.gpaway_admin_setup_codes;
