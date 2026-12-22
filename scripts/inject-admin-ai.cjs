const fs = require('node:fs');

function replaceOnce(src, target, replacement, label) {
  if (typeof target === 'string') {
    const parts = src.split(target);
    if (parts.length !== 2) {
      throw new Error(`inject-admin-ai: expected 1 match for "${label}", got ${parts.length - 1}`);
    }
    return parts[0] + replacement + parts[1];
  }
  const flags = target.flags.includes('g') ? target.flags : target.flags + 'g';
  const matches = [...src.matchAll(new RegExp(target.source, flags))];
  if (matches.length !== 1) {
    throw new Error(`inject-admin-ai: expected 1 match for "${label}", got ${matches.length}`);
  }
  return src.replace(target, replacement);
}

const SCOPED_STYLE = `
  <style>
    @font-face {
      font-family: "GPAway Tinos";
      font-weight: 400;
      src: url(/assets/fonts/tinos-Regular.woff2) format("woff2");
      font-display: swap;
    }
    @font-face {
      font-family: "GPAway Tinos";
      font-weight: 600 700;
      src: url(/assets/fonts/tinos-Bold.woff2) format("woff2");
      font-display: swap;
    }
    body {
      font-family: "GPAway Tinos", "Noto Serif SC", Georgia, serif;
    }

    dialog.ad-modal,
    #admin-dashboard-section {
      color-scheme: dark;
    }
    dialog.ad-modal:not([open]),
    #admin-dashboard-section #panel-overview [hidden],
    #admin-dashboard-section #panel-ai [hidden],
    #admin-dashboard-section #panel-members [hidden],
    #admin-dashboard-section #panel-passkeys [hidden],
    #admin-dashboard-section #panel-authenticators [hidden],
    #ai-quota-dialog [hidden],
    #member-plan-dialog [hidden],
    #member-detail-dialog [hidden],
    #passkey-detail-dialog [hidden],
    #passkey-action-dialog [hidden] {
      display: none !important;
    }

    /* 彻底隔绝 styles.css 浅色玻璃高光、白边与性能昂贵的高斯模糊 */
    dialog.ad-modal,
    dialog.ad-modal input,
    dialog.ad-modal textarea,
    dialog.ad-modal select,
    dialog.ad-modal button,
    #admin-dashboard-section input,
    #admin-dashboard-section textarea,
    #admin-dashboard-section select {
      box-shadow: none !important;
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
    }
    dialog.ad-modal::before,
    dialog.ad-modal::after {
      display: none !important;
      content: none !important;
    }
    dialog.ad-modal {
      background: #19191B !important;
      border: 1px solid rgba(255, 255, 255, 0.12) !important;
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.58) !important;
    }
    dialog.ad-modal::backdrop,
    dialog:modal::backdrop {
      background: rgba(0, 0, 0, 0.72) !important;
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
    }

    /* 统一深色按钮与状态元件（同时覆盖工作台和弹窗） */
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-btn {
      appearance: none; -webkit-appearance: none;
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      height: 34px; padding: 0 14px; box-sizing: border-box;
      border-radius: 8px !important;
      border: 1px solid rgba(255, 255, 255, 0.14) !important;
      background: #232325 !important;
      color: #EDEDED !important;
      font-size: 13px; font-weight: 600; line-height: 1;
      cursor: pointer; white-space: nowrap; text-decoration: none;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
    }
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-btn:hover:not(:disabled) {
      background: #2D2D32 !important;
      border-color: rgba(255, 255, 255, 0.26) !important;
    }
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-btn:disabled {
      opacity: 0.45; cursor: not-allowed;
    }
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-btn-primary {
      background: #EDEDED !important;
      border-color: #EDEDED !important;
      color: #141415 !important;
    }
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-btn-primary:hover:not(:disabled) {
      background: #FFFFFF !important;
      border-color: #FFFFFF !important;
      color: #141415 !important;
    }
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-btn-danger {
      background: rgba(229, 72, 77, 0.10) !important;
      border-color: rgba(229, 72, 77, 0.30) !important;
      color: #F87171 !important;
    }
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-btn-danger:hover:not(:disabled) {
      background: rgba(229, 72, 77, 0.18) !important;
      border-color: rgba(229, 72, 77, 0.50) !important;
      color: #FCA5A5 !important;
    }
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-btn-ghost {
      background: transparent !important;
      border-color: transparent !important;
      color: #A1A1A6 !important;
    }
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-btn-ghost:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.07) !important;
      color: #EDEDED !important;
    }
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-btn-sm {
      height: 28px; padding: 0 11px; font-size: 12.5px;
    }

    :is(#admin-dashboard-section, dialog.ad-modal) .ad-dot {
      display: inline-block; width: 6px; height: 6px; border-radius: 50%; flex: none; background: #85858B;
    }
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-dot-green { background: #4CC38A; }
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-dot-amber { background: #F59E0B; }
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-dot-red { background: #E5484D; }

    /* 全站统一固定尺寸状态 / 套餐小框 */
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-pill-box {
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      width: 76px; height: 26px; padding: 0 8px; box-sizing: border-box;
      border-radius: 7px; border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.04); color: #A1A1A6;
      font-size: 12px; font-weight: 600; line-height: 1;
      white-space: nowrap; flex-shrink: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-pill-green {
      background: rgba(76, 195, 138, 0.12);
      border-color: rgba(76, 195, 138, 0.30);
      color: #6EE7B7;
    }
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-pill-red {
      background: rgba(229, 72, 77, 0.12);
      border-color: rgba(229, 72, 77, 0.32);
      color: #FCA5A5;
    }
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-pill-amber {
      background: rgba(245, 158, 11, 0.14);
      border-color: rgba(245, 158, 11, 0.30);
      color: #FCD34D;
    }
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-pill-neutral {
      background: rgba(255, 255, 255, 0.04);
      border-color: rgba(255, 255, 255, 0.12);
      color: #B4B4BA;
    }

    :is(#admin-dashboard-section, dialog.ad-modal) .ad-status {
      display: inline-flex; align-items: center; gap: 6px;
      line-height: 1.4; white-space: nowrap;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-status-green { color: #6EE7B7; }
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-status-amber { color: #FCD34D; }
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-status-red { color: #FCA5A5; }

    :is(#admin-dashboard-section, dialog.ad-modal) .ad-tag {
      display: inline-flex; align-items: center; justify-content: center;
      min-width: 76px; height: 26px; padding: 0 8px; box-sizing: border-box;
      border-radius: 7px; border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.04); font-size: 12px; font-weight: 600;
      color: #B4B4BA; line-height: 1; white-space: nowrap; flex-shrink: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-tag.ad-tier-pro,
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-pill-box.ad-tier-pro {
      background: rgba(245, 158, 11, 0.14);
      color: #FCD34D;
      border-color: rgba(245, 158, 11, 0.30);
    }
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-tag.ad-tier-plus,
    :is(#admin-dashboard-section, dialog.ad-modal) .ad-pill-box.ad-tier-plus {
      background: rgba(76, 195, 138, 0.12);
      color: #6EE7B7;
      border-color: rgba(76, 195, 138, 0.30);
    }

    /* 通用后台性能、分组与规范化页头 / 列表行 */
    #admin-dashboard-section .ad-card {
      contain: layout style;
    }
    #admin-dashboard-section .ad-nav-divider {
      height: 1px;
      background: rgba(255, 255, 255, 0.06);
      margin: 8px 10px;
      flex-shrink: 0;
    }
    #admin-dashboard-section .ad-page-head {
      display: flex; align-items: center; justify-content: space-between;
      gap: 16px; min-height: 36px; margin-bottom: 18px;
    }
    #admin-dashboard-section .ad-page-head-left {
      display: flex; align-items: baseline; gap: 12px; min-width: 0; flex-wrap: wrap;
    }
    #admin-dashboard-section .ad-page-head .ad-btn-sm {
      height: 34px; padding: 0 14px; font-size: 13px; flex-shrink: 0;
    }
    #admin-dashboard-section .ad-toolbar {
      display: flex; align-items: center; justify-content: space-between;
      gap: 12px; flex-wrap: wrap; margin-bottom: 16px;
    }
    #admin-dashboard-section .ad-seg {
      height: 36px; padding: 3px; box-sizing: border-box;
      display: inline-flex; align-items: center; gap: 3px;
    }
    #admin-dashboard-section .ad-filter-btn {
      height: 28px; padding: 0 12px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #admin-dashboard-section .ad-search {
      height: 36px !important; box-sizing: border-box;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #admin-dashboard-section .ad-list-item {
      gap: 8px;
    }
    #admin-dashboard-section .ad-list-row {
      min-height: 54px; padding: 13px 18px !important; box-sizing: border-box;
    }
    #admin-dashboard-section .ad-list-del-slot {
      padding-right: 16px;
    }
    #admin-dashboard-section .ad-row-main-inline {
      flex-direction: row; align-items: center; gap: 10px; flex-wrap: wrap;
    }
    #admin-dashboard-section .ad-note-chip {
      display: inline-flex; align-items: center; max-width: 240px; height: 22px;
      padding: 0 9px; border-radius: 6px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.045);
      color: #B4B4BA; font-size: 12px; font-weight: 400; line-height: 1;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #admin-dashboard-section .ad-row-right {
      display: flex; align-items: center; gap: 10px; flex-shrink: 0;
    }
    #admin-dashboard-section .ad-list-row-static {
      cursor: default;
    }
    #admin-dashboard-section .ad-list-row-static:hover {
      background: transparent;
    }
    #admin-dashboard-section .ad-uid-badge {
      appearance: none;
      display: inline-flex;
      align-items: center;
      height: 24px;
      padding: 0 8px;
      border-radius: 6px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: #232325;
      color: #EDEDED;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 12px;
      letter-spacing: 0.02em;
      cursor: pointer;
      transition: background-color 140ms ease, border-color 140ms ease;
    }
    #admin-dashboard-section .ad-uid-badge:hover {
      background: #2E2E32;
      border-color: rgba(255, 255, 255, 0.24);
    }
    #admin-dashboard-section .ad-notice-bar {
      padding: 10px 14px;
      margin: 0 0 14px;
      border-radius: 10px;
      border: 1px solid rgba(245, 158, 11, 0.28);
      background: rgba(245, 158, 11, 0.08);
      color: #FDE68A;
      font-size: 13px;
      line-height: 1.5;
    }
    #admin-dashboard-section .ad-row-sub {
      align-items: center;
      gap: 4px 14px;
      line-height: 1.5;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      font-variant-numeric: tabular-nums;
    }
    #admin-dashboard-section .ad-row-sub > span {
      display: inline-flex;
      align-items: center;
      line-height: 1.5;
    }
    #admin-dashboard-section .ad-uid-inline {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 12px;
      letter-spacing: 0.02em;
      color: #B4B4BA;
      width: 112px;
      flex-shrink: 0;
    }
    #admin-dashboard-section .ad-col-provider {
      width: 110px;
      flex-shrink: 0;
    }
    #admin-dashboard-section .ad-col-stat {
      width: 84px;
      flex-shrink: 0;
    }
    #admin-dashboard-section .ad-col-meta {
      min-width: 140px;
      flex-shrink: 0;
    }
    #admin-dashboard-section .ad-meta-strip {
      align-items: center;
      line-height: 1.5;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #admin-dashboard-section .ad-table {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      font-variant-numeric: tabular-nums;
    }
    @media (max-width: 720px) {
      #admin-dashboard-section .ad-uid-inline,
      #admin-dashboard-section .ad-col-provider,
      #admin-dashboard-section .ad-col-stat,
      #admin-dashboard-section .ad-col-meta {
        width: auto;
        min-width: 0;
      }
    }

    /* 局部面板加载转圈（绝不遮挡侧边栏，数据全部就绪后一次性显示） */
    @keyframes ad-spin {
      to { transform: rotate(360deg); }
    }
    #admin-dashboard-section [data-dash-panel] {
      position: relative;
      min-height: calc(100dvh - 120px);
    }
    #admin-dashboard-section .ad-panel-loader {
      position: absolute;
      inset: 0;
      z-index: 20;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--ad-bg);
      min-height: 300px;
    }
    #admin-dashboard-section .ad-panel-loader[hidden] {
      display: none !important;
    }
    #admin-dashboard-section .ad-panel-spinner {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      border: 2px solid rgba(255, 255, 255, 0.14);
      border-top-color: #EDEDED;
      animation: ad-spin 0.72s linear infinite;
    }
    #admin-dashboard-section [data-dash-panel].is-panel-loading > :not(.ad-panel-loader) {
      visibility: hidden;
      pointer-events: none;
    }

    /* 详情页头对齐优化 */
    #admin-dashboard-section .ad-detail-head-stack {
      display: flex; flex-direction: column; gap: 14px; margin-bottom: 20px;
    }
    #admin-dashboard-section .ad-detail-topbar {
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
    }
    #admin-dashboard-section .ad-detail-title-row {
      display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
    }
    #admin-dashboard-section #ai-detail-email-heading {
      overflow-wrap: anywhere;
    }
    #admin-dashboard-section #ai-detail-badges {
      display: inline-flex; align-items: center; gap: 8px; flex-wrap: wrap;
    }
    #admin-dashboard-section #panel-ai .ad-meta-strip {
      margin-bottom: 24px;
    }

    /* GPAway AI / 会员管理 / 通行密钥 / 动态验证器 共享布局 */
    #admin-dashboard-section #panel-ai .ai-status-line,
    #admin-dashboard-section #panel-members .ai-status-line,
    #admin-dashboard-section #panel-passkeys .ai-status-line,
    #admin-dashboard-section #panel-authenticators .ai-status-line {
      font-size: 13px; color: #9A9AA0; margin: 0 0 12px; min-height: 18px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #admin-dashboard-section #panel-ai .ai-status-line:empty,
    #admin-dashboard-section #panel-members .ai-status-line:empty,
    #admin-dashboard-section #panel-passkeys .ai-status-line:empty,
    #admin-dashboard-section #panel-authenticators .ai-status-line:empty {
      display: none;
    }
    #admin-dashboard-section #panel-ai .ai-toolbar-right,
    #admin-dashboard-section #panel-members .ai-toolbar-right {
      display: flex; align-items: center; gap: 8px; flex-wrap: nowrap;
    }
    #admin-dashboard-section #panel-ai #ai-reload-btn,
    #admin-dashboard-section #panel-members #members-reload-btn {
      height: 36px !important; padding: 0 14px !important; font-size: 13px !important; flex-shrink: 0;
    }
    #admin-dashboard-section #panel-ai #ai-detail-reload-btn {
      height: 32px; padding: 0 12px; box-sizing: border-box;
    }
    #admin-dashboard-section #panel-ai .ad-list-del-slot .ad-btn-sm,
    #admin-dashboard-section #panel-members .ad-list-del-slot .ad-btn-sm {
      height: 30px; min-width: 76px; white-space: nowrap;
    }
    #admin-dashboard-section #panel-ai .ad-table th,
    #admin-dashboard-section #panel-ai .ad-table td {
      padding: 12px 16px; font-variant-numeric: tabular-nums;
    }
    #admin-dashboard-section #panel-ai .ad-table th:first-child,
    #admin-dashboard-section #panel-ai .ad-table td:first-child,
    #admin-dashboard-section #panel-ai .ad-table td:nth-child(n+4) {
      white-space: nowrap;
    }

    /* 动态验证器展开行操作按钮对齐 */
    #admin-dashboard-section #panel-authenticators .ad-list-row {
      list-style: none;
    }
    #admin-dashboard-section #panel-authenticators .ad-list-row::-webkit-details-marker {
      display: none;
    }
    #admin-dashboard-section #authenticator-list .auth-device-list {
      margin: 0; padding: 0; list-style: none;
    }
    #admin-dashboard-section #authenticator-list .auth-device-row {
      display: flex; align-items: center; justify-content: space-between;
      gap: 12px; padding: 10px 0;
      border-top: 1px solid rgba(255, 255, 255, 0.06);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #admin-dashboard-section #authenticator-list .auth-device-row:first-child {
      border-top: 0;
    }
    #admin-dashboard-section #authenticator-list .auth-device-meta {
      font-size: 13.5px; color: #D4D4D8; overflow-wrap: anywhere; line-height: 1.45;
    }
    #admin-dashboard-section #authenticator-list .auth-device-actions {
      display: inline-flex; align-items: center; gap: 8px; flex-shrink: 0;
    }
    #admin-dashboard-section #authenticator-list .auth-group-actions {
      display: flex; justify-content: flex-end; padding-top: 10px;
      border-top: 1px solid rgba(255, 255, 255, 0.06);
    }

    /* 配额、会员与通行密钥弹窗 */
    #ai-quota-dialog,
    #member-plan-dialog {
      width: min(504px, calc(100vw - 32px));
    }
    #member-detail-dialog,
    #passkey-detail-dialog,
    #passkey-action-dialog {
      width: min(492px, calc(100vw - 32px));
    }
    #ai-quota-dialog .ad-modal-head,
    #member-plan-dialog .ad-modal-head,
    #member-detail-dialog .ad-modal-head,
    #passkey-detail-dialog .ad-modal-head,
    #passkey-action-dialog .ad-modal-head,
    #panel-authenticators dialog .ad-modal-head {
      padding: 20px 24px 14px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
    }
    #ai-quota-dialog .ad-modal-head-col,
    #member-plan-dialog .ad-modal-head-col,
    #member-detail-dialog .ad-modal-head-col,
    #passkey-action-dialog .ad-modal-head-col,
    #panel-authenticators dialog .ad-modal-head-col {
      display: flex; flex-direction: column; gap: 4px; min-width: 0;
    }
    #passkey-detail-dialog #passkey-detail-title,
    #member-detail-dialog #member-detail-title {
      font-size: 16px; overflow-wrap: anywhere;
    }
    #ai-quota-dialog .ai-modal-sub,
    #member-plan-dialog .ai-modal-sub,
    #member-detail-dialog .ai-modal-sub,
    #passkey-action-dialog .ai-modal-sub,
    #panel-authenticators dialog .ai-modal-sub {
      font-size: 13px; color: #A1A1A6; line-height: 1.45;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #ai-quota-dialog .ad-modal-body,
    #member-plan-dialog .ad-modal-body,
    #member-detail-dialog .ad-modal-body,
    #passkey-detail-dialog .ad-modal-body,
    #passkey-action-dialog .ad-modal-body,
    #panel-authenticators dialog .ad-modal-body {
      padding: 18px 24px 20px; display: grid; gap: 14px; color: #EDEDED;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #ai-quota-dialog .ad-modal-foot,
    #member-plan-dialog .ad-modal-foot,
    #member-detail-dialog .ad-modal-foot,
    #passkey-detail-dialog .ad-modal-foot,
    #passkey-action-dialog .ad-modal-foot,
    #panel-authenticators dialog .ad-modal-foot {
      padding: 14px 24px; gap: 10px; align-items: center;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #passkey-detail-dialog .ad-modal-foot {
      justify-content: space-between;
    }
    #passkey-detail-dialog #passkey-detail-foot-left {
      display: inline-flex; align-items: center; gap: 8px;
    }
    #ai-quota-dialog .ad-modal-btn,
    #member-plan-dialog .ad-modal-btn,
    #member-detail-dialog .ad-modal-btn,
    #passkey-detail-dialog .ad-modal-btn,
    #passkey-action-dialog .ad-modal-btn,
    #panel-authenticators dialog .ad-modal-btn {
      height: 36px; min-width: 84px; padding: 0 16px; box-sizing: border-box;
      display: inline-flex; align-items: center; justify-content: center;
    }
    #ai-quota-dialog .ai-field-group,
    #member-plan-dialog .ai-field-group,
    #passkey-action-dialog .ai-field-group,
    #panel-authenticators dialog .ai-field-group {
      display: grid; gap: 8px;
    }
    #ai-quota-dialog .ai-field-label,
    #member-plan-dialog .ai-field-label,
    #passkey-action-dialog .ai-field-label,
    #panel-authenticators dialog .ai-field-label {
      font-size: 13px; color: #EAEAEB; font-weight: 500;
    }
    #ai-token-limits {background:#1a1a1c;border:1px solid #ffffff14;border-radius:12px;padding:16px;margin-bottom:18px;container-type:inline-size}
    #ai-token-limits .limits-head,#ai-token-limits strong {display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    #ai-token-limits strong {font-size:15px;margin-right:auto}
    #ai-token-limits output {font-size:12px;color:#aaa}
    #ai-token-limits .limits-grid {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;margin-top:14px}
    #ai-token-limits fieldset {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;min-width:0;margin:0;padding:0;border:0}
    #ai-token-limits legend {padding:0;margin-bottom:6px;font-size:14px;font-weight:600}
    #ai-token-limits label {display:grid;gap:6px;color:#a1a1a6;font-size:12px;min-width:0}
    #ai-token-limits input.ai-input {min-width:0;height:34px;font:14px system-ui;padding-inline:9px}
    #ai-token-limits input:focus {outline:1px solid #85858b}
    @container (max-width:680px){
      #ai-token-limits .limits-grid {grid-template-columns:1fr;gap:12px}
      #ai-token-limits strong {width:100%}
    }
    #ai-token-limits .ai-input,
    #ai-quota-dialog .ai-input,
    #member-plan-dialog .ai-input {
      color-scheme: dark;
      width: 100%; height: 38px; padding: 0 12px; margin-top: 0 !important; box-sizing: border-box;
      background: #141415 !important; border: 1px solid rgba(255, 255, 255, 0.14) !important; border-radius: 8px !important;
      color: #EDEDED !important; font-size: 14px; outline: none;
      font-variant-numeric: tabular-nums;
      transition: border-color 140ms ease;
    }
    #ai-quota-dialog .ai-input::placeholder,
    #member-plan-dialog .ai-input::placeholder {
      color: #71717A;
    }
    #ai-quota-dialog .ai-input:focus,
    #member-plan-dialog .ai-input:focus {
      border-color: rgba(255, 255, 255, 0.34) !important;
    }
    #member-plan-dialog .member-duration-grid,
    #ai-quota-dialog .ai-preset-grid {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 6px;
      width: 100%;
    }
    #ai-quota-dialog .ai-preset-btn,
    #member-plan-dialog .ai-preset-btn {
      appearance: none; width: 100%; height: 34px; padding: 0 6px; box-sizing: border-box;
      display: inline-flex; align-items: center; justify-content: center; white-space: nowrap;
      background: #232325; border: 1px solid rgba(255, 255, 255, 0.12); border-radius: 7px;
      color: #D4D4D8; font-size: 12.5px; cursor: pointer;
      transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
    }
    #ai-quota-dialog .ai-preset-btn:hover,
    #member-plan-dialog .ai-preset-btn:hover {
      background: #2D2D32; border-color: rgba(255, 255, 255, 0.22);
    }
    #member-plan-dialog .ai-preset-btn.is-active {
      background: #EDEDED; border-color: #EDEDED; color: #141415; font-weight: 600;
    }
    #ai-quota-dialog .ai-check-row {
      display: inline-flex; align-items: center; gap: 9px;
      font-size: 13px; color: #EAEAEB; cursor: pointer; user-select: none;
    }
    #ai-quota-dialog .ai-check-row input[type="checkbox"] {
      appearance: none; -webkit-appearance: none;
      width: 16px; height: 16px; margin: 0; padding: 0; flex: none;
      border-radius: 4px;
      border: 1px solid rgba(255, 255, 255, 0.24) !important;
      background: #141415 !important;
      display: inline-grid; place-content: center;
      cursor: pointer;
      transition: background-color 120ms ease, border-color 120ms ease;
    }
    #ai-quota-dialog .ai-check-row input[type="checkbox"]:hover {
      border-color: rgba(255, 255, 255, 0.42) !important;
    }
    #ai-quota-dialog .ai-check-row input[type="checkbox"]:checked {
      background: #EDEDED !important;
      border-color: #EDEDED !important;
    }
    #ai-quota-dialog .ai-check-row input[type="checkbox"]:checked::after {
      content: "";
      width: 4px; height: 8px;
      border: solid #141415;
      border-width: 0 2px 2px 0;
      transform: rotate(45deg) translate(-0.5px, -1px);
    }
    #ai-quota-dialog .ad-seg,
    #member-plan-dialog .ad-seg {
      display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px;
      padding: 4px; border-radius: 10px;
      background: #141415; border: 1px solid rgba(255, 255, 255, 0.09);
      width: 100%; box-sizing: border-box;
    }
    #ai-quota-dialog .ad-filter-btn,
    #member-plan-dialog .ad-filter-btn {
      appearance: none; height: 32px; padding: 0 10px;
      border: 0 !important; border-radius: 7px !important;
      background: transparent !important; color: #85858B !important;
      font-size: 13px; font-weight: 500; cursor: pointer; white-space: nowrap;
      transition: background-color 140ms ease, color 140ms ease;
    }
    #ai-quota-dialog .ad-filter-btn:hover,
    #member-plan-dialog .ad-filter-btn:hover {
      color: #D4D4D8 !important;
    }
    #ai-quota-dialog .ad-filter-btn.is-active,
    #member-plan-dialog .ad-filter-btn.is-active {
      background: #27272A !important; color: #EDEDED !important; font-weight: 600;
    }
    #ai-quota-dialog #ai-modal-error,
    #member-plan-dialog #member-modal-error,
    #passkey-action-dialog #passkey-action-error,
    #panel-authenticators dialog [role=alert] {
      font-size: 13px; color: #FCA5A5;
      background: rgba(229, 72, 77, 0.12);
      border: 1px solid rgba(229, 72, 77, 0.28);
      border-radius: 8px; padding: 8px 12px; line-height: 1.45;
    }
    #ai-quota-dialog #ai-modal-error:empty,
    #member-plan-dialog #member-modal-error:empty,
    #passkey-action-dialog #passkey-action-error:empty,
    #panel-authenticators dialog [role=alert]:empty {
      display: none;
    }

    /* 首页高质感成本与资源仪表盘 */
    #admin-dashboard-section #panel-overview .cost-dash-time {
      font-size: 12.5px; color: #85858B; font-variant-numeric: tabular-nums;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #admin-dashboard-section #panel-overview .cost-dash-time:empty {
      display: none;
    }
    #admin-dashboard-section #panel-overview .dash-pending-strip {
      display: flex; align-items: center; justify-content: space-between;
      gap: 12px; flex-wrap: wrap;
      padding: 10px 14px; margin-bottom: 18px;
      background: #18181B; border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 12px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #admin-dashboard-section #panel-overview .dash-pending-pills {
      display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
    }
    #admin-dashboard-section #panel-overview .dash-pending-pill {
      appearance: none; display: inline-flex; align-items: center; gap: 7px;
      height: 28px; padding: 0 11px; border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.08);
      background: #141415; color: #A1A1A6;
      font-size: 12.5px; font-weight: 500; cursor: pointer;
      transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
    }
    #admin-dashboard-section #panel-overview .dash-pending-pill:hover {
      background: #232325; border-color: rgba(255, 255, 255, 0.18); color: #EDEDED;
    }
    #admin-dashboard-section #panel-overview .dash-pending-count {
      font-variant-numeric: tabular-nums; font-weight: 600; color: #71717A;
    }
    #admin-dashboard-section #panel-overview .dash-pending-count.has-count {
      color: #FCD34D;
    }
    #admin-dashboard-section #panel-overview .dash-pending-meta {
      font-size: 12.5px; color: #8F8F96; font-variant-numeric: tabular-nums;
    }
    #admin-dashboard-section .cost-section-grid {
      display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px;
    }
    #admin-dashboard-section .cost-card {
      background: linear-gradient(180deg, #1B1B1E 0%, #171719 100%);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 14px; padding: 20px 22px; display: grid; gap: 16px;
      align-content: start; contain: layout style;
    }
    #admin-dashboard-section .cost-card-head {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
    }
    #admin-dashboard-section .cost-card-head h2 {
      margin: 0; font-size: 15px; font-weight: 600; color: #F4F4F5; line-height: 1.3;
    }
    #admin-dashboard-section .cost-pill {
      display: inline-flex; align-items: center; height: 22px; padding: 0 9px;
      border-radius: 999px; font-size: 11px; font-weight: 600; color: #B4B4BA;
      border: 1px solid rgba(255, 255, 255, 0.12); background: rgba(255, 255, 255, 0.04);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #admin-dashboard-section .cost-metrics-row {
      display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px;
    }
    #admin-dashboard-section .cost-metric {
      background: #121214; border: 1px solid rgba(255, 255, 255, 0.07);
      border-radius: 11px; padding: 13px 15px; display: grid; gap: 5px;
    }
    #admin-dashboard-section .cost-metric small {
      font-size: 12px; color: #9A9AA0; display: inline-flex; align-items: center; gap: 6px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #admin-dashboard-section .cost-value {
      font-size: 25px; font-weight: 700; color: #F4F4F5; line-height: 1.15;
      font-variant-numeric: tabular-nums;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #admin-dashboard-section .cost-sub {
      font-size: 11.5px; color: #85858B; line-height: 1.4;
      font-variant-numeric: tabular-nums;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #admin-dashboard-section .cost-quota-list {
      display: grid; gap: 14px;
    }
    #admin-dashboard-section .cost-quota-item {
      display: grid; gap: 6px;
    }
    #admin-dashboard-section .cost-quota-label {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      font-size: 12.5px; color: #C4C4CA;
      font-variant-numeric: tabular-nums;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #admin-dashboard-section .cost-quota-right {
      display: inline-flex; align-items: center; gap: 8px; color: #EDEDED; white-space: nowrap;
    }
    #admin-dashboard-section .cost-pct {
      display: inline-flex; align-items: center; justify-content: center;
      min-width: 44px; height: 18px; padding: 0 6px; border-radius: 5px;
      background: rgba(255, 255, 255, 0.06); color: #D4D4D8;
      font-size: 11px; font-weight: 600; font-variant-numeric: tabular-nums;
    }
    #admin-dashboard-section .cost-bar-track {
      width: 100%; height: 8px; border-radius: 999px;
      background: rgba(255, 255, 255, 0.08); overflow: hidden;
    }
    #admin-dashboard-section .cost-bar-fill {
      height: 100%; border-radius: 999px;
      background: linear-gradient(90deg, #34D399 0%, #4CC38A 100%);
      transition: width 240ms ease;
    }
    #admin-dashboard-section .cost-bar-fill.is-blue {
      background: linear-gradient(90deg, #60A5FA 0%, #3B82F6 100%);
    }
    #admin-dashboard-section .cost-bar-fill.is-warn {
      background: linear-gradient(90deg, #FBBF24 0%, #F59E0B 100%);
    }
    #admin-dashboard-section .cost-bar-fill.is-danger {
      background: linear-gradient(90deg, #F87171 0%, #E5484D 100%);
    }
    #admin-dashboard-section .cost-bar-fill.is-muted {
      background: rgba(255, 255, 255, 0.14);
    }
    #admin-dashboard-section .cost-ring-grid {
      display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px;
    }
    #admin-dashboard-section .cost-ring-card {
      background: #121214; border: 1px solid rgba(255, 255, 255, 0.07);
      border-radius: 11px; padding: 14px 12px;
      display: flex; flex-direction: column; align-items: center; text-align: center; gap: 8px;
    }
    #admin-dashboard-section .cost-ring-wrap {
      position: relative; width: 88px; height: 88px; display: grid; place-items: center;
    }
    #admin-dashboard-section .cost-ring-svg {
      width: 88px; height: 88px; display: block;
    }
    #admin-dashboard-section .cost-ring-track {
      fill: none; stroke: rgba(255, 255, 255, 0.08); stroke-width: 7;
    }
    #admin-dashboard-section .cost-ring-arc {
      fill: none; stroke: #4CC38A; stroke-width: 7; stroke-linecap: round;
      transition: stroke-dashoffset 280ms ease;
    }
    #admin-dashboard-section .cost-ring-arc.is-warn {
      stroke: #F59E0B;
    }
    #admin-dashboard-section .cost-ring-arc.is-danger {
      stroke: #E5484D;
    }
    #admin-dashboard-section .cost-ring-pct {
      position: absolute; font-size: 15px; font-weight: 700; color: #F4F4F5;
      font-variant-numeric: tabular-nums;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #admin-dashboard-section .cost-ring-title {
      font-size: 12.5px; font-weight: 600; color: #EDEDED; line-height: 1.3;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #admin-dashboard-section .cost-ring-meta {
      font-size: 11.5px; color: #8F8F96; line-height: 1.4;
      font-variant-numeric: tabular-nums;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #admin-dashboard-section .cost-quota-note {
      font-size: 11.5px; color: #85858B; line-height: 1.4;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #admin-dashboard-section .cost-notice {
      padding: 10px 12px; border-radius: 8px;
      border: 1px solid rgba(245, 158, 11, 0.28); background: rgba(245, 158, 11, 0.08);
      color: #FDE68A; font-size: 12.5px; line-height: 1.5;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #admin-dashboard-section .cost-notice code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 12px; color: #FEF3C7;
    }
    .cost-kv-list {
      display: grid; gap: 9px; border-top: 1px solid rgba(255, 255, 255, 0.06); padding-top: 12px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      font-variant-numeric: tabular-nums;
    }
    #member-detail-dialog .cost-kv-list {
      border-top: 0; padding-top: 0;
    }
    .cost-kv-row {
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      font-size: 12.5px; color: #A1A1A6; line-height: 1.45;
    }
    .cost-kv-row > span:last-child {
      color: #EDEDED; text-align: right; overflow-wrap: anywhere;
    }
    .cost-mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 12px;
    }
    #admin-dashboard-section #passkey-pager {
      justify-content: flex-start; gap: 8px; margin-top: 12px;
    }
    .pk-item-card {
      background: #141415; border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 10px; padding: 14px 16px; display: grid; gap: 12px;
    }
    .pk-item-head {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
    }
    .pk-item-actions {
      display: inline-flex; align-items: center; gap: 8px;
    }
    #passkey-action-dialog textarea,
    #panel-authenticators dialog textarea {
      color-scheme: dark; width: 100%; min-height: 84px; padding: 10px 12px;
      box-sizing: border-box; background: #141415 !important;
      border: 1px solid rgba(255, 255, 255, 0.14) !important; border-radius: 8px !important;
      color: #EDEDED !important; font-size: 13.5px; resize: vertical; outline: none;
    }

    @media (max-width: 960px) {
      #admin-dashboard-section .cost-section-grid {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 900px) {
      #admin-dashboard-section .ad-nav-divider {
        display: none;
      }
    }
    @media (max-width: 640px) {
      #admin-dashboard-section .cost-metrics-row {
        grid-template-columns: 1fr;
      }
      #admin-dashboard-section #panel-ai .ai-toolbar-right,
      #admin-dashboard-section #panel-members .ai-toolbar-right {
        width: 100%;
      }
      #admin-dashboard-section #panel-ai #ai-search-input,
      #admin-dashboard-section #panel-members #members-search-input {
        flex: 1; min-width: 0; width: auto !important;
      }
      #admin-dashboard-section #panel-ai .ad-list-item,
      #admin-dashboard-section #panel-members .ad-list-item {
        flex-wrap: wrap; padding-bottom: 10px;
      }
      #admin-dashboard-section #panel-ai .ad-list-del-slot,
      #admin-dashboard-section #panel-members .ad-list-del-slot {
        width: 100%; padding: 0 16px 4px; justify-content: flex-end; box-sizing: border-box;
      }
      #member-plan-dialog .member-duration-grid,
      #ai-quota-dialog .ai-preset-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
    }
    @media (max-width: 540px) {
      #ai-quota-dialog .ad-modal-head,
      #ai-quota-dialog .ad-modal-body,
      #ai-quota-dialog .ad-modal-foot,
      #member-plan-dialog .ad-modal-head,
      #member-plan-dialog .ad-modal-body,
      #member-plan-dialog .ad-modal-foot,
      #passkey-detail-dialog .ad-modal-head,
      #passkey-detail-dialog .ad-modal-body,
      #passkey-detail-dialog .ad-modal-foot {
        padding-inline: 18px;
      }
    }
    @media (max-width: 480px) {
      #admin-dashboard-section .cost-ring-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      #admin-dashboard-section .cost-ring-card {
        padding: 12px 8px;
      }
    }
  </style>`;

