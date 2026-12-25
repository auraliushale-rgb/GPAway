(() => {
  'use strict'
  const root = document.getElementById('ai-models-config-root')
  if (!root) return

  const toastEl = document.getElementById('ad-toast')
  let toastTimer = null
  const showToast = (msg, isErr = false) => {
    if (!toastEl || !msg) return
    toastEl.textContent = msg
    toastEl.classList.toggle('is-error', isErr)
    toastEl.classList.add('is-visible')
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 3000)
  }
  const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')

  let data = { models: [], defaults: {}, providerStates: {}, scnetBudgetEnv: { limit: 100, currency: 'USD' }, scnetStatus: {}, fx: {} }
  let modalOpen = false
  let editing = null

  async function api(action, opts = {}) {
    const res = await fetch(`/api/admin?action=${encodeURIComponent(action)}`, {
      method: opts.method || 'GET',
      credentials: 'include',
      headers: opts.body ? { 'Content-Type': 'application/json' } : undefined,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      signal: AbortSignal.timeout(25_000)
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(json.error || `请求失败 (HTTP ${res.status})`)
    return json
  }

  async function load(refresh = false) {
    try {
      data = await api(refresh ? 'ai-models-refresh' : 'ai-models-list')
      render()
    } catch (err) {
      root.innerHTML = `<div class="ad-card ad-card-pad" style="margin-bottom:16px;"><p style="margin:0;color:#FCA5A5;">模型服务配置加载失败：${esc(err.message)}</p></div>`
    }
  }

  function render() {
    const scnet = data.providerStates?.scnet || {}
    const spentUsd = (Number(scnet.spent_usd_micros || 0) / 1e6).toFixed(4)
    const reservedUsd = (Number(scnet.reserved_usd_micros || 0) / 1e6).toFixed(4)
    const limitUsd = Number(data.scnetBudgetEnv?.limit || scnet.budget_limit_usd || 100)
    const chatModels = (data.models || []).filter(m => (m.capabilities?.type || 'chat') === 'chat')
    const embedModels = (data.models || []).filter(m => m.capabilities?.type === 'embedding' || m.use_case === 'embedding')

    const rows = (data.models || []).map(m => {
      const caps = m.capabilities || {}
      const badges = [
        caps.type === 'embedding' ? '向量' : '对话',
        caps.context_window ? Math.round(caps.context_window / 1000) + 'K' : '',
        caps.vision ? '视觉' : '',
        caps.tools ? '工具' : ''
      ].filter(Boolean).join(' · ')
      return `<tr>
        <td>
          <div class="ad-cell-primary">${esc(m.display_name)}</div>
          <div class="ad-cell-sub">${esc(m.model_id)}${m.version_label ? ' · ' + esc(m.version_label) : ''}</div>
        </td>
        <td><span class="ad-pill-box ad-pill-neutral">${esc(m.provider.toUpperCase())}</span></td>
        <td style="font-size:12px;color:#A1A1A6;">${esc(badges)}${m.has_custom_key ? ' · 自定义密钥' : ''}</td>
        <td><span class="ad-pill-box ${m.enabled ? 'ad-pill-green' : 'ad-pill-red'}">${m.enabled ? '启用' : '停用'}</span></td>
        <td style="white-space:nowrap;">
          <button type="button" class="ad-btn ad-btn-sm" data-m-edit="${esc(m.slug)}">配置</button>
          <button type="button" class="ad-btn ad-btn-sm" data-m-toggle="${esc(m.slug)}" data-m-next="${!m.enabled}">${m.enabled ? '停用' : '启用'}</button>
          ${m.source === 'custom' || m.source === 'override' ? `<button type="button" class="ad-btn ad-btn-sm ad-btn-danger" data-m-del="${esc(m.slug)}">删除</button>` : ''}
        </td>
      </tr>`
    }).join('')

    root.innerHTML = `
      <section class="ad-card ad-card-pad" style="margin-bottom:16px;display:grid;gap:14px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div>
            <h2 style="margin:0;font-size:16px;color:#EDEDED;">动态模型服务与预算配置</h2>
            <p style="margin:4px 0 0;font-size:12.5px;color:#A1A1A6;">
              SCNet 状态：${data.scnetStatus?.available ? '<strong style="color:#6EE7B7;">正常连接</strong>' : '<strong style="color:#FCD34D;">未连接/回退中</strong>'}
              · 累计预算：<strong>$${spentUsd}</strong>（预留 $${reservedUsd}） / $${limitUsd} ${esc(data.scnetBudgetEnv?.currency || 'USD')}
              · 汇率：1 USD ≈ ${esc(data.fx?.rate || '7.0')} CNY（${esc(data.fx?.source || '估算')}）
            </p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="ad-btn ad-btn-sm" id="aim-refresh-btn">动态刷新模型列表</button>
            <button type="button" class="ad-btn ad-btn-sm ad-btn-primary" id="aim-add-btn">新增 / 替换自定义模型</button>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;padding:12px;border-radius:10px;background:#141415;border:1px solid rgba(255,255,255,0.08);">
          <label style="display:grid;gap:5px;font-size:12px;color:#A1A1A6;">学生聊天默认模型
            <select id="aim-def-chat" class="ai-input" style="height:34px;border-radius:8px;background:#232325;color:#EDEDED;border:1px solid rgba(255,255,255,0.14);padding:0 8px;">
              ${chatModels.map(m => `<option value="${esc(m.slug)}" ${data.defaults?.chat === m.slug ? 'selected' : ''}>${esc(m.display_name)} (${esc(m.provider)})</option>`).join('')}
            </select>
          </label>
          <label style="display:grid;gap:5px;font-size:12px;color:#A1A1A6;">管理员自动归档模型
            <select id="aim-def-archive" class="ai-input" style="height:34px;border-radius:8px;background:#232325;color:#EDEDED;border:1px solid rgba(255,255,255,0.14);padding:0 8px;">
              ${chatModels.map(m => `<option value="${esc(m.slug)}" ${data.defaults?.admin_archive === m.slug ? 'selected' : ''}>${esc(m.display_name)} (${esc(m.provider)})</option>`).join('')}
            </select>
          </label>
          <label style="display:grid;gap:5px;font-size:12px;color:#A1A1A6;">共享知识库向量模型
            <select id="aim-def-embed" class="ai-input" style="height:34px;border-radius:8px;background:#232325;color:#EDEDED;border:1px solid rgba(255,255,255,0.14);padding:0 8px;">
              <option value="">自动 / 仅关键词</option>
              ${embedModels.map(m => `<option value="${esc(m.slug)}" ${data.defaults?.embedding === m.slug ? 'selected' : ''}>${esc(m.display_name)} (${esc(m.provider)})</option>`).join('')}
            </select>
          </label>
          <label style="display:grid;gap:5px;font-size:12px;color:#A1A1A6;">SCNet 代金券核验状态
            <select id="aim-voucher-status" class="ai-input" style="height:34px;border-radius:8px;background:#232325;color:#EDEDED;border:1px solid rgba(255,255,255,0.14);padding:0 8px;">
              <option value="unverified" ${scnet.voucher_status === 'unverified' ? 'selected' : ''}>无法核实（保守限额）</option>
              <option value="active" ${scnet.voucher_status === 'active' ? 'selected' : ''}>有效可用</option>
              <option value="exhausted" ${scnet.voucher_status === 'exhausted' ? 'selected' : ''}>已耗尽（自动回退）</option>
              <option value="expired" ${scnet.voucher_status === 'expired' ? 'selected' : ''}>已到期（自动回退）</option>
            </select>
          </label>
        </div>
        <div style="display:flex;justify-content:flex-end;">
          <button type="button" class="ad-btn ad-btn-sm ad-btn-primary" id="aim-save-defaults">保存路由与预算策略</button>
        </div>

        <div class="ad-table-wrap">
          <table class="ad-table">
            <thead><tr><th>模型名称 / ID</th><th>提供商</th><th>能力</th><th>状态</th><th>操作</th></tr></thead>
            <tbody>${rows || '<tr><td colspan="5" style="text-align:center;color:#85858B;">暂未发现模型，请检查 SCNET_API_KEY 或 DEEPSEEK_API_KEY</td></tr>'}</tbody>
          </table>
        </div>
      </section>

      ${modalOpen ? `
      <div style="position:fixed;inset:0;z-index:220;background:rgba(0,0,0,0.68);display:flex;align-items:center;justify-content:center;padding:16px;" id="aim-modal-backdrop">
        <div class="ad-card ad-card-pad" style="width:min(520px,100%);display:grid;gap:12px;">
          <h3 style="margin:0;color:#EDEDED;">${editing ? '编辑 / 替换模型底层配置' : '新增自定义模型'}</h3>
          <p style="margin:0;font-size:12px;color:#A1A1A6;">测试连通性成功后才会生效；测试失败将保留原有有效配置。凭证仅在服务端加密保存。</p>
          <input id="aim-f-name" placeholder="前端显示名称（如 DeepSeek V4.1 Flash）" value="${esc(editing?.display_name || '')}" style="height:36px;border-radius:8px;background:#141415;color:#EDEDED;border:1px solid rgba(255,255,255,0.14);padding:0 10px;">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <select id="aim-f-provider" style="height:36px;border-radius:8px;background:#141415;color:#EDEDED;border:1px solid rgba(255,255,255,0.14);padding:0 8px;">
              <option value="scnet" ${editing?.provider === 'scnet' ? 'selected' : ''}>SCNet</option>
              <option value="deepseek" ${editing?.provider === 'deepseek' ? 'selected' : ''}>DeepSeek</option>
              <option value="custom" ${!editing || editing?.provider === 'custom' ? 'selected' : ''}>自定义 HTTPS 接口</option>
            </select>
            <select id="aim-f-usecase" style="height:36px;border-radius:8px;background:#141415;color:#EDEDED;border:1px solid rgba(255,255,255,0.14);padding:0 8px;">
              <option value="chat" ${!editing || editing?.use_case === 'chat' ? 'selected' : ''}>对话模型</option>
              <option value="admin_archive" ${editing?.use_case === 'admin_archive' ? 'selected' : ''}>管理员归档</option>
              <option value="embedding" ${editing?.use_case === 'embedding' ? 'selected' : ''}>向量模型</option>
            </select>
          </div>
          <input id="aim-f-url" placeholder="API 地址（仅 HTTPS，如 https://api.scnet.cn/api/llm/v1）" value="${esc(editing?.base_url || '')}" style="height:36px;border-radius:8px;background:#141415;color:#EDEDED;border:1px solid rgba(255,255,255,0.14);padding:0 10px;">
          <input id="aim-f-model" placeholder="实际模型 ID（如微调部署后的模型标识）" value="${esc(editing?.model_id || '')}" style="height:36px;border-radius:8px;background:#141415;color:#EDEDED;border:1px solid rgba(255,255,255,0.14);padding:0 10px;">
          <input id="aim-f-version" placeholder="版本展示标签（可选，如 FT-v2026.12）" value="${esc(editing?.version_label || '')}" style="height:36px;border-radius:8px;background:#141415;color:#EDEDED;border:1px solid rgba(255,255,255,0.14);padding:0 10px;">
          <input id="aim-f-key" type="password" placeholder="API Key（留空则保留现有密钥或使用环境变量）" autocomplete="new-password" style="height:36px;border-radius:8px;background:#141415;color:#EDEDED;border:1px solid rgba(255,255,255,0.14);padding:0 10px;">
          <div style="display:flex;gap:14px;font-size:12.5px;color:#D4D4D8;">
            <label><input type="checkbox" id="aim-f-vision" ${editing?.capabilities?.vision ? 'checked' : ''}> 支持图片视觉</label>
            <label><input type="checkbox" id="aim-f-tools" ${editing?.capabilities?.tools !== false ? 'checked' : ''}> 支持工具调用</label>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;">
            <button type="button" class="ad-btn ad-btn-sm" id="aim-m-cancel">取消</button>
            <button type="button" class="ad-btn ad-btn-sm ad-btn-primary" id="aim-m-save">测试并保存</button>
          </div>
        </div>
      </div>` : ''}
    `

    root.querySelector('#aim-refresh-btn')?.addEventListener('click', () => load(true))
    root.querySelector('#aim-add-btn')?.addEventListener('click', () => { editing = null; modalOpen = true; render() })
    root.querySelector('#aim-save-defaults')?.addEventListener('click', async () => {
      try {
        await api('ai-provider-settings', {
          method: 'POST',
          body: {
            provider: 'scnet',
            defaultChatModel: root.querySelector('#aim-def-chat').value,
            defaultArchiveModel: root.querySelector('#aim-def-archive').value,
            defaultEmbeddingModel: root.querySelector('#aim-def-embed').value,
            voucherStatus: root.querySelector('#aim-voucher-status').value
          }
        })
        showToast('已保存模型路由与预算策略')
        load(false)
      } catch (err) { showToast(err.message, true) }
    })
    root.querySelectorAll('[data-m-edit]').forEach(b => b.addEventListener('click', () => {
      editing = data.models.find(m => m.slug === b.dataset.mEdit) || null
      modalOpen = true
      render()
    }))
    root.querySelectorAll('[data-m-toggle]').forEach(b => b.addEventListener('click', async () => {
      const m = data.models.find(x => x.slug === b.dataset.mToggle)
      try {
        await api('ai-model-toggle', { method: 'POST', body: { slug: b.dataset.mToggle, enabled: b.dataset.mNext === 'true', displayName: m?.display_name, provider: m?.provider, modelId: m?.model_id, useCase: m?.use_case } })
        showToast('已更新模型启停状态')
        load(false)
      } catch (err) { showToast(err.message, true) }
    }))
    root.querySelectorAll('[data-m-del]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('确认删除此自定义/覆盖配置？')) return
      try {
        await api('ai-model-delete', { method: 'POST', body: { slug: b.dataset.mDel } })
        showToast('已删除配置')
        load(false)
      } catch (err) { showToast(err.message, true) }
    }))
    root.querySelector('#aim-m-cancel')?.addEventListener('click', () => { modalOpen = false; render() })
    root.querySelector('#aim-m-save')?.addEventListener('click', async () => {
      try {
        const res = await api('ai-model-save', {
          method: 'POST',
          body: {
            slug: editing?.slug,
            overrideOf: editing && editing.source !== 'custom' ? editing.slug : null,
            displayName: root.querySelector('#aim-f-name').value.trim(),
            provider: root.querySelector('#aim-f-provider').value,
            useCase: root.querySelector('#aim-f-usecase').value,
            baseUrl: root.querySelector('#aim-f-url').value.trim(),
            modelId: root.querySelector('#aim-f-model').value.trim(),
            versionLabel: root.querySelector('#aim-f-version').value.trim(),
            apiKey: root.querySelector('#aim-f-key').value.trim(),
            capabilities: {
              type: root.querySelector('#aim-f-usecase').value === 'embedding' ? 'embedding' : 'chat',
              vision: root.querySelector('#aim-f-vision').checked,
              tools: root.querySelector('#aim-f-tools').checked,
              streaming: true
            }
          }
        })
        showToast('测试通过并已生效：' + (res.model?.display_name || ''))
        modalOpen = false
        load(false)
      } catch (err) { showToast(err.message, true) }
    })
  }

  window.GPAwayAdminAiModelsLoad = () => load(false)
})()