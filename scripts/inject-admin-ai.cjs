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

    /* 通用后台性能、分组与规范化 UID / 套餐徽章 */
    #admin-dashboard-section .ad-card {
      contain: layout style;
    }
    #admin-dashboard-section .ad-nav-divider {
      height: 1px;
      background: rgba(255, 255, 255, 0.06);
      margin: 8px 10px;
      flex-shrink: 0;
    }
    #admin-dashboard-section #panel-authenticators .ad-toolbar {
      justify-content: flex-start; gap: 8px;
    }
    #admin-dashboard-section .ad-list-item {
      gap: 8px;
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
    #admin-dashboard-section .ad-tag.ad-tier-pro {
      background: rgba(245, 158, 11, 0.16);
      color: #FCD34D;
      border: 1px solid rgba(245, 158, 11, 0.28);
    }
    #admin-dashboard-section .ad-tag.ad-tier-plus {
      background: rgba(76, 195, 138, 0.14);
      color: #6EE7B7;
      border: 1px solid rgba(76, 195, 138, 0.28);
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
    #admin-dashboard-section .ad-status {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      line-height: 1.4;
      white-space: nowrap;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #admin-dashboard-section #panel-users .ad-status {
      min-width: 60px;
      justify-content: flex-start;
    }
    #admin-dashboard-section #panel-ai .ad-status {
      min-width: 96px;
      justify-content: flex-start;
    }
    #admin-dashboard-section .ad-meta-strip {
      align-items: center;
      line-height: 1.5;
    }
    #admin-dashboard-section .ad-table {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      font-variant-numeric: tabular-nums;
    }
    @media (max-width: 720px) {
      #admin-dashboard-section .ad-uid-inline,
      #admin-dashboard-section .ad-col-provider,
      #admin-dashboard-section .ad-col-stat,
      #admin-dashboard-section .ad-col-meta,
      #admin-dashboard-section #panel-users .ad-status,
      #admin-dashboard-section #panel-ai .ad-status {
        width: auto;
        min-width: 0;
      }
    }
    #admin-dashboard-section .ad-home-bar-actions {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    /* GPAway AI 与 会员管理中心 共享布局 */
    #admin-dashboard-section #panel-ai .ai-status-line,
    #admin-dashboard-section #panel-members .ai-status-line {
      font-size: 13px; color: #9A9AA0; margin: 0 0 12px; min-height: 18px;
    }
    #admin-dashboard-section #panel-ai .ai-status-line:empty,
    #admin-dashboard-section #panel-members .ai-status-line:empty {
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
      height: 30px; white-space: nowrap;
    }
    #admin-dashboard-section #panel-ai .ad-detail-head {
      align-items: center;
    }
    #admin-dashboard-section #panel-ai #ai-detail-email-heading {
      overflow-wrap: anywhere;
    }
    #admin-dashboard-section #panel-ai #ai-detail-badges {
      display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap;
    }
    #admin-dashboard-section #panel-ai .ad-meta-strip {
      margin-bottom: 24px;
    }
    #admin-dashboard-section #panel-ai #ai-quota-form {
      max-width: 760px;
    }
    #admin-dashboard-section #panel-ai #ai-quota-form .ad-seg {
      display: inline-grid; grid-template-columns: repeat(3, minmax(110px, 1fr));
      width: min(100%, 400px); gap: 4px; padding: 4px; box-sizing: border-box;
    }
    #admin-dashboard-section #panel-ai .ai-quota-card {
      padding: 20px 24px; display: grid; gap: 16px; margin-bottom: 24px;
    }
    #admin-dashboard-section #panel-ai .ai-field-group,
    #ai-quota-dialog .ai-field-group,
    #member-plan-dialog .ai-field-group,
    #passkey-action-dialog .ai-field-group {
      display: grid; gap: 8px;
    }
    #admin-dashboard-section #panel-ai .ai-field-label,
    #ai-quota-dialog .ai-field-label,
    #member-plan-dialog .ai-field-label,
    #passkey-action-dialog .ai-field-label {
      font-size: 13px; color: #EAEAEB; font-weight: 500;
    }
    #admin-dashboard-section #panel-ai .ai-input,
    #ai-quota-dialog .ai-input,
    #member-plan-dialog .ai-input {
      color-scheme: dark;
      width: 100%; height: 38px; padding: 0 12px; margin-top: 0 !important; box-sizing: border-box;
      background: #141415 !important; border: 1px solid rgba(255, 255, 255, 0.14) !important; border-radius: 8px !important;
      color: #EDEDED !important; font-size: 14px; outline: none;
      font-variant-numeric: tabular-nums;
      transition: border-color 140ms ease;
    }
    #admin-dashboard-section #panel-ai .ai-input::placeholder,
    #ai-quota-dialog .ai-input::placeholder,
    #member-plan-dialog .ai-input::placeholder {
      color: #71717A;
    }
    #admin-dashboard-section #panel-ai .ai-input:focus,
    #ai-quota-dialog .ai-input:focus,
    #member-plan-dialog .ai-input:focus {
      border-color: rgba(255, 255, 255, 0.34) !important;
    }
    #admin-dashboard-section #panel-ai .ai-preset-row,
    #ai-quota-dialog .ai-preset-row,
    #member-plan-dialog .ai-preset-row {
      display: flex; flex-wrap: wrap; gap: 6px;
    }
    #admin-dashboard-section #panel-ai .ai-preset-btn,
    #ai-quota-dialog .ai-preset-btn,
    #member-plan-dialog .ai-preset-btn {
      appearance: none; height: 32px; padding: 0 12px;
      background: #232325; border: 1px solid rgba(255, 255, 255, 0.12); border-radius: 7px;
      color: #D4D4D8; font-size: 12.5px; cursor: pointer;
      transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
    }
    #admin-dashboard-section #panel-ai .ai-preset-btn:hover,
    #ai-quota-dialog .ai-preset-btn:hover,
    #member-plan-dialog .ai-preset-btn:hover {
      background: #2D2D32; border-color: rgba(255, 255, 255, 0.22);
    }
    #member-plan-dialog .ai-preset-btn.is-active {
      background: #EDEDED; border-color: #EDEDED; color: #141415; font-weight: 600;
    }
    #admin-dashboard-section #panel-ai .ai-check-row,
    #ai-quota-dialog .ai-check-row {
      display: inline-flex; align-items: center; gap: 9px;
      font-size: 13px; color: #EAEAEB; cursor: pointer; user-select: none;
    }
    #admin-dashboard-section #panel-ai .ai-check-row input[type="checkbox"],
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
    #admin-dashboard-section #panel-ai .ai-check-row input[type="checkbox"]:hover,
    #ai-quota-dialog .ai-check-row input[type="checkbox"]:hover {
      border-color: rgba(255, 255, 255, 0.42) !important;
    }
    #admin-dashboard-section #panel-ai .ai-check-row input[type="checkbox"]:checked,
    #ai-quota-dialog .ai-check-row input[type="checkbox"]:checked {
      background: #EDEDED !important;
      border-color: #EDEDED !important;
    }
    #admin-dashboard-section #panel-ai .ai-check-row input[type="checkbox"]:checked::after,
    #ai-quota-dialog .ai-check-row input[type="checkbox"]:checked::after {
      content: "";
      width: 4px; height: 8px;
      border: solid #141415;
      border-width: 0 2px 2px 0;
      transform: rotate(45deg) translate(-0.5px, -1px);
    }
    #admin-dashboard-section #panel-ai .ai-form-actions {
      display: flex; justify-content: flex-end; gap: 8px;
      padding-top: 12px; border-top: 1px solid rgba(255, 255, 255, 0.06);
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

    /* 配额、会员与通行密钥弹窗 */
    #ai-quota-dialog,
    #member-plan-dialog {
      width: min(468px, calc(100vw - 32px));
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
    #passkey-action-dialog .ad-modal-head {
      padding: 20px 24px 14px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    }
    #ai-quota-dialog .ai-modal-sub,
    #member-plan-dialog .ai-modal-sub,
    #member-detail-dialog .ai-modal-sub,
    #passkey-detail-dialog .ai-modal-sub,
    #passkey-action-dialog .ai-modal-sub {
      font-size: 13px; color: #A1A1A6; margin-top: 6px; line-height: 1.45;
    }
    #ai-quota-dialog .ad-modal-body,
    #member-plan-dialog .ad-modal-body,
    #member-detail-dialog .ad-modal-body,
    #passkey-detail-dialog .ad-modal-body,
    #passkey-action-dialog .ad-modal-body {
      padding: 18px 24px 20px; display: grid; gap: 14px; color: #EDEDED;
    }
    #ai-quota-dialog .ad-modal-foot,
    #member-plan-dialog .ad-modal-foot,
    #member-detail-dialog .ad-modal-foot,
    #passkey-detail-dialog .ad-modal-foot,
    #passkey-action-dialog .ad-modal-foot {
      padding: 14px 24px; gap: 10px;
    }
    #ai-quota-dialog .ad-modal-btn,
    #member-plan-dialog .ad-modal-btn,
    #member-detail-dialog .ad-modal-btn,
    #passkey-detail-dialog .ad-modal-btn,
    #passkey-action-dialog .ad-modal-btn {
      height: 36px; min-width: 84px; padding: 0 16px; box-sizing: border-box;
      display: inline-flex; align-items: center; justify-content: center;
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
    #passkey-action-dialog #passkey-action-error {
      font-size: 13px; color: #FCA5A5;
      background: rgba(229, 72, 77, 0.12);
      border: 1px solid rgba(229, 72, 77, 0.28);
      border-radius: 8px; padding: 8px 12px; line-height: 1.45;
    }
    #ai-quota-dialog #ai-modal-error:empty,
    #member-plan-dialog #member-modal-error:empty,
    #passkey-action-dialog #passkey-action-error:empty {
      display: none;
    }

    /* 首页成本与资源仪表盘 */
    #admin-dashboard-section #panel-overview .ad-page-head {
      display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px;
    }
    #admin-dashboard-section #panel-overview .cost-dash-status {
      font-size: 12.5px; color: #8F8F96; margin: 0 0 14px; min-height: 18px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #admin-dashboard-section #panel-overview .cost-dash-status:empty {
      display: none;
    }
    #admin-dashboard-section #panel-overview .ad-home-grid {
      margin-bottom: 12px;
    }
    #admin-dashboard-section #panel-overview .ad-home-bar {
      margin-bottom: 18px;
    }
    #admin-dashboard-section .cost-section-grid {
      display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px;
    }
    #admin-dashboard-section .cost-card {
      background: #19191B; border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 12px; padding: 18px 20px; display: grid; gap: 14px;
      align-content: start; contain: layout style;
    }
    #admin-dashboard-section .cost-card-head {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
    }
    #admin-dashboard-section .cost-card-head h2 {
      margin: 0; font-size: 15px; font-weight: 600; color: #EDEDED; line-height: 1.3;
    }
    #admin-dashboard-section .cost-pill {
      display: inline-flex; align-items: center; height: 22px; padding: 0 8px;
      border-radius: 999px; font-size: 11px; color: #A1A1AA;
      border: 1px solid rgba(255, 255, 255, 0.12); background: #232325;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #admin-dashboard-section .cost-metrics-row {
      display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px;
    }
    #admin-dashboard-section .cost-metric {
      background: #141415; border: 1px solid rgba(255, 255, 255, 0.06);
      border-radius: 10px; padding: 12px 14px; display: grid; gap: 4px;
    }
    #admin-dashboard-section .cost-metric small {
      font-size: 12px; color: #9A9AA0;
    }
    #admin-dashboard-section .cost-value {
      font-size: 24px; font-weight: 600; color: #F4F4F5; line-height: 1.15;
      font-variant-numeric: tabular-nums;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #admin-dashboard-section .cost-sub {
      font-size: 11.5px; color: #8F8F96; line-height: 1.4;
      font-variant-numeric: tabular-nums;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #admin-dashboard-section .cost-quota-list {
      display: grid; gap: 11px;
    }
    #admin-dashboard-section .cost-quota-item {
      display: grid; gap: 6px;
    }
    #admin-dashboard-section .cost-quota-label {
      display: flex; align-items: baseline; justify-content: space-between; gap: 8px; flex-wrap: wrap;
      font-size: 12.5px; color: #C4C4CA;
      font-variant-numeric: tabular-nums;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    #admin-dashboard-section .cost-bar-track {
      width: 100%; height: 6px; border-radius: 999px; background: rgba(255, 255, 255, 0.08); overflow: hidden;
    }
    #admin-dashboard-section .cost-bar-fill {
      height: 100%; border-radius: 999px; background: #4CC38A; transition: width 220ms ease;
    }
    #admin-dashboard-section .cost-bar-fill.is-warn {
      background: #F59E0B;
    }
    #admin-dashboard-section .cost-bar-fill.is-danger {
      background: #E5484D;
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
      display: grid; gap: 8px; border-top: 1px solid rgba(255, 255, 255, 0.06); padding-top: 12px;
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
    #admin-dashboard-section #panel-passkeys .ad-toolbar {
      justify-content: flex-start; gap: 8px; margin-top: 12px;
    }
    #admin-dashboard-section #panel-passkeys .ai-status-line {
      font-size: 13px; color: #9A9AA0; margin: 0 0 12px; min-height: 18px;
    }
    #admin-dashboard-section #panel-passkeys .ai-status-line:empty {
      display: none;
    }
    #admin-dashboard-section #panel-authenticators .ad-list-row {
      list-style: none;
    }
    #admin-dashboard-section #panel-authenticators .ad-list-row::-webkit-details-marker {
      display: none;
    }
    .pk-item-card {
      background: #141415; border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 10px; padding: 12px 14px; display: grid; gap: 10px;
    }
    .pk-item-head {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
    }
    .pk-item-actions {
      display: inline-flex; align-items: center; gap: 6px;
    }
    .pk-footer-actions {
      display: flex; justify-content: flex-end; padding-top: 4px;
    }
    #passkey-action-dialog textarea {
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
      #admin-dashboard-section #panel-ai #ai-quota-form .ad-seg {
        grid-template-columns: repeat(3, minmax(0, 1fr)); width: 100%;
      }
    }
    @media (max-width: 540px) {
      #admin-dashboard-section #panel-ai .ai-quota-card {
        padding: 16px;
      }
      #ai-quota-dialog .ad-modal-head,
      #ai-quota-dialog .ad-modal-body,
      #ai-quota-dialog .ad-modal-foot,
      #member-plan-dialog .ad-modal-head,
      #member-plan-dialog .ad-modal-body,
      #member-plan-dialog .ad-modal-foot {
        padding-inline: 18px;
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
        <button type="button" class="ad-nav-btn" data-dash-tab="legal"><span>协议设置</span></button>
        <button type="button" class="ad-nav-btn" data-dash-tab="authenticators"><span>动态验证器</span></button>
        <button type="button" class="ad-nav-btn" data-dash-tab="passkeys"><span>通行密钥</span></button>
      </nav>`;

const PASSKEYS_PANEL_MARKUP = `      <!-- 面板：通行密钥 -->
      <section id="panel-passkeys" data-dash-panel="passkeys" hidden>
        <header class="ad-page-head"><h1>通行密钥</h1></header>
        <p id="passkey-status" class="ai-status-line" role="status"></p>
        <div id="passkey-list" class="ad-card"></div>
        <div class="ad-toolbar">
          <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" id="passkey-prev" hidden>上一页</button>
          <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" id="passkey-next" hidden>下一页</button>
          <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" id="passkey-reload">刷新</button>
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
          <div class="ad-detail-head">
            <div class="ad-detail-head-left">
              <button type="button" id="btn-back-ai" class="ad-back-btn">
                <span>返回</span>
              </button>
              <div class="ad-detail-title-row">
                <h1 class="ad-detail-title" id="ai-detail-email-heading">AI 调用详情</h1>
                <span id="ai-detail-badges"></span>
              </div>
            </div>
            <div>
              <button type="button" id="ai-detail-reload-btn" class="ad-btn ad-btn-sm">刷新</button>
            </div>
          </div>

          <div id="ai-detail-info-wrap"></div>

          <h2 class="ad-section-title">调用额度设置</h2>
          <form id="ai-quota-form" class="ad-card ai-quota-card">
            <div class="ai-field-group">
              <span class="ai-field-label">每日额度模式</span>
              <div class="ad-seg">
                <button type="button" class="ad-filter-btn is-active" data-ai-inline-mode="default">按套餐默认</button>
                <button type="button" class="ad-filter-btn" data-ai-inline-mode="custom">自定义次数</button>
                <button type="button" class="ad-filter-btn" data-ai-inline-mode="unlimited">无限使用</button>
              </div>
            </div>
            <div class="ai-field-group" id="ai-inline-limit-wrap" hidden>
              <label class="ai-field-label" for="ai-inline-limit-input">每日调用次数上限（0 表示禁用）</label>
              <input type="number" id="ai-inline-limit-input" class="ai-input" min="0" max="100000" step="1" placeholder="输入每日调用次数（0 表示禁用）">
              <div class="ai-preset-row">
                <button type="button" class="ai-preset-btn" data-ai-inline-preset="0">0 次（禁用）</button>
                <button type="button" class="ai-preset-btn" data-ai-inline-preset="10">10 次</button>
                <button type="button" class="ai-preset-btn" data-ai-inline-preset="20">20 次</button>
                <button type="button" class="ai-preset-btn" data-ai-inline-preset="50">50 次</button>
                <button type="button" class="ai-preset-btn" data-ai-inline-preset="100">100 次</button>
              </div>
            </div>
            <label class="ai-check-row" for="ai-inline-reset-today">
              <input type="checkbox" id="ai-inline-reset-today">
              <span>同时清零今日已用次数</span>
            </label>
            <div class="ai-field-group">
              <label class="ai-field-label" for="ai-inline-note">管理员备注（可选）</label>
              <input type="text" id="ai-inline-note" class="ai-input" maxlength="200" placeholder="管理员备注（可选）">
            </div>
            <div class="ai-form-actions">
              <button type="submit" id="ai-inline-save-btn" class="ad-btn ad-btn-primary">保存额度设置</button>
            </div>
          </form>

          <h2 class="ad-section-title">模型调用记录</h2>
          <div id="ai-detail-logs" class="ad-card"></div>
        </div>
      </section>

