(function () {
  function card(title) {
    const h = Array.from(document.querySelectorAll('h3')).find(x => x.textContent.trim().startsWith(title));
    return h ? h.closest('.min-w-0.max-w-full.rounded-lg.border, .rounded-lg.border') : null;
  }
  function content(c) {
    return c ? c.querySelector('.p-5.pt-0') || c.querySelector('.p-5') : null;
  }
  function init() {
    const user = Store.state.user;
    const account = card('未绑定手机号');
    if (account) {
      const h3 = account.querySelector('h3');
      if (h3) h3.textContent = user.name + '（' + user.plan + '）';
      const body = account.querySelector('.p-5.pt-0') || account.querySelector('.p-5');
      if (body) body.innerHTML = '<div class="space-y-3 text-sm"><div class="flex items-center justify-between"><span class="text-muted-foreground">手机号</span><span class="font-medium">' + UI.esc(user.phone || '未绑定手机号') + '</span></div><div class="flex items-center justify-between"><span class="text-muted-foreground">邮箱</span><span class="font-medium">' + UI.esc(user.email || '-') + '</span></div><div class="flex items-center justify-between"><span class="text-muted-foreground">学校</span><span class="font-medium">' + UI.esc(user.school || '-') + '</span></div><div class="flex items-center justify-between"><span class="text-muted-foreground">会员</span>' + UI.badge(UI.esc(user.plan), 'border-blue-200 bg-blue-50 text-primary') + '</div><div class="flex items-center justify-between"><span class="text-muted-foreground">本地数据库</span><span class="font-medium text-emerald-600">db.json</span></div><div class="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3"><button type="button" class="ob-export inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#D9E6FF] bg-white text-xs font-medium text-slate-700 transition-colors hover:bg-blue-50 hover:text-primary">' + UI.icon('save', 'h-3.5 w-3.5') + '导出备份</button><button type="button" class="ob-import inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#D9E6FF] bg-white text-xs font-medium text-slate-700 transition-colors hover:bg-blue-50 hover:text-primary">' + UI.icon('upload', 'h-3.5 w-3.5') + '导入备份</button></div></div>';
      const editBtn = Array.from(account.querySelectorAll('button')).find(b => b.textContent.includes('编辑个人信息'));
      const pwdBtn = Array.from(account.querySelectorAll('button')).find(b => b.textContent.includes('修改密码'));
      if (editBtn) editBtn.addEventListener('click', editProfile);
      if (pwdBtn) pwdBtn.addEventListener('click', changePassword);
      const exportBtn = account.querySelector('.ob-export');
      const importBtn = account.querySelector('.ob-import');
      if (exportBtn) exportBtn.addEventListener('click', exportData);
      if (importBtn) importBtn.addEventListener('click', importData);
    }
    renderQuota();
    renderOverview();
    renderBills();
    renderAiHistory();
    renderOptHistory();
    renderSummaries();
  }
  function editProfile() {
    const u = Store.state.user;
    const m = UI.modal({
      title: '编辑个人信息',
      body: '<div class="grid gap-4"><label class="grid gap-1.5"><span class="text-sm font-medium text-muted-foreground">姓名</span><input class="ob-pf name h-10 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm" value="' + UI.esc(u.name || '') + '"></label><div class="grid gap-3 sm:grid-cols-2"><label class="grid gap-1.5"><span class="text-sm font-medium text-muted-foreground">手机号</span><input class="ob-pf phone h-10 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm" value="' + UI.esc(u.phone || '') + '"></label><label class="grid gap-1.5"><span class="text-sm font-medium text-muted-foreground">邮箱</span><input class="ob-pf email h-10 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm" value="' + UI.esc(u.email || '') + '"></label></div><div class="grid gap-3 sm:grid-cols-2"><label class="grid gap-1.5"><span class="text-sm font-medium text-muted-foreground">学校</span><input class="ob-pf school h-10 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm" value="' + UI.esc(u.school || '') + '"></label><label class="grid gap-1.5"><span class="text-sm font-medium text-muted-foreground">专业</span><input class="ob-pf major h-10 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm" value="' + UI.esc(u.major || '') + '"></label></div></div>',
      footer: '<div class="flex justify-end"><button type="button" class="ob-pf-save inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-blue-700">' + UI.icon('save', 'h-4 w-4') + '保存</button></div>',
      size: 'max-w-md'
    });
    m.box.querySelector('.ob-pf-save').addEventListener('click', () => {
      Store.update(s => {
        s.user.name = m.box.querySelector('.ob-pf.name').value.trim() || s.user.name;
        s.user.phone = m.box.querySelector('.ob-pf.phone').value.trim();
        s.user.email = m.box.querySelector('.ob-pf.email').value.trim();
        s.user.school = m.box.querySelector('.ob-pf.school').value.trim();
        s.user.major = m.box.querySelector('.ob-pf.major').value.trim();
      });
      m.close();
      UI.toast('个人信息已保存', 'success');
      setTimeout(() => location.reload(), 400);
    });
  }
  function changePassword() {
    const m = UI.modal({
      title: '修改密码',
      body: '<div class="grid gap-3"><input type="password" class="ob-pw-old h-10 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm" placeholder="当前密码"><input type="password" class="ob-pw-new h-10 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm" placeholder="新密码（至少 6 位）"><input type="password" class="ob-pw-again h-10 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm" placeholder="确认新密码"></div>',
      footer: '<div class="flex justify-end"><button type="button" class="ob-pw-save inline-flex h-9 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-blue-700">确认修改</button></div>',
      size: 'max-w-sm'
    });
    m.box.querySelector('.ob-pw-save').addEventListener('click', () => {
      const old = m.box.querySelector('.ob-pw-old').value;
      const nw = m.box.querySelector('.ob-pw-new').value;
      const again = m.box.querySelector('.ob-pw-again').value;
      if (!old || nw.length < 6) { UI.toast('请填写当前密码且新密码至少 6 位', 'error'); return; }
      if (nw !== again) { UI.toast('两次输入的新密码不一致', 'error'); return; }
      m.close();
      UI.toast('密码已修改（演示环境）', 'success');
    });
  }
  function renderQuota() {
    const c = card('会员功能额度');
    const el = content(c);
    if (!el) return;
    const reports = Store.state.reports.length;
    const opts = Store.state.optimizations.length;
    el.innerHTML = '<div class="grid gap-3">' + quotaRow('AI 匹配', reports, 10) + quotaRow('简历优化', opts, 5) + '</div>';
  }
  function quotaRow(label, used, total) {
    const pct = Math.min(100, Math.round(used / total * 100));
    return '<div class="rounded-lg border border-blue-50 bg-slate-50/70 p-3"><div class="flex items-center justify-between text-sm"><span class="font-medium">' + label + '</span><span class="text-muted-foreground">本周剩余 ' + Math.max(0, total - used) + ' / ' + total + ' 次</span></div><div class="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100"><div class="h-full rounded-full bg-primary" style="width:' + pct + '%"></div></div></div>';
  }
  function renderOverview() {
    const c = card('数据概览');
    const el = content(c);
    if (!el) return;
    const jobs = Store.state.jobs;
    el.innerHTML = '<div class="grid grid-cols-2 gap-3">' + [
      ['总岗位', jobs.length], ['待投递', jobs.filter(j => j.status === 'todo').length],
      ['进行中', jobs.filter(j => !['todo', 'offer', 'rejected'].includes(j.status)).length], ['Offer', jobs.filter(j => j.status === 'offer').length]
    ].map(x => '<div class="rounded-lg border border-blue-50 bg-blue-50/40 p-3 text-center"><p class="text-2xl font-bold text-primary">' + x[1] + '</p><p class="mt-1 text-xs text-muted-foreground">' + x[0] + '</p></div>').join('') + '</div>';
  }
  function renderBills() {
    const c = card('历史账单');
    const el = content(c);
    if (!el) return;
    el.innerHTML = Store.state.bills.length ? '<div class="space-y-2">' + Store.state.bills.map(b => '<div class="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50/60 p-3 text-sm"><div class="min-w-0"><p class="truncate font-medium">' + UI.esc(b.title) + '</p><p class="mt-0.5 text-xs text-muted-foreground">' + UI.esc(Store.formatDate(b.createdAt)) + ' · ' + UI.esc(b.type) + '</p></div><span class="shrink-0 font-semibold text-emerald-600">¥' + b.amount + '</span></div>').join('') + '</div>' : '<div class="rounded-lg border border-dashed bg-slate-50 p-4 text-sm text-muted-foreground">暂无账单。</div>';
  }
  function renderAiHistory() {
    const c = card('AI 匹配历史');
    const el = content(c);
    if (!el) return;
    const list = [...Store.state.reports].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 8);
    el.innerHTML = list.length ? '<div class="space-y-2">' + list.map(r => {
      const job = Store.state.jobs.find(j => j.id === r.jobId);
      return '<a class="flex items-center justify-between gap-3 rounded-lg border border-blue-50 bg-white p-3 text-sm hover:shadow-sm" href="ai-match.html"><div class="min-w-0"><p class="truncate font-medium">' + UI.esc(job ? job.company + ' · ' + job.title : '自定义 JD') + '</p><p class="mt-0.5 text-xs text-muted-foreground">' + UI.esc(Store.formatDate(r.createdAt)) + '</p></div><span class="shrink-0 font-bold text-primary">' + r.score + ' 分</span></a>';
    }).join('') + '</div>' : '<div class="rounded-lg border border-dashed bg-slate-50 p-4 text-sm text-muted-foreground">还没有 AI 匹配记录。</div>';
  }
  function renderOptHistory() {
    const c = card('简历优化历史');
    const el = content(c);
    if (!el) return;
    const list = [...Store.state.optimizations].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 8);
    el.innerHTML = list.length ? '<div class="space-y-2">' + list.map(o => {
      const job = Store.state.jobs.find(j => j.id === o.jobId);
      return '<a class="flex items-center justify-between gap-3 rounded-lg border border-emerald-50 bg-emerald-50/40 p-3 text-sm hover:shadow-sm" href="resumes-optimize.html"><div class="min-w-0"><p class="truncate font-medium">' + UI.esc(job ? job.company + ' · ' + job.title : '目标岗位') + '</p><p class="mt-0.5 text-xs text-muted-foreground">' + UI.esc(Store.formatDate(o.createdAt)) + ' · ' + o.sections.length + ' 条建议</p></div>' + UI.icon('checkCircle', 'h-4 w-4 shrink-0 text-emerald-500') + '</a>';
    }).join('') + '</div>' : '<div class="rounded-lg border border-dashed bg-slate-50 p-4 text-sm text-muted-foreground">还没有简历优化记录。</div>';
  }
  function renderSummaries() {
    const c = card('投递总结');
    if (!c) return;
    const holder = c.querySelector('.p-5.pt-0') || c.querySelector('.p-5');
    if (!holder) return;
    let q = '';
    function draw() {
      const list = Store.state.summaries.filter(s => !q || [s.title, s.content].join(' ').toLowerCase().includes(q)).sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
      holder.innerHTML = '<div class="mb-3"><input class="ob-sum-q h-10 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" placeholder="搜索公司、岗位、阶段、标题或正文" value="' + UI.esc(q) + '"></div>' + (list.length ? '<div class="space-y-3">' + list.map(s => {
        const job = Store.state.jobs.find(j => j.id === s.jobId);
        return '<div class="rounded-lg border border-slate-100 bg-white p-4"><div class="flex flex-wrap items-center justify-between gap-2"><div class="flex flex-wrap items-center gap-2">' + UI.badge(UI.esc(Store.getStageLabel(s.interviewStage))) + '<span class="text-xs text-muted-foreground">' + UI.esc(job ? job.company + ' · ' + job.title : '已删除岗位') + '</span></div><span class="text-xs text-muted-foreground">' + UI.esc(Store.formatDate(s.updatedAt || s.createdAt)) + '</span></div><h4 class="mt-2 font-semibold">' + UI.esc(s.title) + '</h4><p class="mt-1 line-clamp-3 text-sm leading-6 text-slate-600">' + UI.esc(s.content) + '</p></div>';
      }).join('') + '</div>' : '<div class="rounded-lg border border-dashed bg-slate-50 p-4 text-sm text-muted-foreground">还没有投递总结。</div>');
      const qInput = holder.querySelector('.ob-sum-q');
      if (qInput) qInput.addEventListener('input', e => { q = e.target.value.toLowerCase(); draw(); });
    }
    draw();
  }
  function exportData() {
    const copy = { ...Store.state };
    delete copy.companies;
    const blob = new Blob([JSON.stringify(copy, null, 2)], { type: 'application/json;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'Offercome-本地数据-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    UI.toast('本地数据已导出', 'success');
  }

  function importData() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    document.body.appendChild(input);
    input.click();
    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(String(reader.result || '{}'));
          if (!Array.isArray(data.jobs) || !Array.isArray(data.resumes)) throw new Error('文件格式不正确');
          Store.update(s => {
            Object.keys(data).forEach(k => {
              if (k !== 'version' && k !== 'companies') s[k] = data[k];
            });
            s.version = 1;
          });
          UI.toast('导入成功，已写入本地数据库', 'success');
          setTimeout(() => location.reload(), 600);
        } catch (e) {
          UI.toast('导入失败：' + e.message, 'error');
        }
      };
      reader.readAsText(file);
      input.remove();
    });
  }

  window.Page = { init };
})();
