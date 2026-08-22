(function () {
  // Inline AI matching - no API needed
  var TECH_KEYWORDS = {
    frontend: ['React','Vue','Angular','JavaScript','TypeScript','HTML','CSS','Node.js','Webpack','Vite','Next.js','Nuxt','前端','H5','小程序'],
    backend: ['Java','Spring','Spring Boot','Go','Python','Django','Flask','C++','Rust','Node.js','MySQL','Redis','MongoDB','PostgreSQL','Kafka','RabbitMQ','微服务','后端','分布式','高并发'],
    algorithm: ['算法','机器学习','深度学习','NLP','CV','推荐系统','PyTorch','TensorFlow','Transformer','LLM','大模型','RAG','Agent','RL','AIGC','数据挖掘'],
    product: ['产品经理','需求分析','PRD','Axure','Figma','用户研究','竞品分析','数据分析','SQL','AB测试','增长','商业化','策略','用户体验','UX'],
    operations: ['运营','用户运营','内容运营','活动运营','社群','私域','新媒体','公众号','抖音','小红书','数据分析','增长','转化','留存','DAU'],
    data: ['数据','数据分析','SQL','Python','Tableau','PowerBI','Spark','Hadoop','Flink','ETL','数据仓库','数据挖掘','BI','指标体系','AB测试'],
    design: ['UI','UX','Figma','Sketch','PS','AI','设计','视觉','交互','体验','C4D','Blender','动效'],
    marketing: ['市场营销','品牌','公关','广告','新媒体','内容营销','SEO','SEM','增长','渠道','投放','短视频','直播'],
    hardware: ['嵌入式','芯片','FPGA','PCB','射频','天线','硬件','电路','Verilog','SoC','IC','半导体','电子'],
  };

  function init() {
    var main = document.querySelector('main');
    if (!main) return;

    var sections = Array.from(main.querySelectorAll('section'));
    sections.forEach(function(s) { s.style.display = 'none'; });

    var box = document.createElement('div');
    box.className = 'ob-aimatch rounded-lg border border-blue-100 bg-white/92 p-6 shadow-soft';
    main.appendChild(box);
    render(box);
  }

  function render(box) {
    var resumes = Store.state.resumes || [];
    var jobs = Store.state.jobs || [];

    box.innerHTML =
      '<h2 class="text-lg font-semibold text-slate-900 mb-2">AI 匹配分析</h2>' +
      '<p class="text-sm text-muted-foreground mb-4">本地离线匹配引擎 — 基于关键词和技能标签计算匹配度，无需联网</p>' +
      '<div class="grid gap-4 lg:grid-cols-2 mb-4">' +
        '<div>' +
          '<label class="text-xs font-medium text-slate-700 mb-1 block">选择简历</label>' +
          '<select class="ob-resume-select w-full h-10 rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus:border-primary">' +
            '<option value="">请选择简历</option>' +
            resumes.map(function(r) { return '<option value="' + r.id + '">' + UI.esc(r.name) + '</option>'; }).join('') +
          '</select>' +
          '<div class="ob-resume-preview mt-2 text-xs text-muted-foreground"></div>' +
        '</div>' +
        '<div>' +
          '<label class="text-xs font-medium text-slate-700 mb-1 block">选择岗位（从我的投递）</label>' +
          '<select class="ob-job-select w-full h-10 rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus:border-primary">' +
            '<option value="">请选择岗位</option>' +
            jobs.map(function(j) { return '<option value="' + j.id + '">' + UI.esc(j.company + ' - ' + j.title) + '</option>'; }).join('') +
          '</select>' +
        '</div>' +
      '</div>' +
      // Manual input
      '<div class="mb-4">' +
        '<details class="text-xs"><summary class="cursor-pointer text-muted-foreground hover:text-primary">或手动输入简历文本 + 岗位描述</summary>' +
        '<div class="grid gap-3 lg:grid-cols-2 mt-3">' +
          '<textarea class="ob-resume-text w-full h-32 rounded-lg border border-blue-100 bg-white p-3 text-sm outline-none focus:border-primary" placeholder="粘贴简历文本..."></textarea>' +
          '<textarea class="ob-job-text w-full h-32 rounded-lg border border-blue-100 bg-white p-3 text-sm outline-none focus:border-primary" placeholder="粘贴岗位描述/要求..."></textarea>' +
        '</div></details>' +
      '</div>' +
      '<button class="ob-analyze inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-primary-foreground shadow-sm hover:bg-blue-700 transition-colors">' + UI.icon('sparkles', 'h-4 w-4') + '开始匹配分析</button>' +
      '<div class="ob-result mt-4"></div>';

    bindEvents(box);
  }

  function bindEvents(box) {
    // Show resume preview on select
    var resumeSelect = box.querySelector('.ob-resume-select');
    resumeSelect.addEventListener('change', function() {
      var r = (Store.state.resumes || []).find(function(x) { return x.id === resumeSelect.value; });
      var preview = box.querySelector('.ob-resume-preview');
      if (r && preview) {
        preview.textContent = '方向: ' + ((r.directions || []).join(', ') || r.target || '未设置') + 
          ' | 文件: ' + (r.fileName || '无');
      }
    });

    // Analyze button
    box.querySelector('.ob-analyze').addEventListener('click', function() {
      var resumeText = box.querySelector('.ob-resume-text').value.trim();
      var jobText = box.querySelector('.ob-job-text').value.trim();

      // If manual text not provided, try from selections
      if (!resumeText && !jobText) {
        var resumeId = resumeSelect.value;
        var jobId = box.querySelector('.ob-job-select').value;
        if (!resumeId || !jobId) {
          UI.toast('请选择简历和岗位，或手动输入文本', 'error');
          return;
        }
        var resume = (Store.state.resumes || []).find(function(r) { return r.id === resumeId; });
        var job = (Store.state.jobs || []).find(function(j) { return j.id === jobId; });
        if (!resume || !job) return;
        resumeText = (resume.directions || []).join(' ') + ' ' + (resume.name || '');
        jobText = (job.title || '') + ' ' + (job.company || '') + ' ' + (job.notes || '');
      }

      if (!resumeText || !jobText) {
        UI.toast('请填写简历和岗位信息', 'error');
        return;
      }

      var result = analyze(resumeText, jobText);
      showResult(box, result);
    });
  }

  function analyze(resumeText, jobText) {
    // 1. Extract all keywords
    var resumeLower = resumeText.toLowerCase();
    var jobLower = jobText.toLowerCase();

    // 2. Find matching and missing keywords by category
    var categories = {};
    for (var cat in TECH_KEYWORDS) {
      var kws = TECH_KEYWORDS[cat];
      var matched = [];
      var missing = [];
      var relevance = 0;
      kws.forEach(function(kw) {
        if (jobLower.indexOf(kw.toLowerCase()) >= 0) {
          relevance++;
          if (resumeLower.indexOf(kw.toLowerCase()) >= 0) {
            matched.push(kw);
          } else {
            missing.push(kw);
          }
        }
      });
      if (matched.length > 0 || missing.length > 0) {
        categories[cat] = { matched: matched, missing: missing, relevance: relevance };
      }
    }

    // 3. Calculate overall score
    var totalMatched = 0;
    var totalMissing = 0;
    for (var c in categories) {
      totalMatched += categories[c].matched.length;
      totalMissing += categories[c].missing.length;
    }
    var total = totalMatched + totalMissing;
    var score = total > 0 ? Math.round((totalMatched / total) * 100) : 0;

    // 4. Word overlap score
    var resumeWords = new Set(resumeLower.split(/[\s,，、]+/).filter(function(w) { return w.length > 1; }));
    var jobWords = new Set(jobLower.split(/[\s,，、]+/).filter(function(w) { return w.length > 1; }));
    var overlap = 0;
    jobWords.forEach(function(w) { if (resumeWords.has(w)) overlap++; });
    var wordScore = jobWords.size > 0 ? Math.round((overlap / jobWords.size) * 100) : 0;

    // 5. Combined score
    var combinedScore = Math.round(score * 0.7 + wordScore * 0.3);

    return {
      score: combinedScore,
      keywordScore: score,
      wordScore: wordScore,
      totalMatched: totalMatched,
      totalMissing: totalMissing,
      categories: categories,
    };
  }

  function showResult(box, result) {
    var el = box.querySelector('.ob-result');
    var scoreColor = result.score >= 80 ? 'text-emerald-600' : result.score >= 60 ? 'text-amber-600' : 'text-rose-600';
    var scoreBg = result.score >= 80 ? 'bg-emerald-50 border-emerald-200' : result.score >= 60 ? 'bg-amber-50 border-amber-200' : 'bg-rose-50 border-rose-200';
    
    var html = '<div class="rounded-lg border p-5 ' + scoreBg + '">' +
      '<div class="flex items-center gap-4 mb-4">' +
        '<div class="text-center">' +
          '<div class="text-4xl font-bold ' + scoreColor + '">' + result.score + '%</div>' +
          '<div class="text-xs text-muted-foreground mt-1">综合匹配度</div>' +
        '</div>' +
        '<div class="flex-1 text-xs text-muted-foreground">' +
          '<div>关键词匹配: ' + result.keywordScore + '% (' + result.totalMatched + '/' + (result.totalMatched + result.totalMissing) + ')</div>' +
          '<div>词汇重叠度: ' + result.wordScore + '%</div>' +
          '<div class="mt-1">' + getAdvice(result.score) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="grid gap-3 md:grid-cols-2">';

    for (var cat in result.categories) {
      var c = result.categories[cat];
      if (c.matched.length === 0 && c.missing.length === 0) continue;
      html += '<div class="rounded-lg border border-blue-100 bg-white p-3">' +
        '<div class="text-xs font-semibold text-slate-700 mb-2">' + catLabel(cat) + ' (' + c.matched.length + '/' + (c.matched.length + c.missing.length) + ')</div>' +
        '<div class="flex flex-wrap gap-1">' +
          c.matched.map(function(k) { return '<span class="rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700" title="已匹配">' + k + '</span>'; }).join('') +
          c.missing.map(function(k) { return '<span class="rounded bg-rose-50 px-1.5 py-0.5 text-[11px] font-medium text-rose-600" title="建议补充">' + k + '</span>'; }).join('') +
        '</div></div>';
    }

    html += '</div></div>';
    el.innerHTML = html;
  }

  function catLabel(cat) {
    var labels = {
      frontend: '前端', backend: '后端', algorithm: '算法/AI', product: '产品',
      operations: '运营', data: '数据', design: '设计', marketing: '市场营销', hardware: '硬件'
    };
    return labels[cat] || cat;
  }

  function getAdvice(score) {
    if (score >= 85) return '匹配度很高，建议立即投递并针对性准备面试';
    if (score >= 70) return '匹配度良好，补充缺失关键词可提升竞争力';
    if (score >= 50) return '部分匹配，建议根据缺失关键词优化简历';
    return '匹配度偏低，建议调整投递方向或大幅改写简历';
  }

  window.Page = { init: init };
})();
