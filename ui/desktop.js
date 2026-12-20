'use strict';

function connectDesktop(items, readPreview, notify) {
  const host = window.chrome?.webview;
  const byId = id => document.getElementById(id);
  const status = byId('desktopState'), primary = byId('apply'), link = byId('shortcut');
  const tray = byId('tray');
  if (!host) {
    status.textContent = '请从点羽应用打开';
    tray.hidden = link.hidden = true;
    return;
  }
  let session, sending = false, ticker, deadline = 0;
  const config = () => {
    const {bg, ...value} = readPreview(); // The scene is preview-only.
    return value;
  };
  function send(command) {
    if (sending) return;
    if (command !== 'tray') {
      sending = true;
      primary.disabled = link.disabled = true;
    }
    const request = {command};
    if (command === 'apply' || command === 'trial') request.config = config();
    host.postMessage(request);
  }
  function refresh() {
    if (!session) return;
    const active = session.config, trial = session.trialMs > 0;
    const preview = config();
    const same = active && Object.keys(preview).every(key => active[key] === preview[key]);
    const name = active && items[active.theme].name;
    const retry = session.recoveryRequired;
    const restore = retry || (same && !trial);
    const keep = trial && same;
    const remaining = Math.max(1, Math.ceil((deadline - performance.now()) / 1000));
    status.dataset.active = String(!!active);
    status.dataset.error = String(!!retry);
    status.textContent = retry ? '指针恢复失败' : trial ? name+' · '+remaining+' 秒后恢复' :
      active ? '桌面 · '+name+' '+active.size+' px' : '仅预览';
    status.title = retry ? '请重试，或在 Windows 鼠标设置中重新应用指针方案' :
      active ? '仅替换普通箭头，退出点羽时恢复' : '选择或保存方案不会更改系统指针';
    primary.dataset.action = restore ? 'restore' : keep ? 'keep' : 'apply';
    primary.querySelector('use').setAttribute('href',restore ? '#ico-reset' : keep ? '#ico-check' : '#ico-monitor');
    primary.querySelector('span').textContent = retry ? '重试恢复' : restore ? '恢复系统指针' :
      keep ? '保留此指针' : active ? '更新到桌面' : '应用到桌面';
    primary.title = restore ? '恢复 Windows 指针方案' :
      trial ? '结束倒计时并使用当前设置，退出点羽时恢复' : '仅替换普通箭头，退出点羽时恢复';
    link.hidden = !!retry;
    link.dataset.action = restore ? 'tray' : active ? 'restore' : 'trial';
    link.textContent = restore ? '收起到托盘' : active ? '立即恢复' : '试用 15 秒';
    link.title = active ? link.textContent : '在桌面上试用，15 秒后自动恢复';
    primary.disabled = link.disabled = sending;
  }
  host.addEventListener('message', event => {
    session = event.data;
    sending = false;
    tray.disabled = false;
    clearInterval(ticker);
    if (session.trialMs > 0) {
      deadline = performance.now() + session.trialMs;
      ticker = setInterval(refresh, 250);
    }
    byId('hotkeyRow').hidden = !session.hotkey && !!session.config;
    byId('hotkeyHint').textContent = byId('hotkeyRow').hidden ?
      '快捷键已被占用，可从托盘菜单恢复。' : '应用后可按 Ctrl + Alt + F9 恢复系统指针。';
    byId('version').textContent = 'v'+session.version;
    refresh();
    if (session.message) notify(session.message);
  });
  for (const button of [primary,link]) button.onclick = () => send(button.dataset.action);
  tray.onclick = () => send('tray');
  send('ready');
  return {refresh};
}
