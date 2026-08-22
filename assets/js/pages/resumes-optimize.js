(function () {
  function qsa(sel, root) { return Array.from((root || document).querySelectorAll(sel)); }

  function buildOptimization(resume, job, report) {
    const fields = resume.fields || {};
    const target = job ? job.title : '目标岗位';
    const sections = [];
    sections.push({ title: '总体策略', text: '围绕「' + target + '」重排简历优先级：把与岗位最相关的实习/项目放在前面，所有经历统一使用“动作 + 对象 + 量化结果”句式。' + (report ? '可重点落实 AI 匹配报告中分数低于 60 的建议。' : '建议先生成 AI 匹配报告再优化，命中率更高。') });
    const edu = fields.education || [];
    if (edu.length) sections.push({ title: '教育经历', text: '将「' + (edu[0].school || '学校') + ' · ' + (edu[0].major || '专业') + '」保留在首屏，补充 GPA/排名等客观指标，弱化与岗位无关的课程。' });
    const exp = fields.internship || [];
    if (exp.length) sections.push({ title: '实习经历', text: '「' + (exp[0].company || '公司') + ' · ' + (exp[0].title || '职位') + '」建议改为：主导/参与（对象），通过（方法）实现（量化结果），例如“负责活动运营，覆盖 3 万+ 用户，留存提升 8%”。' });
    const proj = fields.project || [];
    if (proj.length) sections.push({ title: '项目经历', text: '「' + (proj[0].name || '项目') + '」补充项目背景、你的职责边界和最终数据，避免只写过程不写结果。' });
    sections.push({ title: '自我评价', text: '一句话点明岗位方向 + 2-3 个与 ' + target + ' 相关的能力标签，并给出可验证的成果证据。' });
    sections.push({ title: '关键词检查', text: '对照 JD 补充 ' + (job && job.tags && job.tags.length ? job.tags.join('、') : '岗位相关）') + ' 等关键词，避免简历在系统筛选中被漏掉。' });
    return sections;
  }

  function init() {
    const main = document.querySelector('main');
    if (!main) return;
    const grid = main.querySelector('section.grid.gap-4');
    if (!grid) return;
    const left = grid.children[0];
    const right = grid.children[1];
    const leftBody = left.querySelector('.p-5.pt-0');
    const rightBody = right.querySelector('.p-5.pt-0') || right;
    const resumes = Store.state.resumes;
    const jobs = Store.state.jobs;
    const reports = Store.state.reports;
    const opts = Store.state.optimizations;

    leftBody.innerHTML =
      '<div class="space-y-4"><label class="grid gap-1.5"><span class="text-sm font-medium text-muted-foreground">简历版本</span><select class="ob-o-resume h-10 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15">' + (resumes.map(r => '<option value="' + r.id + '">' + UI.esc(r.name) + '</option>').join('') || '<option value="">暂无简历版本</option>') + '</select></label>' +
      '<label class="grid gap-1.5"><span class="text-sm font-medium text-muted-foreground">目标岗位</span><select class="ob-o-job h-10 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15">' + (jobs.map(j => '<option value="' + j.id + '">' + UI.esc(j.company) + ' · ' + UI.esc(j.title) + '</option>').join('') || '<option value="">暂无岗位</option>') + '</select></label>' +
      '<label class="grid gap-1.5"><span class="text-sm font-medium text-muted-foreground">AI 匹配报告参考</span><select class="ob-o-report h-10 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"><option value="">不引用匹配报告</option>' + reports.map(r => '<option value="' + r.id + '">' + UI.esc((Store.state.jobs.find(j => j.id === r.jobId) || { title: '自定义' }).company || '') + ' · ' + r.score + ' 分</option>').join('') + '</select></label>' +
      '<button type="button" class="ob-o-run inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary text-sm font-medium text-white shadow-[0_10px_22px_rgba(37,99,235,0.22)] hover:bg-blue-700">' + UI.icon('wandSparkles', 'h-4 w-4') + '生成优化报告</button></div>';

    const queryJob = new URLSearchParams(location.search).get('job');
    const jobSel = leftBody.querySelector('.ob-o-job');
    if (queryJob && jobSel) jobSel.value = queryJob;
    const queryReport = new URLSearchParams(location.search).get('report');
    const reportSel = leftBody.querySelector('.ob-o-report');
    if (queryReport && reportSel) reportSel.value = queryReport;
    const resumeSel = leftBody.querySelector('.ob-o-resume');
    if (resumes.length) resumeSel.value = reports.find(r => r.id === queryReport)?.resumeId || resumes[0].id;

    leftBody.querySelector('.ob-o-run').addEventListener('click', () => {
      const resume = Store.state.resumes.find(r => r.id === resumeSel.value);
      const job = Store.state.jobs.find(j => j.id === jobSel.value);
      if (!resume) { UI.toast('请先选择简历版本', 'error'); return; }
      if (!job) { UI.toast('请选择目标岗位', 'error'); return; }
      const report = Store.state.reports.find(r => r.id === reportSel.value) || null;
      const result = {
        id: Store.uid('opt'),
        resumeId: resume.id,
        jobId: job.id,
        reportId: report ? report.id : '',
        sections: buildOptimization(resume, job, report),
        createdAt: new Date().toISOString()
      };
      Store.update(s => s.optimizations.unshift(result));
      UI.toast('优化报告已生成', 'success');
      renderRight(rightBody, [result, ...opts]);
    });

    renderRight(rightBody, opts);
  }

  function renderRight(rightBody, list) {
    const items = [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    rightBody.innerHTML = items.length ? '<div class="mb-4 flex items-center justify-between"><h2 class="text-xl font-semibold text-slate-950 sm:text-2xl">优化结果</h2><span class="rounded-md bg-blue-50 px-2.5 py-1 text-xs font-medium text-primary">共 ' + items.length + ' 份</span></div><div class="space-y-4">' + items.map(o => {
      const resume = Store.state.resumes.find(r => r.id === o.resumeId);
      const job = Store.state.jobs.find(j => j.id === o.jobId);
      return '<div class="rounded-lg border border-blue-100 bg-white p-4 shadow-sm"><div class="flex items-start justify-between gap-3"><div class="min-w-0"><h3 class="font-semibold">' + UI.esc(job ? job.company + ' · ' + job.title : '目标岗位') + '</h3><p class="mt-1 text-xs text-muted-foreground">' + UI.esc(resume ? resume.name : '') + ' · ' + UI.esc(Store.formatDate(o.createdAt)) + '</p></div><span class="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700">' + UI.icon('checkCircle', 'h-3.5 w-3.5') + '已生成</span></div><div class="mt-4 space-y-3">' + o.sections.map(s => '<div class="rounded-lg border border-slate-100 bg-slate-50/60 p-3"><p class="text-sm font-semibold text-slate-800">' + UI.esc(s.title) + '</p><p class="mt-1.5 text-sm leading-6 text-slate-600">' + UI.esc(s.text) + '</p></div>').join('') + '</div></div>';
    }).join('') + '</div>' : '<div class="rounded-lg border border-dashed bg-white/70 p-10 text-center"><h2 class="text-xl font-semibold text-slate-950 sm:text-2xl">还没有优化结果</h2><p class="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">选择左侧的简历版本、目标岗位和可选参考报告，生成岗位化改写方案。</p></div>';
  }

  window.Page = { init };
})();
