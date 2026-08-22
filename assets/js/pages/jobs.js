(function () {
  const ST = () => Store.state;

  let view = 'kanban';
  let search = '';
  let stageFilter = 'all';
  let pinnedOnly = false;
  let matchedOnly = false;
  let deadlineSoon = false;
  let highMatch = false;
  let hasResume = false;
  let noTime = false;
  let sort = { key: 'status', direction: 'asc' };

  function qs(sel, root) {
    return (root || document).querySelector(sel);
  }
  function qsa(sel, root) {
    return Array.from((root || document).querySelectorAll(sel));
  }

  function timeSummary(job) {
    const s = job.status;
    if (s === 'todo') {
      const days = Store.daysUntil(job.deadline);
      const urgency = days == null ? 'none' : days < 0 ? 'overdue' : days === 0 ? 'today' : days <= 3 ? 'soon' : 'normal';
      return { label: '截止', detail: job.deadline ? Store.formatDate(job.deadline) : '招满为止', urgency };
    }
    if (s === 'applied') return { label: '投递时间', detail: job.appliedAt ? Store.formatDate(job.appliedAt) : '未设置', urgency: 'none' };
    if (Store.EVENT_STAGES.includes(s)) {
      if ((job.inviteStatus || 'pending') === 'pending') return { label: Store.getStage(s).label, detail: '时间未定', urgency: 'none' };
      const days = Store.daysUntil(job.eventAt);
      const urgency = days == null ? 'none' : days < 0 ? 'overdue' : days === 0 ? 'today' : days <= 3 ? 'soon' : 'normal';
      return { label: s === 'written' ? '笔试时间' : '面试时间', detail: job.eventAt ? Store.formatTime(job.eventAt) : '未设置', urgency };
    }
    return { label: s === 'offer' ? 'Offer 时间' : '结束时间', detail: job.resultAt ? Store.formatDate(job.resultAt) : '未设置', urgency: 'none' };
  }

  const URGENCY = {
    today: { pill: 'border-rose-200 bg-rose-50/80 text-rose-700', dot: 'bg-rose-500' },
    soon: { pill: 'border-amber-200 bg-amber-50/80 text-amber-800', dot: 'bg-amber-500' },
    overdue: { pill: 'border-slate-200 bg-slate-100 text-slate-500', dot: 'bg-slate-400' },
    normal: { pill: '', dot: 'bg-slate-300' },
    none: { pill: '', dot: 'bg-slate-300' }
  };

  function getFiltered() {
    const all = ST().jobs;
    const q = search.trim().toLowerCase();
    return all.filter(job => {
      if (stageFilter !== 'all' && job.status !== stageFilter) return false;
      if (pinnedOnly && !job.pinned) return false;
      if (matchedOnly && !Store.getReportForJob(job.id)) return false;
      if (deadlineSoon) {
        const d = Store.daysUntil(job.deadline);
        if (!(job.status === 'todo' && d != null && d <= 3)) return false;
      }
      if (highMatch) {
        const r = Store.getReportForJob(job.id);
        if (!r || typeof r.score !== 'number' || r.score < 80) return false;
      }
      if (hasResume && !job.resumeId) return false;
      if (noTime) {
        const t = timeSummary(job);
        if (t.detail && t.detail !== '时间未定' && t.detail !== '未设置' && t.detail !== '招满为止') return false;
      }
      if (!q) return true;
      const resume = Store.getResume(job.resumeId);
      const hay = [job.company, job.title, job.city, job.type, (job.tags || []).join(' '), job.notes, job.jd, resume ? resume.name : ''].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }

  function tagsHtml(job) {
    const tags = (job.tags || []).filter(Boolean).slice(0, 4);
    if (!tags.length) return '';
    return '<div class="flex flex-wrap gap-1.5">' + tags.map(t => UI.badge(UI.esc(t), 'border-slate-200 bg-slate-50 text-slate-600')).join('') + '</div>';
  }

  function matchButton(job) {
    const report = Store.getReportForJob(job.id);
    if (report && typeof report.score === 'number') {
      const low = report.score < 60;
      return '<button type="button" class="ob-report inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-semibold transition-colors ' + (low ? 'text-amber-700 hover:bg-amber-50' : 'text-primary hover:bg-blue-50') + '" data-job="' + job.id + '">' + UI.icon('sparkles', 'h-3.5 w-3.5') + report.score + ' 分</button>';
    }
    return '<a class="inline-flex h-8 items-center gap-1.5 rounded-md border border-dashed border-slate-200 px-2 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:bg-cyan-50/70 hover:text-primary" href="ai-match.html?job=' + job.id + '">' + UI.icon('bot', 'h-3.5 w-3.5') + '去匹配</a>';
  }

  function cardHtml(job) {
    const stage = Store.getStage(job.status);
    const t = timeSummary(job);
    const u = URGENCY[t.urgency];
    const resume = Store.getResume(job.resumeId);
    const link = job.link ? (/^https?:\/\//i.test(job.link) ? job.link : 'https://' + job.link) : '';
    const prepable = Store.EVENT_STAGES.includes(job.status);
    return '<article class="ob-card group relative rounded-lg border bg-white p-4 shadow-sm transition-shadow hover:shadow-soft ' + (job.pinned ? 'border-primary/30 shadow-soft' : '') + '" draggable="true" data-job="' + job.id + '" data-status="' + job.status + '">' +
      '<div class="mb-3 flex items-start justify-between gap-3">' +
      '<div class="min-w-0"><div class="flex items-center gap-1.5 text-base font-semibold text-slate-950">' + UI.icon('briefcase', 'h-4 w-4 shrink-0 text-slate-400') + '<span class="truncate">' + UI.esc(job.company) + '</span></div>' +
      '<h3 class="mt-1 line-clamp-2 text-sm font-medium leading-6 text-slate-700">' + UI.esc(job.title) + '</h3></div>' +
      '<div class="flex shrink-0 items-center gap-1.5">' + UI.badge(UI.esc(ST().stageLabels[job.status] || stage.label), stage.badge) +
      '<button type="button" class="ob-pin inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary ' + (job.pinned ? 'text-primary' : '') + '" title="' + (job.pinned ? '取消置顶' : '置顶岗位') + '" data-job="' + job.id + '">' + UI.icon('star', 'h-3.5 w-3.5 ' + (job.pinned ? 'fill-current' : '')) + '</button>' +
      '<button type="button" class="ob-delete inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-rose-50 hover:text-rose-600" title="删除岗位" data-job="' + job.id + '">' + UI.icon('trash', 'h-3.5 w-3.5') + '</button></div></div>' +
      '<div class="space-y-2 text-sm text-muted-foreground"><div class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">' +
      UI.icon('mapPin', 'h-4 w-4 shrink-0 text-primary') + '<span class="truncate">' + UI.esc(job.city || '未设置城市') + '</span><span class="text-slate-200">|</span><span class="truncate">' + UI.esc(job.type || '未设置类型') + '</span><span class="text-slate-200">|</span>' +
      UI.icon('fileText', 'h-4 w-4 shrink-0 text-primary') + '<span class="min-w-0 truncate">' + UI.esc(resume ? resume.name : (job.resumeVersion || '未绑定简历')) + '</span></div>' +
      '<div class="flex items-center justify-between gap-2"><div class="flex min-w-0 items-center gap-2 rounded-md px-2 py-1 -ml-2 ' + (u.pill || '') + '">' +
      UI.icon('calendarClock', 'h-4 w-4 shrink-0 text-primary') +
      '<span class="min-w-0 truncate text-xs leading-5"><span class="font-medium">' + t.label + '</span> ' + UI.esc(t.detail) + '</span></div>' + matchButton(job) + '</div>' +
      tagsHtml(job) +
      '<div class="flex items-center gap-1 border-t border-slate-100 pt-2">' +
      (link ? '<a class="inline-flex h-7 items-center gap-1 rounded-md px-1.5 text-xs text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary" href="' + UI.esc(link) + '" target="_blank" rel="noreferrer">' + UI.icon('externalLink', 'h-3.5 w-3.5') + '岗位链接</a>' : '') +
      (prepable ? '<button type="button" class="ob-prep inline-flex h-7 items-center gap-1 rounded-md px-1.5 text-xs text-primary transition-colors hover:bg-blue-50" data-job="' + job.id + '">' + UI.icon('target', 'h-3.5 w-3.5') + '面试准备</button>' : '') +
      '<button type="button" class="ob-timeline inline-flex h-7 items-center gap-1 rounded-md px-1.5 text-xs text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary" data-job="' + job.id + '" title="查看和编辑各阶段时间">' + UI.icon('calendarDays', 'h-3.5 w-3.5') + '时间线</button>' +
      '<button type="button" class="ob-summary inline-flex h-7 items-center gap-1 rounded-md px-1.5 text-xs text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary" data-job="' + job.id + '">' + UI.icon('messageSquare', 'h-3.5 w-3.5') + '投递总结</button>' +
      '</div></div></article>';
  }

  function renderBoard() {
    const board = qs('.ob-board');
    if (!board) return;
    const jobs = getFiltered();
    Store.STAGES.forEach(stage => {
      const section = board.querySelector('section[data-stage="' + stage.id + '"]');
      if (!section) return;
      const list = jobs.filter(j => j.status === stage.id);
      const count = qs('.ob-count', section);
      if (count) count.textContent = String(list.length);
      const body = qs('.ob-body', section);
      if (body) {
        body.innerHTML = list.map(cardHtml).join('') || '<div class="rounded-lg border border-dashed bg-white/65 p-4 text-center text-sm leading-6 text-muted-foreground">这一栏还没有岗位</div>';
      }
    });
    bindCardActions();
    updateCount(jobs.length, ST().jobs.length);
  }

  function updateCount(filtered, total) {
    const pill = qs('.ob-count-pill');
    if (pill) pill.textContent = '显示 ' + filtered + ' / ' + total;
  }

  function bindCardActions() {
    qsa('.ob-board .ob-card').forEach(card => {
      card.addEventListener('dragstart', e => {
        e.dataTransfer.setData('text/plain', card.dataset.job);
        card.classList.add('opacity-50');
      });
      card.addEventListener('dragend', () => card.classList.remove('opacity-50'));
    });
    qsa('.ob-pin').forEach(b => b.addEventListener('click', () => {
      const job = ST().jobs.find(j => j.id === b.dataset.job);
      if (job) {
        Store.update(s => { s.jobs.find(j => j.id === job.id).pinned = !job.pinned; });
        renderAll();
      }
    }));
    qsa('.ob-delete').forEach(b => b.addEventListener('click', async () => {
      const job = ST().jobs.find(j => j.id === b.dataset.job);
      if (!job) return;
      const ok = await UI.confirmBox({ title: '删除岗位信息', message: '确定删除「' + UI.esc(job.company) + ' ' + UI.esc(job.title) + '」吗？关联的投递总结会保留在个人中心，并标记为岗位已删除。', confirmText: '删除', danger: true });
      if (ok) {
        Store.update(s => { s.jobs = s.jobs.filter(j => j.id !== job.id); });
        UI.toast('岗位已删除', 'success');
        renderAll();
      }
    }));
    qsa('.ob-summary').forEach(b => b.addEventListener('click', () => openSummaryModal(ST().jobs.find(j => j.id === b.dataset.job))));
    qsa('.ob-timeline').forEach(b => b.addEventListener('click', () => openTimeEditor(ST().jobs.find(j => j.id === b.dataset.job))));
    qsa('.ob-prep').forEach(b => b.addEventListener('click', () => openPrepModal(ST().jobs.find(j => j.id === b.dataset.job))));
    qsa('.ob-report').forEach(b => b.addEventListener('click', () => openReportModal(ST().jobs.find(j => j.id === b.dataset.job))));
  }

  function bindDnD() {
    qsa('.ob-board section').forEach(section => {
      section.addEventListener('dragover', e => {
        e.preventDefault();
        section.classList.add('ring-2', 'ring-primary/30');
      });
      section.addEventListener('dragleave', () => section.classList.remove('ring-2', 'ring-primary/30'));
      section.addEventListener('drop', e => {
        e.preventDefault();
        section.classList.remove('ring-2', 'ring-primary/30');
        const id = e.dataTransfer.getData('text/plain');
        const job = ST().jobs.find(j => j.id === id);
        if (job) {
          Store.update(s => { const j = s.jobs.find(x => x.id === id); j.status = section.dataset.stage; j.updatedAt = new Date().toISOString(); Store.touchStageTime(j, j.status); });
          UI.toast('已移动到「' + Store.getStageLabel(section.dataset.stage) + '」', 'success');
          renderAll();
        }
      });
    });
  }

  function thHtml(key) {
    const labels = { company: '公司 / 岗位', city: '城市', type: '类型', status: '阶段（可修改）', deadline: '时间（可修改）', resumeVersion: '简历', matchScore: 'AI 匹配', tags: '标签' };
    const active = sort.key === key;
    const dir = active ? sort.direction : '';
    const arrow = dir ? (dir === 'asc' ? UI.icon('chevronUp', 'h-3.5 w-3.5 shrink-0') : UI.icon('chevronDown', 'h-3.5 w-3.5 shrink-0')) : UI.icon('chevronsUpDown', 'h-3.5 w-3.5 shrink-0');
    return '<th aria-sort="' + (dir ? (dir === 'asc' ? 'ascending' : 'descending') : 'none') + '" class="px-2.5 py-3 text-left font-bold lg:px-3"><button type="button" class="ob-sort inline-flex items-center gap-1.5 rounded-md text-left transition-colors hover:text-primary ' + (active ? 'text-primary' : '') + '" data-key="' + key + '"><span class="whitespace-nowrap">' + labels[key] + '</span>' + arrow + '</button></th>';
  }

  function compareJobs(a, b) {
    const pinnedDiff = Number(b.pinned) - Number(a.pinned);
    if (pinnedDiff) return pinnedDiff;
    const key = sort.key;
    let va, vb;
    if (key === 'status') {
      va = Store.STAGES.findIndex(s => s.id === a.status);
      vb = Store.STAGES.findIndex(s => s.id === b.status);
    } else if (key === 'company') {
      va = a.company + ' ' + a.title;
      vb = b.company + ' ' + b.title;
    } else if (key === 'city') {
      va = a.city; vb = b.city;
    } else if (key === 'type') {
      va = a.type; vb = b.type;
    } else if (key === 'deadline') {
      va = a.deadline || a.appliedAt || a.eventAt || a.resultAt || '';
      vb = b.deadline || b.appliedAt || b.eventAt || b.resultAt || '';
      const na = va ? new Date(va).getTime() : NaN;
      const nb = vb ? new Date(vb).getTime() : NaN;
      if (isNaN(na) && isNaN(nb)) return 0;
      if (isNaN(na)) return 1;
      if (isNaN(nb)) return -1;
      return sort.direction === 'asc' ? na - nb : nb - na;
    } else if (key === 'resumeVersion') {
      va = (Store.getResume(a.resumeId) || {}).name || a.resumeVersion || '';
      vb = (Store.getResume(b.resumeId) || {}).name || b.resumeVersion || '';
    } else if (key === 'matchScore') {
      const ra = Store.getReportForJob(a.id), rb = Store.getReportForJob(b.id);
      va = ra ? ra.score : -1; vb = rb ? rb.score : -1;
      return sort.direction === 'asc' ? va - vb : vb - va;
    } else {
      va = (a.tags || []).join(' '); vb = (b.tags || []).join(' ');
    }
    va = String(va || '').trim().toLowerCase();
    vb = String(vb || '').trim().toLowerCase();
    const r = va.localeCompare(vb, 'zh-CN');
    return sort.direction === 'asc' ? r : -r;
  }

  function renderTable() {
    const wrap = qs('.ob-table-wrap');
    if (!wrap) return;
    const jobs = getFiltered().slice();
    jobs.sort(compareJobs);
    const rows = jobs.map(job => {
      const stage = Store.getStage(job.status);
      const t = timeSummary(job);
      const u = URGENCY[t.urgency];
      const resume = Store.getResume(job.resumeId);
      const report = Store.getReportForJob(job.id);
      const score = report && typeof report.score === 'number' ? report.score : null;
      const link = job.link ? (/^https?:\/\//i.test(job.link) ? job.link : 'https://' + job.link) : '';
      const prepable = Store.EVENT_STAGES.includes(job.status);
      const tags = (job.tags || []).filter(Boolean);
      return '<tr class="border-t align-top hover:bg-slate-50/70">' +
        '<td class="px-2.5 py-3 lg:px-3"><div class="flex min-w-0 items-center gap-1.5"><p class="min-w-0 truncate font-medium">' + UI.esc(job.company) + '</p>' +
        '<button type="button" class="ob-pin inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary ' + (job.pinned ? 'text-primary' : '') + '" title="收藏岗位" data-job="' + job.id + '">' + UI.icon('star', 'h-3.5 w-3.5 ' + (job.pinned ? 'fill-current' : '')) + '</button></div>' +
        '<p class="mt-1 line-clamp-2 text-muted-foreground">' + UI.esc(job.title) + '</p></td>' +
        '<td class="px-2.5 py-3 text-muted-foreground lg:px-3"><span class="block truncate">' + UI.esc(job.city || '-') + '</span></td>' +
        '<td class="whitespace-nowrap px-2.5 py-3 text-muted-foreground lg:px-3"><span class="block truncate">' + UI.esc(job.type || '-') + '</span></td>' +
        '<td class="px-2.5 py-3 lg:px-3"><select class="ob-status h-9 w-[108px] min-w-[108px] rounded-md border px-2 pr-7 text-xs font-medium outline-none transition-colors lg:w-[116px] ' + stage.select + '" data-job="' + job.id + '">' + Store.STAGES.map(s => '<option value="' + s.id + '"' + (s.id === job.status ? ' selected' : '') + '>' + UI.esc(ST().stageLabels[s.id] || s.label) + '</option>').join('') + '</select></td>' +
        '<td class="px-2.5 py-3 lg:px-3"><button type="button" class="ob-time inline-flex min-h-10 w-[112px] items-start gap-1.5 rounded-md border px-2 py-1.5 text-left text-xs transition hover:border-primary/40 hover:bg-blue-50 lg:w-[120px] ' + (t.urgency === 'today' || t.urgency === 'soon' ? u.pill : 'border-slate-200 bg-slate-50 text-muted-foreground') + '" data-job="' + job.id + '">' +
        '<span class="mt-1.5 h-2 w-2 shrink-0 rounded-full ' + (t.urgency === 'today' || t.urgency === 'soon' ? u.dot : 'bg-slate-300') + '"></span><span class="flex min-w-0 flex-col leading-5"><span class="whitespace-nowrap font-medium">' + t.label + '</span><span class="truncate">' + UI.esc(t.detail) + '</span></span></button></td>' +
        '<td class="px-2.5 py-3 lg:px-3"><span class="line-clamp-2 text-muted-foreground">' + UI.esc(resume ? resume.name : (job.resumeVersion || '未绑定')) + '</span></td>' +
        '<td class="px-2.5 py-3 lg:px-3">' + (score != null ? '<div class="space-y-1.5"><div class="flex items-center justify-between gap-2"><span class="whitespace-nowrap font-semibold ' + (score < 60 ? 'text-amber-700' : 'text-primary') + '">' + score + ' 分</span>' + (score < 60 ? UI.badge('需优化', 'border-amber-200 bg-amber-50 text-amber-700') : '') + '</div><div class="relative h-2 w-full overflow-hidden rounded-full bg-slate-100"><div class="h-full rounded-full bg-primary transition-all" style="width:' + score + '%"></div></div></div>' : '<button type="button" class="ob-match h-8 w-[86px] rounded-md border border-dashed bg-white px-2 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:bg-cyan-50/70 hover:text-primary" data-job="' + job.id + '">' + UI.icon('bot', 'h-3.5 w-3.5') + '未匹配</button>') + '</td>' +
        '<td class="px-2.5 py-3 lg:px-3">' + (tags.length ? '<div class="grid h-[52px] max-w-full grid-cols-2 grid-rows-2 items-start gap-1 overflow-hidden">' + tags.slice(0, 3).map(t => '<span class="inline-flex h-6 min-w-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 px-1 text-[11px] text-slate-600"><span class="min-w-0 truncate">' + UI.esc(t) + '</span></span>').join('') + (tags.length > 3 ? '<span class="inline-flex h-6 items-center justify-center px-1 text-xs font-semibold text-rose-500">+' + (tags.length - 3) + '</span>' : '') + '</div>' : '<span class="text-muted-foreground">-</span>') + '</td>' +
        '<td class="px-2.5 py-3 lg:px-3"><div class="flex min-w-[112px] justify-end gap-1">' +
        (report ? '<button type="button" class="ob-report inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-700 transition-colors hover:bg-primary/10 hover:text-primary" title="查看 AI 分析结果" data-job="' + job.id + '">' + UI.icon('sparkles', 'h-4 w-4') + '</button>' : '<button type="button" class="ob-match inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-cyan-50 hover:text-primary" title="去匹配" data-job="' + job.id + '">' + UI.icon('bot', 'h-4 w-4') + '</button>') +
        (link ? '<a class="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary" href="' + UI.esc(link) + '" target="_blank" rel="noreferrer" title="岗位链接">' + UI.icon('externalLink', 'h-4 w-4') + '</a>' : '') +
        (prepable ? '<button type="button" class="ob-prep inline-flex h-8 w-8 items-center justify-center rounded-md text-primary transition-colors hover:bg-blue-50" title="面试准备" data-job="' + job.id + '">' + UI.icon('target', 'h-4 w-4') + '</button>' : '') +
        '<button type="button" class="ob-timeline inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary" title="查看和编辑各阶段时间" data-job="' + job.id + '">' + UI.icon('calendarDays', 'h-4 w-4') + '</button>' +
        '<button type="button" class="ob-summary inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary" title="投递总结" data-job="' + job.id + '">' + UI.icon('messageSquare', 'h-4 w-4') + '</button>' +
        '<button type="button" class="ob-delete inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-rose-50 hover:text-rose-600" title="删除岗位" data-job="' + job.id + '">' + UI.icon('trash', 'h-4 w-4') + '</button>' +
        '</div></td></tr>';
    }).join('');
    wrap.innerHTML = '<div class="overflow-hidden rounded-lg border bg-white shadow-soft"><div class="border-b border-blue-50 bg-blue-50/50 px-3 py-2 text-xs text-muted-foreground sm:hidden">表格可左右滑动查看更多信息</div><div class="scrollbar-thin overflow-x-auto"><table class="w-full min-w-[1040px] table-fixed border-collapse text-xs sm:text-sm lg:min-w-[1100px]"><colgroup><col class="w-[190px] lg:w-[210px]"><col class="w-[64px] lg:w-[72px]"><col class="w-[76px] lg:w-[84px]"><col class="w-[118px] lg:w-[126px]"><col class="w-[132px] lg:w-[140px]"><col class="w-[116px] lg:w-[130px]"><col class="w-[124px] lg:w-[136px]"><col class="w-[116px] lg:w-[130px]"><col class="w-[132px]"></colgroup><thead class="bg-slate-50 text-xs font-bold text-slate-950"><tr>' + ['company', 'city', 'type', 'status', 'deadline', 'resumeVersion', 'matchScore', 'tags'].map(key => thHtml(key)).join('') + '<th class="px-3 py-3 text-right font-bold">操作</th></tr></thead><tbody>' + (rows || '<tr><td colspan="9"><div class="rounded-lg border border-dashed bg-white p-8 text-center text-sm leading-6 text-muted-foreground">当前条件下没有岗位。</div></td></tr>') + '</tbody></table></div></div>';
    bindTableActions();
    updateCount(jobs.length, ST().jobs.length);
  }

  function bindTableActions() {
    qsa('.ob-status').forEach(sel => sel.addEventListener('change', () => {
      Store.update(s => { const j = s.jobs.find(x => x.id === sel.dataset.job); j.status = sel.value; j.updatedAt = new Date().toISOString(); Store.touchStageTime(j, j.status); });
      renderAll();
    }));
    qsa('.ob-sort').forEach(b => b.addEventListener('click', () => {
      const key = b.dataset.key;
      if (sort.key === key) sort.direction = sort.direction === 'asc' ? 'desc' : 'asc';
      else sort = { key, direction: 'asc' };
      Store.update(s => { s.settings.sort = { ...sort }; });
      renderAll();
    }));
    qsa('.ob-pin').forEach(b => b.addEventListener('click', () => {
      const job = ST().jobs.find(j => j.id === b.dataset.job);
      Store.update(s => { s.jobs.find(j => j.id === job.id).pinned = !job.pinned; });
      renderAll();
    }));
    qsa('.ob-delete').forEach(b => b.addEventListener('click', async () => {
      const job = ST().jobs.find(j => j.id === b.dataset.job);
      const ok = await UI.confirmBox({ title: '删除岗位信息', message: '确定删除「' + UI.esc(job.company) + ' ' + UI.esc(job.title) + '」吗？', confirmText: '删除', danger: true });
      if (ok) { Store.update(s => { s.jobs = s.jobs.filter(j => j.id !== job.id); }); UI.toast('岗位已删除', 'success'); renderAll(); }
    }));
    qsa('.ob-summary').forEach(b => b.addEventListener('click', () => openSummaryModal(ST().jobs.find(j => j.id === b.dataset.job))));
    qsa('.ob-timeline').forEach(b => b.addEventListener('click', () => openTimeEditor(ST().jobs.find(j => j.id === b.dataset.job))));
    qsa('.ob-prep').forEach(b => b.addEventListener('click', () => openPrepModal(ST().jobs.find(j => j.id === b.dataset.job))));
    qsa('.ob-report').forEach(b => b.addEventListener('click', () => openReportModal(ST().jobs.find(j => j.id === b.dataset.job))));
    qsa('.ob-match').forEach(b => b.addEventListener('click', () => { location.href = 'ai-match.html?job=' + b.dataset.job; }));
    qsa('.ob-time').forEach(b => b.addEventListener('click', () => openTimeEditor(ST().jobs.find(j => j.id === b.dataset.job))));
  }

  function renderAll() {
    const board = qs('.ob-board'), wrap = qs('.ob-table-wrap');
    if (!board || !wrap) return;
    const cardBtn = qs('.ob-view-card'), tableBtn = qs('.ob-view-table');
    if (view === 'table') {
      board.style.display = 'none';
      wrap.style.display = '';
      renderTable();
      if (cardBtn) { cardBtn.setAttribute('aria-pressed', 'false'); cardBtn.className = 'ob-view-card inline-flex h-9 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-all text-primary/80 hover:bg-white hover:text-primary'; }
      if (tableBtn) { tableBtn.setAttribute('aria-pressed', 'true'); tableBtn.className = 'ob-view-table inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-[0_10px_22px_rgba(37,99,235,0.22)]'; }
    } else {
      board.style.display = '';
      wrap.style.display = 'none';
      renderBoard();
      if (cardBtn) { cardBtn.setAttribute('aria-pressed', 'true'); cardBtn.className = 'ob-view-card inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-[0_10px_22px_rgba(37,99,235,0.22)]'; }
      if (tableBtn) { tableBtn.setAttribute('aria-pressed', 'false'); tableBtn.className = 'ob-view-table inline-flex h-9 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-all text-primary/80 hover:bg-white hover:text-primary'; }
    }
  }

  function initToolbar() {
    const searchInput = qs('.ob-search');
    if (searchInput) searchInput.addEventListener('input', e => { search = e.target.value; renderAll(); });
    qsa('.ob-filter').forEach(b => b.addEventListener('click', () => {
      const key = b.dataset.filter;
      if (key === 'all') {
        stageFilter = 'all';
        pinnedOnly = matchedOnly = deadlineSoon = highMatch = hasResume = noTime = false;
        qsa('.ob-filter').forEach(x => { x.dataset.on = '0'; x.className = 'ob-filter inline-flex min-w-0 items-center justify-center gap-2 text-center font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 border border-[#D9E6FF] text-slate-900 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50/80 hover:text-primary min-h-9 py-1.5 h-9 rounded-lg px-4 text-xs bg-white/90 shadow-sm'; });
        const allBtn = qsa('.ob-filter').find(x => x.dataset.filter === 'all');
        if (allBtn) allBtn.className = 'ob-filter inline-flex min-w-0 items-center justify-center gap-2 text-center font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground shadow-[0_10px_22px_rgba(37,99,235,0.22)] hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-lift min-h-9 py-1.5 h-9 rounded-lg px-4 text-xs';
        renderAll();
        return;
      }
      const on = b.dataset.on === '1';
      b.dataset.on = on ? '0' : '1';
      if (key === 'pinned') pinnedOnly = !on;
      if (key === 'matched') matchedOnly = !on;
      if (key === 'soon') deadlineSoon = !on;
      if (key === 'high') highMatch = !on;
      if (key === 'resume') hasResume = !on;
      if (key === 'notime') noTime = !on;
      const active = b.dataset.on === '1';
      b.className = active ? 'ob-filter inline-flex min-w-0 items-center justify-center gap-2 text-center font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground shadow-[0_10px_22px_rgba(37,99,235,0.22)] hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-lift min-h-9 py-1.5 h-9 rounded-lg px-4 text-xs' : 'ob-filter inline-flex min-w-0 items-center justify-center gap-2 text-center font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 border border-[#D9E6FF] text-slate-900 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50/80 hover:text-primary min-h-9 py-1.5 h-9 rounded-lg px-4 text-xs bg-white/90 shadow-sm';
      renderAll();
    }));
    const cardBtn = qs('.ob-view-card'), tableBtn = qs('.ob-view-table');
    if (cardBtn) cardBtn.addEventListener('click', () => { view = 'kanban'; Store.update(s => { s.settings.boardView = view; }); renderAll(); });
    if (tableBtn) tableBtn.addEventListener('click', () => { view = 'table'; Store.update(s => { s.settings.boardView = view; }); renderAll(); });
  }

  function initStageRename() {
    qsa('.ob-rename').forEach(b => b.addEventListener('click', async () => {
      const stage = Store.STAGES.find(s => s.id === b.dataset.stage);
      const val = await UI.promptBox({ title: '编辑阶段名称', label: '阶段名称', value: ST().stageLabels[stage.id], placeholder: '输入新的阶段名称' });
      if (val == null) return;
      Store.update(s => { s.stageLabels[stage.id] = val || stage.label; });
      renderAll();
    }));
  }

  function init() {
    const root = document.querySelector('main .animate-fade-up');
    if (!root) return;
    view = ST().settings.boardView === 'table' ? 'table' : 'kanban';
    sort = ST().settings.sort || { key: 'status', direction: 'asc' };

    const board = root.querySelector('div[class*="scrollbar-thin"][class*="md:flex-row"]');
    if (!board) return;
    const sections = qsa('section', board);
    const second = sections.find(s => s.querySelector('h2') && s.querySelector('h2').textContent.trim() === '二面');
    if (second && !board.querySelector('section[data-stage="third"]')) {
      const third = second.cloneNode(true);
      third.removeAttribute('data-stage');
      const h2 = third.querySelector('h2');
      if (h2) h2.textContent = '三面';
      const btn = third.querySelector('button');
      if (btn) btn.setAttribute('aria-label', '编辑 三面 阶段名称');
      second.after(third);
    }
    board.classList.add('ob-board');
    qsa('section', board).forEach((section, i) => {
      const stage = Store.STAGES[i];
      section.dataset.stage = stage.id;
      const header = section.querySelector(':scope > div:first-child');
      const nameWrap = header.querySelector(':scope > div:first-child');
      const h2 = nameWrap.querySelector('h2');
      if (h2) h2.textContent = ST().stageLabels[stage.id] || stage.label;
      const editBtn = nameWrap.querySelector('button');
      if (editBtn) { editBtn.classList.add('ob-rename'); editBtn.dataset.stage = stage.id; }
      const count = header.querySelector(':scope > div:last-child');
      if (count) count.classList.add('ob-count');
      const body = section.querySelector(':scope > div:last-child');
      if (body) body.classList.add('ob-body');
    });

    const searchInput = root.querySelector('input[placeholder^="搜索"]');
    if (searchInput) searchInput.classList.add('ob-search');

    const pill = Array.from(root.querySelectorAll('div')).find(d => /^显示\s*\d/.test((d.textContent || '').trim()) && d.className.includes('text-xs'));
    if (pill) pill.classList.add('ob-count-pill');

    qsa('button', root).filter(b => ['全部', '已收藏', '已匹配', '3 天内截止', '高匹配度', '已绑定简历', '未设置时间'].includes(b.textContent.trim())).forEach(b => {
      const map = { '全部': 'all', '已收藏': 'pinned', '已匹配': 'matched', '3 天内截止': 'soon', '高匹配度': 'high', '已绑定简历': 'resume', '未设置时间': 'notime' };
      b.classList.add('ob-filter');
      b.dataset.filter = map[b.textContent.trim()];
      b.dataset.on = '0';
    });

    qsa('button', root).filter(b => b.textContent.trim() === '卡片视图' || b.textContent.trim() === '表格视图').forEach(b => {
      if (b.textContent.trim() === '卡片视图') b.classList.add('ob-view-card');
      else b.classList.add('ob-view-table');
    });

    const tableWrap = document.createElement('div');
    tableWrap.className = 'ob-table-wrap';
    board.after(tableWrap);

    qsa('a[href="jobs-new.html"]').forEach(a => a.addEventListener('click', e => {
      e.preventDefault();
      openAddModal();
    }));

    initToolbar();
    initStageRename();
    bindDnD();
    renderAll();
  }

  function openAddModal() {
    const resumes = ST().resumes.map(r => '<option value="' + r.id + '">' + UI.esc(r.name) + '</option>').join('');
    const types = ['实习', '校招', '提前批', '补录', '暑期实习', '日常实习'];
    const body = '<div class="grid gap-4">' +
      '<div class="grid grid-cols-1 gap-3 sm:grid-cols-2"><label class="grid gap-1.5"><span class="text-sm font-medium text-muted-foreground">公司名称</span><input class="ob-f company h-10 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" placeholder="例如：字节跳动"></label>' +
      '<label class="grid gap-1.5"><span class="text-sm font-medium text-muted-foreground">岗位名称</span><input class="ob-f title h-10 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" placeholder="例如：产品经理实习生"></label></div>' +
      '<div class="grid grid-cols-1 gap-3 sm:grid-cols-3"><label class="grid gap-1.5"><span class="text-sm font-medium text-muted-foreground">城市</span><input class="ob-f city h-10 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" placeholder="例如：北京 / 上海"></label>' +
      '<label class="grid gap-1.5"><span class="text-sm font-medium text-muted-foreground">岗位类型</span><select class="ob-f type h-10 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15">' + types.map(t => '<option>' + t + '</option>').join('') + '</select></label>' +
      '<label class="grid gap-1.5"><span class="text-sm font-medium text-muted-foreground">截止日期</span><input type="date" class="ob-f deadline h-10 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"></label></div>' +
      '<label class="grid gap-1.5"><span class="text-sm font-medium text-muted-foreground">投递链接</span><input class="ob-f link h-10 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" placeholder="https://..."></label>' +
      '<label class="grid gap-1.5"><span class="text-sm font-medium text-muted-foreground">标签</span><input class="ob-f tags h-10 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" placeholder="例如：大厂、产品、秋招（逗号分隔）"></label>' +
      '<label class="grid gap-1.5"><span class="text-sm font-medium text-muted-foreground">岗位描述 JD</span><textarea class="ob-f jd min-h-28 w-full rounded-lg border border-blue-100 bg-white px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" placeholder="把招聘网站里的岗位职责、任职要求粘贴到这里"></textarea></label>' +
      '<label class="grid gap-1.5"><span class="text-sm font-medium text-muted-foreground">备注</span><textarea class="ob-f notes min-h-20 w-full rounded-lg border border-blue-100 bg-white px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" placeholder="记录内推人、笔试时间、AI 提醒、关注点等"></textarea></label>' +
      '<label class="grid gap-1.5"><span class="text-sm font-medium text-muted-foreground">绑定简历版本</span><select class="ob-f resumeId h-10 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"><option value="">不绑定</option>' + resumes + '</select></label></div>';
    const m = UI.modal({ title: '录入一个新的投递目标', subtitle: '保存后会进入我的投递的「待投递」阶段', body, footer: '<div class="flex justify-end gap-2"><button type="button" class="ob-cancel inline-flex min-h-9 items-center justify-center rounded-lg border border-[#D9E6FF] bg-white px-4 py-1.5 text-sm font-medium text-slate-900 transition-all hover:bg-blue-50 hover:text-primary">取消</button><button type="button" class="ob-save inline-flex min-h-9 items-center justify-center gap-2 rounded-lg bg-primary px-5 py-1.5 text-sm font-medium text-white shadow-[0_10px_22px_rgba(37,99,235,0.22)] hover:bg-blue-700">' + UI.icon('save', 'h-4 w-4') + '保存岗位</button></div>' });
    m.box.querySelector('.ob-save').addEventListener('click', () => {
      const company = m.box.querySelector('.ob-f.company').value.trim();
      const title = m.box.querySelector('.ob-f.title').value.trim();
      if (!company || !title) { UI.toast('请填写公司名称和岗位名称', 'error'); return; }
      const job = {
        id: Store.uid('job'),
        company,
        title,
        city: m.box.querySelector('.ob-f.city').value.trim(),
        type: m.box.querySelector('.ob-f.type').value,
        deadline: m.box.querySelector('.ob-f.deadline').value || '',
        link: m.box.querySelector('.ob-f.link').value.trim(),
        tags: m.box.querySelector('.ob-f.tags').value.split(/[,，]/).map(s => s.trim()).filter(Boolean),
        jd: m.box.querySelector('.ob-f.jd').value.trim(),
        notes: m.box.querySelector('.ob-f.notes').value.trim(),
        resumeId: m.box.querySelector('.ob-f.resumeId').value || '',
        status: 'todo',
        pinned: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      Store.update(s => { s.jobs.unshift(job); });
      m.close();
      UI.toast('岗位已添加', 'success');
      renderAll();
    });
    m.box.querySelector('.ob-cancel').addEventListener('click', () => m.close());
  }

  function openTimeEditor(job) {
    if (!job) return;
    const rows = Store.STAGES.map(s => {
      const val = Store.getStageTime(job, s.id);
      return '<label class="grid grid-cols-[88px_minmax(0,1fr)] items-center gap-2"><span class="text-xs font-medium text-muted-foreground">' + UI.esc(Store.getStageLabel(s.id)) + '</span><input type="datetime-local" class="ob-tl-' + s.id + ' h-9 w-full rounded-lg border border-blue-100 bg-white px-2 text-xs" value="' + (val ? Store.formatTime(val).replace(' ', 'T') : '') + '"></label>';
    }).join('');
    const m = UI.modal({
      title: '各阶段时间线',
      subtitle: job.company + ' · ' + job.title,
      body: '<div class="grid gap-2.5">' + rows + '</div><p class="mt-3 text-xs leading-5 text-muted-foreground">留空表示该阶段未发生或时间未知。把阶段切换到某一栏时，也会自动补记当天时间。</p>',
      footer: '<div class="flex justify-end"><button type="button" class="ob-te-save inline-flex h-9 items-center justify-center rounded-lg bg-primary px-4 text-xs font-medium text-white shadow-[0_10px_22px_rgba(37,99,235,0.22)] hover:bg-blue-700">保存时间线</button></div>',
      size: 'max-w-xl'
    });
    m.box.querySelector('.ob-te-save').addEventListener('click', () => {
      Store.update(s => {
        const j = s.jobs.find(x => x.id === job.id);
        if (!j) return;
        Store.STAGES.forEach(stage => {
          const input = m.box.querySelector('.ob-tl-' + stage.id);
          const raw = input ? input.value : '';
          Store.setStageTime(j, stage.id, raw ? new Date(raw).toISOString() : '');
        });
        j.updatedAt = new Date().toISOString();
      });
      m.close();
      UI.toast('时间线已更新', 'success');
      renderAll();
    });
  }

  function openSummaryModal(job) {
    if (!job) return;
    const summaries = Store.getSummariesForJob(job.id).sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
    const stageOptions = Store.STAGES.map(s => '<option value="' + s.id + '">' + UI.esc(ST().stageLabels[s.id] || s.label) + '</option>').join('');
    const m = UI.modal({
      title: '投递总结',
      subtitle: job.company + ' · ' + job.title + '，当前阶段：' + UI.esc(Store.getStageLabel(job.status)) + '，最多保存 5 份总结。',
      body: '<div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]"><div class="ob-sum-list space-y-3">' + summaries.map(summaryItem).join('') + (summaries.length ? '' : '<div class="rounded-lg border border-dashed bg-slate-50 p-5 text-sm leading-6 text-muted-foreground">还没有投递总结。你可以在任一阶段记录投递进展、笔试面试反馈、复盘动作和下一步计划。</div>') + '</div>' +
        '<form class="ob-sum-form h-fit rounded-lg border bg-slate-50 p-4"><p class="font-semibold">新增总结</p><div class="mt-3 grid gap-2"><label class="text-sm font-medium text-muted-foreground">投递阶段</label><select class="ob-s-stage h-9 w-full rounded-lg border border-blue-100 bg-white px-2 text-xs">' + stageOptions + '</select></div>' +
        '<div class="mt-3 grid gap-2"><label class="text-sm font-medium text-muted-foreground">标题</label><input class="ob-s-title h-9 w-full rounded-lg border border-blue-100 bg-white px-2 text-xs" maxlength="80" placeholder="例如：笔试准备、投递反馈或一面复盘"></div>' +
        '<div class="mt-3 grid gap-2"><label class="text-sm font-medium text-muted-foreground">正文</label><textarea class="ob-s-content min-h-36 w-full rounded-lg border border-blue-100 bg-white px-2 py-2 text-xs leading-6" maxlength="5000" placeholder="记录投递进展、沟通反馈、笔面试表现、暴露短板和下一步动作"></textarea></div>' +
        '<button type="submit" class="mt-4 inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-primary text-xs font-medium text-white shadow-[0_10px_22px_rgba(37,99,235,0.22)] hover:bg-blue-700">' + UI.icon('save', 'h-3.5 w-3.5') + '保存总结</button></form></div>',
      size: 'max-w-5xl'
    });
    m.box.querySelector('.ob-sum-form').addEventListener('submit', e => {
      e.preventDefault();
      if (summaries.length >= 5) { UI.toast('最多保存 5 份总结', 'error'); return; }
      const title = m.box.querySelector('.ob-s-title').value.trim();
      const content = m.box.querySelector('.ob-s-content').value.trim();
      if (!title || !content) { UI.toast('请填写标题和正文', 'error'); return; }
      const sum = { id: Store.uid('sum'), jobId: job.id, interviewStage: m.box.querySelector('.ob-s-stage').value, title, content, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
      Store.update(s => { s.summaries.unshift(sum); });
      m.close();
      UI.toast('投递总结已保存', 'success');
      openSummaryModal(job);
    });
  }

  function summaryItem(s) {
    const stage = Store.STAGES.find(x => x.id === s.interviewStage) || Store.STAGES[0];
    return '<div class="rounded-lg border bg-white p-4"><div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div class="min-w-0"><div class="mb-2 flex flex-wrap items-center gap-2">' + UI.badge(UI.esc(ST().stageLabels[s.interviewStage] || stage.label)) + '<span class="text-xs text-muted-foreground">' + UI.esc(Store.formatDate(s.updatedAt || s.createdAt)) + '</span></div><h3 class="break-words text-lg font-semibold leading-7">' + UI.esc(s.title) + '</h3></div><div class="flex shrink-0 gap-1.5"><button type="button" class="ob-sum-del inline-flex h-7 items-center justify-center rounded-md px-2 text-xs text-muted-foreground transition-colors hover:bg-rose-50 hover:text-rose-600" data-id="' + s.id + '">删除</button></div></div><p class="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-700">' + UI.esc(s.content) + '</p></div>';
  }

  function openReportModal(job) {
    const report = Store.getReportForJob(job.id);
    if (!report) { location.href = 'ai-match.html?job=' + job.id; return; }
    const r = report.report || {};
    UI.modal({
      title: 'AI 匹配分析结果',
      subtitle: job.company + ' · ' + job.title,
      body: '<div class="space-y-5"><div class="flex items-center gap-4 rounded-lg border border-blue-100 bg-blue-50/60 p-4"><div class="grid h-20 w-20 shrink-0 place-items-center rounded-full border-4 border-primary/20 bg-white text-center"><span class="text-2xl font-bold text-primary">' + report.score + '</span><span class="text-xs text-muted-foreground">分</span></div><div><h3 class="font-semibold">整体匹配度' + (report.score >= 80 ? '较高' : report.score >= 60 ? '中等' : '偏低') + '</h3><p class="mt-1 text-sm leading-6 text-muted-foreground">' + UI.esc(r.summary || '') + '</p></div></div>' +
        '<div class="grid gap-4 md:grid-cols-3"><div class="rounded-lg border border-emerald-100 bg-emerald-50/50 p-4"><h4 class="mb-2 text-sm font-semibold text-emerald-700">优势</h4><ul class="space-y-1.5 text-sm leading-6 text-slate-700">' + (r.strengths || []).map(s => '<li class="flex gap-2"><span class="text-emerald-600">+</span>' + UI.esc(s) + '</li>').join('') + '</ul></div>' +
        '<div class="rounded-lg border border-amber-100 bg-amber-50/50 p-4"><h4 class="mb-2 text-sm font-semibold text-amber-700">差距</h4><ul class="space-y-1.5 text-sm leading-6 text-slate-700">' + (r.gaps || []).map(s => '<li class="flex gap-2"><span class="text-amber-600">-</span>' + UI.esc(s) + '</li>').join('') + '</ul></div>' +
        '<div class="rounded-lg border border-blue-100 bg-blue-50/50 p-4"><h4 class="mb-2 text-sm font-semibold text-primary">建议</h4><ul class="space-y-1.5 text-sm leading-6 text-slate-700">' + (r.suggestions || []).map(s => '<li class="flex gap-2">' + UI.icon('checkCircle', 'h-4 w-4 shrink-0 text-primary') + '<span>' + UI.esc(s) + '</span></li>').join('') + '</ul></div></div></div>',
      footer: '<div class="flex justify-end"><a class="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white shadow-[0_10px_22px_rgba(37,99,235,0.22)] hover:bg-blue-700" href="resumes-optimize.html?job=' + job.id + '&report=' + report.id + '">' + UI.icon('wandSparkles', 'h-4 w-4') + '基于该报告优化简历</a></div>',
      size: 'max-w-3xl'
    });
  }

  function openPrepModal(job) {
    const stage = Store.getStage(job.status);
    const t = timeSummary(job);
    const tags = (job.tags || []).slice(0, 2).join('、') || '目标岗位';
    const items = [
      '梳理 ' + job.company + ' ' + job.title + ' 的核心业务与最近动态',
      '重读岗位 JD，准备 2-3 个与 ' + tags + ' 相关的项目案例',
      '复习常见面试题并准备 STAR 结构的自我介绍',
      '确认 ' + (t.detail && t.detail !== '时间未定' ? t.detail + ' 的面试时间' : stage.label + '邀约时间') + '，提前测试设备'
    ];
    UI.modal({
      title: '面试准备',
      subtitle: job.company + ' · ' + job.title + '（' + UI.esc(Store.getStageLabel(job.status)) + '）',
      body: '<div class="space-y-3">' + items.map((it, i) => '<div class="flex items-start gap-3 rounded-lg border border-blue-50 bg-slate-50/70 p-3"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-white">' + (i + 1) + '</span><p class="text-sm leading-6 text-slate-700">' + UI.esc(it) + '</p></div>').join('') + '</div>',
      footer: '<div class="flex justify-end"><a class="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white shadow-[0_10px_22px_rgba(37,99,235,0.22)] hover:bg-blue-700" href="resumes-optimize.html?job=' + job.id + '">' + UI.icon('target', 'h-4 w-4') + '去优化简历</a></div>',
      size: 'max-w-xl'
    });
  }

  window.Page = { init };
})();
