(function () {
  const KEY = 'Offercome_clone_state_v1';
  let saveTimer = null;

  const STAGES = [
    { id: 'todo', label: '待投递', badge: 'border-slate-200 bg-slate-50 text-slate-700', column: 'border-slate-200 bg-slate-50/80', select: 'border-slate-200 bg-slate-50 text-slate-700' },
    { id: 'applied', label: '已投递', badge: 'border-cyan-200 bg-cyan-50 text-cyan-700', column: 'border-cyan-200 bg-cyan-50/75', select: 'border-cyan-200 bg-cyan-50 text-cyan-700' },
    { id: 'written', label: '笔试', badge: 'border-blue-200 bg-blue-50 text-blue-700', column: 'border-blue-200 bg-blue-50/75', select: 'border-blue-200 bg-blue-50 text-blue-700' },
    { id: 'first', label: '一面', badge: 'border-violet-200 bg-violet-50 text-violet-700', column: 'border-violet-200 bg-violet-50/75', select: 'border-violet-200 bg-violet-50 text-violet-700' },
    { id: 'second', label: '二面', badge: 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700', column: 'border-fuchsia-200 bg-fuchsia-50/75', select: 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700' },
    { id: 'third', label: '三面', badge: 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700', column: 'border-fuchsia-200 bg-fuchsia-50/75', select: 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700' },
    { id: 'hr', label: 'HR 面', badge: 'border-amber-200 bg-amber-50 text-amber-800', column: 'border-amber-200 bg-amber-50/75', select: 'border-amber-200 bg-amber-50 text-amber-800' },
    { id: 'offer', label: 'Offer', badge: 'border-emerald-200 bg-emerald-50 text-emerald-700', column: 'border-emerald-200 bg-emerald-50/75', select: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
    { id: 'rejected', label: '已拒绝', badge: 'border-rose-200 bg-rose-50 text-rose-700', column: 'border-rose-200 bg-rose-50/75', select: 'border-rose-200 bg-rose-50 text-rose-700' }
  ];

  const STAGE_LABEL = Object.fromEntries(STAGES.map(s => [s.id, s.label]));
  const EVENT_STAGES = ['written', 'first', 'second', 'third', 'hr'];

  function iso(offsetDays, hour) {
    const d = new Date();
    d.setDate(d.getDate() + (offsetDays || 0));
    if (hour !== undefined) d.setHours(hour, 0, 0, 0);
    return d.toISOString();
  }

  function daysAgo(n) {
    return iso(-n);
  }

  function uid(prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function seed() {
    const resumes = [
      { id: 'res-1', name: '产品方向-通用版', fileName: '梁雨-产品经理.pdf', target: '产品 / 运营', createdAt: daysAgo(18), updatedAt: daysAgo(2), fields: { name: '梁雨', phone: '138****6688', email: 'liangyu@example.com', city: '南京', targetCity: '上海 / 深圳', targetJob: '产品经理', education: [{ school: '东南大学', major: '软件工程', degree: '本科', period: '2022-09 至 2026-06', desc: 'GPA 3.7/4.0，校优秀学生干部，专业排名前 12%' }], internship: [{ company: '某互联网公司', title: '产品运营实习生', period: '2025-06 至 2025-09', desc: '负责用户增长活动，覆盖 3 万+ 用户，留存提升 8%' }], project: [{ name: '校园二手交易小程序', role: '产品负责人', period: '2025-03 至 2025-06', desc: '完成需求分析、原型设计并推动上线，累计注册 2000+ 用户' }], skills: ['Axure', 'SQL', 'Excel', '数据分析'] } },
      { id: 'res-2', name: '技术方向-后端', fileName: '梁雨-后端开发.pdf', target: '后端开发', createdAt: daysAgo(12), updatedAt: daysAgo(5), fields: { name: '梁雨', phone: '138****6688', email: 'liangyu@example.com', city: '南京', targetCity: '北京 / 杭州', targetJob: '后端开发工程师', education: [{ school: '东南大学', major: '软件工程', degree: '本科', period: '2022-09 至 2026-06', desc: '主修数据结构、操作系统、计算机网络，GPA 3.7' }], internship: [{ company: '某科技公司', title: '后端开发实习生', period: '2025-07 至 2025-10', desc: '参与订单服务开发，使用 Go 重构核心接口，QPS 提升 30%' }], project: [{ name: '在线判题系统', role: '核心开发', period: '2025-01 至 2025-04', desc: '实现用户、题目、提交与判题模块，支持并发评测' }], skills: ['Go', 'Java', 'MySQL', 'Redis', 'Linux'] } },
      { id: 'res-3', name: '运营方向-通用版', fileName: '梁雨-运营岗.pdf', target: '运营', createdAt: daysAgo(8), updatedAt: daysAgo(1), fields: { name: '梁雨', phone: '138****6688', email: 'liangyu@example.com', city: '南京', targetCity: '杭州 / 广州', targetJob: '用户运营', education: [{ school: '东南大学', major: '软件工程', degree: '本科', period: '2022-09 至 2026-06', desc: 'GPA 3.7，参与校学生会新媒体中心运营' }], internship: [{ company: '某教育公司', title: '用户运营实习生', period: '2025-05 至 2025-08', desc: '负责社群运营与内容触达，拉新 4000+，周留存提升 5%' }], project: [{ name: '校园公众号', role: '主编', period: '2024-09 至 2025-06', desc: '撰写 60+ 篇推文，平均阅读量 3000+' }], skills: ['内容策划', '社群运营', 'Excel', 'Photoshop'] } }
    ];

    const jobs = [
      { id: 'job-1', company: '字节跳动', title: '产品经理实习生（商业化）', city: '北京', type: '实习', status: 'todo', deadline: iso(2), link: 'https://jobs.bytedance.com/', jd: '负责商业化产品需求分析、竞品调研与数据复盘；要求每周至少 4 天，实习 3 个月以上。', notes: '内推人：学长 Alice；关注 AI 提醒', tags: ['大厂', '产品', '商业化'], resumeId: 'res-1', pinned: true, createdAt: daysAgo(6), updatedAt: daysAgo(1) },
      { id: 'job-2', company: '腾讯', title: '产品策划（校招）', city: '深圳', type: '校招', status: 'todo', deadline: iso(5), link: 'https://join.qq.com/', jd: '负责用户需求洞察、产品方案设计；有互联网产品实习经验优先。', notes: '笔试预计 8 月中旬', tags: ['大厂', '产品', '秋招'], resumeId: 'res-1', pinned: false, createdAt: daysAgo(7), updatedAt: daysAgo(2) },
      { id: 'job-3', company: '阿里巴巴', title: '用户运营（秋招）', city: '杭州', type: '校招', status: 'todo', deadline: iso(3), link: 'https://talent.alibaba.com/', jd: '负责用户分层、活动策划与数据复盘；要求具备数据分析能力。', notes: '', tags: ['大厂', '运营', '秋招'], resumeId: 'res-3', pinned: true, createdAt: daysAgo(9), updatedAt: daysAgo(1) },
      { id: 'job-4', company: '美团', title: '商业分析师', city: '北京', type: '校招', status: 'applied', appliedAt: daysAgo(1), link: 'https://zhaopin.meituan.com/', jd: '负责经营数据指标体系建设与专题分析，熟练使用 SQL。', notes: '已完成网申', tags: ['大厂', '数据', '秋招'], resumeId: 'res-1', pinned: false, createdAt: daysAgo(10), updatedAt: daysAgo(1) },
      { id: 'job-5', company: '京东', title: '数据产品经理', city: '北京', type: '校招', status: 'applied', appliedAt: daysAgo(3), link: 'https://campus.jd.com/', jd: '负责数据产品规划、指标体系设计与落地。', notes: '', tags: ['大厂', '数据', '产品'], resumeId: 'res-1', pinned: false, createdAt: daysAgo(11), updatedAt: daysAgo(3) },
      { id: 'job-6', company: '华为', title: '软件开发工程师', city: '南京', type: '校招', status: 'written', inviteStatus: 'scheduled', eventAt: iso(1, 19), link: 'https://career.huawei.com/', jd: '负责云服务后端研发，熟悉 Java/Go、数据库。', notes: '笔试时间 8 月 5 日 19:00', tags: ['大厂', '技术', '秋招'], resumeId: 'res-2', pinned: true, createdAt: daysAgo(12), updatedAt: daysAgo(1) },
      { id: 'job-7', company: '网易', title: '游戏策划', city: '广州', type: '校招', status: 'first', inviteStatus: 'scheduled', eventAt: iso(2, 15), link: 'https://game.campus.163.com/', jd: '负责玩法设计与数值平衡，热爱游戏，逻辑清晰。', notes: '一面 45 分钟', tags: ['游戏', '策划'], resumeId: 'res-3', pinned: false, createdAt: daysAgo(13), updatedAt: daysAgo(1) },
      { id: 'job-8', company: '百度', title: '测试开发工程师', city: '北京', type: '校招', status: 'first', inviteStatus: 'scheduled', eventAt: iso(0, 20), link: 'https://talent.baidu.com/', jd: '负责自动化测试平台建设，熟悉 Python/Java 与测试理论。', notes: '今晚 20:00 一面', tags: ['大厂', '技术'], resumeId: 'res-2', pinned: false, createdAt: daysAgo(14), updatedAt: daysAgo(0) },
      { id: 'job-9', company: '滴滴', title: '产品运营', city: '杭州', type: '校招', status: 'second', inviteStatus: 'scheduled', eventAt: iso(4, 10), link: 'https://campus.didichuxing.com/', jd: '负责司机侧运营活动设计与数据分析。', notes: '', tags: ['运营', '秋招'], resumeId: 'res-3', pinned: false, createdAt: daysAgo(15), updatedAt: daysAgo(1) },
      { id: 'job-10', company: '小红书', title: '内容运营', city: '上海', type: '校招', status: 'hr', inviteStatus: 'pending', link: 'https://job.xiaohongshu.com/', jd: '负责内容生态建设与创作者运营。', notes: '等待 HR 确认时间', tags: ['内容', '运营'], resumeId: 'res-3', pinned: false, createdAt: daysAgo(16), updatedAt: daysAgo(2) },
      { id: 'job-11', company: '米哈游', title: '客户端开发工程师', city: '上海', type: '校招', status: 'offer', resultAt: daysAgo(1), link: 'https://campus.mihoyo.com/', jd: '负责游戏客户端功能开发，熟悉 C++/Unity。', notes: '已收到意向书', tags: ['游戏', '技术'], resumeId: 'res-2', pinned: true, createdAt: daysAgo(20), updatedAt: daysAgo(1) },
      { id: 'job-12', company: '中国银行', title: '信息科技岗', city: '南京', type: '校招', status: 'todo', deadline: iso(9), link: 'https://www.boc.cn/', jd: '负责分行信息科技系统建设与维护。', notes: '央国企，编制稳定', tags: ['央国企', '银行'], resumeId: 'res-2', pinned: false, createdAt: daysAgo(4), updatedAt: daysAgo(4) },
      { id: 'job-13', company: '国家电网', title: '信息通信类', city: '南京', type: '校招', status: 'applied', appliedAt: daysAgo(2), link: 'https://zhaopin.sgcc.com.cn/', jd: '负责电力信息通信系统运维与网络安全。', notes: '', tags: ['央国企'], resumeId: 'res-2', pinned: false, createdAt: daysAgo(6), updatedAt: daysAgo(2) },
      { id: 'job-14', company: '拼多多', title: '商家运营', city: '上海', type: '校招', status: 'rejected', resultAt: daysAgo(7), link: 'https://campus.pinduoduo.com/', jd: '负责商家分层运营与活动招商。', notes: '简历挂，复盘后改进', tags: ['运营', '电商'], resumeId: 'res-3', pinned: false, createdAt: daysAgo(24), updatedAt: daysAgo(7) }
    ];

    const reports = [
      { id: 'rep-1', jobId: 'job-3', resumeId: 'res-3', score: 82, createdAt: daysAgo(1), report: { summary: '整体匹配度较高，用户运营经历与岗位职责重合度好。', strengths: ['有用户分层与活动策划经历', '数据复盘意识强', '社群运营经验直接相关'], gaps: ['缺少平台级用户增长案例', '简历缺少量化结果前缀'], suggestions: ['将“拉新 4000+”提前到每段经历首句', '补充用户画像分析工具，如 SQL 漏斗', '针对秋招岗位补充“A/B 测试”关键词'] } },
      { id: 'rep-2', jobId: 'job-6', resumeId: 'res-2', score: 68, createdAt: daysAgo(2), report: { summary: '技术基础匹配，但项目描述偏课程作业，需要强化工程能力表达。', strengths: ['后端实习经历直接相关', '掌握 Go/Java 主流技术栈'], gaps: ['项目缺少并发、性能数据', '未体现线上问题排查经验'], suggestions: ['补充接口 QPS、响应时间等指标', '增加线上故障排查案例', '突出“代码评审/单元测试”工程习惯'] } }
    ];

    const summaries = [
      { id: 'sum-1', jobId: 'job-4', interviewStage: 'applied', title: '网申记录', content: '已完成美团商业分析师网申，简历使用产品方向通用版。官网状态显示“简历评估中”。', createdAt: daysAgo(1), updatedAt: daysAgo(1) },
      { id: 'sum-2', jobId: 'job-6', interviewStage: 'written', title: '笔试准备清单', content: '华为笔试 8 月 5 日 19:00。重点复习：数据结构、数据库索引、Linux 常用命令。', createdAt: daysAgo(1), updatedAt: daysAgo(0) },
      { id: 'sum-3', jobId: 'job-7', interviewStage: 'first', title: '一面复盘', content: '一面整体顺畅，被追问了游戏数值设计思路。下次准备一个完整的玩法拆解案例。', createdAt: daysAgo(1), updatedAt: daysAgo(1) },
      { id: 'sum-4', jobId: 'job-11', interviewStage: 'offer', title: 'Offer 沟通记录', content: '米哈游客户端意向书已收到，薪资待 HR 电话确认，预计 8 月中旬给最终结果。', createdAt: daysAgo(1), updatedAt: daysAgo(1) }
    ];

    const companies = [
      { id: 'c1', company: '中国航天科技集团', title: '航天系统工程师', city: '北京', type: '校招', industry: '央国企', deadline: iso(8), tags: ['央国企', '研究所'], link: 'https://www.spacechina.com/', note: '要求重点院校，政治面貌优先' },
      { id: 'c2', company: '中国电子科技集团', title: '软件研发工程师', city: '成都', type: '校招', industry: '央国企', deadline: iso(6), tags: ['央国企', '研究所'], link: 'https://www.cetc.com.cn/', note: '多地研究所均有岗位' },
      { id: 'c3', company: '中国银行', title: '信息科技岗', city: '南京', type: '校招', industry: '银行', deadline: iso(9), tags: ['央国企', '银行'], link: 'https://www.boc.cn/', note: '笔试预计 9 月' },
      { id: 'c4', company: '中国工商银行', title: '科技菁英岗', city: '杭州', type: '校招', industry: '银行', deadline: iso(11), tags: ['央国企', '银行'], link: 'https://www.icbc.com.cn/', note: '' },
      { id: 'c5', company: '华为', title: 'AI 工程师', city: '南京', type: '校招', industry: '大厂', deadline: iso(2), tags: ['大厂', '技术', 'AI'], link: 'https://career.huawei.com/', note: '近 7 天截止' },
      { id: 'c6', company: '字节跳动', title: '后端开发工程师', city: '北京', type: '校招', industry: '大厂', deadline: iso(4), tags: ['大厂', '技术'], link: 'https://jobs.bytedance.com/', note: '' },
      { id: 'c7', company: '腾讯', title: 'AI 产品经理', city: '深圳', type: '校招', industry: '大厂', deadline: iso(5), tags: ['大厂', '产品', 'AI'], link: 'https://join.qq.com/', note: '' },
      { id: 'c8', company: '阿里巴巴', title: '算法工程师', city: '杭州', type: '校招', industry: '大厂', deadline: iso(3), tags: ['大厂', '技术'], link: 'https://talent.alibaba.com/', note: '' },
      { id: 'c9', company: '美团', title: '产品经理', city: '北京', type: '校招', industry: '大厂', deadline: iso(7), tags: ['大厂', '产品'], link: 'https://zhaopin.meituan.com/', note: '' },
      { id: 'c10', company: '京东', title: '供应链管理', city: '北京', type: '校招', industry: '大厂', deadline: iso(6), tags: ['大厂', '供应链'], link: 'https://campus.jd.com/', note: '' },
      { id: 'c11', company: '网易', title: '游戏引擎开发', city: '广州', type: '校招', industry: '大厂', deadline: iso(8), tags: ['大厂', '游戏'], link: 'https://game.campus.163.com/', note: '' },
      { id: 'c12', company: '小红书', title: '推荐算法工程师', city: '上海', type: '校招', industry: '大厂', deadline: iso(5), tags: ['大厂', '算法'], link: 'https://job.xiaohongshu.com/', note: '' },
      { id: 'c13', company: '拼多多', title: '数据挖掘工程师', city: '上海', type: '校招', industry: '大厂', deadline: iso(4), tags: ['大厂', '数据'], link: 'https://campus.pinduoduo.com/', note: '' },
      { id: 'c14', company: '滴滴', title: '网约车策略运营', city: '杭州', type: '校招', industry: '大厂', deadline: iso(6), tags: ['大厂', '运营'], link: 'https://campus.didichuxing.com/', note: '' },
      { id: 'c15', company: '米哈游', title: '战斗策划', city: '上海', type: '校招', industry: '游戏', deadline: iso(7), tags: ['游戏'], link: 'https://campus.mihoyo.com/', note: '' },
      { id: 'c16', company: '莉莉丝', title: '游戏运营', city: '上海', type: '校招', industry: '游戏', deadline: iso(10), tags: ['游戏', '运营'], link: 'https://www.lilith.com/', note: '' },
      { id: 'c17', company: '特斯拉', title: '软件测试工程师', city: '上海', type: '校招', industry: '外企', deadline: iso(12), tags: ['外企'], link: 'https://www.tesla.cn/careers', note: '英文面试' },
      { id: 'c18', company: '宝洁', title: '供应链管理培训生', city: '广州', type: '校招', industry: '外企', deadline: iso(13), tags: ['外企', '快消'], link: 'https://www.pgcareers.com/', note: '' },
      { id: 'c19', company: '微软', title: 'Software Engineer', city: '苏州', type: '校招', industry: '外企', deadline: iso(9), tags: ['外企', '技术'], link: 'https://careers.microsoft.com/', note: '英文简历' },
      { id: 'c20', company: '比亚迪', title: '汽车电子研发', city: '深圳', type: '校招', industry: '制造', deadline: iso(5), tags: ['制造业'], link: 'https://www.byd.com/', note: '' },
      { id: 'c21', company: '宁德时代', title: '电芯工艺工程师', city: '宁德', type: '校招', industry: '制造', deadline: iso(8), tags: ['制造业', '新能源'], link: 'https://www.catl.com/', note: '' },
      { id: 'c22', company: '中金公司', title: '投行项目助理', city: '北京', type: '校招', industry: '金融', deadline: iso(4), tags: ['金融'], link: 'https://www.cicc.com/', note: '免笔试' },
      { id: 'c23', company: '招商银行', title: '金融科技岗', city: '深圳', type: '校招', industry: '银行', deadline: iso(7), tags: ['银行'], link: 'https://www.cmbchina.com/', note: '' },
      { id: 'c24', company: '中国科学院软件研究所', title: '助理研究员', city: '北京', type: '校招', industry: '研究所', deadline: iso(15), tags: ['研究所', '央国企'], link: 'http://www.is.cas.cn/', note: '需硕士以上' }
    ];

    return {
      version: 1,
      authed: true,
      user: {
        name: '梁雨',
        phone: '138****6688',
        email: 'liangyu@example.com',
        school: '东南大学',
        major: '软件工程',
        plan: '普通用户',
        points: 120,
        createdAt: daysAgo(30)
      },
      stageLabels: { ...STAGE_LABEL },
      jobs,
      resumes,
      reports,
      summaries,
      companies,
      optimizations: [],
      infoVersions: [
        { id: 'info-1', name: '秋招通用版', updatedAt: daysAgo(2), fields: { name: '梁雨', gender: '女', phone: '138****6688', email: 'liangyu@example.com', city: '南京', targetCity: '上海 / 深圳', targetJob: '产品经理', summary: '具备产品与运营实习经历，擅长用户洞察与数据复盘。' } }
      ],
      bills: [
        { id: 'bill-1', type: '积分兑换', title: '普通用户（体验）', amount: 0, createdAt: daysAgo(30) }
      ],
      settings: {
        boardView: 'kanban',
        sort: { key: 'status', direction: 'asc' }
      }
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.version === 1) {
          if (!parsed.companies) parsed.companies = seed().companies;
          return migrateState(parsed);
        }
      }
    } catch (e) {
      console.warn('store load failed', e);
    }
    const state = seed();
    save(state);
    return state;
  }

  function migrateState(state) {
    (state.jobs || []).forEach(function(job) {
      if (!job || typeof job !== 'object') return;
      if (!job.timeline || typeof job.timeline !== 'object') job.timeline = {};
      if (job.appliedAt && !job.timeline.applied) job.timeline.applied = job.appliedAt;
      if (job.eventAt && EVENT_STAGES.indexOf(job.status) >= 0 && !job.timeline[job.status]) job.timeline[job.status] = job.eventAt;
      if (job.resultAt && (job.status === 'offer' || job.status === 'rejected') && !job.timeline[job.status]) job.timeline[job.status] = job.resultAt;
    });
    return state;
  }

  function getStageTime(job, stageId) {
    if (!job) return '';
    if (!job.timeline || typeof job.timeline !== 'object') job.timeline = {};
    if (job.timeline[stageId]) return job.timeline[stageId];
    if (stageId === 'applied') return job.appliedAt || '';
    if (EVENT_STAGES.indexOf(stageId) >= 0) return job.status === stageId ? (job.eventAt || '') : '';
    if (stageId === 'offer' || stageId === 'rejected') return job.status === stageId ? (job.resultAt || '') : '';
    return '';
  }

  function setStageTime(job, stageId, at) {
    if (!job) return;
    if (!job.timeline || typeof job.timeline !== 'object') job.timeline = {};
    job.timeline[stageId] = at || '';
    if (stageId === 'applied') job.appliedAt = at || '';
    if (EVENT_STAGES.indexOf(stageId) >= 0 && job.status === stageId) job.eventAt = at || '';
    if ((stageId === 'offer' || stageId === 'rejected') && job.status === stageId) job.resultAt = at || '';
  }

  function touchStageTime(job, stageId) {
    if (!getStageTime(job, stageId)) setStageTime(job, stageId, new Date().toISOString());
  }

  function save(state) {
    try {
      const copy = { ...(state || window.__ob_state) };
      delete copy.companies;
      localStorage.setItem(KEY, JSON.stringify(copy));
    } catch (e) {
      console.warn('store save failed', e);
    }
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (window.Store && window.Store.pushState) window.Store.pushState();
    }, 400);
  }

  const Store = {
    STAGES,
    EVENT_STAGES,
    KEY,
    state: null,
    init() {
      if (!this.state) this.state = load();
      return this.state;
    },
    async bootstrap() {
      try {
        const res = await fetch('/api/state', { cache: 'no-store' });
        if (!res.ok) return;
        const remote = await res.json();
        if (remote && remote.initialized && Array.isArray(remote.jobs)) {
          if (!remote.companies) remote.companies = seed().companies;
          this.state = migrateState(remote);
          save(remote);
        } else {
          await this.pushState();
        }
      } catch (e) {
        console.warn('server state unavailable, using local copy', e);
      }
    },
    pushState() {
      const copy = { ...this.state };
      delete copy.companies;
      return fetch('/api/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(copy)
      }).catch(() => {});
    },
    save() {
      save(this.state);
    },
    update(fn) {
      fn(this.state);
      this.save();
      return this.state;
    },
    uid,
    iso,
    daysAgo,
    getStage(id) {
      return STAGES.find(s => s.id === id) || STAGES[0];
    },
    getStageLabel(id) {
      return this.state.stageLabels[id] || STAGES.find(s => s.id === id).label;
    },
    getStageTime,
    setStageTime,
    touchStageTime,
    stageOrder() {
      return STAGES.map(s => s.id);
    },
    getJobs() {
      return [...this.state.jobs].sort((a, b) => Number(b.pinned) - Number(a.pinned));
    },
    getResume(id) {
      return this.state.resumes.find(r => r.id === id);
    },
    getReportForJob(jobId) {
      return [...this.state.reports]
        .filter(r => r.jobId === jobId)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0] || null;
    },
    getSummariesForJob(jobId) {
      return this.state.summaries.filter(s => s.jobId === jobId);
    },
    formatDate(input) {
      if (!input) return '';
      const d = new Date(input);
      if (isNaN(d.getTime())) return input;
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    },
    formatTime(input) {
      if (!input) return '';
      const d = new Date(input);
      if (isNaN(d.getTime())) return input;
      const h = String(d.getHours()).padStart(2, '0');
      const m = String(d.getMinutes()).padStart(2, '0');
      return `${this.formatDate(input)} ${h}:${m}`;
    },
    daysUntil(input) {
      if (!input) return null;
      const d = new Date(input);
      if (isNaN(d.getTime())) return null;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      return Math.round((t - today) / 86400000);
    }
  };

  window.Store = Store;
})();