const OLD_NAV_BLOCK = `<nav class="ad-nav-group" aria-label="管理员导航">
        <button type="button" class="ad-nav-btn" data-dash-tab="overview" aria-current="page">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
          <span>首页</span>
        </button>
        <button type="button" class="ad-nav-btn" data-dash-tab="appeals">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>
          <span>申诉请求</span>
        </button>
        <button type="button" class="ad-nav-btn" data-dash-tab="exports">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          <span>导出数据请求</span>
        </button>
        <button type="button" class="ad-nav-btn" data-dash-tab="users">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          <span>账号管理</span>
        </button>
        <button type="button" class="ad-nav-btn" data-dash-tab="inbox">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><polyline points="3 7 12 13 21 7"/></svg>
          <span>邮件收件箱</span>
        </button>
        <button type="button" class="ad-nav-btn" data-dash-tab="legal"><span>协议设置</span></button>
        <button type="button" class="ad-nav-btn" data-dash-tab="authenticators"><span>动态验证器</span></button>
      </nav>`;

const NEW_NAV_BLOCK = `<nav class="ad-nav-group" aria-label="管理员导航">
        <button type="button" class="ad-nav-btn" data-dash-tab="overview" aria-current="page">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
          <span>首页</span>
        </button>
        <button type="button" class="ad-nav-btn" data-dash-tab="appeals">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>
          <span>申诉请求</span>
        </button>
        <button type="button" class="ad-nav-btn" data-dash-tab="exports">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          <span>导出数据请求</span>
        </button>
        <button type="button" class="ad-nav-btn" data-dash-tab="inbox">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><polyline points="3 7 12 13 21 7"/></svg>
          <span>邮件收件箱</span>
        </button>
        <div class="ad-nav-divider" role="separator"></div>
        <button type="button" class="ad-nav-btn" data-dash-tab="users">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          <span>账号管理</span>
        </button>
        <button type="button" class="ad-nav-btn" data-dash-tab="members">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7l4.5 4L12 5l4.5 6L21 7l-1.5 11h-15L3 7z"/><path d="M5 21h14"/></svg>
          <span>会员管理中心</span>
        </button>
        <button type="button" class="ad-nav-btn" data-dash-tab="ai">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/></svg>
          <span>GPAway AI 管理</span>
        </button>
        <div class="ad-nav-divider" role="separator"></div>
        <button type="button" class="ad-nav-btn" data-dash-tab="legal">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg>
          <span>协议设置</span>
        </button>
        <button type="button" class="ad-nav-btn" data-dash-tab="authenticators">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-3 7-10V5l-7-3-7 3v7c0 7 7 10 7 10Z"/><path d="M9 12l2 2 4-4"/></svg>
          <span>动态验证器</span>
        </button>
        <button type="button" class="ad-nav-btn" data-dash-tab="passkeys">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="15" r="4"/><path d="M10.85 12.15 19 4"/><path d="M18 5l2 2"/><path d="M15 8l2 2"/></svg>
          <span>通行密钥</span>
        </button>
      </nav>`;