`;

const MODAL_MARKUP = `  <!-- AI 调用额度弹窗 -->
  <dialog id="ai-quota-dialog" class="ad-modal" aria-labelledby="ai-quota-dialog-title">
    <div class="ad-modal-head">
      <h2 id="ai-quota-dialog-title">调整 AI 调用额度</h2>
      <div id="ai-quota-dialog-sub" class="ai-modal-sub"></div>
    </div>
    <form id="ai-quota-dialog-form">
      <div class="ad-modal-body">
        <div class="ai-field-group">
          <span class="ai-field-label">每日额度模式</span>
          <div class="ad-seg">
            <button type="button" class="ad-filter-btn is-active" data-ai-modal-mode="default">按套餐默认</button>
            <button type="button" class="ad-filter-btn" data-ai-modal-mode="custom">自定义次数</button>
            <button type="button" class="ad-filter-btn" data-ai-modal-mode="unlimited">无限使用</button>
          </div>
        </div>
        <div class="ai-field-group" id="ai-modal-limit-wrap" hidden>
          <label class="ai-field-label" for="ai-modal-limit-input">每日调用次数上限（0 表示禁用）</label>
          <input type="number" id="ai-modal-limit-input" class="ai-input" min="0" max="100000" step="1" placeholder="输入每日调用次数（0 表示禁用）">
          <div class="ai-preset-row">
            <button type="button" class="ai-preset-btn" data-ai-modal-preset="0">0 次（禁用）</button>
            <button type="button" class="ai-preset-btn" data-ai-modal-preset="10">10 次</button>
            <button type="button" class="ai-preset-btn" data-ai-modal-preset="20">20 次</button>
            <button type="button" class="ai-preset-btn" data-ai-modal-preset="50">50 次</button>
            <button type="button" class="ai-preset-btn" data-ai-modal-preset="100">100 次</button>
          </div>
        </div>
        <label class="ai-check-row" for="ai-modal-reset-today">
          <input type="checkbox" id="ai-modal-reset-today">
          <span>同时清零今日已用次数</span>
        </label>
        <div class="ai-field-group">
          <label class="ai-field-label" for="ai-modal-note">管理员备注（可选）</label>
          <input type="text" id="ai-modal-note" class="ai-input" maxlength="200" placeholder="管理员备注（可选）">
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
      <h2 id="member-detail-title">会员详情</h2>
      <div id="member-detail-sub" class="ai-modal-sub"></div>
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
      <div id="passkey-detail-sub" class="ai-modal-sub"></div>
    </div>
    <div class="ad-modal-body" id="passkey-detail-body"></div>
    <div class="ad-modal-foot">
      <button type="button" id="passkey-detail-close" class="ad-modal-btn">关闭</button>
    </div>
  </dialog>

  <!-- 通行密钥操作确认弹窗 -->
  <dialog id="passkey-action-dialog" class="ad-modal" aria-labelledby="passkey-action-title">
    <div class="ad-modal-head">
      <h2 id="passkey-action-title">确认操作</h2>
      <div id="passkey-action-desc" class="ai-modal-sub"></div>
    </div>
    <form id="passkey-action-form">
      <div class="ad-modal-body">
        <div class="ai-field-group">
          <label class="ai-field-label" for="passkey-action-reason">操作原因（3 至 240 字）</label>
          <textarea id="passkey-action-reason" name="reason" minlength="3" maxlength="240" required placeholder="请记录此次管理操作的原因"></textarea>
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
      <h2 id="member-plan-dialog-title">调整会员套餐</h2>
      <div id="member-plan-dialog-sub" class="ai-modal-sub"></div>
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
          <div class="ai-preset-row">
            <button type="button" class="ai-preset-btn is-active" data-member-duration="30d">1 个月 (30天)</button>
            <button type="button" class="ai-preset-btn" data-member-duration="150d">1 学期 (150天)</button>
            <button type="button" class="ai-preset-btn" data-member-duration="365d">1 年 (365天)</button>
            <button type="button" class="ai-preset-btn" data-member-duration="permanent">永久有效</button>
            <button type="button" class="ai-preset-btn" data-member-duration="custom_date">自定义日期</button>
          </div>
        </div>
        <div class="ai-field-group" id="member-custom-date-wrap" hidden>
          <label class="ai-field-label" for="member-custom-date-input">到期日期（北京时间当日 23:59）</label>
          <input type="date" id="member-custom-date-input" class="ai-input">
        </div>
        <div class="ai-field-group">
          <label class="ai-field-label" for="member-note-input">管理员备注（可选）</label>
          <input type="text" id="member-note-input" class="ai-input" maxlength="200" placeholder="例如：内测赠送 / 手动续费">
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
  // 1. Add shared UID formatter, clipboard copy & exportStatusLabel helpers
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
      function exportStatusLabel(status) {
        if (status === 'completed') return '已完成';
        if (status === 'processing' || status === 'pending') return '处理中';
        if (status === 'failed') return '失败';
        return status || '—';
      }
      function userTierBadgeHtml(tier) {
        if (tier === 'pro') return '<span class="ad-tag ad-tier-pro">Pro</span>';
        if (tier === 'plus') return '<span class="ad-tag ad-tier-plus">Plus</span>';
        return '';
      }`,
    'shared UID and format helpers'
  );

  // 2. Replace #panel-overview with unified Cost & Resource Dashboard (preserving ticket KPI IDs)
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
          <h1>运营仪表盘</h1>
          <button type="button" id="cost-dash-refresh" class="ad-btn ad-btn-sm">刷新数据</button>
        </header>
        <p id="cost-dash-status" class="cost-dash-status" aria-live="polite"></p>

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
          <span id="overview-account-line">有效账号 0 · 付费会员 0 · 暂停中 0</span>
          <div class="ad-home-bar-actions">
            <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" data-kpi-jump="ai">AI 管理 ›</button>
            <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" data-kpi-jump="members">会员管理 ›</button>
            <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" data-kpi-jump="users">账号管理 ›</button>
          </div>
        </div>

        <div id="cost-dashboard-body"></div>
      </section>`,
    'overview cost dashboard panel'
  );

  // 3. Declutter exports status label while keeping full timestamps
  html = replaceOnce(
    html,
    `\${esc(item.createdAtFormatted)} · \${esc(item.taskStatus)}`,
    `\${esc(item.createdAtFormatted)} · \${esc(exportStatusLabel(item.taskStatus))}`,
    'exports status label'
  );

  // 4. User detail view (clean UID badge, tier sub-line, restore device/browser/IP/full timestamps)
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

  // 5b. Update users search placeholder to show UID support
  html = replaceOnce(
    html,
    'id="users-search-input" class="ad-search" placeholder="搜索邮箱"',
    'id="users-search-input" class="ad-search" placeholder="搜索邮箱 / UID"',
    'users search placeholder'
  );

  // 6. Search by UID and simplify outer users list row to ONLY email + status + chevron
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
    `              <span class="ad-row-sub"><span>\${esc(user.provider || '邮箱注册')}</span><span>\${esc(user.lastSignInFormatted || '尚未登录')}</span></span>
            </span>
            <span class="ad-row-right">\${statusHtml}<span class="ad-chevron" aria-hidden="true">›</span></span>\`;`,
    `            </span>
            <span class="ad-row-right">\${statusHtml}<span class="ad-chevron" aria-hidden="true">›</span></span>\`;`,
    'users list row simplification'
  );

  // 7. Inbox loading state when deferred
  html = replaceOnce(
    html,
    `        if (!list.length) { container.innerHTML = '<div class="ad-empty">暂无来信</div>'; return; }`,
    `        if (!list.length) {
          container.innerHTML = dashData.inboxDeferred
            ? '<div class="ad-empty" role="status">正在读取邮件…</div>'
            : '<div class="ad-empty">暂无来信</div>';
          return;
        }`,
    'inbox deferred loading state'
  );

  // 8. Fast dashboard load + async background inbox-list fetch + home cost dashboard load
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
        try {
          const r = await fetch('/api/admin?action=inbox-list&page=' + page, { credentials: 'include' });
          if (!r.ok || seq !== inboxLoadSeq || page !== dashboardPage) return;
          const payload = await r.json().catch(() => null);
          if (!payload || !Array.isArray(payload.inbox)) return;
          dashData.inbox = payload.inbox;
          dashData.inboxDeferred = false;
          if (payload.hasMore) dashData.hasMore = true;
          document.getElementById('kpi-inbox-unreplied').textContent = String(mailThreads(payload.inbox).filter(m => !m.replied).length);
          renderInbox();
          rebuildPager();
        } catch {
          if (seq === inboxLoadSeq && dashData.inboxDeferred) {
            dashData.inboxDeferred = false;
            renderInbox();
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

        document.getElementById('kpi-appeals-pending').textContent = String(appeals.filter(a => a.handledStatus === 'unprocessed').length);
        document.getElementById('kpi-exports-pending').textContent = String(exportsList.filter(e => e.handledStatus === 'unprocessed').length);
        document.getElementById('kpi-inbox-unreplied').textContent = dashData.inboxDeferred ? '…' : String(mailThreads(dashData.inbox || []).filter(m => !m.replied).length);
        document.getElementById('overview-account-line').textContent = \`本页账号 \${users.length} · 付费会员 \${paidCount} · 暂停中 \${users.filter(u => u.suspended).length}\`;

        renderAppeals();
        renderExports();
        renderUsers();
        renderInbox();
        if (stopSketch) { stopSketch(); stopSketch = null; }
        authSection.hidden = true; dashSection.hidden = false;
        if (syncRoute) await applyDashRouteFromPath();
        rebuildPager();
        if (dashData.inboxDeferred) loadInboxDeferred(page);
        if (!document.getElementById('panel-overview')?.hidden) window.GPAwayAdminDashboardLoad?.();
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

  // 2. Replace sidebar navigation with logically grouped order including 通行密钥 & 会员管理中心
  html = replaceOnce(html, OLD_NAV_BLOCK, NEW_NAV_BLOCK, 'sidebar nav group');

  // 3. Inject 通行密钥 panel before 协议设置
  html = replaceOnce(html, '      <section id="panel-legal" data-dash-panel="legal" hidden>', `${PASSKEYS_PANEL_MARKUP}      <section id="panel-legal" data-dash-panel="legal" hidden>`, 'panel-passkeys marker');

  // 4. Inject 会员管理中心 and GPAway AI 管理 panels before 邮件收件箱
  const inboxMarker = '      <!-- 面板 4：邮件收件箱 -->';
  html = replaceOnce(html, inboxMarker, `${MEMBERS_PANEL_MARKUP}${PANEL_MARKUP}${inboxMarker}`, 'panel-inbox marker');

  // 5. Quick quota, member detail, passkey dialogs & membership plan modals before 网站自有深色确认弹窗
  const dialogMarker = '  <!-- 网站自有深色确认弹窗 -->';
  html = replaceOnce(html, dialogMarker, `${MODAL_MARKUP}${dialogMarker}`, 'confirm dialog marker');

  // 6. switchDashTab hook, global export, and stylesheet toggle
  const switchAnchor = `          if (tab === 'inbox') { selectedEmailId = null; inboxDetailView.hidden = true; inboxListView.hidden = false; }
          syncPath(tab === 'overview' ? '/overview' : '/' + tab, push);
        }
        updatePager();
        if (tab === 'legal') window.GPAwayAdminLegalLoad?.();
        if (tab === 'authenticators') window.GPAwayAdminAuthenticatorsLoad?.();
        window.scrollTo({ top: 0, behavior: 'instant' });
      }`;
  const switchReplacement = `          if (tab === 'inbox') { selectedEmailId = null; inboxDetailView.hidden = true; inboxListView.hidden = false; }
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

  // 8. Apply UID formatting, cost dashboard overview, simplified user rows, restored logs, and fast background inbox loading
  html = patchAdminDashboard(html);

  fs.writeFileSync(file, html);
}

injectAdminAi();
