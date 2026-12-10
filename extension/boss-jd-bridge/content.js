// 在 BOSS 岗位页注入浮动按钮；提取逻辑复用 extract-inpage.js 的 window.__bossJdExtract。
// 主路径是 popup 主动执行；此按钮为便利补充，注入失败不影响 popup 使用。
(function () {
  'use strict';

  var TOOLBOX_URL = 'http://localhost:5173/';
  var BUTTON_ID = 'boss-jd-bridge-btn';

  function encode(text) {
    var value = String(text || '');
    if (!value) return '';
    var bytes = new TextEncoder().encode(value);
    var binary = '';
    for (var i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function inject() {
    if (document.getElementById(BUTTON_ID)) return;
    var btn = document.createElement('button');
    btn.id = BUTTON_ID;
    btn.type = 'button';
    btn.textContent = '送到简历工具箱';
    Object.assign(btn.style, {
      position: 'fixed',
      right: '20px',
      bottom: '24px',
      zIndex: '2147483647',
      padding: '10px 16px',
      border: '0',
      borderRadius: '8px',
      background: '#2563eb',
      color: '#ffffff',
      fontSize: '14px',
      fontFamily: 'system-ui, sans-serif',
      cursor: 'pointer',
      boxShadow: '0 4px 12px rgba(0,0,0,.2)',
    });

    btn.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      var extract = window.__bossJdExtract;
      var info = typeof extract === 'function' ? extract(document) : null;
      if (!info || !info.jd) {
        btn.textContent = '未找到岗位描述';
        setTimeout(function () { btn.textContent = '送到简历工具箱'; }, 1800);
        return;
      }
      var params = new URLSearchParams();
      params.set('jd', encode(info.jd));
      if (info.company) params.set('company', encode(info.company));
      if (info.position) params.set('position', encode(info.position));
      window.open(TOOLBOX_URL + '#' + params.toString(), '_blank', 'noopener,noreferrer');
      btn.textContent = '已发送';
      setTimeout(function () { btn.textContent = '送到简历工具箱'; }, 1800);
    });

    (document.body || document.documentElement).appendChild(btn);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inject);
  } else {
    inject();
  }
})();