const PASSKEYS_PANEL_MARKUP = `      <!-- 面板：通行密钥 -->
      <section id="panel-passkeys" data-dash-panel="passkeys" hidden>
        <header class="ad-page-head">
          <h1>通行密钥</h1>
          <button type="button" class="ad-btn ad-btn-sm" id="passkey-reload">刷新</button>
        </header>
        <p id="passkey-status" class="ai-status-line" role="status"></p>
        <div id="passkey-list" class="ad-card"></div>
        <div id="passkey-pager" class="ad-toolbar" hidden>
          <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" id="passkey-prev" hidden>上一页</button>
          <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" id="passkey-next" hidden>下一页</button>
        </div>
      </section>

`;

const MEMBERS_PANEL_MARKUP = `      <!-- 面板：会员管理中心 -->
      <section id="panel-members" data-dash-panel="members" hidden>
        <header class="ad-page-head">
          <h1>会员管理中心</h1>
        </header>
        <p id="members-status" class="ai-status-line" aria-live="polite"></p>
        <div id="members-migration-notice" class="ad-notice-bar" hidden>
          当前为只读预览。请在 Supabase SQL Editor 执行 <code>supabase/migrations/20261221190000_admin_members_and_perf.sql</code> 以启用套餐保存、高速单用户查询与会员配额联动。
        </div>
        <div class="ad-toolbar">
          <div class="ad-seg">
            <button type="button" class="ad-filter-btn is-active" data-filter-members="all">全部账号</button>
            <button type="button" class="ad-filter-btn" data-filter-members="paid">付费会员</button>
            <button type="button" class="ad-filter-btn" data-filter-members="waitlist">等候名单</button>
            <button type="button" class="ad-filter-btn" data-filter-members="free">免费计划</button>
          </div>
          <div class="ai-toolbar-right">
            <input type="search" id="members-search-input" class="ad-search" placeholder="搜索邮箱、编号或备注">
            <button type="button" id="members-reload-btn" class="ad-btn ad-btn-sm">刷新</button>
          </div>
        </div>
        <div id="members-list" class="ad-card"></div>
      </section>

`;

