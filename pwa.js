/* ==========================================================================
   人生模拟器 · 小学时代  |  PWA：离线缓存 + 安装到桌面
   --------------------------------------------------------------------------
   - 注册 Service Worker（仅 https / localhost；file:// 直接打开时自动跳过）
   - 捕获 beforeinstallprompt，在开始页显示「安装到桌面」按钮
   - iOS Safari 没有 beforeinstallprompt：显示按钮并给出「分享 → 添加到主屏幕」引导
   - 新版本 SW 接管时提示刷新；断网 / 恢复联网时给轻提示
   ========================================================================== */
(function () {
  'use strict';

  const root = document.documentElement;
  const ua = navigator.userAgent || '';
  const isIOS = /iphone|ipad|ipod/i.test(ua)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standaloneQuery = window.matchMedia('(display-mode: standalone)');
  const isStandalone = () => standaloneQuery.matches || navigator.standalone === true;

  const installBtn = document.getElementById('btn-install');
  const installText = installBtn ? installBtn.querySelector('.install-label') : null;

  let deferredPrompt = null;

  function syncStandaloneClass() {
    root.classList.toggle('is-standalone', isStandalone());
  }
  syncStandaloneClass();
  if (standaloneQuery.addEventListener) standaloneQuery.addEventListener('change', syncStandaloneClass);

  function toast(msg) {
    if (typeof window.showToast === 'function') window.showToast(msg);
  }

  /* ---------------- 安装到桌面 ---------------- */
  function showInstall() {
    if (!installBtn || isStandalone()) return;
    installBtn.hidden = false;
  }
  function hideInstall() {
    if (installBtn) installBtn.hidden = true;
  }

  if (installBtn) {
    if (isIOS && !isStandalone()) {
      if (installText) installText.textContent = '添加到主屏幕';
      showInstall();
    }

    window.addEventListener('beforeinstallprompt', (ev) => {
      ev.preventDefault();
      deferredPrompt = ev;
      showInstall();
    });

    window.addEventListener('appinstalled', () => {
      deferredPrompt = null;
      hideInstall();
      toast('🎉 已安装到桌面 · 下次从图标直接进入');
    });

    installBtn.addEventListener('click', async () => {
      if (deferredPrompt) {
        const promptEvent = deferredPrompt;
        deferredPrompt = null;
        hideInstall();
        try {
          promptEvent.prompt();
          const choice = await promptEvent.userChoice;
          if (choice && choice.outcome === 'accepted') toast('正在把游戏装到桌面…');
        } catch (err) { /* 用户取消或浏览器回收了事件，下次访问会再出现 */ }
        return;
      }
      if (isIOS) openIOSGuide();
    });
  }

  function openIOSGuide() {
    if (typeof window.setModal !== 'function') return;
    window.setModal(`<div class="confirm-box install-guide">
      <div class="confirm-emoji">📲</div>
      <h2 id="modal-title">把游戏装到主屏幕</h2>
      <p>在 Safari 里点底部工具栏的
        <span class="guide-share" aria-label="分享按钮"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3"/><path d="M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg></span>
        <b>分享</b>按钮，往下找到 <b>「添加到主屏幕」</b>。</p>
      <p class="guide-sub">之后从桌面图标进入：全屏无地址栏，断网也能接着玩，进度照常自动保存。</p>
      <div class="confirm-actions">
        <button class="btn btn-primary" data-action="close-modal" data-autofocus>知道了</button>
      </div>
    </div>`, { narrow: true });
  }

  /* ---------------- 离线 / 联网提示 ---------------- */
  window.addEventListener('offline', () => toast('📴 离线了 · 游戏照常玩，进度存在本机'));
  window.addEventListener('online', () => toast('🌐 网络恢复了'));

  /* ---------------- Service Worker ---------------- */
  const canUseSW = 'serviceWorker' in navigator
    && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1');

  if (canUseSW) {
    const hadController = !!navigator.serviceWorker.controller;
    let notified = false;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      /* 已有页面被新版本 SW 接管：提示刷新（不自动刷新，避免打断正在进行的回合） */
      if (!hadController || notified) return;
      notified = true;
      toast('✨ 新版本已就绪 · 刷新页面后使用');
    });

    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' })
        .then((reg) => {
          /* 每次打开都顺手检查更新，发现新版本 SW 立即安装 */
          reg.update().catch(() => {});
        })
        .catch((err) => {
          if (window.console) console.warn('[pwa] Service Worker 注册失败：', err);
        });
    });
  }

  /* 调试 / 自动化测试接口 */
  window.__pwa = {
    get installVisible() { return !!(installBtn && !installBtn.hidden); },
    get promptReady() { return !!deferredPrompt; },
    get standalone() { return isStandalone(); },
    get serviceWorkerSupported() { return canUseSW; },
    get ios() { return isIOS; }
  };
})();
