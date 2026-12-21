create or replace function public.gpaway_check_consent() returns trigger language plpgsql set search_path='' as $$
begin
 if coalesce(new.terms_version,'') not in ('v2.1','v2.2','v2.3') or new.privacy_version is distinct from new.terms_version then raise exception 'Unsupported agreement version'; end if;
 return new;
end $$;
alter table public.gpaway_ai_quality
 add column layer text check(layer in ('sensitive','fact','planning','general')),
 add column rewrites smallint not null default 0 check(rewrites between 0 and 1),
 add column privacy_mode boolean not null default false;
-- Preserve unrelated administrator edits. Stop if the AI paragraph has diverged.
do $migration$
begin
 if exists(select from public.gpaway_legal_documents where doc_key='privacy') then
   update public.gpaway_legal_documents set blocks=jsonb_set(blocks,'{privacy-academic}',to_jsonb(replace(blocks->>'privacy-academic',$old$发送问题时，平台为生成和衔接回答，可将本次问题、最近两轮问答、您主动上传的图片或文件内容，以及当前账号的专业、学期、中美方注册与计划课程、学分、绩点和相关成绩提供给 DeepSeek。课程资料还会与公开培养方案、课程导览和辅修要求对照。平台不会主动把登录凭据作为模型背景资料。$old$,$new$通用问答与学业规划会向 DeepSeek 发送脱敏后的本次问题及最近两轮问答（回答截短）。通用问答不读取学业记录。学业问题按需发送当前账号的专业、学期、课程、成绩等级、学分与绩点等摘要，并核对公开课程与培养方案。个人数字查询使用问题关键词和站内核算结果。系统在发送前移除已知姓名、邮箱、邮箱前缀、学号等标识，无法可靠脱敏时改用关键词。请勿填写他人姓名、密码、密钥或验证码。原始成绩单和图片不发给模型，仅提供提取的课号和成绩等级。$new$))),revision=revision+1,updated_at=now()
    where doc_key='privacy' and strpos(blocks->>'privacy-academic',$old$发送问题时，平台为生成和衔接回答，可将本次问题、最近两轮问答、您主动上传的图片或文件内容，以及当前账号的专业、学期、中美方注册与计划课程、学分、绩点和相关成绩提供给 DeepSeek。课程资料还会与公开培养方案、课程导览和辅修要求对照。平台不会主动把登录凭据作为模型背景资料。$old$)>0;
   if not found then raise exception 'Review customized privacy disclosure before release'; end if;
 end if;
end $migration$;