const PANEL_MARKUP = `      <!-- 面板：GPAway AI 管理 -->
      <section id="panel-ai" data-dash-panel="ai" hidden>
        <div id="ai-list-view">
          <header class="ad-page-head">
            <h1>GPAway AI 管理</h1>
          </header>
          <form id="ai-token-limits">
            <div class="limits-head">
              <strong>
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M3 18a10 10 0 1 1 18 0H3ZM12 14l5-6M6 12h1m5-6v1m5 5h1"/><circle cx="12" cy="14" r="1.2"/></svg>
                使用限额
              </strong>
              <output aria-live="polite"></output>
              <button class="ad-btn ad-btn-sm" type="button" data-reset-all>重置全员额度</button>
              <button class="ad-btn ad-btn-sm ad-btn-primary" type="submit" disabled>保存额度</button>
            </div>
            <div class="limits-grid">
              <fieldset><legend>Free</legend>
                <label>24 小时<input class="ai-input" type="number" name="free" min="0" max="1000000000" step="1" required></label>
                <label>每月<input class="ai-input" type="number" name="monthly_free" min="0" max="1000000000" step="1" required></label>
              </fieldset>
              <fieldset><legend>Plus</legend>
                <label>24 小时<input class="ai-input" type="number" name="plus" min="0" max="1000000000" step="1" required></label>
                <label>每月<input class="ai-input" type="number" name="monthly_plus" min="0" max="1000000000" step="1" required></label>
              </fieldset>
              <fieldset><legend>Pro</legend>
                <label>24 小时<input class="ai-input" type="number" name="pro" min="0" max="1000000000" step="1" required></label>
                <label>每月<input class="ai-input" type="number" name="monthly_pro" min="0" max="1000000000" step="1" required></label>
              </fieldset>
            </div>
          </form>
          <p id="ai-status" class="ai-status-line" aria-live="polite"></p>
          <div class="ad-toolbar">
            <div class="ad-seg">
              <button type="button" class="ad-filter-btn is-active" data-filter-ai="all">全部账号</button>
              <button type="button" class="ad-filter-btn" data-filter-ai="used">有调用记录</button>
              <button type="button" class="ad-filter-btn" data-filter-ai="special">特殊额度</button>
              <button type="button" class="ad-filter-btn" data-filter-ai="recent">最近调用流水</button>
            </div>
            <div class="ai-toolbar-right">
              <input type="search" id="ai-search-input" class="ad-search" placeholder="搜索邮箱、编号或备注">
              <button type="button" id="ai-reload-btn" class="ad-btn ad-btn-sm">刷新</button>
            </div>
          </div>
          <div id="ai-accounts-list" class="ad-card"></div>
          <div id="ai-recent-logs-wrap" class="ad-card" hidden></div>
        </div>

        <div id="ai-detail-view" hidden>
          <div class="ad-detail-head-stack">
            <div class="ad-detail-topbar">
              <button type="button" id="btn-back-ai" class="ad-back-btn">
                <span>返回</span>
              </button>
              <button type="button" id="ai-detail-reload-btn" class="ad-btn ad-btn-sm">刷新</button>
            </div>
            <div class="ad-detail-title-row">
              <h1 class="ad-detail-title" id="ai-detail-email-heading">AI 调用详情</h1>
              <span id="ai-detail-badges"></span>
            </div>
          </div>

          <div id="ai-detail-info-wrap"></div>

          <h2 class="ad-section-title">模型调用记录</h2>
          <div id="ai-detail-logs" class="ad-card"></div>
        </div>
      </section>

`;

