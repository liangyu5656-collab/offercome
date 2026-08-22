(function () {
  var PAGE_SIZE = 30;
  var allItems = [];
  var filteredItems = [];
  var page = 0;
  var totalPages = 1;
  var cacheData = null;
  var loading = false;

  var search = '';
  var city = '';
  var locationText = '';
  var education = '';
  var batch = 'all';
  var industry = 'all';
  var nature = 'all';
  var season = 'all';
  var written = 'all';
  var view = 'table';
  var activeChips = new Set();

  function init() {
    var main = document.querySelector('main');
    if (!main) return;
    main.innerHTML = '<div class="animate-fade-up"><div id="ob-feishu-library"></div></div>';
    loadLibrary();
  }

  async function loadLibrary() {
    loading = true;
    render();
    try {
      var res = await fetch('/api/feishu-resume-library', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      cacheData = await res.json();
      allItems = cacheData.items || [];
      if (cacheData.stale) UI.toast('飞书数据暂未更新，当前展示最近缓存', 'error');
    } catch (e) {
      console.warn('Feishu library load failed', e);
      allItems = [];
      cacheData = { updatedAt: '', sourceName: '飞书秋招简历库', recordCount: 0, stale: true, syncError: String(e) };
      UI.toast('飞书简历库加载失败', 'error');
    }
    loading = false;
    applyFilters();
    render();
  }

  function unique(values) {
    var seen = {};
    return (values || []).filter(function(value) {
      if (value == null || value === '' || seen[value]) return false;
      seen[value] = true;
      return true;
    }).sort(function(a, b) { return String(a).localeCompare(String(b), 'zh-CN'); });
  }

  function allValues(getter) {
    var values = [];
    allItems.forEach(function(item) {
      var value = getter(item);
      if (Array.isArray(value)) values = values.concat(value);
      else values.push(value);
    });
    return unique(values);
  }

  function getFilterOptions() {
    return {
      batches: allValues(function(item) { return item.batch || item.recruitTypes || []; }),
      industries: allValues(function(item) { return item.industries || []; }),
      natures: allValues(function(item) { return item.companyNature; }),
      seasons: unique(allValues(function(item) { return item.targetYears || []; }))
    };
  }

  function applyFilters() {
    var opts = getFilterOptions();
    var query = search.trim().toLowerCase();
    var cityLower = city.trim().toLowerCase();
    var locationLower = locationText.trim().toLowerCase();
    var educationLower = education.trim().toLowerCase();
    var now = Date.now();
    var weekAgo = now - 7 * 24 * 60 * 60 * 1000;

    filteredItems = allItems.filter(function(item) {
      if (batch !== 'all' && !(item.batch || item.recruitTypes || []).includes(batch)) return false;
      if (industry !== 'all' && !(item.industries || []).includes(industry)) return false;
      if (nature !== 'all' && item.companyNature !== nature) return false;
      if (season !== 'all' && !(item.targetYears || []).includes(parseInt(season, 10))) return false;
      if (written === 'yes' && !item.hasWrittenTest) return false;
      if (written === 'no' && item.hasWrittenTest) return false;
      if (educationLower && String(item.education || '').toLowerCase().indexOf(educationLower) < 0) return false;

      if (query) {
        var haystack = [
          item.companyName,
          item.positionsText,
          (item.locations || []).join(' '),
          (item.industries || []).join(' '),
          item.companyNature,
          item.source,
          item.education,
          item.major,
          item.deadlineText,
          item.noteText
        ].join(' ').toLowerCase();
        if (haystack.indexOf(query) < 0) return false;
      }

      if (cityLower && !(item.locations || []).some(function(l) { return String(l).toLowerCase().indexOf(cityLower) >= 0; })) return false;
      if (locationLower && !(item.locations || []).some(function(l) { return String(l).toLowerCase().indexOf(locationLower) >= 0; })) return false;

      if (activeChips.has('央国企') && item.companyNature !== '央国企') return false;
      if (activeChips.has('有笔试') && !item.hasWrittenTest) return false;
      if (activeChips.has('免笔试') && item.hasWrittenTest) return false;
      if (activeChips.has('2027届') && !(item.targetYears || []).includes(2027)) return false;
      if (activeChips.has('近7天更新')) {
        var updatedAt = item.sourceUpdatedAt || item.createdAt;
        var timestamp = Date.parse(updatedAt);
        if (!timestamp || timestamp < weekAgo) return false;
      }

      return true;
    });

    filteredItems.sort(function(a, b) {
      return String(b.sourceUpdatedAt || b.createdAt).localeCompare(String(a.sourceUpdatedAt || a.createdAt));
    });

    totalPages = Math.ceil(filteredItems.length / PAGE_SIZE) || 1;
    if (page >= totalPages) page = 0;
  }

  function getPageItems() {
    var start = page * PAGE_SIZE;
    return filteredItems.slice(start, start + PAGE_SIZE);
  }

  function buildHeader() {
    var sourceName = cacheData && cacheData.sourceName ? cacheData.sourceName : '飞书秋招简历库';
    return '<div class="mb-6 flex min-w-0 flex-col gap-4 md:flex-row md:items-end md:justify-between">' +
      '<div class="min-w-0 max-w-3xl">' +
        '<p class="mb-2 text-sm font-medium text-primary">校招信息库看板</p>' +
        '<h1 class="break-words text-2xl font-semibold tracking-normal text-foreground sm:text-3xl">从飞书同步真实校招机会</h1>' +
        '<p class="mt-2 break-words text-sm leading-6 text-muted-foreground sm:text-base">数据来源：' + UI.esc(sourceName) + '，字段已按投递工作台重新整理。</p>' +
      '</div>' +
      '<button type="button" class="ob-refresh inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#D9E6FF] bg-white/90 px-4 py-2 text-sm font-medium text-slate-900 shadow-sm hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50/80 hover:text-primary">' +
        UI.icon('refreshCw', 'h-4 w-4') + '刷新飞书数据' +
      '</button>' +
    '</div>';
  }

  function buildStats() {
    var companies = unique(allItems.map(function(item) { return item.companyName; }));
    var locations = unique(allItems.map(function(item) { return item.locations || []; }).flat());
    var writtenCount = allItems.filter(function(item) { return item.hasWrittenTest; }).length;
    var updatedAt = cacheData && cacheData.updatedAt ? cacheData.updatedAt.slice(0, 16).replace('T', ' ') : '';
    return '<section class="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">' +
      statCard('总岗位', allItems.length, '来自飞书当前视图', 'blue') +
      statCard('覆盖公司', companies.length, '企业数量', 'violet') +
      statCard('有笔试', writtenCount, '明确标注笔试的岗位', 'amber') +
      statCard('更新时间', updatedAt || '同步中', '每日自动更新', 'emerald') +
    '</section>';
  }

  function statCard(label, value, desc, tone) {
    var palettes = {
      blue: 'from-blue-500 to-blue-600',
      violet: 'from-violet-500 to-violet-600',
      amber: 'from-amber-500 to-orange-600',
      emerald: 'from-emerald-500 to-teal-600'
    };
    var palette = palettes[tone] || palettes.blue;
    return '<div class="min-w-0 rounded-lg border border-[#E5EDFF] bg-white/95 p-4 shadow-soft backdrop-blur transition-all duration-200">' +
      '<div class="flex items-center gap-3">' +
        '<span class="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-gradient-to-br ' + palette + ' text-white shadow-sm">' + UI.icon(tone === 'amber' ? 'calendarClock' : tone === 'emerald' ? 'refreshCw' : tone === 'violet' ? 'building2' : 'briefcase', 'h-5 w-5') + '</span>' +
        '<div class="min-w-0">' +
          '<p class="text-sm text-muted-foreground">' + UI.esc(label) + '</p>' +
          '<p class="truncate text-2xl font-semibold leading-tight">' + UI.esc(value) + '</p>' +
          '<p class="mt-1 truncate text-xs text-muted-foreground">' + UI.esc(desc) + '</p>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function buildFilterPanel(opts) {
    var chips = ['央国企', '有笔试', '免笔试', '2027届', '近7天更新'];
    return '<section class="mb-5 rounded-lg border border-blue-100 bg-white/92 p-4 shadow-sm">' +
      '<div class="flex flex-wrap items-center gap-2">' +
        '<div class="relative min-w-[220px] flex-1">' +
          '<span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">' + UI.icon('search', 'h-4 w-4') + '</span>' +
          '<input class="ob-search h-10 w-full rounded-lg border border-blue-100 bg-white pl-9 pr-3 text-sm outline-none focus:border-primary" placeholder="搜索公司、岗位、行业、学历、专业" value="' + UI.esc(search) + '">' +
        '</div>' +
        '<input class="ob-city h-10 w-[140px] rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus:border-primary" placeholder="城市" value="' + UI.esc(city) + '">' +
        '<input class="ob-location h-10 w-[150px] rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus:border-primary" placeholder="工作地点" value="' + UI.esc(locationText) + '">' +
        '<input class="ob-education h-10 w-[130px] rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus:border-primary" placeholder="学历" value="' + UI.esc(education) + '">' +
        '<button type="button" class="ob-search-run inline-flex h-10 items-center gap-1 rounded-lg bg-primary px-4 text-sm font-medium text-white shadow-[0_10px_22px_rgba(37,99,235,0.22)] hover:bg-blue-700">' + UI.icon('search', 'h-4 w-4') + '筛选</button>' +
      '</div>' +
      '<div class="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">' +
        selectFilter('ob-batch', '批次', [['all', '全部批次']].concat(opts.batches.map(function(v) { return [v, v]; })), batch) +
        selectFilter('ob-industry', '行业分类', [['all', '全部行业']].concat(opts.industries.map(function(v) { return [v, v]; })), industry) +
        selectFilter('ob-nature', '企业性质', [['all', '全部性质']].concat(opts.natures.map(function(v) { return [v, v]; })), nature) +
        selectFilter('ob-season', '届别', [['all', '全部届别']].concat(opts.seasons.map(function(v) { return [String(v), v + ' 届']; })), season) +
        selectFilter('ob-written', '笔试情况', [['all', '全部笔试'], ['yes', '有笔试'], ['no', '免笔试']], written) +
      '</div>' +
      '<div class="mt-3 flex flex-wrap items-center gap-1.5">' +
        chips.map(function(label) {
          var active = activeChips.has(label);
          return '<button type="button" class="ob-chip h-8 rounded-full border px-3 text-xs font-semibold ' + (active ? 'border-transparent bg-primary text-primary-foreground' : 'border-[#D9E6FF] bg-white text-slate-600 hover:border-blue-200 hover:bg-blue-50 hover:text-primary') + '" data-chip="' + UI.esc(label) + '">' + UI.esc(label) + '</button>';
        }).join('') +
        '<div class="flex-1"></div>' +
        '<button type="button" class="ob-reset inline-flex h-8 items-center gap-1 rounded-lg border border-[#D9E6FF] bg-white px-3 text-xs font-medium text-slate-600 hover:bg-blue-50 hover:text-primary">' + UI.icon('x', 'h-3.5 w-3.5') + '重置筛选</button>' +
        '<div class="flex rounded-lg border border-blue-200 bg-blue-50/80 p-0.5">' +
          '<button type="button" class="ob-view-table h-8 rounded-md px-3 text-xs font-semibold ' + (view === 'table' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-primary/70 hover:text-primary') + '">表格</button>' +
          '<button type="button" class="ob-view-card h-8 rounded-md px-3 text-xs font-semibold ' + (view === 'card' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-primary/70 hover:text-primary') + '">卡片</button>' +
        '</div>' +
      '</div>' +
    '</section>';
  }

  function selectFilter(cls, label, pairs, value) {
    return '<label class="grid gap-1"><span class="text-xs font-medium text-muted-foreground">' + UI.esc(label) + '</span><select class="' + cls + ' h-10 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus:border-primary">' +
      pairs.map(function(pair) {
        return '<option value="' + UI.esc(pair[0]) + '"' + (pair[0] === value ? ' selected' : '') + '>' + UI.esc(pair[1]) + '</option>';
      }).join('') +
    '</select></label>';
  }

  function buildList(pageItems) {
    if (loading && !allItems.length) return '<section class="rounded-lg border border-dashed bg-white/70 p-10 text-center text-sm text-muted-foreground">正在从飞书同步校招信息库，首次同步约需数秒...</section>';
    if (!filteredItems.length) return '<section class="rounded-lg border border-dashed bg-white/70 p-10 text-center text-sm leading-6 text-muted-foreground">当前条件下没有匹配岗位，可调整筛选条件或刷新飞书数据。</section>';
    return '<section class="overflow-hidden rounded-lg border border-[#E5EDFF] bg-white/95 shadow-soft">' +
      (view === 'table' ? buildTable(pageItems) : buildCards(pageItems)) +
    '</section>';
  }

  function buildTable(list) {
    return '<div class="scrollbar-thin overflow-x-auto"><table class="w-full min-w-[1180px] table-fixed border-collapse text-sm"><colgroup>' +
      '<col class="w-[24%]"><col class="w-[14%]"><col class="w-[12%]"><col class="w-[14%]"><col class="w-[12%]"><col class="w-[10%]"><col class="w-[14%]"></colgroup>' +
      '<thead class="bg-blue-50/70 text-left text-xs font-bold text-muted-foreground"><tr class="h-11">' +
        '<th class="px-3 py-3">公司 / 岗位</th><th class="px-3 py-3">工作地点</th><th class="px-3 py-3">批次 / 性质</th><th class="px-3 py-3">行业</th><th class="px-3 py-3">届别 / 学历</th><th class="px-3 py-3">截止 / 笔试</th><th class="px-3 py-3 text-right">操作</th>' +
      '</tr></thead><tbody class="divide-y divide-blue-50">' + list.map(tableRow).join('') + '</tbody></table></div>';
  }

  function tableRow(item) {
    var yearText = item.targetYears && item.targetYears.length ? item.targetYears[0] + ' 届' : '-';
    var link = item.applyUrl || item.announcementUrl || '';
    return '<tr class="h-[86px] bg-white/95 align-middle hover:bg-blue-50/30">' +
      '<td class="px-3 py-3 align-middle"><p class="truncate font-semibold text-slate-950">' + UI.esc(item.companyName) + '</p><p class="mt-1 line-clamp-2 text-xs leading-5 text-slate-600">' + UI.esc(item.positionsText) + '</p></td>' +
      '<td class="px-3 py-3 align-middle text-muted-foreground"><span class="line-clamp-2">' + UI.esc((item.locations || []).join(' / ')) + '</span></td>' +
      '<td class="px-3 py-3 align-middle"><div class="line-clamp-2">' + UI.esc((item.batch || []).join(' / ')) + '</div>' + (item.companyNature ? '<div class="mt-1 text-xs text-slate-500">' + UI.esc(item.companyNature) + '</div>' : '') + '</td>' +
      '<td class="px-3 py-3 align-middle"><div class="line-clamp-2">' + UI.esc((item.industries || []).join(' / ')) + '</div></td>' +
      '<td class="px-3 py-3 align-middle"><div class="inline-flex items-center rounded-md border border-transparent bg-blue-50 px-2 py-0.5 text-xs font-medium text-primary">' + yearText + '</div><div class="mt-1 line-clamp-1 text-xs text-muted-foreground">' + UI.esc(item.education || '-') + '</div></td>' +
      '<td class="px-3 py-3 align-middle"><span class="line-clamp-1 font-medium text-slate-700">' + UI.esc(item.deadlineText || '尽快投递') + '</span>' + (item.hasWrittenTest ? '<span class="mt-1 inline-flex rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-700">有笔试</span>' : '<span class="mt-1 inline-flex rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700">免笔试</span>') + '</td>' +
      '<td class="px-3 py-3 align-middle text-right"><div class="flex items-center justify-end gap-1.5">' +
        (item.announcementUrl ? '<a class="inline-flex h-8 items-center gap-1 rounded-lg border border-[#D9E6FF] bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-blue-50 hover:text-primary" target="_blank" rel="noopener noreferrer" href="' + UI.esc(item.announcementUrl) + '">公告</a>' : '') +
        (link ? '<a class="inline-flex h-8 items-center gap-1 rounded-lg border border-input bg-white px-3 py-1.5 text-xs font-medium shadow-sm hover:bg-blue-50/60" target="_blank" rel="noopener noreferrer" href="' + UI.esc(link) + '">投递</a>' : '') +
        '<button type="button" class="ob-add inline-flex h-8 items-center gap-1 rounded-lg border border-[#D9E6FF] bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-primary" data-id="' + UI.esc(item.id) + '">加入</button>' +
      '</div></td></tr>';
  }

  function buildCards(list) {
    return '<div class="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-3">' + list.map(cardItem).join('') + '</div>';
  }

  function cardItem(item) {
    var yearText = item.targetYears && item.targetYears.length ? item.targetYears[0] + ' 届' : '-';
    var link = item.applyUrl || item.announcementUrl || '';
    var tags = [item.companyNature, (item.batch || []).join(' / '), item.hasWrittenTest ? '有笔试' : '免笔试'].filter(Boolean);
    return '<div class="group rounded-lg border border-[#E5EDFF] bg-white p-4 shadow-sm hover:-translate-y-0.5 hover:shadow-soft">' +
      '<div class="flex items-start justify-between gap-3">' +
        '<div class="min-w-0"><h3 class="truncate text-base font-semibold">' + UI.esc(item.companyName) + '</h3><p class="mt-1 line-clamp-2 text-sm leading-6 text-muted-foreground">' + UI.esc(item.positionsText) + '</p></div>' +
        '<span class="shrink-0 rounded-md bg-blue-50 px-2 py-1 text-xs font-medium text-primary">' + yearText + '</span>' +
      '</div>' +
      '<div class="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">' +
        UI.icon('mapPin', 'h-3.5 w-3.5') + UI.esc((item.locations || []).join(' / ') || '-') +
        '<span class="mx-1">|</span>' + UI.esc((item.industries || []).join(' / ') || '-') +
      '</div>' +
      '<div class="mt-2 flex flex-wrap gap-1.5">' + tags.slice(0, 5).map(function(tag) { return '<span class="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">' + UI.esc(tag) + '</span>'; }).join('') + '</div>' +
      '<div class="mt-3 flex items-center justify-between gap-2">' +
        '<div class="min-w-0"><p class="truncate text-xs text-muted-foreground">' + UI.esc(item.deadlineText || '尽快投递') + '</p><p class="mt-1 truncate text-xs text-muted-foreground">' + UI.esc(item.education || '-') + '</p></div>' +
        '<div class="flex shrink-0 gap-1.5">' +
          (item.announcementUrl ? '<a class="inline-flex h-8 items-center gap-1 rounded-lg border border-[#D9E6FF] bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-blue-50 hover:text-primary" target="_blank" href="' + UI.esc(item.announcementUrl) + '">公告</a>' : '') +
          (link ? '<a class="inline-flex h-8 items-center gap-1 rounded-lg border border-[#D9E6FF] bg-white px-2.5 text-xs font-medium hover:bg-blue-50" target="_blank" href="' + UI.esc(link) + '">投递</a>' : '') +
          '<button type="button" class="ob-add inline-flex h-8 items-center gap-1 rounded-lg border border-[#D9E6FF] bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-primary" data-id="' + UI.esc(item.id) + '">加入</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function buildPagination() {
    var canPrev = page > 0;
    var canNext = page < totalPages - 1;
    return '<section class="mt-4 flex items-center justify-center gap-2">' +
      '<button type="button" class="ob-prev inline-flex h-9 items-center gap-1 rounded-lg border border-[#D9E6FF] bg-white px-4 text-sm font-medium text-slate-600 hover:bg-blue-50' + (canPrev ? '' : ' opacity-40') + '">' + UI.icon('chevronLeft', 'h-4 w-4') + '上一页</button>' +
      '<span class="px-3 text-sm text-muted-foreground">' + (page + 1) + ' / ' + totalPages + ' · 共 ' + filteredItems.length + ' 条</span>' +
      '<button type="button" class="ob-next inline-flex h-9 items-center gap-1 rounded-lg border border-[#D9E6FF] bg-white px-4 text-sm font-medium text-slate-600 hover:bg-blue-50' + (canNext ? '' : ' opacity-40') + '">下一页' + UI.icon('chevronRight', 'h-4 w-4') + '</button>' +
    '</section>';
  }

  function render() {
    var root = document.getElementById('ob-feishu-library');
    if (!root) return;
    var opts = getFilterOptions();
    var pageItems = getPageItems();
    root.innerHTML = buildHeader() + buildStats() + buildFilterPanel(opts) + buildList(pageItems) + buildPagination();
    bindEvents(root);
  }

  function bindEvents(root) {
    var refreshBtn = root.querySelector('.ob-refresh');
    if (refreshBtn) refreshBtn.addEventListener('click', refreshLibrary);

    var searchBtn = root.querySelector('.ob-search-run');
    if (searchBtn) searchBtn.addEventListener('click', function() {
      var searchEl = root.querySelector('.ob-search');
      if (searchEl) search = searchEl.value;
      page = 0;
      applyFilters();
      render();
    });

    var searchEl = root.querySelector('.ob-search');
    if (searchEl) searchEl.addEventListener('keydown', function(e) {
      if (e.key === 'Enter') {
        search = e.target.value;
        page = 0;
        applyFilters();
        render();
      }
    });

    ['.ob-city', '.ob-location', '.ob-education'].forEach(function(cls) {
      var el = root.querySelector(cls);
      if (!el) return;
      el.addEventListener('keydown', function(e) {
        if (e.key === 'Enter') {
          if (cls === '.ob-city') city = e.target.value;
          if (cls === '.ob-location') locationText = e.target.value;
          if (cls === '.ob-education') education = e.target.value;
          page = 0;
          applyFilters();
          render();
        }
      });
    });

    var batchEl = root.querySelector('.ob-batch');
    if (batchEl) batchEl.addEventListener('change', function() { batch = batchEl.value; page = 0; applyFilters(); render(); });
    var industryEl = root.querySelector('.ob-industry');
    if (industryEl) industryEl.addEventListener('change', function() { industry = industryEl.value; page = 0; applyFilters(); render(); });
    var natureEl = root.querySelector('.ob-nature');
    if (natureEl) natureEl.addEventListener('change', function() { nature = natureEl.value; page = 0; applyFilters(); render(); });
    var seasonEl = root.querySelector('.ob-season');
    if (seasonEl) seasonEl.addEventListener('change', function() { season = seasonEl.value; page = 0; applyFilters(); render(); });
    var writtenEl = root.querySelector('.ob-written');
    if (writtenEl) writtenEl.addEventListener('change', function() { written = writtenEl.value; page = 0; applyFilters(); render(); });

    root.querySelectorAll('.ob-chip').forEach(function(chip) {
      chip.addEventListener('click', function() {
        var key = chip.dataset.chip;
        if (activeChips.has(key)) activeChips.delete(key);
        else activeChips.add(key);
        page = 0;
        applyFilters();
        render();
      });
    });

    var resetBtn = root.querySelector('.ob-reset');
    if (resetBtn) resetBtn.addEventListener('click', function() {
      search = ''; city = ''; locationText = ''; education = '';
      batch = 'all'; industry = 'all'; nature = 'all'; season = 'all'; written = 'all';
      activeChips = new Set();
      page = 0;
      applyFilters();
      render();
    });

    var tableBtn = root.querySelector('.ob-view-table');
    var cardBtn = root.querySelector('.ob-view-card');
    if (tableBtn) tableBtn.addEventListener('click', function() { view = 'table'; render(); });
    if (cardBtn) cardBtn.addEventListener('click', function() { view = 'card'; render(); });

    var prevBtn = root.querySelector('.ob-prev');
    var nextBtn = root.querySelector('.ob-next');
    if (prevBtn) prevBtn.addEventListener('click', function() { if (page > 0) { page--; render(); window.scrollTo(0, 0); } });
    if (nextBtn) nextBtn.addEventListener('click', function() { if (page < totalPages - 1) { page++; render(); window.scrollTo(0, 0); } });

    root.querySelectorAll('.ob-add').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var item = allItems.find(function(x) { return x.id === btn.dataset.id; });
        if (item) addJob(item);
      });
    });
  }

  function refreshLibrary() {
    UI.toast('正在同步飞书简历库...', 'success');
    fetch('/api/feishu-resume-library/sync', { cache: 'no-store' })
      .then(function(res) { return res.json(); })
      .then(function(data) {
        if (!data.ok) throw new Error(data.error || '同步失败');
        UI.toast('飞书简历库已更新', 'success');
      })
      .catch(function(e) { UI.toast('同步失败：' + (e.message || e), 'error'); })
      .finally(function() { loadLibrary(); });
  }

  function addJob(item) {
    if (!item) return;
    var exists = Store.state.jobs.find(function(job) {
      return job.company === item.companyName && job.title === item.positionsText;
    });
    if (exists) {
      UI.toast('该岗位已在投递列表中', 'error');
      return;
    }
    Store.update(function(state) {
      state.jobs.unshift({
        id: Store.uid('job'),
        company: item.companyName || '',
        title: item.positionsText || '',
        city: (item.locations || []).join(' / '),
        type: item.recruitType || '校招',
        deadline: item.deadlineAt || '',
        link: item.applyUrl || item.announcementUrl || '',
        notes: item.noteText || '',
        tags: item.tags || [],
        resumeId: '',
        status: 'todo',
        pinned: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    });
    UI.toast('已加入我的投递', 'success');
  }

  window.Page = { init: init };
})();
