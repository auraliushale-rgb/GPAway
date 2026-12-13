function mailSubject(value) {
  return String(value || '').replace(/^(?:\s*(?:re(?:\[\d+\])?|回复|答复|回覆)\s*[:：]\s*)+/i, '').trim();
}
function mailTime(message) {
  const value = message.createdAtFormatted || '';
  const parsed = value.match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})\D+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (parsed) return Date.UTC(+parsed[1], +parsed[2]-1, +parsed[3], +parsed[4]-8, +parsed[5], +(parsed[6] || 0));
  return Date.parse(message.createdAt || message.created_at) || 0;
}
function mailThreads(rows) {
  const groups = [];
  const messages = new Map();
  const subjects = new Map();
  for (const mail of [...rows].reverse().sort((a,b) => mailTime(a)-mailTime(b))) {
    const address = String(mail.from || '').match(/[^<>\s,]+@[^<>\s,]+/)?.[0].toLowerCase();
    const subject = mailSubject(mail.subject);
    const parties = JSON.stringify([mail.mailbox, address]);
    const key = JSON.stringify([parties, subject.toLowerCase()]);
    const refs = [mail.references, mail.inReplyTo, mail.headers?.references, mail.headers?.['in-reply-to']]
      .flat().filter(Boolean).join(' ').split(/\s+/).reverse();
    let group = refs.map(ref => messages.get(parties + ref)).find(Boolean);
    const isReply = subject !== (mail.subject || '').trim();
    const prior = subjects.get(key);
    if (!group && isReply && address && mail.mailbox && subject && prior &&
        mailTime(mail) - mailTime(prior.latest) < 30 * 86400000) group = prior;
    if (!group) {
      group = { subject: subject || mail.subject, letters: [] };
      groups.push(group);
    }
    group.letters.push(mail);
    group.latest = mail;
    subjects.set(key, group);
    const mid = mail.messageId || mail.message_id;
    if (mid) messages.set(parties + mid, group);
  }
  return groups.map(group => ({ ...group.latest, subject: group.subject, letters: group.letters }))
    .sort((a,b) => mailTime(b)-mailTime(a));
}
function showMailBody(parent, mail) {
  const text = (mail.text || '').replace(/\r\n?/g, '\n').trim();
  const body = document.createElement('div');
  body.className = 'ad-mail-text';
  parent.append(body);
  if (!text && mail.html) {
    const template = document.createElement('template');
    template.innerHTML = mail.html;
    const quote = template.content.querySelector('#divRplyFwdMsg, .gmail_quote, blockquote[type=cite]');
    if (quote) {
      const range = document.createRange();
      range.selectNodeContents(template.content);
      range.setStartBefore(quote);
      range.deleteContents();
    }
    function frame(container, markup) {
      const iframe = document.createElement('iframe');
      iframe.className = 'ad-mail-iframe';
      iframe.setAttribute('sandbox', '');
      iframe.srcdoc = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:"><style>body{margin:0;color:#ededed;overflow-wrap:anywhere}a{color:#93c5fd}</style>' + markup;
      container.append(iframe);
    }
    frame(body, template.innerHTML);
    if (quote) frame(disclosure(), mail.html);
    return;
  }
  const boundary = text.search(/^(?:[ \t]*[_-]{5,}[ \t]*\n+)?(?:发件人|寄件者|From)[:：][^\n]*\n(?:[ \t]*\n)*(?:发送时间|寄件日期|Sent|Date)[:：]|^On .{1,600}wrote:\s*$|^在.{1,500}写道[:：]\s*$|^-+\s*Original Message\s*-+$|^>.*$/im);
  body.textContent = (boundary < 0 ? text : text.slice(0,boundary).trim()) || (boundary < 0 ? '（无正文）' : '（仅引用历史邮件）');
  if (boundary >= 0) {
    const original = document.createElement('div');
    original.className = 'ad-mail-text';
    original.textContent = text.slice(boundary);
    disclosure().append(original);
  }
  function disclosure() {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = '查看引用原文';
    details.append(summary);
    parent.append(details);
    return details;
  }
}
let inboxVersion = 0;
      async function openInboxDetail(emailId, push = true) {
        const thread = mailThreads(dashData.inbox || []).find(item => item.letters.some(m => m.id === emailId));
        if (thread) emailId = thread.id;
        const version = ++inboxVersion;
        const active = () => version === inboxVersion && selectedEmailId === emailId;
        selectedEmailId = emailId;
        switchDashTab('inbox', false, false);
        inboxListView.hidden = true;
        inboxDetailView.hidden = false;
        syncPath('/inbox/' + encodeURIComponent(emailId), push);
        document.getElementById('inbox-detail-subject').textContent = '加载中';
        document.getElementById('inbox-detail-badge').innerHTML = '';
        document.getElementById('inbox-detail-card').innerHTML = '<span class="gp-spinner" aria-hidden="true"></span>';
        document.getElementById('inbox-replies-heading').hidden = true;
        document.getElementById('inbox-replies-list').hidden = true;
        document.getElementById('inbox-reply-title').value = '';
        document.getElementById('inbox-reply-body').value = '';


        const card = document.getElementById('inbox-detail-card');
        const send = document.getElementById('btn-send-inbox-reply');
        send.disabled = true;
        const letters = thread?.letters || [{ id: emailId }];
        const subject = document.getElementById('inbox-reply-subject');
        subject.value = '';
        const seen = new Set();
        const read = async letter => {
          const res = await fetch('/api/admin?action=inbox-detail&emailId=' + encodeURIComponent(letter.id),
            { credentials: 'include', signal: AbortSignal.timeout(15000) });
          const data = await res.json();
          if (!res.ok || !data.email) throw new Error(data.error || '无法读取来信');
          return data.email;
        };
        const slots = letters.map(letter => {
          const slot = document.createElement('section');
          slot.textContent = '正在读取来信…';
          return slot;
        });
        card.replaceChildren(...slots);
        async function show(letter, index) {
          const slot = slots[index];
          try {
            const m = await read(letter);
            if (!active()) return;
            if (letter.id === emailId) {
              document.getElementById('inbox-detail-subject').textContent = thread?.subject || m.subject;
              document.getElementById('inbox-detail-badge').textContent = m.mailbox;
              subject.value = 'Re: ' + mailSubject(m.subject);
              send.disabled = false;
            }
            slot.innerHTML = '<div class="ad-mail-meta"><strong>' + esc(m.from) + '</strong><span>' + esc(m.createdAtFormatted) + '</span></div>';
            if (letters.length > 1) {
              const remove = document.createElement('button');
              remove.type = 'button';
              remove.className = 'ad-btn ad-btn-danger ad-btn-sm';
              remove.textContent = '删除此封';
              remove.onclick = async () => {
                if (!await showAdminConfirm({ title: '删除此封邮件', message: '删除这封来信及其回复记录？其他来信将保留。', confirmText: '删除', danger: true })) return;
                setBtnLoading(remove,true,'删除此封');
                try {
                  const res = await fetch('/api/admin?action=delete-inbox-email', {
                    method:'POST', credentials:'include', headers:{'Content-Type':'application/json'},
                    body: JSON.stringify({emailId:letter.id})
                  });
                  if (!res.ok) throw new Error('删除失败');
                  await loadDashboard(false);
                  if (active()) await openInboxDetail(letters.filter(l=>l.id!==letter.id).at(-1).id,false);
                } catch (error) { showToast(error.message,true); setBtnLoading(remove,false,'删除此封'); }
              };
              slot.firstChild.append(remove);
            }
            showMailBody(slot,m);
            for (const r of [...(m.replies || [])].sort((a,b)=>mailTime(a)-mailTime(b))) {
              if (r.id && seen.has(r.id)) continue;
              if (r.id) seen.add(r.id);
              const row = document.createElement('div');
              row.className = 'ad-record';
              const head = document.createElement('div');
              head.className = 'ad-record-head';
              head.innerHTML = `
                <div>
                  <div class="ad-record-title">${esc(r.subject)}</div>
                  <div class="ad-record-meta">${esc(r.mailbox)} · ${esc(r.createdAtFormatted)}</div>
                </div>`;
              const headRight = document.createElement('div');
              headRight.className = 'ad-record-head-right';
              headRight.innerHTML = '<span class="ad-status ad-status-green"><span class="ad-dot ad-dot-green"></span>已发送</span>';
              const delBtn = document.createElement('button');
              delBtn.type = 'button';
              delBtn.className = 'ad-btn ad-btn-danger ad-btn-sm';
              delBtn.textContent = '删除';
              delBtn.addEventListener('click', async () => {
                const ok = await showAdminConfirm({
                  title: '删除回复记录',
                  message: '确定删除这条历史回复记录？',
                  confirmText: '删除',
                  danger: true
                });
                if (!ok) return;
                setBtnLoading(delBtn, true, '删除');
                try {
                  const delRes = await fetch('/api/admin?action=delete-inbox-reply', {
                    method: 'POST', credentials: 'include',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ replyId: r.id })
                  });
                  const delData = await delRes.json().catch(() => ({}));
                  if (!delRes.ok) throw new Error(delData.error || '删除失败');
                  showToast('已删除');
                  await loadDashboard(false);
                  if (active()) await openInboxDetail(emailId, false);
                } catch (err) { showToast(err.message, true); setBtnLoading(delBtn, false, '删除'); }
              });
              headRight.appendChild(delBtn);
              head.appendChild(headRight);
              row.appendChild(head);

              const body = document.createElement('div');
              body.className = 'ad-record-body';
              body.textContent = (r.bodyText || '').trim();
              row.appendChild(body);

              slot.append(row);
            }
          } catch (err) {
            if (!active()) return;
            slot.textContent = '来信加载失败 ';
            const retry = document.createElement('button');
            retry.className = 'ad-btn ad-btn-ghost';
            retry.textContent = '重试';
            retry.onclick = () => { retry.disabled = true; show(letter,index); };
            slot.append(retry);
          }
        }
        let next = letters.length;
        async function worker() {
          while (active() && next > 0) {
            const index = --next;
            await show(letters[index],index);
          }
        }
        await Promise.all(Array.from({length:Math.min(3,next)},worker));
      }

      function renderInbox() {
        const container = document.getElementById('inbox-list');
        const list = mailThreads(dashData.inbox || []).filter(m => {
          if (inboxFilter !== 'all' && m.mailbox !== inboxFilter) return false;
          if (inboxQuery) {
            const hay = `${m.from || ''} ${m.subject || ''} ${m.mailbox || ''}`.toLowerCase();
            if (!hay.includes(inboxQuery) && !m.letters.some(letter => String(letter.subject).toLowerCase().includes(inboxQuery))) return false;
          }
          return true;
        });
        if (!list.length) { container.innerHTML = '<div class="ad-empty">暂无来信</div>'; return; }
        container.innerHTML = '';
        list.forEach(item => {
          const wrap = document.createElement('div');
          wrap.className = 'ad-list-item';

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'ad-list-row';
          const boxTag = `<span class="ad-tag">${item.mailbox === 'privacy@gpaway.cn' ? 'privacy' : 'support'}</span>`;
          const statusHtml = item.replied
            ? '<span class="ad-status ad-status-green"><span class="ad-dot ad-dot-green"></span>已回复</span>'
            : '<span class="ad-status ad-status-amber"><span class="ad-dot ad-dot-amber"></span>未回复</span>';
          btn.innerHTML = `
            <span class="ad-row-main">
              <span class="ad-row-title">${esc(item.subject)}</span>
              <span class="ad-row-sub"><span>${esc(item.from)}</span><span>${esc(item.createdAtFormatted)}</span></span>
            </span>
            <span class="ad-row-right">${boxTag}${statusHtml}<span class="ad-chevron" aria-hidden="true">›</span></span>`;
          btn.addEventListener('click', () => openInboxDetail(item.id, true));
          wrap.appendChild(btn);

          const delSlot = document.createElement('div');
          delSlot.className = 'ad-list-del-slot';
          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'ad-btn ad-btn-danger ad-btn-sm';
          delBtn.textContent = '删除';
          delBtn.addEventListener('click', async (ev) => {
            ev.stopPropagation();
            const ok = await showAdminConfirm({
              title: '删除邮件记录',
              message: `确定从收件箱删除「${item.subject}」及其回复记录？`,
              confirmText: '删除',
              danger: true
            });
            if (!ok) return;
            setBtnLoading(delBtn, true, '删除');
            try {
              const delRes = await fetch('/api/admin?action=delete-inbox-email', {
                method: 'POST', credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ emailId: item.id })
              });
              const delData = await delRes.json().catch(() => ({}));
              if (!delRes.ok) throw new Error(delData.error || '删除失败');
              showToast('已删除');
              await loadDashboard(false);
            } catch (err) { showToast(err.message, true); setBtnLoading(delBtn, false, '删除'); }
          });
          delSlot.appendChild(delBtn);
          if (item.letters.length === 1) wrap.appendChild(delSlot);

          container.appendChild(wrap);
        });
      }

      document.getElementById('inbox-reply-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!selectedEmailId) return;
        const targetId = selectedEmailId;
        const version = inboxVersion;
        const subject = document.getElementById('inbox-reply-subject').value.trim();
        const templateTitle = document.getElementById('inbox-reply-title').value.trim();
        const bodyText = document.getElementById('inbox-reply-body').value.trim();
        if (!templateTitle) { showToast('请填写标题', true); document.getElementById('inbox-reply-title').focus(); return; }
        if (!bodyText) { showToast('请填写正文', true); document.getElementById('inbox-reply-body').focus(); return; }
        const btn = document.getElementById('btn-send-inbox-reply');
        setBtnLoading(btn, true, '发送回复');
        try {
          const res = await fetch('/api/admin?action=inbox-reply', {
            method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ emailId: selectedEmailId, subject, templateTitle, bodyText })
          });
          const d = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(d.error || '发送失败');
          showToast('已发送');
          await loadDashboard(false);
          if (version === inboxVersion && selectedEmailId === targetId) await openInboxDetail(targetId, false);
        } catch (err) { showToast(err.message, true); }
        finally { setBtnLoading(btn, false, '发送回复'); }
      });