const MODAL_MARKUP = `  <!-- AI Token 额度弹窗 -->
  <dialog id="ai-quota-dialog" class="ad-modal" aria-labelledby="ai-quota-dialog-title">
    <div class="ad-modal-head">
      <div class="ad-modal-head-col">
        <h2 id="ai-quota-dialog-title">调整 AI 调用额度</h2>
      </div>
    </div>
    <form id="ai-quota-dialog-form">
      <div class="ad-modal-body">
        <div class="ai-field-group">
          <span class="ai-field-label">24 小时额度模式</span>
          <div class="ad-seg">
            <button type="button" class="ad-filter-btn is-active" data-ai-modal-mode="default">默认</button>
            <button type="button" class="ad-filter-btn" data-ai-modal-mode="custom">自定义</button>
            <button type="button" class="ad-filter-btn" data-ai-modal-mode="unlimited">无限使用</button>
          </div>
        </div>
        <div class="ai-field-group" id="ai-modal-limit-wrap" hidden>
          <label class="ai-field-label" for="ai-modal-limit-input">24 小时上限（Token）</label>
          <input type="number" id="ai-modal-limit-input" class="ai-input" min="0" max="1000000000" step="1" placeholder="输入额度">
          <div class="ai-preset-grid">
            <button type="button" class="ai-preset-btn" data-ai-modal-preset="0">0 Token</button>
            <button type="button" class="ai-preset-btn" data-ai-modal-preset="150000">15 万 Token</button>
            <button type="button" class="ai-preset-btn" data-ai-modal-preset="500000">50 万 Token</button>
            <button type="button" class="ai-preset-btn" data-ai-modal-preset="1500000">150 万 Token</button>
            <button type="button" class="ai-preset-btn" data-ai-modal-preset="3000000">300 万 Token</button>
          </div>
        </div>
        <div class="ai-field-group">
          <label class="ai-field-label" for="ai-modal-note">管理员备注</label>
          <input type="text" id="ai-modal-note" class="ai-input" maxlength="200" placeholder="填写管理员备注">
        </div>
        <div id="ai-modal-error" class="ad-form-error" role="alert"></div>
      </div>
      <div class="ad-modal-foot">
        <button type="button" id="ai-modal-cancel" class="ad-modal-btn">取消</button>
        <button type="submit" id="ai-modal-save" class="ad-modal-btn ad-modal-btn-primary">保存额度</button>
      </div>
    </form>
  </dialog>

  <!-- 会员详情弹窗 -->
  <dialog id="member-detail-dialog" class="ad-modal" aria-labelledby="member-detail-title">
    <div class="ad-modal-head">
      <div class="ad-modal-head-col">
        <h2 id="member-detail-title">会员详情</h2>
      </div>
      <span id="member-detail-tier"></span>
    </div>
    <div class="ad-modal-body" id="member-detail-body"></div>
    <div class="ad-modal-foot">
      <button type="button" id="member-detail-close" class="ad-modal-btn">关闭</button>
      <button type="button" id="member-detail-edit" class="ad-modal-btn ad-modal-btn-primary">调整套餐</button>
    </div>
  </dialog>

  <!-- 通行密钥详情弹窗 -->
  <dialog id="passkey-detail-dialog" class="ad-modal" aria-labelledby="passkey-detail-title">
    <div class="ad-modal-head">
      <h2 id="passkey-detail-title">通行密钥详情</h2>
      <span id="passkey-detail-status"></span>
    </div>
    <div class="ad-modal-body" id="passkey-detail-body"></div>
    <div class="ad-modal-foot">
      <div id="passkey-detail-foot-left"></div>
      <button type="button" id="passkey-detail-close" class="ad-modal-btn">关闭</button>
    </div>
  </dialog>

  <!-- 通行密钥操作确认弹窗 -->
  <dialog id="passkey-action-dialog" class="ad-modal" aria-labelledby="passkey-action-title">
    <div class="ad-modal-head">
      <div class="ad-modal-head-col">
        <h2 id="passkey-action-title">确认操作</h2>
        <div id="passkey-action-desc" class="ai-modal-sub"></div>
      </div>
    </div>
    <form id="passkey-action-form">
      <div class="ad-modal-body">
        <div class="ai-field-group">
          <label class="ai-field-label" for="passkey-action-reason">操作原因</label>
          <textarea id="passkey-action-reason" name="reason" minlength="3" maxlength="240" required placeholder="请记录此次管理操作的原因（3 至 240 字）"></textarea>
        </div>
        <div id="passkey-action-error" role="alert"></div>
      </div>
      <div class="ad-modal-foot">
        <button type="button" id="passkey-action-cancel" class="ad-modal-btn">取消</button>
        <button type="submit" class="ad-modal-btn ad-modal-btn-primary">确认操作</button>
      </div>
    </form>
  </dialog>

  <!-- 会员套餐调整弹窗 -->
  <dialog id="member-plan-dialog" class="ad-modal" aria-labelledby="member-plan-dialog-title">
    <div class="ad-modal-head">
      <div class="ad-modal-head-col">
        <h2 id="member-plan-dialog-title">调整会员套餐</h2>
      </div>
    </div>
    <form id="member-plan-dialog-form">
      <div class="ad-modal-body">
        <div class="ai-field-group">
          <span class="ai-field-label">会员等级</span>
          <div class="ad-seg">
            <button type="button" class="ad-filter-btn is-active" data-member-tier="free">免费计划</button>
            <button type="button" class="ad-filter-btn" data-member-tier="plus">Plus</button>
            <button type="button" class="ad-filter-btn" data-member-tier="pro">Pro</button>
          </div>
        </div>
        <div class="ai-field-group" id="member-duration-wrap" hidden>
          <span class="ai-field-label">有效期</span>
          <div class="member-duration-grid">
            <button type="button" class="ai-preset-btn is-active" data-member-duration="30d">1 个月</button>
            <button type="button" class="ai-preset-btn" data-member-duration="150d">1 学期</button>
            <button type="button" class="ai-preset-btn" data-member-duration="365d">1 年</button>
            <button type="button" class="ai-preset-btn" data-member-duration="permanent">永久</button>
            <button type="button" class="ai-preset-btn" data-member-duration="custom_date">自定义</button>
          </div>
        </div>
        <div class="ai-field-group" id="member-custom-date-wrap" hidden>
          <label class="ai-field-label" for="member-custom-date-input">到期日期（北京时间当日 23:59）</label>
          <input type="date" id="member-custom-date-input" class="ai-input">
        </div>
        <div class="ai-field-group">
          <label class="ai-field-label" for="member-note-input">管理员备注</label>
          <input type="text" id="member-note-input" class="ai-input" maxlength="200" placeholder="填写管理员备注">
        </div>
        <div id="member-modal-error" class="ad-form-error" role="alert"></div>
      </div>
      <div class="ad-modal-foot">
        <button type="button" id="member-modal-cancel" class="ad-modal-btn">取消</button>
        <button type="submit" id="member-modal-save" class="ad-modal-btn ad-modal-btn-primary">保存套餐</button>
      </div>
    </form>
  </dialog>

`;

