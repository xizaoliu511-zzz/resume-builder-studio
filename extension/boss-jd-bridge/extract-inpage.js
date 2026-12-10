// 注入到 BOSS 页面执行的只读提取函数（自包含经典脚本，供 content.js 与 popup 复用）。
// 只读取页面可见文本，不访问站内接口、不读取 Cookie 或登录态。
(function () {
  'use strict';

  function clean(text) {
    return String(text || '')
      .replace(/\u00a0/g, ' ')
      .split('\n')
      .map(function (line) { return line.trim(); })
      .filter(Boolean)
      .join('\n')
      .trim();
  }

  function compact(text) {
    return String(text || '').replace(/\s+/g, '');
  }

  function pickText(doc, selectors) {
    for (var i = 0; i < selectors.length; i += 1) {
      try {
        var el = doc.querySelector(selectors[i]);
        if (!el) continue;
        var value = clean(el.innerText || el.textContent || '');
        if (value) return value;
      } catch {
        // 无效选择器跳过
      }
    }
    return '';
  }

  // 行业分类词：密集出现说明这是「公司行业」筛选下拉，不是岗位描述。
  var INDUSTRY_WORDS = [
    '互联网', '电子商务', '计算机软件', '生活服务', '企业服务', '医疗健康', '游戏',
    '社交网络', '人工智能', '云计算', '在线教育', '大数据', '广告营销', '物联网',
    '新零售', '信息安全', '半导体', '通信', '餐饮', '美容', '酒店', '旅游', '批发',
    '零售', '房地产', '建筑', '装修', '教育培训', '咨询', '财务', '人力资源', '法律',
    '制药', '生物', '汽车', '物流', '能源', '环保', '化工', '金融', '银行', '证券',
    '保险', '政府', '非营利', '农/林/牧/渔', '其他行业', '计算机服务', '电子/通信',
  ];

  function isFilterNoise(text) {
    var hits = 0;
    for (var i = 0; i < INDUSTRY_WORDS.length; i += 1) {
      if (text.indexOf(INDUSTRY_WORDS[i]) >= 0) hits += 1;
    }
    if (hits >= 6) return true; // 行业名密集 = 筛选列表
    var slashes = (text.match(/\//g) || []).length;
    if (slashes >= 5 && hits >= 3) return true; // 大量「互联网/AI」式行业路径
    return false;
  }

  // JD 结构化打分：段落标题 + 编号列表是高置信特征。
  function scoreJd(text) {
    if (isFilterNoise(text)) return -1;
    if (/推荐职位|猜你喜欢|热门职位|相关职位/.test(text) && text.length < 200) return -1;

    var score = 0;
    var strong = ['岗位职责', '任职要求', '岗位要求', '职位描述', '工作内容', '任职资格', '职责描述', '岗位描述'];
    for (var i = 0; i < strong.length; i += 1) {
      if (text.indexOf(strong[i]) >= 0) score += 30;
    }
    if (/(^|\n)\s*\d+\s*[.、)）]/.test(text)) score += 20; // 1. 2. 或 1、列表
    if (text.length >= 60 && text.length <= 8000) score += 10;
    if (text.length > 8000) score -= 20;
    if (text.length < 60) score -= 10;

    var filterLabels = ['工作地点', '职位类型', '求职类型', '薪资待遇', '公司规模', '融资阶段'];
    for (var j = 0; j < filterLabels.length; j += 1) {
      if (text.indexOf(filterLabels[j]) >= 0) score -= 15;
    }
    return score;
  }

  // 附属字段覆盖数：衡量一个容器是否包含完整详情面板（薪资/标签/待遇/上班时间等）。
  var JD_FIELDS = [
    '职位描述', '岗位职责', '任职要求', '岗位要求', '待遇', '上班时间',
    '工作时间', '五险一金', '双休', '岗位福利', '职位福利',
  ];

  function fieldCount(text) {
    var n = 0;
    for (var i = 0; i < JD_FIELDS.length; i += 1) {
      if (text.indexOf(JD_FIELDS[i]) >= 0) n += 1;
    }
    if (/\d+\s*[-~至]\s*\d+\s*[kK千]/.test(text)) n += 1; // 5-6K 薪资
    return n;
  }

  function hasAnchor(text) {
    return /岗位职责|任职要求|岗位要求|职位描述|工作内容|任职资格/.test(text);
  }

  // 从 JD 锚点块向上找「完整详情面板」。
  // 关键：候选文本必须完整包含锚点正文（去空白比对），否则不得替换——
  // 真实页面里父容器可能把正文截断，只用开头 12 字比对会让正文丢行。
  function expandPanel(doc, anchor) {
    var anchorText = clean(anchor.innerText || anchor.textContent || '');
    var anchorFields = fieldCount(anchorText);
    var anchorCompact = compact(anchorText);
    var bestText = '';
    var bestFields = anchorFields;
    var el = anchor.parentElement;
    for (var level = 0; el && el !== doc.body && el !== doc.documentElement && level < 8; level += 1) {
      var text = clean(el.innerText || el.textContent || '');
      if (text && text.length <= 8000 && hasAnchor(text) && !isFilterNoise(text)) {
        var fields = fieldCount(text);
        // 必须整段包含锚点正文，且字段更多才替换。
        if (fields > bestFields && anchorCompact && compact(text).indexOf(anchorCompact) >= 0) {
          bestFields = fields;
          bestText = text;
        }
      }
      el = el.parentElement;
    }
    return bestText;
  }

  // 清理悬浮按钮 / 工作地址等 UI 词行，避免混入 JD。
  function stripUiLines(text) {
    var lines = String(text || '').split('\n');
    var out = [];
    var inAddress = false; // 处于「工作地址」区块内：跳过地址值与查看按钮行。
    for (var i = 0; i < lines.length; i += 1) {
      var value = lines[i].trim();
      if (!value) continue;

      // 独立的 UI 按钮行：任何位置都过滤。
      if (/^(收藏|立即沟通|举报|微信扫码分享|分享|投递反馈|续投|关闭)$/.test(value)) { inAddress = false; continue; }
      if (/^(点击查看地图|查看地图|点击查看详情|查看详情|点击查看更多|查看更多|查看更多信息|更多信息)$/.test(value)) { inAddress = false; continue; }
      // 招聘者卡片右侧的 App 引导行（与 JD 同容器时会混入）。
      if (/^(去|打开|下载)(App|APP|app)$/.test(value) || /(与|和)?BOSS随时沟通$/.test(value)) { inAddress = false; continue; }

      // 招聘者身份行与活跃状态行：如「黄先生 V 刚刚活跃」「创发科技 · 人力资源专员」。
      // 仅在短整行上匹配，避免误伤 JD 正文里的长句。
      if (value.length <= 40 && /(刚刚活跃|刚刚在线|最近活跃|刚刚登录|当前在线)$/.test(value)) { inAddress = false; continue; }
      if (value.length <= 40 && !/^\d+\s*[.、)）]/.test(value)
        && /[·•]\s*(人力资源|招聘|人事|HR|hr|创始人|老板|CEO|cto|CTO|主管|经理|专员)/.test(value)) {
        inAddress = false;
        continue;
      }

      // 「工作地址/工作地点」标签：进入地址区块，本行不保留。
      if (/^(工作地址|工作地点)[:：]?$/.test(value)) { inAddress = true; continue; }

      // 地址区块内：遇到 JD 结构或面板字段即退出，其余行（地址值等）跳过。
      if (inAddress) {
        if (/^(岗位职责|任职要求|岗位要求|职位描述|工作内容|任职资格|待遇|岗位福利|职位福利|上班时间|工作时间)[:：]?/.test(value)) {
          inAddress = false;
        } else if (/^\d+\s*[.、)）]/.test(value) || value.length > 40) {
          inAddress = false;
        } else {
          continue;
        }
      }
      out.push(value);
    }
    return out.join('\n');
  }

  // 结构化分段标题：只保留岗位名称/岗位描述/工作内容/岗位职责/任职要求/优先条件。
  var SECTION_TITLES = [
    { key: 'description', label: '岗位描述', words: ['岗位描述', '职位描述', '职位介绍'] },
    { key: 'content', label: '工作内容', words: ['工作内容'] },
    { key: 'duties', label: '岗位职责', words: ['岗位职责', '工作职责', '职责描述'] },
    { key: 'requirements', label: '任职要求', words: ['任职要求', '岗位要求', '任职资格', '职位要求', '应聘要求'] },
    { key: 'preferred', label: '优先条件', words: ['优先条件', '优先考虑', '加分项', '优先资格'] },
  ];

  // 标题可独占一行，也可「标题：正文」同行；返回归属段与同行剩余正文。
  function matchSection(line) {
    for (var i = 0; i < SECTION_TITLES.length; i += 1) {
      for (var j = 0; j < SECTION_TITLES[i].words.length; j += 1) {
        var word = SECTION_TITLES[i].words[j];
        var match = line.match(new RegExp('^' + word + '\\s*[:：]?\\s*([\\s\\S]*)$'));
        if (match) return { sec: SECTION_TITLES[i], rest: match[1].trim() };
      }
    }
    return null;
  }

  function isPreferredLine(line) {
    return /(优先|加分项)/.test(line) && line.length <= 200;
  }

  function isPanelNoise(line) {
    return /^(待遇|福利|薪资|工资|上班时间|工作时间|工作地址|工作地点|岗位福利|职位福利)\s*[:：]?/.test(line)
      || /^[（(][^）)]*(双休|节假日|年假|五险一金|包吃|包住|社保|公积金)[^）)]*[）)]$/.test(line)
      || /^\d+\s*[-~至]\s*\d+\s*[kK千]/.test(line);
  }

  // 结构化 JD：无优先条件时整段省略，输出分段纯文本兼容下游模块。
  function structureJd(rawText, position) {
    var lines = stripUiLines(rawText).split('\n');
    var buckets = { description: [], content: [], duties: [], requirements: [], preferred: [] };
    var current = null;
    var addLine = function (key, text) {
      if (!text) return;
      if (key !== 'preferred' && isPreferredLine(text)) buckets.preferred.push(text);
      else buckets[key].push(text);
    };
    for (var i = 0; i < lines.length; i += 1) {
      var line = lines[i].trim();
      if (!line || isPanelNoise(line)) continue;
      var hit = matchSection(line);
      if (hit) { current = hit.sec.key; addLine(current, hit.rest); continue; }
      if (!current) continue; // 标题出现前的岗位名/薪资/标签等一律丢弃
      addLine(current, line);
    }
    var out = [];
    var name = clean(position);
    if (name) out.push('岗位名称：' + name);
    for (var j = 0; j < SECTION_TITLES.length; j += 1) {
      var item = SECTION_TITLES[j];
      if (!buckets[item.key].length) continue;
      out.push(item.label + '：');
      for (var k = 0; k < buckets[item.key].length; k += 1) out.push(buckets[item.key][k]);
    }
    return out.join('\n');
  }

  // 找 JD 锚点元素：优先标准 class，其次按结构化打分选最像 JD 的块。
  function findAnchor(doc) {
    var selectors = [
      '.job-sec-text', '.job-detail-section', '.job-description',
      '[class*="job-sec-text"]', '[class*="job-detail"] [class*="text"]',
    ];
    for (var i = 0; i < selectors.length; i += 1) {
      try {
        var el = doc.querySelector(selectors[i]);
        if (!el) continue;
        var value = clean(el.innerText || el.textContent || '');
        if (value && value.length <= 12000 && !isFilterNoise(value) && hasAnchor(value)) return el;
      } catch {
        // 无效选择器跳过
      }
    }

    var best = null;
    var bestScore = 0;
    var blocks = doc.querySelectorAll('div, section, article');
    for (var j = 0; j < blocks.length; j += 1) {
      var text = clean(blocks[j].innerText || blocks[j].textContent || '');
      if (text.length < 40 || text.length > 12000) continue;
      var s = scoreJd(text);
      if (s > bestScore || (s === bestScore && s > 0 && text.length < clean(best ? best.innerText || best.textContent || '' : '').length)) {
        bestScore = s;
        best = blocks[j];
      }
    }
    return bestScore >= 30 ? best : null;
  }

  window.__bossJdExtract = function (doc) {
    var position = pickText(doc, ['.job-name', '.job-title h1', 'h1', '[class*="job-name"]']);
    var company = pickText(doc, ['.company-name', '.job-company', '[class*="company-name"]']);

    var jd = '';
    var anchor = findAnchor(doc);
    if (anchor) {
      var anchorText = clean(anchor.innerText || anchor.textContent || '');
      var panelText = expandPanel(doc, anchor);
      jd = panelText && panelText.length > anchorText.length ? panelText : anchorText;
    }
    jd = structureJd(jd, position);

    return {
      jd: jd.slice(0, 12000),
      company: company.slice(0, 80),
      position: position.slice(0, 80),
    };
  };
})();
