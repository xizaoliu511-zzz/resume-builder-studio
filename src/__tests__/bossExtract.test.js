import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { extractJobInfo, structureJd } from '../../extension/boss-jd-bridge/extract.js';

// 加载实际注入页面的经典脚本（popup/content 主路径用的是它，不是 extract.js）。
const inpageSrc = readFileSync('extension/boss-jd-bridge/extract-inpage.js', 'utf8');
function loadInpage() {
  window.__bossJdExtract = undefined;
  // eslint-disable-next-line no-new-func
  new Function(inpageSrc)();
  return window.__bossJdExtract;
}

describe('BOSS JD 提取（结构化：只保留岗位名称/描述/内容/职责/要求/优先条件）', () => {
  it('空页面返回空串', () => {
    document.body.innerHTML = '';
    expect(extractJobInfo(document)).toEqual({ jd: '', company: '', position: '' });
  });

  // 标题与正文同行（「岗位职责：负责…」）必须识别，不能丢正文。
  it('纯函数：标题与正文同行时正文归入对应段', () => {
    document.body.innerHTML = `
      <h1 class="job-name">AI Agent 工程师</h1>
      <div class="company-name">某某科技</div>
      <div class="job-sec-text">岗位职责：负责 Agent 产品开发。
任职要求：3 年以上经验，熟悉 React。</div>
    `;
    const info = extractJobInfo(document);
    expect(info.position).toBe('AI Agent 工程师');
    expect(info.company).toBe('某某科技');
    expect(info.jd).toContain('负责 Agent 产品开发');
    expect(info.jd).toContain('熟悉 React');
  });

  it('注入脚本：标题与正文同行时正文归入对应段', () => {
    document.body.innerHTML = `
      <h1 class="job-name">实施工程师</h1>
      <div class="company-name">某某自动化</div>
      <div class="job-sec-text">岗位职责：负责设备安装调试。任职要求：大专学历，2 年以上经验。</div>
    `;
    const extract = loadInpage();
    expect(typeof extract).toBe('function');
    const info = extract(document);
    expect(info.jd).toContain('负责设备安装调试');
    expect(info.jd).toContain('大专学历');
  });

  it('站点改 class 后用文本特征兜底', () => {
    document.body.innerHTML = `
      <div class="unknown-wrapper-x">
        岗位职责：负责产品设计。任职要求：本科及以上学历，3 年以上相关工作经验，熟悉数据分析。
      </div>
    `;
    const info = extractJobInfo(document);
    expect(info.jd).toContain('负责产品设计');
    expect(info.jd).toContain('熟悉数据分析');
  });

  it('注入脚本在列表页右侧详情(无标准 class)用文本兜底', () => {
    document.body.innerHTML = `
      <div class="job-card">职位A</div>
      <div class="detail-panel-x">
        职位描述：负责现场实施。
        任职要求：本科及以上学历，熟悉弱电系统，3 年以上相关工作经验，具备良好的沟通能力。
      </div>
    `;
    const extract = loadInpage();
    const info = extract(document);
    expect(info.jd).toContain('熟悉弱电系统');
  });

  // 回归：行业筛选串不能被误当成 JD。
  const filterNoiseHtml = `
    <div class="filter-bar">
      工作地点 职位类型 求职类型 薪资待遇 工作经验 学历要求 公司行业 公司规模 融资阶段
      互联网/AI互联网电子商务计算机软件生活服务(O2O)企业服务医疗健康游戏社交网络与媒体
      人工智能云计算在线教育计算机服务大数据广告营销物联网新零售信息安全电子/通信/半导体
      半导体/芯片电子/硬件开发通信/网络设备智能硬件/消费电子运营商/增值服务计算机硬件
      餐饮美容美发酒店/民宿休闲/娱乐运动/健身教育培训职业培训金融银行证券基金保险
      房地产/建筑装修装饰房屋建筑工程土木工程物业管理其他行业
    </div>
    <div class="job-name">初级实施运维（双休）</div>
    <div class="company-name">创发科技</div>
    <div class="detail-panel">
      岗位职责：
      1.负责业务系统（Java后端、数据库、中间件等）日常巡检：服务器状态、内存/CPU、磁盘、日志。
      2.应用部署、版本发布、启停服务，配合开发完成测试/生产环境发版，整理发布文档。
      3.处理基础网络问题：网络不通、端口无法访问、服务启动失败、日志报错查看。
      任职要求：
      1.计算机相关专业优先。
      2.熟悉Linux常用命令：文件操作、进程查看、日志查看、网络ping telnet等。
      3.了解数据库基础（Oracle/MySQL优先）：会写数据库的增删改查。
    </div>
  `;

  it('纯函数：行业筛选串不会被误当成 JD', () => {
    document.body.innerHTML = filterNoiseHtml;
    const info = extractJobInfo(document);
    expect(info.jd).toContain('岗位职责');
    expect(info.jd).toContain('任职要求');
    expect(info.jd).not.toContain('半导体/芯片');
    expect(info.jd).not.toContain('线上教育');
    expect(info.jd).toContain('优先条件');
  });

  it('注入脚本：行业筛选串不会被误当成 JD', () => {
    document.body.innerHTML = filterNoiseHtml;
    const extract = loadInpage();
    const info = extract(document);
    expect(info.jd).toContain('岗位职责');
    expect(info.jd).toContain('任职要求');
    expect(info.jd).not.toContain('半导体/芯片');
    expect(info.position).toBe('初级实施运维（双休）');
    expect(info.jd).toContain('计算机相关专业优先');
  });

  // 用户截图场景：完整面板里薪资/标签/待遇/上班时间均为噪音，不得输出。
  const fullPanelHtml = `
    <div class="job-detail-panel">
      <h1 class="job-name">初级实施运维（双休）</h1>
      <div class="salary">5-6K</div>
      <div class="job-tags">实施交付运维 MySQL/Oracle 系统运维 IDC机房运维</div>
      <div class="job-sec-text">
        岗位职责：
        1.负责业务系统的日常巡检：服务器状态、内存/CPU、磁盘、日志、端口、服务进程监控。
        2.应用部署、版本发布、启停服务，配合开发完成测试/生产环境发版，整理发布文档。
        任职要求：
        1.计算机相关专业优先。
        2.熟悉Linux常用命令：文件操作、进程查看、日志查看、网络ping/telnet等。
        3.了解数据库基础：会写数据库的增删改查。
      </div>
      <div class="welfare">待遇：五险一金，双休</div>
      <div class="worktime">上班时间：8:30-17:30，中午2小时休息</div>
    </div>
  `;

  function expectStructuredOnly(jd) {
    expect(jd).toContain('岗位名称：');
    expect(jd).toContain('岗位职责：');
    expect(jd).toContain('任职要求：');
    expect(jd).not.toContain('5-6K');
    expect(jd).not.toContain('MySQL/Oracle');
    expect(jd).not.toContain('五险一金');
    expect(jd).not.toContain('8:30-17:30');
    expect(jd).not.toContain('IDC机房运维');
  }

  it('纯函数：完整面板只输出六类字段，排除薪资/标签/待遇/上班时间', () => {
    document.body.innerHTML = fullPanelHtml;
    const info = extractJobInfo(document);
    expectStructuredOnly(info.jd);
    expect(info.jd).toContain('负责业务系统的日常巡检');
    expect(info.jd).toContain('熟悉Linux常用命令');
    expect(info.jd).toContain('优先条件');
  });

  it('注入脚本：完整面板只输出六类字段，排除薪资/标签/待遇/上班时间', () => {
    document.body.innerHTML = fullPanelHtml;
    const extract = loadInpage();
    const info = extract(document);
    expectStructuredOnly(info.jd);
    expect(info.jd).toContain('负责业务系统的日常巡检');
    expect(info.jd).toContain('计算机相关专业优先');
  });

  // 注意行、工作地址、招聘者卡片均为噪音，不得进入结构化结果。
  const noisyPanelHtml = `
    <div class="job-detail-panel">
      <div class="recruiter-card">
        <div>黄先生 V 刚刚活跃</div>
        <div>创发科技 · 人力资源专员</div>
        <div>去App</div>
        <div>与BOSS随时沟通</div>
      </div>
      <h1 class="job-name">实施工程师</h1>
      <div class="salary">6-8K</div>
      <div class="notice-line">注意:此岗位需要线下面试</div>
      <div class="job-sec-text">岗位职责：
1.负责公司软件项目的现场实施工作，制定项目实施计划，把控进度，确保项目按时验收交付;
2.负责软件系统的安装部署、服务器环境配置、数据库初始化及数据迁移;
任职要求：
1.大专及以上学历，计算机相关专业;
2.熟悉SQL Server、MySQL等数据库，能独立编写增删改查SQL语句、存储过程、函数;
3.了解C#或JAVA开发语言，能阅读后台日志、定位报错信息;</div>
      <div class="address-block">工作地址
长沙芙蓉区湖南省人民医院(天心阁院区)
点击查看地图
点击查看详情
点击查看更多</div>
      <div class="welfare">待遇：五险一金，双休</div>
      <div class="worktime">上班时间：8:30-17:30</div>
    </div>
  `;

  function expectNoNoise(jd) {
    expect(jd).not.toContain('注意');
    expect(jd).not.toContain('线下面试');
    expect(jd).not.toContain('工作地址');
    expect(jd).not.toContain('湖南省人民医院');
    expect(jd).not.toContain('点击查看地图');
    expect(jd).not.toContain('黄先生');
    expect(jd).not.toContain('刚刚活跃');
    expect(jd).not.toContain('人力资源专员');
    expect(jd).not.toContain('与BOSS随时沟通');
    expect(jd).not.toContain('6-8K');
  }

  function expectBody(jd) {
    expect(jd).toContain('负责软件系统的安装部署');
    expect(jd).toContain('熟悉SQL Server、MySQL等数据库');
    expect(jd).toContain('能阅读后台日志');
  }

  it('纯函数：注意行/地址/招聘者卡片/薪资不进入结构化 JD', () => {
    document.body.innerHTML = noisyPanelHtml;
    const info = extractJobInfo(document);
    expectBody(info.jd);
    expectNoNoise(info.jd);
  });

  it('注入脚本：注意行/地址/招聘者卡片/薪资不进入结构化 JD', () => {
    document.body.innerHTML = noisyPanelHtml;
    const extract = loadInpage();
    const info = extract(document);
    expectBody(info.jd);
    expectNoNoise(info.jd);
  });

  // 父容器截断正文时不得用截断版覆盖锚点完整正文。
  it('纯函数：父容器只含开头时不覆盖完整正文', () => {
    document.body.innerHTML = `
      <div class="job-detail-panel">
        <div class="job-sec-text">岗位职责：
1.负责公司软件项目的现场实施工作，制定项目实施计划，把控进度，确保项目按时验收交付;
2.负责软件系统的安装部署、服务器环境配置、数据库初始化及数据迁移;
任职要求：
1.大专及以上学历，计算机相关专业;
2.熟悉SQL Server、MySQL等数据库，能独立编写增删改查SQL语句、存储过程、函数;
3.了解C#或JAVA开发语言，能阅读后台日志、定位报错信息;</div>
        <div class="salary">6-8K</div>
        <div class="welfare">待遇：五险一金</div>
      </div>
    `;
    const info = extractJobInfo(document);
    expectBody(info.jd);
    expect(info.jd).not.toContain('6-8K');
  });

  // 无优先条件时整段省略。
  it('纯函数：无优先条件时不输出该段', () => {
    document.body.innerHTML = `
      <div class="job-detail-panel">
        <h1 class="job-name">软件实施工程师（双休）</h1>
        <div class="salary">5-7K</div>
        <div class="job-tags">长沙 1-3年 大专</div>
        <div class="job-sec-text">岗位职责：
1、负责项目现场从入场-实施-验收的项目整体质量的把控与管理
2、负责项目现场与客户进行正向的沟通与交流
任职要求：
1、学历：大专及以上学历
2、至少1年及以上的实施工程师类经验
（双休、节假日正常休）</div>
      </div>
    `;
    const info = extractJobInfo(document);
    expect(info.jd).toContain('岗位名称：软件实施工程师（双休）');
    expect(info.jd).toContain('负责项目现场与客户进行正向的沟通与交流');
    expect(info.jd).not.toContain('优先条件');
    expect(info.jd).not.toContain('5-7K');
    expect(info.jd).not.toContain('长沙 1-3年 大专');
  });

  it('注入脚本：无优先条件时不输出该段', () => {
    document.body.innerHTML = `
      <div class="job-detail-panel">
        <h1 class="job-name">软件实施工程师（双休）</h1>
        <div class="job-sec-text">岗位职责：
1、负责项目现场从入场-实施-验收的项目整体质量的把控与管理
任职要求：
1、学历：大专及以上学历</div>
      </div>
    `;
    const extract = loadInpage();
    const info = extract(document);
    expect(info.jd).toContain('岗位名称：软件实施工程师（双休）');
    expect(info.jd).not.toContain('优先条件');
  });

  // structureJd 纯函数直接断言六类字段与优先条件归类。
  it('纯函数 structureJd：六类字段齐全，优先条件单独成段', () => {
    const raw = [
      '注意:此岗位需要线下面试',
      '5-8K 北京 3-5年 本科',
      '岗位描述：负责核心系统建设',
      '工作内容：参与需求评审与交付',
      '岗位职责：',
      '1.负责架构设计',
      '任职要求：',
      '1.本科及以上学历',
      '2.计算机相关专业优先',
      '工作地址 朝阳区',
      '点击查看地图',
    ].join('\n');
    const jd = structureJd(raw, '架构师');
    expect(jd).toContain('岗位名称：架构师');
    expect(jd).toContain('岗位描述：');
    expect(jd).toContain('负责核心系统建设');
    expect(jd).toContain('工作内容：');
    expect(jd).toContain('参与需求评审与交付');
    expect(jd).toContain('岗位职责：');
    expect(jd).toContain('负责架构设计');
    expect(jd).toContain('任职要求：');
    expect(jd).toContain('本科及以上学历');
    expect(jd).toContain('优先条件：');
    expect(jd).toContain('计算机相关专业优先');
    expect(jd).not.toContain('5-8K');
    expect(jd).not.toContain('工作地址');
    expect(jd).not.toContain('注意');
  });

  // 反向保护：JD 正文里正常的「人力资源」要求行不得被招聘者身份规则误删。
  it('纯函数：JD 正文含人力资源要求行不被误过滤', () => {
    document.body.innerHTML = `
      <div class="job-detail-panel">
        <div class="job-sec-text">岗位职责：
1、负责招聘渠道维护与候选人筛选。
任职要求：
1、人力资源相关专业优先，3 年以上招聘经验。</div>
      </div>
    `;
    const info = extractJobInfo(document);
    expect(info.jd).toContain('负责招聘渠道维护');
    expect(info.jd).toContain('人力资源相关专业优先');
  });
});
