-- 在应用本次迁移的测试库以数据库管理员身份运行。任意断言失败即终止，成功时回滚全部模拟数据。
begin;
do $$
declare
 revision constant text:='v2.4'; -- 与本次发布的 consent-release.json 一致。
 u uuid:=gen_random_uuid(); s uuid:=gen_random_uuid(); ok boolean:=false;
begin
 -- 仅在事务内创建随机测试账号，不发邮件。
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values(u,'transaction-'||u||'@example.invalid',now(),'{}','{}');
 insert into auth.sessions(id,user_id,created_at,updated_at) values(s,u,now(),now());
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'session_id',s,'amr',jsonb_build_array(jsonb_build_object('method','otp','timestamp',extract(epoch from now())::bigint)))::text,true);
 -- 未开启动态验证时，邮箱验证足以申请变更许可并读写自己的数据。
 set local role authenticated;
 if not public.gpaway_session_allowed() or public.gpaway_is_suspended() then raise exception 'live gate';end if;
 if public.gpaway_prepare_credential('password') is null then raise exception 'permit';end if;
 perform public.gpaway_record_agreement_consent(revision,revision);
 if not exists(select 1 from public.gpaway_agreement_consents where user_id=u) then raise exception 'consent';end if;
 insert into public.gpaway_account_state(user_id,state) values(u,'{"courses":[]}');
 reset role;
 -- 绑定后必须先完成本会话的验证。
 insert into public.gpaway_user_totp(user_id,enabled,totp_secrets) values(u,true,'[{"label":"test","secret":"synthetic"}]');
 set local role authenticated;
 if public.gpaway_session_allowed() or exists(select 1 from public.gpaway_account_state where user_id=u) then raise exception 'factor denied';end if;
 begin perform public.gpaway_record_agreement_consent(revision,revision);exception when insufficient_privilege then ok:=true;end;
 if not ok then raise exception 'MFA needed';end if;
 reset role;
 insert into public.gpaway_session_proofs(session_id,user_id,verified_at,proof_kind) values(s,u,now(),'totp');
 set local role authenticated;
 if not public.gpaway_session_allowed() or public.gpaway_is_suspended() then raise exception 'proof failed';end if;
 perform public.gpaway_record_agreement_consent(revision,revision);
 update public.gpaway_account_state set state='{"courses":[]}' where user_id=u;
 if not found then raise exception 'own state denied';end if;
 reset role;
 -- 暂停应撤销旧登录，也禁止新登录以协议接口写入。
 insert into public.gpaway_account_suspensions(user_id,email,reason) values(u,'transaction-'||u||'@example.invalid','manual_admin');
 set local role authenticated;
 if public.gpaway_session_allowed() or not public.gpaway_is_suspended() then raise exception 'revoke';end if;
 ok:=false;
 begin perform public.gpaway_record_agreement_consent(revision,revision);exception when insufficient_privilege then ok:=true;end;
 if not ok then raise exception 'revoked could grant';end if;
 reset role;
 s:=gen_random_uuid();
 insert into auth.sessions(id,user_id,created_at,updated_at) values(s,u,clock_timestamp(),clock_timestamp());
 insert into public.gpaway_session_proofs(session_id,user_id,verified_at,proof_kind) values(s,u,now(),'totp');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'session_id',s)::text,true);
 set local role authenticated;
 if not public.gpaway_session_allowed() or not public.gpaway_is_suspended() then raise exception 'suspended status failed';end if;
 ok:=false;
 begin perform public.gpaway_record_agreement_consent(revision,revision);exception when insufficient_privilege then ok:=true;end;
 if not ok or exists(select 1 from public.gpaway_account_state where user_id=u) then raise exception 'suspended read/write';end if;
 reset role;
end $$;
select true as active_consent_read_update_mfa_revoke_suspension;
rollback;
