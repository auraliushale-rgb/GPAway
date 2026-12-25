import React, { useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { Glass, Button, Progress, SegmentedControl, TabBar } from 'glisse';

// 将原按钮图标转换为组件。
function readIcon(button) {
  const svg = button.querySelector('svg');
  return svg && <svg aria-hidden="true" viewBox={svg.getAttribute('viewBox')}
    fill="none" stroke="currentColor" strokeWidth="1.6">
    {[...svg.children].map((shape, index) => shape.localName === 'circle'
      ? <circle key={index} cx={shape.getAttribute('cx')} cy={shape.getAttribute('cy')} r={shape.getAttribute('r')} />
      : <path key={index} d={shape.getAttribute('d')} />)}
  </svg>;
}

// 保持增强控件与原按钮同步。
function SyncedControl({ target, buttons, Component, items, selection, label }) {
  // 获取选中值。
  const activeValue = () => buttons.find(button =>
    button.getAttribute(selection) === (selection === 'aria-current' ? 'page' : 'true')
  )?.dataset.glisseValue ?? items[0].value;
  const [value, setValue] = useState(activeValue);

  useLayoutEffect(() => {
    const observer = new MutationObserver(() => setValue(activeValue()));
    buttons.forEach(button => observer.observe(button, { attributes: true, attributeFilter: [selection] }));
    target.removeAttribute('role');
    target.removeAttribute('aria-label');
    target.dataset.glisseEnhanced = '';
    return () => observer.disconnect();
  }, []);

  return <Component {...(Component === SegmentedControl && { size: "lg" })} aria-label={label} items={items} value={value} onValueChange={next => {
    buttons.find(button => button.dataset.glisseValue === next)?.click();
    setValue(activeValue());
  }} />;
}

// 增强指定控件。
function enhance(selector, attribute, selection, label, Component = SegmentedControl) {
  const target = document.querySelector(selector);
  if (!target) return;
  const buttons = [...target.querySelectorAll(`button[data-${attribute}]`)];
  if (!buttons.length) return;
  const items = buttons.map(button => {
    const value = button.getAttribute(`data-${attribute}`);
    button.dataset.glisseValue = value;
    return {
      value,
      label: button.textContent.trim(),
      ...(Component === TabBar && { icon: readIcon(button) })
    };
  });
  const host = document.createElement('div');
  host.className = 'gpaway-glisse-host';
  target.append(host);
  createRoot(host).render(<SyncedControl target={target} buttons={buttons}
    Component={Component} items={items} selection={selection} label={label} />);
}

enhance('#auth-tabs', 'auth-mode', 'aria-selected', '账号操作');
enhance('#m-system-seg', 'm-sys', 'aria-selected', '课程体系');
enhance('.m-subpills', 'm-view', 'aria-selected', '美方课程分类');
enhance('.registration-source', 'registration-source', 'aria-pressed', '选课来源');
enhance('#mobile-dock', 'm-tab', 'aria-current', '底部导航', TabBar);


const overview = document.getElementById('overview');
const progressRoots = new Map();

// 增强进度条。
function enhanceProgress() {
  for (const [progress, root] of progressRoots) {
    if (!progress.isConnected) {
      root.unmount();
      progressRoots.delete(progress);
    }
  }
  for (const progress of overview.querySelectorAll('progress:not([hidden])')) {
    const host = document.createElement('div');
    host.className = 'gpaway-glisse-progress';
    progress.after(host);
    const root = createRoot(host);
    progressRoots.set(progress, root);
    root.render(<Progress aria-label={progress.getAttribute('aria-label')} max={progress.max} value={progress.value} />);
    progress.hidden = true;
  }
}

new MutationObserver(enhanceProgress).observe(overview, { childList: true });
enhanceProgress();

const toast = document.getElementById('toast');
const toastRoot = createRoot(toast);
// 渲染全局提示。
window.__gpawayRenderToast = (message, undo) => {
  // 确保撤销操作只执行一次。
  const undoOnce = () => {
    const action = undo;
    undo = undefined;
    action?.();
  };
  flushSync(() => toastRoot.render(message ? (
    <Glass className="gpaway-toast" variant="regular">
      <span>{message}</span>
      {undo && <Button size="sm" onClick={undoOnce}>撤销</Button>}
    </Glass>
  ) : null));
};