function patchAdminDashboard(html) {
  // 1. Add shared UID formatter, clipboard copy, exportStatusLabel, and panel-scoped loader helpers
  html = replaceOnce(
    html,
    `      function esc(str) {
        return String(str ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
      }`,
    `      function esc(str) {
        return String(str ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
      }
      function formatUserId(id) {
        const hex = String(id || '').replace(/[^0-9a-f]/gi, '').toUpperCase();
        if (hex.length < 8) return hex ? 'UID-' + hex : 'UID-—';
        return 'UID-' + hex.slice(0, 4) + '-' + hex.slice(-4);
      }
      window.GPAwayFormatUserId = formatUserId;
      function copyText(text, label) {
        const val = String(text || '');
        if (!val) return;
        const done = () => showToast(label || '已复制');
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(val).then(done).catch(() => showToast('复制失败', true));
        } else {
          done();
        }
      }
      window.GPAwayCopyText = copyText;
      function setPanelLoading(panelEl, loading) {
        if (!panelEl) return;
        let loader = panelEl.querySelector(':scope > .ad-panel-loader');
        if (!loader) {
          loader = document.createElement('div');
          loader.className = 'ad-panel-loader';
          loader.setAttribute('role', 'status');
          loader.setAttribute('aria-label', '加载中');
          loader.innerHTML = '<span class="ad-panel-spinner" aria-hidden="true"></span>';
          panelEl.appendChild(loader);
        }
        panelEl.classList.toggle('is-panel-loading', Boolean(loading));
        loader.hidden = !loading;
      }
      window.GPAwayAdminSetPanelLoading = setPanelLoading;
      function exportStatusLabel(status) {
        if (status === 'completed') return '已完成';
        if (status === 'processing' || status === 'pending') return '处理中';
        if (status === 'failed') return '失败';
        return status || '—';
      }
      function updatePendingBadge(id, value) {
        const el = document.getElementById(id);
        if (!el) return;
        const text = String(value);
        el.textContent = text;
        const num = Number(value);
        el.classList.toggle('has-count', Number.isFinite(num) && num > 0);
      }
      window.GPAwayAdminUpdatePendingBadge = updatePendingBadge;`,
    'shared UID, loader, and format helpers'
  );

  // 2. Replace #panel-authenticators with header refresh button & clean dark modal structure
  html = replaceOnce(
    html,
    `      <section id="panel-authenticators" data-dash-panel="authenticators" hidden>
        <header class="ad-page-head"><h1>动态验证器</h1></header>
        <p id="authenticator-status" role="status"></p>
        <div id="authenticator-list"></div>
        <div class="ad-toolbar">
          <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" id="authenticator-prev" disabled>上一页</button>
          <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" id="authenticator-next" disabled>下一页</button>
          <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" id="authenticator-reload">刷新</button>
        </div>
        <dialog aria-labelledby="authenticator-dialog-title">
          <form class="ad-card ad-card-pad">
            <h2 id="authenticator-dialog-title"></h2><p></p>
            <label>操作原因<textarea name="reason" minlength="3" maxlength="240" required></textarea></label>
            <div role="alert"></div>
            <button type="button" class="ad-btn ad-btn-ghost" id="authenticator-cancel">取消</button>
            <button type="submit" class="ad-btn ad-btn-primary">确认操作</button>
          </form>
        </dialog>
      </section>`,
    `      <section id="panel-authenticators" data-dash-panel="authenticators" hidden>
        <header class="ad-page-head">
          <h1>动态验证器</h1>
          <button type="button" class="ad-btn ad-btn-sm" id="authenticator-reload">刷新</button>
        </header>
        <p id="authenticator-status" class="ai-status-line" role="status"></p>
        <div id="authenticator-list" class="ad-card"></div>
        <div class="ad-toolbar" hidden>
          <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" id="authenticator-prev" disabled>上一页</button>
          <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" id="authenticator-next" disabled>下一页</button>
        </div>
        <dialog class="ad-modal" aria-labelledby="authenticator-dialog-title">
          <div class="ad-modal-head">
            <div class="ad-modal-head-col">
              <h2 id="authenticator-dialog-title"></h2>
              <div class="ai-modal-sub" id="authenticator-dialog-desc"></div>
            </div>
          </div>
          <form>
            <div class="ad-modal-body">
              <div class="ai-field-group">
                <label class="ai-field-label" for="authenticator-reason-input">操作原因</label>
                <textarea id="authenticator-reason-input" name="reason" minlength="3" maxlength="240" required placeholder="请记录此次管理操作的原因（3 至 240 字）"></textarea>
              </div>
              <div role="alert"></div>
            </div>
            <div class="ad-modal-foot">
              <button type="button" class="ad-modal-btn" id="authenticator-cancel">取消</button>
              <button type="submit" class="ad-modal-btn ad-modal-btn-primary">确认操作</button>
            </div>
          </form>
        </dialog>
      </section>`,
    'panel-authenticators clean layout and modal'
  );

  // 3. Replace #panel-overview with compact pending strip + polished Cost & Resource Dashboard
  html = replaceOnce(
    html,
    `      <section id="panel-overview" data-dash-panel="overview">
        <header class="ad-page-head">
          <h1>待处理工单</h1>
        </header>

        <div class="ad-home-grid">
          <button type="button" class="ad-kpi-card" data-kpi-jump="appeals">
            <span class="ad-kpi-label"><span class="ad-dot ad-dot-amber"></span>待审核申诉</span>
            <span class="ad-kpi-value" id="kpi-appeals-pending">0</span>
          </button>
          <button type="button" class="ad-kpi-card" data-kpi-jump="exports">
            <span class="ad-kpi-label"><span class="ad-dot ad-dot-amber"></span>未处理导出</span>
            <span class="ad-kpi-value" id="kpi-exports-pending">0</span>
          </button>
          <button type="button" class="ad-kpi-card" data-kpi-jump="inbox">
            <span class="ad-kpi-label"><span class="ad-dot ad-dot-amber"></span>未回复邮件</span>
            <span class="ad-kpi-value" id="kpi-inbox-unreplied">0</span>
          </button>
        </div>

        <div class="ad-card ad-home-bar">
          <span id="overview-account-line">有效账号 0 · 暂停中 0</span>
          <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" data-kpi-jump="users">账号管理 ›</button>
        </div>
      </section>`,
    `      <section id="panel-overview" data-dash-panel="overview">
        <header class="ad-page-head">
          <div class="ad-page-head-left">
            <h1>运营仪表盘</h1>
            <span id="cost-dash-status" class="cost-dash-time" aria-live="polite"></span>
          </div>
          <button type="button" id="cost-dash-refresh" class="ad-btn ad-btn-sm">刷新数据</button>
        </header>

        <div class="dash-pending-strip">
          <div class="dash-pending-pills">
            <button type="button" class="dash-pending-pill" data-kpi-jump="appeals">
              <span>待审核申诉</span>
              <span class="dash-pending-count" id="kpi-appeals-pending">0</span>
            </button>
            <button type="button" class="dash-pending-pill" data-kpi-jump="exports">
              <span>未处理导出</span>
              <span class="dash-pending-count" id="kpi-exports-pending">0</span>
            </button>
            <button type="button" class="dash-pending-pill" data-kpi-jump="inbox">
              <span>未回复邮件</span>
              <span class="dash-pending-count" id="kpi-inbox-unreplied">0</span>
            </button>
          </div>
          <span class="dash-pending-meta" id="overview-account-line"></span>
        </div>

        <div id="cost-dashboard-body"></div>
      </section>`,
    'overview compact cost dashboard panel'
  );

  // 4. Unified fixed-width status boxes for appeals & exports
  html = replaceOnce(
    html,
    `          const statusHtml = item.handledStatus === 'processed'
            ? (item.status === 'approved'
                ? '<span class="ad-status ad-status-green"><span class="ad-dot ad-dot-green"></span>已批准</span>'
                : '<span class="ad-status ad-status-red"><span class="ad-dot ad-dot-red"></span>已拒绝</span>')
            : '<span class="ad-status ad-status-amber"><span class="ad-dot ad-dot-amber"></span>待审核</span>';`,
    `          const statusHtml = item.handledStatus === 'processed'
            ? (item.status === 'approved'
                ? '<span class="ad-pill-box ad-pill-green"><span class="ad-dot ad-dot-green"></span>已批准</span>'
                : '<span class="ad-pill-box ad-pill-red"><span class="ad-dot ad-dot-red"></span>已拒绝</span>')
            : '<span class="ad-pill-box ad-pill-amber"><span class="ad-dot ad-dot-amber"></span>待审核</span>';`,
    'appeals pill status'
  );

  html = replaceOnce(
    html,
    `          const statusHtml = item.handledStatus === 'processed'
            ? (isRejected
                ? '<span class="ad-status ad-status-red"><span class="ad-dot ad-dot-red"></span>已拒绝</span>'
                : '<span class="ad-status ad-status-green"><span class="ad-dot ad-dot-green"></span>已批准</span>')
            : '<span class="ad-status ad-status-amber"><span class="ad-dot ad-dot-amber"></span>未处理</span>';`,
    `          const statusHtml = item.handledStatus === 'processed'
            ? (isRejected
                ? '<span class="ad-pill-box ad-pill-red"><span class="ad-dot ad-dot-red"></span>已拒绝</span>'
                : '<span class="ad-pill-box ad-pill-green"><span class="ad-dot ad-dot-green"></span>已批准</span>')
            : '<span class="ad-pill-box ad-pill-amber"><span class="ad-dot ad-dot-amber"></span>未处理</span>';`,
    'exports pill status'
  );

  // 5. Declutter exports status label while keeping full timestamps
  html = replaceOnce(
    html,
    `\${esc(item.createdAtFormatted)} · \${esc(item.taskStatus)}`,
    `\${esc(item.createdAtFormatted)} · \${esc(exportStatusLabel(item.taskStatus))}`,
    'exports status label'
  );

  // 6. User detail view: panel-scoped loading spinner (no half-rendered flash), unified status box, clean UID badge, restored device/browser/IP/full timestamps
  html = replaceOnce(
    html,
    `        const summary = dashData.users?.find(user => user.id === userId);
        document.getElementById('detail-email-heading').textContent = summary?.email || '正在读取账号…';
        document.getElementById('detail-status-inline').replaceChildren();
        document.getElementById('detail-action-slot').replaceChildren();
        const info = document.getElementById('detail-info-wrap');
        info.innerHTML = summary ? \`
          <div class="ad-stat-grid">
            <div class="ad-stat-card"><small>注册方式</small><strong>\${esc(summary.provider || '邮箱注册')}</strong></div>
            <div class="ad-stat-card"><small>最近登录</small><strong>\${esc(summary.lastSignInFormatted || '尚未登录')}</strong></div>
          </div>\` : '';
        const logsPanel = document.getElementById('detail-login-logs');
        logsPanel.innerHTML = '<div class="ad-empty" role="status">正在读取详细资料和登录记录…</div>';
        try {
          const u = await getDetail(userId);
          if (!current()) return;

          document.getElementById('detail-email-heading').textContent = u.email;
          document.getElementById('detail-status-inline').innerHTML = u.suspended
            ? '<span class="ad-status ad-status-red"><span class="ad-dot ad-dot-red"></span>已暂停</span>'
            : '<span class="ad-status ad-status-green"><span class="ad-dot ad-dot-green"></span>正常</span>';`,
    `        const usersPanel = document.getElementById('panel-users');
        const logsPanel = document.getElementById('detail-login-logs');
        setPanelLoading(usersPanel, true);
        try {
          const u = await getDetail(userId);
          if (!current()) return;

          document.getElementById('detail-email-heading').textContent = u.email;
          document.getElementById('detail-status-inline').innerHTML = u.suspended
            ? '<span class="ad-pill-box ad-pill-red"><span class="ad-dot ad-dot-red"></span>已暂停</span>'
            : '<span class="ad-pill-box ad-pill-green"><span class="ad-dot ad-dot-green"></span>使用中</span>';`,
    'user detail panel-scoped loading'
  );

  html = replaceOnce(
    html,
    `          document.getElementById('detail-info-wrap').innerHTML = \`
            <div class="ad-stat-grid">
              <div class="ad-stat-card"><small>注册方式</small><strong>\${esc(u.provider)}</strong></div>
              <div class="ad-stat-card"><small>注册时间</small><strong>\${esc(u.createdAtFormatted)}</strong></div>
              <div class="ad-stat-card"><small>最近登录</small><strong>\${esc(u.lastSignInFormatted)}</strong></div>
              <div class="ad-stat-card">
                <small>注册设备</small>
                <strong>\${esc(u.registerDevice || '未记录')}</strong>
                <span class="ad-stat-sub">\${esc(u.registerBrowser || '未记录')}</span>
              </div>
            </div>
            <div class="ad-meta-strip">
              <span>注册 IP：<strong>\${esc(u.registerIp)}</strong>\${u.registerLocation && u.registerLocation !== '未记录' ? \`（\${esc(u.registerLocation)}）\` : ''}</span>
              <span>ID：<strong>\${esc(u.id)}</strong></span>
              \${u.suspended ? \`<span style="color:var(--ad-red);">暂停于 \${esc(u.suspendedAtFormatted)}</span>\` : ''}
            </div>
          \`;`,
    `          const uidLabel = formatUserId(u.id);
          const tierLabel = u.tier === 'pro' ? 'Pro' : (u.tier === 'plus' ? 'Plus' : '免费计划');
          const tierSub = u.tierExpiresAtFormatted ? \` · \${u.tierExpiresAtFormatted}\` : '';
          document.getElementById('detail-info-wrap').innerHTML = \`
            <div class="ad-stat-grid">
              <div class="ad-stat-card">
                <small>注册方式</small>
                <strong>\${esc(u.provider)}</strong>
                <span class="ad-stat-sub">套餐：\${esc(tierLabel)}\${esc(tierSub)}</span>
              </div>
              <div class="ad-stat-card"><small>注册时间</small><strong>\${esc(u.createdAtFormatted)}</strong></div>
              <div class="ad-stat-card"><small>最近登录</small><strong>\${esc(u.lastSignInFormatted)}</strong></div>
              <div class="ad-stat-card">
                <small>注册设备</small>
                <strong>\${esc(u.registerDevice || '未记录')}</strong>
                <span class="ad-stat-sub">\${esc(u.registerBrowser || '未记录')}</span>
              </div>
            </div>
            <div class="ad-meta-strip">
              <span>编号：<button type="button" class="ad-uid-badge" data-copy-user-uid="\${esc(uidLabel)}" title="点击复制编号">\${esc(uidLabel)}</button></span>
              <span>注册 IP：<strong>\${esc(u.registerIp || '未记录')}</strong>\${u.registerLocation && u.registerLocation !== '未记录' ? \`（\${esc(u.registerLocation)}）\` : ''}</span>
              \${u.suspended ? \`<span style="color:var(--ad-red);">暂停于 \${esc(u.suspendedAtFormatted)}</span>\` : ''}
            </div>
          \`;
          const copyBtn = document.querySelector('#detail-info-wrap [data-copy-user-uid]');
          if (copyBtn) copyBtn.addEventListener('click', () => copyText(uidLabel, '已复制 ' + uidLabel));`,
    'user detail info wrap'
  );

  html = replaceOnce(
    html,
    `            logsEl.innerHTML = \`
              <div class="ad-table-wrap">
                <table class="ad-table">
                  <thead>
                    <tr>
                      <th>时间</th>
                      <th>方式</th>
                      <th>设备与浏览器</th>
                      <th>IP 与城市</th>
                    </tr>
                  </thead>
                  <tbody>
                    \${logs.map(l => \`
                      <tr>
                        <td style="white-space:nowrap;">\${esc(l.createdAtFormatted)}</td>
                        <td>
                          <div class="ad-cell-primary">\${esc(l.eventType)}</div>
                          <div class="ad-cell-sub">\${esc(l.provider)}</div>
                        </td>
                        <td>
                          <div class="ad-cell-primary">\${esc(l.device || '未记录')}</div>
                          <div class="ad-cell-sub">\${esc(l.browser || '未记录')}</div>
                        </td>
                        <td>
                          <div class="ad-cell-primary">\${esc(l.ipAddress)}</div>
                          <div class="ad-cell-sub">\${esc(l.location || '未知归属地')}</div>
                        </td>
                      </tr>
                    \`).join('')}
                  </tbody>
                </table>
              </div>\`;`,
    `            logsEl.innerHTML = \`
              <div class="ad-table-wrap">
                <table class="ad-table">
                  <thead>
                    <tr>
                      <th>时间</th>
                      <th>事件与方式</th>
                      <th>设备与浏览器</th>
                      <th>IP 与城市</th>
                    </tr>
                  </thead>
                  <tbody>
                    \${logs.map(l => \`
                      <tr>
                        <td style="white-space:nowrap;">\${esc(l.createdAtFormatted)}</td>
                        <td>
                          <div class="ad-cell-primary">\${esc(l.eventType)}</div>
                          <div class="ad-cell-sub">\${esc(l.provider)}</div>
                        </td>
                        <td>
                          <div class="ad-cell-primary">\${esc(l.device || '未记录')}</div>
                          <div class="ad-cell-sub">\${esc(l.browser || '未记录')}</div>
                        </td>
                        <td>
                          <div class="ad-cell-primary">\${esc(l.ipAddress || '未记录')}</div>
                          <div class="ad-cell-sub">\${esc(l.location || '未知归属地')}</div>
                        </td>
                      </tr>
                    \`).join('')}
                  </tbody>
                </table>
              </div>\`;`,
    'user detail logs table'
  );

  html = replaceOnce(
    html,
    `        } catch (err) {
          if (!current()) return;
          logsPanel.innerHTML = '<div class="ad-empty">读取失败 <button type="button" class="ad-btn ad-btn-ghost">重试</button></div>';
          logsPanel.querySelector('button').onclick = () => openUserDetail(userId, false);
          showToast(err.message, true);
        }
      }`,
    `        } catch (err) {
          if (!current()) return;
          logsPanel.innerHTML = '<div class="ad-empty">读取失败 <button type="button" class="ad-btn ad-btn-ghost">重试</button></div>';
          logsPanel.querySelector('button').onclick = () => openUserDetail(userId, false);
          showToast(err.message, true);
        } finally {
          if (current()) setPanelLoading(usersPanel, false);
        }
      }`,
    'user detail finally stop loader'
  );

  // 7. Users search placeholder + UID search + minimal outer row with fixed-size status box and NO chevron
  html = replaceOnce(
    html,
    'id="users-search-input" class="ad-search" placeholder="搜索邮箱"',
    'id="users-search-input" class="ad-search" placeholder="搜索邮箱 / UID"',
    'users search placeholder'
  );

  html = replaceOnce(
    html,
    `          if (usersQuery && !String(u.email || '').toLowerCase().includes(usersQuery)) return false;`,
    `          if (usersQuery) {
            const hay = \`\${u.email || ''} \${formatUserId(u.id)} \${u.id || ''}\`.toLowerCase();
            if (!hay.includes(usersQuery)) return false;
          }`,
    'users search by UID'
  );

  html = replaceOnce(
    html,
    `          const statusHtml = user.suspended
            ? '<span class="ad-status ad-status-red"><span class="ad-dot ad-dot-red"></span>已暂停</span>'
            : '<span class="ad-status ad-status-green"><span class="ad-dot ad-dot-green"></span>正常</span>';
          btn.innerHTML = \`
            <span class="ad-row-main">
              <span class="ad-row-title">\${esc(user.email)}</span>
              <span class="ad-row-sub"><span>\${esc(user.provider || '邮箱注册')}</span><span>\${esc(user.lastSignInFormatted || '尚未登录')}</span></span>
            </span>
            <span class="ad-row-right">\${statusHtml}<span class="ad-chevron" aria-hidden="true">›</span></span>\`;`,
    `          const statusHtml = user.suspended
            ? '<span class="ad-pill-box ad-pill-red"><span class="ad-dot ad-dot-red"></span>已暂停</span>'
            : '<span class="ad-pill-box ad-pill-green"><span class="ad-dot ad-dot-green"></span>使用中</span>';
          btn.innerHTML = \`
            <span class="ad-row-main">
              <span class="ad-row-title">\${esc(user.email)}</span>
            </span>
            <span class="ad-row-right">\${statusHtml}</span>\`;`,
    'users list row pill box and remove chevron'
  );

  // 8. Inbox list: deferred loading, fixed-size status pill box, NO chevron
  html = replaceOnce(
    html,
    `        if (!list.length) { container.innerHTML = '<div class="ad-empty">暂无来信</div>'; return; }`,
    `        if (!list.length) {
          container.innerHTML = dashData.inboxDeferred ? '' : '<div class="ad-empty">暂无来信</div>';
          return;
        }`,
    'inbox deferred empty state'
  );

  html = replaceOnce(
    html,
    `          const statusHtml = item.replied
            ? '<span class="ad-status ad-status-green"><span class="ad-dot ad-dot-green"></span>已回复</span>'
            : '<span class="ad-status ad-status-amber"><span class="ad-dot ad-dot-amber"></span>未回复</span>';
          btn.innerHTML = \`
            <span class="ad-row-main">
              <span class="ad-row-title">\${esc(item.subject)}</span>
              <span class="ad-row-sub"><span>\${esc(item.from)}</span><span>\${esc(item.createdAtFormatted)}</span></span>
            </span>
            <span class="ad-row-right">\${boxTag}\${statusHtml}<span class="ad-chevron" aria-hidden="true">›</span></span>\`;`,
    `          const statusHtml = item.replied
            ? '<span class="ad-pill-box ad-pill-green"><span class="ad-dot ad-dot-green"></span>已回复</span>'
            : '<span class="ad-pill-box ad-pill-amber"><span class="ad-dot ad-dot-amber"></span>未回复</span>';
          btn.innerHTML = \`
            <span class="ad-row-main">
              <span class="ad-row-title">\${esc(item.subject)}</span>
              <span class="ad-row-sub"><span>\${esc(item.from)}</span><span>\${esc(item.createdAtFormatted)}</span></span>
            </span>
            <span class="ad-row-right">\${boxTag}\${statusHtml}</span>\`;`,
    'inbox list row pill box and remove chevron'
  );

  // 9. Inbox detail: panel-scoped loading spinner until all messages finish loading
  html = replaceOnce(
    html,
    `        document.getElementById('inbox-detail-card').innerHTML = '<span class="gp-spinner" aria-hidden="true"></span>';`,
    `        const inboxPanelEl = document.getElementById('panel-inbox');
        setPanelLoading(inboxPanelEl, true);
        document.getElementById('inbox-detail-card').innerHTML = '';`,
    'inbox detail start panel loader'
  );

  html = replaceOnce(
    html,
    `        await Promise.all(Array.from({length:Math.min(3,next)},worker));
      }`,
    `        try {
          await Promise.all(Array.from({length:Math.min(3,next)},worker));
        } finally {
          if (active()) setPanelLoading(inboxPanelEl, false);
        }
      }`,
    'inbox detail stop panel loader'
  );

  // 10. Fast dashboard load + async background inbox-list fetch + home cost dashboard loader
  html = replaceOnce(
    html,
    `      async function loadDashboard(syncRoute = true) {
        detailRequests.clear();
        const res = await fetch('/api/admin?action=dashboard&page='+dashboardPage, { credentials: 'include' });
        if (res.status === 401) { await showAuthView(false); return; }
        if (!res.ok) { showToast('无法加载后台数据', true); return; }
        dashData = await res.json();
        pager.replaceChildren();
        if(dashboardPage || dashData.hasMore) for(const step of [-1,1]) {
          const btn=document.createElement('button'); btn.type='button'; btn.textContent=step<0?'上一页':'下一页';
          btn.disabled=step<0?!dashboardPage:!dashData.hasMore;
          btn.onclick=()=>{ dashboardPage+=step; loadDashboard(false); }; btn.className='ad-btn ad-btn-ghost ad-btn-sm'; pager.append(btn);
        }
        detailRequests.clear();

        const appeals = dashData.appeals || [];
        const exportsList = dashData.exports || [];
        const users = dashData.users || [];
        const inbox = dashData.inbox || [];

        document.getElementById('kpi-appeals-pending').textContent = String(appeals.filter(a => a.handledStatus === 'unprocessed').length);
        document.getElementById('kpi-exports-pending').textContent = String(exportsList.filter(e => e.handledStatus === 'unprocessed').length);
        document.getElementById('kpi-inbox-unreplied').textContent = String(mailThreads(inbox).filter(m => !m.replied).length);
        document.getElementById('overview-account-line').textContent = \`本页有效账号 \${users.length} · 暂停中 \${users.filter(u => u.suspended).length}\`;

        renderAppeals();
        renderExports();
        renderUsers();
        renderInbox();
        if (stopSketch) { stopSketch(); stopSketch = null; }
        authSection.hidden = true; dashSection.hidden = false;
        if (syncRoute) await applyDashRouteFromPath();
        updatePager();
      }`,
    `      let inboxLoadSeq = 0;
      function rebuildPager() {
        pager.replaceChildren();
        if (dashboardPage || dashData.hasMore) for (const step of [-1, 1]) {
          const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = step < 0 ? '上一页' : '下一页';
          btn.disabled = step < 0 ? !dashboardPage : !dashData.hasMore;
          btn.onclick = () => { dashboardPage += step; loadDashboard(false); }; btn.className = 'ad-btn ad-btn-ghost ad-btn-sm'; pager.append(btn);
        }
        updatePager();
      }
      async function loadInboxDeferred(page) {
        const seq = ++inboxLoadSeq;
        const inboxPanel = document.getElementById('panel-inbox');
        try {
          const r = await fetch('/api/admin?action=inbox-list&page=' + page, { credentials: 'include' });
          if (!r.ok || seq !== inboxLoadSeq || page !== dashboardPage) return;
          const payload = await r.json().catch(() => null);
          if (!payload || !Array.isArray(payload.inbox)) return;
          dashData.inbox = payload.inbox;
          dashData.inboxDeferred = false;
          if (payload.hasMore) dashData.hasMore = true;
          updatePendingBadge('kpi-inbox-unreplied', mailThreads(payload.inbox).filter(m => !m.replied).length);
          renderInbox();
          rebuildPager();
        } catch {
          if (seq === inboxLoadSeq && dashData.inboxDeferred) {
            dashData.inboxDeferred = false;
            renderInbox();
          }
        } finally {
          if (seq === inboxLoadSeq && inboxPanel && !selectedEmailId) {
            setPanelLoading(inboxPanel, false);
          }
        }
      }
      async function loadDashboard(syncRoute = true) {
        detailRequests.clear();
        const page = dashboardPage;
        const res = await fetch('/api/admin?action=dashboard&page=' + page + '&fast=1', { credentials: 'include' });
        if (res.status === 401) { await showAuthView(false); return; }
        if (!res.ok) { showToast('无法加载后台数据', true); return; }
        dashData = await res.json();
        detailRequests.clear();

        const appeals = dashData.appeals || [];
        const exportsList = dashData.exports || [];
        const users = dashData.users || [];
        const paidCount = Number.isFinite(dashData.paidMembersCount) ? dashData.paidMembersCount : users.filter(u => u.tier && u.tier !== 'free').length;

        updatePendingBadge('kpi-appeals-pending', appeals.filter(a => a.handledStatus === 'unprocessed').length);
        updatePendingBadge('kpi-exports-pending', exportsList.filter(e => e.handledStatus === 'unprocessed').length);
        updatePendingBadge('kpi-inbox-unreplied', dashData.inboxDeferred ? '—' : mailThreads(dashData.inbox || []).filter(m => !m.replied).length);
        document.getElementById('overview-account-line').textContent = \`账号 \${users.length} · 付费会员 \${paidCount} · 暂停中 \${users.filter(u => u.suspended).length}\`;

        renderAppeals();
        renderExports();
        renderUsers();
        renderInbox();
        if (stopSketch) { stopSketch(); stopSketch = null; }
        authSection.hidden = true; dashSection.hidden = false;
        if (syncRoute) await applyDashRouteFromPath();
        rebuildPager();
        if (dashData.inboxDeferred) {
          const inboxPanel = document.getElementById('panel-inbox');
          if (inboxPanel && !inboxPanel.hidden) setPanelLoading(inboxPanel, true);
          loadInboxDeferred(page);
        }
        const ovPanel = document.getElementById('panel-overview');
        if (ovPanel && !ovPanel.hidden) window.GPAwayAdminDashboardLoad?.();
      }`,
    'fast dashboard and deferred inbox loader'
  );

  return html;
}

