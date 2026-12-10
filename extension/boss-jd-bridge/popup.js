// popup 主动提取：不依赖 content script 注入，点击按钮即向当前标签页注入只读提取函数。
(function () {
  'use strict';

  var TOOLBOX_URL = 'http://localhost:5173/';

  function encode(text) {
    var value = String(text || '');
    if (!value) return '';
    var bytes = new TextEncoder().encode(value);
    var binary = '';
    for (var i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function setStatus(message) {
    var el = document.getElementById('status');
    if (el) el.textContent = message;
  }

  document.getElementById('send').addEventListener('click', function () {
    setStatus('正在读取岗位描述…');
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      var tab = tabs && tabs[0];
      if (!tab || !tab.id) {
        setStatus('未找到当前标签页');
        return;
      }
      if (!/zhipin\.com/.test(tab.url || '')) {
        setStatus('请先打开 BOSS 直聘的岗位页面');
        return;
      }

      // 先注入提取函数，再在页面上下文执行，拿到可见文本。
      chrome.scripting.executeScript(
        {
          target: { tabId: tab.id },
          files: ['extract-inpage.js'],
        },
        function () {
          if (chrome.runtime.lastError) {
            setStatus('无法读取页面：' + chrome.runtime.lastError.message);
            return;
          }
          chrome.scripting.executeScript(
            {
              target: { tabId: tab.id },
              func: function () {
                return window.__bossJdExtract(document);
              },
            },
            function (results) {
              if (chrome.runtime.lastError) {
                setStatus('提取失败：' + chrome.runtime.lastError.message);
                return;
              }
              var info = results && results[0] && results[0].result;
              if (!info || !info.jd) {
                setStatus('未找到岗位描述，请打开具体岗位详情页后重试');
                return;
              }
              var params = new URLSearchParams();
              params.set('jd', encode(info.jd));
              if (info.company) params.set('company', encode(info.company));
              if (info.position) params.set('position', encode(info.position));
              chrome.tabs.create({ url: TOOLBOX_URL + '#' + params.toString() });
              setStatus('已发送，工具箱已在新标签页打开');
            }
          );
        }
      );
    });
  });
})();
