(function () {
  function card(title) {
    const h = Array.from(document.querySelectorAll('h3')).find(x => x.textContent.trim().startsWith(title));
    return h ? h.closest('.min-w-0.max-w-full.rounded-lg.border') : null;
  }

  function content(c) {
    return c ? c.querySelector('.p-5.pt-0') : null;
  }

  function init() {
    const jobs = Store.state.jobs;
    renderWeekly(card('本周投递节奏'));
    renderStages(card('阶段分布'));
    renderPriority(card('近期需要优先处理'), jobs);
    renderEvents(card('近期笔面安排'), jobs);
    renderStale(card('长时间没进展'), jobs);
    renderSuggest(card('下周行动建议'), jobs);
    const stats = document.querySelector('main section[class*="md:grid-cols-3"]');
    if (stats) {
      const nums = stats.querySelectorAll('p.text-3xl');
      if (nums[0]) nums[0].textContent = String(jobs.length);
      if (nums[1]) nums[1].textContent = String(jobs.filter(j => j.status !== 'todo').length);
      if (nums[2]) nums[2].textContent = String(jobs.filter(j => ['first', 'second', 'third', 'hr'].includes(j.status)).length);
    }
  }

  function renderWeekly(c) {
    const el = content(c);
    if (!el) return;
    const now = new Date();
    const start = new Date(now);
    start.setDate(now.getDate() - now.getDay() + 1);
    start.setHours(0, 0, 0, 0);
    const days = [];
    for (let i = 0; i < 7; i++) { const d = new Date(start); d.setDate(start.getDate() + i); days.push({ d, n: 0 }); }
    Store.state.jobs.forEach(j => {
      const ts = j.appliedAt || j.deadline || j.eventAt || j.resultAt;
      if (!ts) return;
      const x = new Date(ts);
      const hit = days.find(k => k.d.getFullYear() === x.getFullYear() && k.d.getMonth() === x.getMonth() && k.d.getDate() === x.getDate());
      if (hit) hit.n++;
    });
    const max = Math.max(1, ...days.map(d => d.n));
    el.innerHTML = '<div class="grid grid-cols-7 gap-2">' + days.map((d, i) => '<div class="flex flex-col items-center gap-1.5"><div class="flex h-24 w-full items-end justify-center rounded-lg bg-slate-50 px-1 pt-2"><div class="w-7 rounded-t bg-gradient-to-t from-blue-600 to-violet-500" style="height:' + Math.round(18 + (d.n / max) * 70) + 'px"></div></div><span class="text-xs text-slate-500">周' + '一二三四五六日'[i] + '</span><span class="text-sm font-bold">' + d.n + '</span></div>').join('') + '</div>';
  }

  function renderStages(c) {
    const el = content(c);
    if (!el) return;
    const jobs = Store.state.jobs;
    const colors = { todo: 'bg-slate-400', applied: 'bg-cyan-500', written: 'bg-blue-500', first: 'bg-violet-500', second: 'bg-fuchsia-500', third: 'bg-fuchsia-500', hr: 'bg-amber-500', offer: 'bg-emerald-500', rejected: 'bg-rose-500' };
    el.innerHTML = '<div class="space-y-3">' + Store.STAGES.map(s => {
      const n = jobs.filter(j => j.status === s.id).length;
      const pct = jobs.length ? Math.round(n / jobs.length * 100) : 0;
      return '<div><div class="mb-1 flex items-center justify-between text-xs"><span class="font-medium text-slate-700">' + UI.esc(Store.getStageLabel(s.id)) + '</span><span class="text-muted-foreground">' + n + ' 个 · ' + pct + '%</span></div><div class="h-2 w-full overflow-hidden rounded-full bg-slate-100"><div class="h-full rounded-full ' + colors[s.id] + '" style="width:' + pct + '%"></div></div></div>';
    }).join('') + '</div>';
  }

  function renderPriority(c, jobs) {
    const el = content(c);
    if (!el) return;
    const list = jobs.map(j => ({ j, t: timeOf(j) })).filter(x => x.t && x.t.days != null && x.t.days <= 7).sort((a, b) => a.t.days - b.t.days).slice(0, 6);
    el.innerHTML = list.length ? '<div class="space-y-2.5">' + list.map(x => '<a class="flex items-center justify-between gap-3 rounded-lg border border-amber-100 bg-amber-50/50 p-3 text-sm hover:shadow-sm" href="jobs.html"><div class="min-w-0"><p class="truncate font-medium">' + UI.esc(x.j.company) + ' · ' + UI.esc(x.j.title) + '</p><p class="mt-0.5 text-xs text-muted-foreground">' + UI.esc(x.t.label) + ' ' + UI.esc(x.t.detail) + '</p></div><span class="shrink-0 text-xs font-semibold text-amber-700">' + (x.t.days === 0 ? '今天' : x.t.days + ' 天') + '</span></a>').join('') + '</div>' : '<div class="rounded-lg border border-dashed bg-slate-50 p-4 text-sm text-muted-foreground">未来 7 天没有需要优先处理的事项。</div>';
  }

  function timeOf(j) {
    if (j.status === 'todo' && j.deadline) return { label: '截止', detail: Store.formatDate(j.deadline), days: Store.daysUntil(j.deadline) };
    if (Store.EVENT_STAGES.includes(j.status) && j.eventAt) return { label: Store.getStage(j.status).label, detail: Store.formatTime(j.eventAt), days: Store.daysUntil(j.eventAt) };
    if (j.status === 'offer' && j.resultAt) return { label: 'Offer', detail: Store.formatDate(j.resultAt), days: Store.daysUntil(j.resultAt) };
    return null;
  }

  function renderEvents(c, jobs) {
    const el = content(c);
    if (!el) return;
    const list = jobs.filter(j => Store.EVENT_STAGES.includes(j.status) && j.inviteStatus === 'scheduled' && j.eventAt).sort((a, b) => new Date(a.eventAt) - new Date(b.eventAt)).slice(0, 6);
    el.innerHTML = list.length ? '<div class="space-y-2.5">' + list.map(j => {
      const days = Store.daysUntil(j.eventAt);
      return '<a class="flex items-center justify-between gap-3 rounded-lg border border-blue-100 bg-blue-50/50 p-3 text-sm hover:shadow-sm" href="jobs.html"><div class="flex items-center gap-3"><span class="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-primary">' + UI.icon('calendarClock', 'h-4 w-4') + '</span><div class="min-w-0"><p class="truncate font-medium">' + UI.esc(j.company) + ' ' + (j.status === 'written' ? '笔试' : '面试') + '</p><p class="mt-0.5 text-xs text-muted-foreground">' + UI.esc(Store.formatTime(j.eventAt)) + '</p></div></div><span class="shrink-0 rounded-md bg-white px-2 py-1 text-xs font-semibold ' + (days === 0 ? 'text-rose-600' : 'text-primary') + '">' + (days === 0 ? '今天' : days + ' 天后') + '</span></a>';
    }).join('') + '</div>' : '<div class="rounded-lg border border-dashed bg-slate-50 p-4 text-sm text-muted-foreground">暂无已定时间的笔试面试安排。</div>';
  }

  function renderStale(c, jobs) {
    const el = content(c);
    if (!el) return;
    const now = Date.now();
    const list = jobs.filter(j => !['offer', 'rejected'].includes(j.status) && j.updatedAt && now - new Date(j.updatedAt).getTime() > 14 * 86400000).sort((a, b) => new Date(a.updatedAt) - new Date(b.updatedAt)).slice(0, 6);
    el.innerHTML = list.length ? '<div class="space-y-2.5">' + list.map(j => '<a class="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/60 p-3 text-sm hover:shadow-sm" href="jobs.html"><div class="min-w-0"><p class="truncate font-medium">' + UI.esc(j.company) + ' · ' + UI.esc(j.title) + '</p><p class="mt-0.5 text-xs text-muted-foreground">' + UI.esc(Store.getStageLabel(j.status)) + ' · 最近更新 ' + UI.esc(Store.formatDate(j.updatedAt)) + '</p></div><span class="shrink-0 text-xs text-muted-foreground">>14 天</span></a>').join('') + '</div>' : '<div class="rounded-lg border border-dashed bg-slate-50 p-4 text-sm text-muted-foreground">没有长时间未推进的岗位。</div>';
  }

  function renderSuggest(c, jobs) {
    const el = content(c);
    if (!el) return;
    const items = [];
    const pending = jobs.filter(j => j.status === 'todo');
    const upcoming = jobs.filter(j => Store.EVENT_STAGES.includes(j.status) && j.inviteStatus === 'scheduled' && j.eventAt);
    if (pending.length) items.push('本周优先完成 ' + Math.min(pending.length, 5) + ' 个待投递岗位的网申，建议每天处理 1-2 个。');
    if (upcoming.length) items.push('下周共有 ' + upcoming.length + ' 场笔面安排，提前一天确认时间并准备自我介绍和项目案例。');
    const low = jobs.map(j => ({ j, r: Store.getReportForJob(j.id) })).find(x => x.r && x.r.score < 60);
    if (low) items.push('对匹配度低于 60 分的「' + low.j.company + '」执行一轮简历优化，再决定是否继续投递同类岗位。');
    items.push('每周日晚花 15 分钟复盘：更新阶段、补充投递总结、清点下周截止日期。');
    el.innerHTML = '<div class="space-y-2.5">' + items.map(s => '<div class="flex gap-3 rounded-lg bg-white/80 p-3 text-sm leading-6">' + UI.icon('checkCircle', 'mt-0.5 h-4 w-4 shrink-0 text-primary') + '<span>' + UI.esc(s) + '</span></div>').join('') + '</div>';
  }

  window.Page = { init };
})();
