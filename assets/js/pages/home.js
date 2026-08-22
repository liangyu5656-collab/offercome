(function () {
  function qs(sel, root) { return (root || document).querySelector(sel); }
  function qsa(sel, root) { return Array.from((root || document).querySelectorAll(sel)); }
  function cardByTitle(title) {
    const h = Array.from(document.querySelectorAll('h3')).find(x => x.textContent.trim().startsWith(title));
    return h ? h.closest('.min-w-0.max-w-full.rounded-lg.border') : null;
  }

  function statCards() {
    const jobs = Store.state.jobs;
    const labels = {
      '总岗位数': jobs.length,
      '已投递数量': jobs.filter(j => j.status !== 'todo').length,
      '面试中数量': jobs.filter(j => ['first', 'second', 'third', 'hr'].includes(j.status)).length,
      'Offer 数量': jobs.filter(j => j.status === 'offer').length
    };
    document.querySelectorAll('main section div.min-w-0.max-w-full.rounded-lg.border').forEach(card => {
      const p = card.querySelector('p.text-sm.font-medium');
      if (!p) return;
      const key = Object.keys(labels).find(k => p.textContent.includes(k));
      if (key) {
        const num = card.querySelector('p.text-3xl');
        if (num) num.textContent = String(labels[key]);
      }
    });
  }

  function weeklyTrend() {
    const card = cardByTitle('本周投递趋势');
    if (!card) return;
    const jobs = Store.state.jobs;
    const now = new Date();
    const start = new Date(now);
    start.setDate(now.getDate() - now.getDay() + 1);
    start.setHours(0, 0, 0, 0);
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      days.push({ date: d, count: 0 });
    }
    jobs.forEach(j => {
      const ts = j.appliedAt || j.deadline || j.eventAt || j.resultAt || '';
      if (!ts) return;
      const d = new Date(ts);
      const idx = days.findIndex(x => x.date.getFullYear() === d.getFullYear() && x.date.getMonth() === d.getMonth() && x.date.getDate() === d.getDate());
      if (idx >= 0) days[idx].count++;
    });
    const total = days.reduce((s, d) => s + d.count, 0);
    const badge = Array.from(card.querySelectorAll('span')).find(s => /本周/.test(s.textContent));
    if (badge) badge.textContent = '本周 ' + total + ' 个';
    const holder = card.querySelector('.p-5.pt-0');
    if (!holder) return;
    const names = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    const max = Math.max(1, ...days.map(d => d.count));
    const bar = (d, i) => {
      const h = Math.round(28 + (d.count / max) * 128);
      return '<div class="flex flex-col items-center gap-2"><div class="flex h-[168px] w-full items-end justify-center rounded-lg bg-[linear-gradient(180deg,#ffffff_0%,#f8fbff_100%)] px-1 pt-2"><div class="w-8 rounded-t-md bg-gradient-to-t from-blue-600 to-violet-500 transition-all hover:opacity-80" style="height:' + h + 'px" title="' + d.count + ' 个"></div></div><span class="text-xs text-slate-500">' + names[i] + '</span><span class="text-sm font-bold text-slate-800">' + d.count + '</span></div>';
    };
    holder.innerHTML = '<div class="grid grid-cols-7 gap-2">' + days.map(bar).join('') + '</div>';
  }

  function deadlines() {
    const card = cardByTitle('3 天内截止');
    if (!card) return;
    const jobs = Store.state.jobs
      .filter(j => j.status === 'todo' && j.deadline)
      .map(j => ({ job: j, days: Store.daysUntil(j.deadline) }))
      .filter(x => x.days != null && x.days >= 0 && x.days <= 3)
      .sort((a, b) => a.days - b.days);
    const holder = card.querySelector('.p-5.pt-0');
    const badge = Array.from(card.querySelectorAll('span')).find(s => /个/.test(s.textContent) && s.className.includes('text-xs'));
    if (badge) badge.textContent = jobs.length + ' 个';
    if (!holder) return;
    holder.innerHTML = jobs.length ? '<div class="space-y-2.5">' + jobs.map(x => {
      const cls = x.days === 0 ? 'border-rose-200 bg-rose-50/60 text-rose-700' : x.days <= 1 ? 'border-amber-200 bg-amber-50/60 text-amber-800' : 'border-blue-100 bg-white text-slate-700';
      return '<a class="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm transition hover:shadow-sm ' + cls + '" href="jobs.html"><div class="min-w-0"><p class="truncate font-medium">' + UI.esc(x.job.company) + ' · ' + UI.esc(x.job.title) + '</p><p class="mt-0.5 text-xs opacity-80">' + UI.esc(x.job.city || '未设置城市') + '</p></div><span class="shrink-0 rounded-md bg-white/80 px-2 py-1 text-xs font-semibold">' + (x.days === 0 ? '今天截止' : x.days + ' 天后') + '</span></a>';
    }).join('') + '</div>' : '<div class="rounded-lg border border-dashed bg-slate-50 p-4 text-sm leading-6 text-muted-foreground">近 3 天没有即将截止的岗位，可以优先处理高匹配度的长期机会。</div>';
  }

  function todos() {
    const card = cardByTitle('今日待办');
    if (!card) return;
    const items = [];
    Store.state.jobs.forEach(j => {
      if (j.status === 'todo' && j.deadline && Store.daysUntil(j.deadline) === 0) items.push({ job: j, text: '「' + j.company + '」今天截止，记得投递', tone: 'rose' });
      if (j.status === 'written' && j.inviteStatus === 'scheduled' && Store.daysUntil(j.eventAt) === 0) items.push({ job: j, text: '「' + j.company + '」今天笔试 ' + Store.formatTime(j.eventAt), tone: 'blue' });
      if (['first', 'second', 'third', 'hr'].includes(j.status) && j.inviteStatus === 'scheduled' && Store.daysUntil(j.eventAt) === 0) items.push({ job: j, text: '「' + j.company + '」今天面试 ' + Store.formatTime(j.eventAt), tone: 'violet' });
    });
    const holder = card.querySelector('.p-5.pt-0');
    const badge = Array.from(card.querySelectorAll('span')).find(s => s.className.includes('text-xs') && /待完成|个/.test(s.textContent));
    if (badge) badge.textContent = items.length + ' 待完成';
    if (!holder) return;
    const tone = { rose: 'border-rose-200 bg-rose-50/60 text-rose-700', blue: 'border-blue-200 bg-blue-50/60 text-blue-700', violet: 'border-violet-200 bg-violet-50/60 text-violet-700' };
    holder.innerHTML = items.length ? '<div class="space-y-2.5">' + items.map(it => '<a class="flex items-start gap-3 rounded-lg border p-3 text-sm leading-6 ' + tone[it.tone] + '" href="jobs.html">' + UI.icon('calendarClock', 'h-4 w-4 mt-1 shrink-0') + '<span>' + UI.esc(it.text) + '</span></a>').join('') + '</div>' : '<div class="rounded-lg border border-dashed bg-slate-50 p-4 text-sm leading-6 text-muted-foreground">今天没有必须处理的岗位事项，可以继续补充高匹配岗位或更新简历版本。</div>';
  }

  function aiSuggestions() {
    const card = cardByTitle('AI 建议');
    if (!card) return;
    const holder = card.querySelector('.p-5.pt-0.space-y-3');
    if (!holder) return;
    const jobs = Store.state.jobs;
    const soon = jobs.find(j => j.status === 'todo' && j.deadline && Store.daysUntil(j.deadline) <= 3);
    const unmatched = jobs.find(j => !Store.getReportForJob(j.id));
    const low = jobs.map(j => ({ j, r: Store.getReportForJob(j.id) })).find(x => x.r && x.r.score < 60);
    const items = [];
    if (soon) items.push('「' + soon.company + ' ' + soon.title + '」' + Store.daysUntil(soon.deadline) + ' 天后截止，建议今天完成投递并绑定简历。');
    if (unmatched) items.push('「' + unmatched.company + '」还没有 AI 匹配报告，建议先生成报告再决定是否补充优化简历。');
    if (low) items.push('「' + low.j.company + '」匹配度仅 ' + low.r.score + ' 分，可基于报告建议优先优化「' + (low.j.resumeId ? (Store.getResume(low.j.resumeId) || {}).name : '当前简历') + '」。');
    if (!items.length) items.push('已录入岗位数据不足，建议从校招信息库添加 3-5 个真实目标岗位，再补全 JD、截止日期和绑定简历版本。');
    holder.innerHTML = items.map(s => '<div class="flex gap-3 rounded-lg bg-white/80 p-3 text-sm leading-6">' + UI.icon('arrowRight', 'mt-0.5 h-4 w-4 shrink-0 text-primary') + '<span>' + UI.esc(s) + '</span></div>').join('');
  }

  function calendar() {
    const card = cardByTitle('投递台历');
    if (!card) return;
    let month = new Date();
    month.setDate(1);
    const label = card.querySelector('.min-w-28');
    const prevBtn = card.querySelector('button[aria-label*="上个月"], button[aria-label*="上个"]');
    const nextBtn = card.querySelector('button[aria-label*="下个月"], button[aria-label*="下个"]');
    const stats = card.querySelectorAll('p.text-2xl');
    const grid = card.querySelector('.grid.grid-cols-7.gap-2');
    const selectedPanel = document.getElementById('home-calendar-selected-events');

    function eventsFor(day) {
      const out = [];
      Store.state.jobs.forEach(j => {
        const dates = [];
        if (j.status === 'todo' && j.deadline) dates.push({ date: j.deadline, type: '截止', cls: 'bg-amber-100 text-amber-700' });
        if (j.status === 'applied' && j.appliedAt) dates.push({ date: j.appliedAt, type: '投递', cls: 'bg-cyan-100 text-cyan-700' });
        if (j.eventAt) dates.push({ date: j.eventAt, type: j.status === 'written' ? '笔试' : '面试', cls: 'bg-blue-100 text-blue-700' });
        if (j.resultAt) dates.push({ date: j.resultAt, type: j.status === 'offer' ? 'Offer' : '结果', cls: 'bg-emerald-100 text-emerald-700' });
        dates.forEach(d => {
          const dt = new Date(d.date);
          if (dt.getFullYear() === day.getFullYear() && dt.getMonth() === day.getMonth() && dt.getDate() === day.getDate()) out.push({ job: j, date: d.date, type: d.type, cls: d.cls });
        });
      });
      return out;
    }

    function render() {
      if (label) label.textContent = month.getFullYear() + ' 年 ' + String(month.getMonth() + 1).padStart(2, '0') + ' 月';
      const y = month.getFullYear(), m = month.getMonth();
      const first = new Date(y, m, 1);
      const offset = (first.getDay() + 6) % 7;
      const daysInMonth = new Date(y, m + 1, 0).getDate();
      const total = Store.state.jobs.reduce((n, j) => n + ([j.deadline, j.appliedAt, j.eventAt, j.resultAt].filter(Boolean).length), 0);
      let withEvents = 0, deadlineCount = 0;
      for (let d = 1; d <= daysInMonth; d++) {
        const evs = eventsFor(new Date(y, m, d));
        if (evs.length) withEvents++;
        deadlineCount += evs.filter(e => e.type === '截止').length;
      }
      if (stats[0]) stats[0].textContent = String(total);
      if (stats[1]) stats[1].textContent = String(withEvents);
      if (stats[2]) stats[2].textContent = String(deadlineCount);
      if (!grid) return;
      let html = '';
      for (let i = 0; i < offset; i++) html += '<div class="min-h-24 rounded-lg border border-transparent"></div>';
      const today = new Date();
      for (let d = 1; d <= daysInMonth; d++) {
        const evs = eventsFor(new Date(y, m, d));
        const isToday = today.getFullYear() === y && today.getMonth() === m && today.getDate() === d;
        html += '<button type="button" class="ob-cal-day flex min-h-24 flex-col rounded-lg border p-2.5 text-left text-sm transition hover:border-primary/40 hover:shadow-md ' + (isToday ? 'border-primary/60 bg-blue-50/70' : evs.length ? 'border-cyan-300 bg-white/80' : 'bg-white/65 text-muted-foreground') + '" data-day="' + d + '"><div class="flex items-start justify-between gap-2"><span class="text-base font-semibold ' + (isToday ? 'text-primary' : '') + '">' + d + '</span>' + (evs.length ? '<span class="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-white">' + evs.length + '</span>' : '') + '</div><div class="mt-auto flex min-h-6 flex-wrap items-end gap-1">' + evs.slice(0, 2).map(e => '<span class="truncate rounded px-1 py-0.5 text-[10px] leading-none ' + e.cls + '">' + e.type + '</span>').join('') + '</div></button>';
      }
      grid.innerHTML = html;
      grid.querySelectorAll('.ob-cal-day').forEach(b => b.addEventListener('click', () => {
        grid.querySelectorAll('.ob-cal-day').forEach(x => x.classList.remove('ring-2', 'ring-primary/40'));
        b.classList.add('ring-2', 'ring-primary/40');
        if (selectedPanel) {
          const evs = eventsFor(new Date(y, m, Number(b.dataset.day)));
          selectedPanel.innerHTML = evs.length ? evs.map(e => '<div class="flex items-center justify-between gap-3 rounded-lg border bg-white p-3 text-sm"><div class="min-w-0"><p class="truncate font-medium">' + UI.esc(e.job.company) + ' · ' + UI.esc(e.job.title) + '</p><p class="mt-0.5 text-xs text-muted-foreground">' + e.type + ' · ' + UI.esc(Store.formatDate(e.date)) + '</p></div><a class="shrink-0 text-xs font-medium text-primary hover:underline" href="jobs.html">查看</a></div>').join('') : '<div class="rounded-lg border border-dashed bg-slate-50 p-4 text-sm text-muted-foreground">当天没有安排。</div>';
        }
      }));
    }

    if (prevBtn) prevBtn.addEventListener('click', () => { month = new Date(month.getFullYear(), month.getMonth() - 1, 1); render(); });
    if (nextBtn) nextBtn.addEventListener('click', () => { month = new Date(month.getFullYear(), month.getMonth() + 1, 1); render(); });
    render();
  }

  function init() {
    Store.init();
    statCards();
    weeklyTrend();
    deadlines();
    todos();
    aiSuggestions();
    calendar();
  }

  window.Page = { init };
})();