function injectAdminAi() {
  const file = 'admin.html';
  let html = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  if (html.includes('id="panel-ai"') && html.includes('id="panel-members"')) {
    return;
  }

  // 1. Script tags + scoped dark Graphite styles (keep admin-members.js standalone line for inject-admin-security.cjs!)
  html = replaceOnce(
    html,
    /<script defer src="\/assets\/admin-authenticators\.js(?:\?v=[\w.-]+)?"><\/script>/,
    match => `${match}\n  <script defer src="/assets/admin-dashboard.js"></script>\n  <script defer src="/assets/admin-passkeys.js"></script>\n  <script defer src="/assets/admin-ai.js"></script>\n  <script defer src="/assets/admin-members.js"></script>${SCOPED_STYLE}`,
    'admin-authenticators script anchor'
  );

  // 2. Replace sidebar navigation with logically grouped order and full icon coverage
  html = replaceOnce(html, OLD_NAV_BLOCK, NEW_NAV_BLOCK, 'sidebar nav group');

  // 3. Inject 通行密钥 panel before 协议设置
  html = replaceOnce(html, '      <section id="panel-legal" data-dash-panel="legal" hidden>', `${PASSKEYS_PANEL_MARKUP}      <section id="panel-legal" data-dash-panel="legal" hidden>`, 'panel-passkeys marker');

  // 4. Inject 会员管理中心 and GPAway AI 管理 panels before 邮件收件箱
  const inboxMarker = '      <!-- 面板 4：邮件收件箱 -->';
  html = replaceOnce(html, inboxMarker, `${MEMBERS_PANEL_MARKUP}${PANEL_MARKUP}${inboxMarker}`, 'panel-inbox marker');

  // 5. Quick quota, member detail, passkey dialogs & membership plan modals before 网站自有深色确认弹窗
  const dialogMarker = '  <!-- 网站自有深色确认弹窗 -->';
  html = replaceOnce(html, dialogMarker, `${MODAL_MARKUP}${dialogMarker}`, 'confirm dialog marker');

  // 6. switchDashTab hook, global export, deferred inbox loader trigger, and stylesheet toggle
  const switchAnchor = `          if (tab === 'inbox') { selectedEmailId = null; inboxDetailView.hidden = true; inboxListView.hidden = false; }
          syncPath(tab === 'overview' ? '/overview' : '/' + tab, push);
        }
        updatePager();
        if (tab === 'legal') window.GPAwayAdminLegalLoad?.();
        if (tab === 'authenticators') window.GPAwayAdminAuthenticatorsLoad?.();
        window.scrollTo({ top: 0, behavior: 'instant' });
      }`;
  const switchReplacement = `          if (tab === 'inbox') { selectedEmailId = null; inboxDetailView.hidden = true; inboxListView.hidden = false; if (dashData.inboxDeferred) setPanelLoading(document.getElementById('panel-inbox'), true); }
          if (tab === 'ai') { const dv = document.getElementById('ai-detail-view'), lv = document.getElementById('ai-list-view'); if (dv) dv.hidden = true; if (lv) lv.hidden = false; }
          syncPath(tab === 'overview' ? '/overview' : '/' + tab, push);
        }
        updatePager();
        if (tab === 'legal') window.GPAwayAdminLegalLoad?.();
        if (tab === 'authenticators') window.GPAwayAdminAuthenticatorsLoad?.();
        if (tab === 'overview') window.GPAwayAdminDashboardLoad?.();
        if (tab === 'passkeys') window.GPAwayAdminPasskeysLoad?.();
        if (tab === 'members') window.GPAwayAdminMembersLoad?.();
        if (tab === 'ai') window.GPAwayAdminAiLoad?.();
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
      window.GPAwayAdminSwitchTab = switchDashTab;
      function syncAdminStylesheets() {
        const disableStudentCss = Boolean(dashSection && !dashSection.hidden);
        document.querySelectorAll('link[rel="stylesheet"]').forEach(link => {
          const href = link.getAttribute('href') || '';
          if (href.includes('/assets/styles.css') || href.includes('/assets/subpages.css')) {
            link.disabled = disableStudentCss;
          }
        });
      }
      syncAdminStylesheets();
      if (dashSection && 'MutationObserver' in window) {
        new MutationObserver(syncAdminStylesheets).observe(dashSection, { attributes: true, attributeFilter: ['hidden'] });
      }`;
  html = replaceOnce(html, switchAnchor, switchReplacement, 'switchDashTab hook');

  // 7. applyDashRouteFromPath routing for /members, /passkeys, /ai and /ai/:userId
  const routeAnchor = `        if (path.startsWith('/inbox/')) {
          const eid = decodeURIComponent(path.slice('/inbox/'.length));
          if (eid) { await openInboxDetail(eid, false); return; }
        }
        if (path === '/appeals' || hash === 'appeals') switchDashTab('appeals', false, true);
        else if (path === '/exports' || hash === 'exports') switchDashTab('exports', false, true);
        else if (path === '/users' || hash === 'users') switchDashTab('users', false, true);
        else if (path === '/inbox' || hash === 'inbox') switchDashTab('inbox', false, true);
        else if (path === '/authenticators' || hash === 'authenticators') switchDashTab('authenticators', false, true);
        else if (path === '/legal' || hash === 'legal') switchDashTab('legal', false, true);`;
  const routeReplacement = `        if (path.startsWith('/inbox/')) {
          const eid = decodeURIComponent(path.slice('/inbox/'.length));
          if (eid) { await openInboxDetail(eid, false); return; }
        }
        if (path.startsWith('/ai/')) {
          const uid = decodeURIComponent(path.slice('/ai/'.length));
          if (uid) { await window.GPAwayAdminAiOpenUser?.(uid, false); return; }
        }
        if (path === '/appeals' || hash === 'appeals') switchDashTab('appeals', false, true);
        else if (path === '/exports' || hash === 'exports') switchDashTab('exports', false, true);
        else if (path === '/users' || hash === 'users') switchDashTab('users', false, true);
        else if (path === '/members' || hash === 'members') switchDashTab('members', false, true);
        else if (path === '/passkeys' || hash === 'passkeys') switchDashTab('passkeys', false, true);
        else if (path === '/inbox' || hash === 'inbox') switchDashTab('inbox', false, true);
        else if (path === '/ai' || hash === 'ai') switchDashTab('ai', false, true);
        else if (path === '/authenticators' || hash === 'authenticators') switchDashTab('authenticators', false, true);
        else if (path === '/legal' || hash === 'legal') switchDashTab('legal', false, true);`;
  html = replaceOnce(html, routeAnchor, routeReplacement, 'applyDashRouteFromPath /members and /ai routing');

  // 8. Apply UID formatting, panel-scoped loading, polished cost dashboard, unified pill boxes, and clean modals
  html = patchAdminDashboard(html);

  fs.writeFileSync(file, html);
}

injectAdminAi();
