(function () {
  let accent = '#2563eb';
  let template = 'standard';
  const data = {
    name: '', phone: '', email: '', city: '', avatar: '',
    targetCity: '', targetJob: '', salary: '', onboard: '',
    education: [], internship: [], project: [], campus: [], honor: [], skill: [],
    summary: ''
  };

  function input(label, key, placeholder, type) {
    return '<label class="grid gap-1.5"><span class="text-xs font-medium text-muted-foreground">' + label + '</span><input class="ob-b-field h-10 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" data-key="' + key + '" type="' + (type || 'text') + '" placeholder="' + (placeholder || '') + '" value="' + UI.esc(data[key] || '') + '"></label>';
  }

  function repeatBlock(type, item) {
    const fields = {
      education: [['school', '学校名称'], ['major', '专业'], ['degree', '学历'], ['period', '时间'], ['desc', '描述']],
      internship: [['company', '公司名称'], ['title', '职位名称'], ['period', '时间'], ['desc', '描述']],
      project: [['name', '项目/课题名称'], ['role', '你的角色'], ['period', '时间'], ['desc', '项目成果']],
      campus: [['name', '组织/活动名称'], ['role', '你的角色'], ['period', '时间'], ['desc', '组织成果']],
      honor: [['name', '奖项/荣誉名称'], ['org', '颁发单位'], ['period', '获得时间'], ['desc', '说明']],
      skill: [['name', '技能名称'], ['level', '掌握程度'], ['desc', '说明']]
    };
    return '<div class="ob-b-repeat rounded-lg border border-blue-100 bg-white p-4">' +
      '<div class="mb-3 flex items-center justify-between"><span class="text-sm font-semibold text-slate-700">' + (fields[type][0][1]) + '</span><button type="button" class="ob-b-remove inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-rose-50 hover:text-rose-600" title="删除这段信息">' + UI.icon('trash', 'h-3.5 w-3.5') + '</button></div>' +
      '<div class="grid gap-3 ' + (type === 'skill' ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3') + '">' + fields[type].map(f => '<label class="grid gap-1.5"><span class="text-xs font-medium text-muted-foreground">' + f[1] + '</span><input class="ob-b-field h-9 w-full rounded-lg border border-blue-100 bg-white px-3 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" data-key="' + f[0] + '" value="' + UI.esc((item || {})[f[0]] || '') + '"></label>').join('') + '</div></div>';
  }

  function renderEditor() {
    return '<div class="grid gap-5 xl:grid-cols-[minmax(0,660px)_minmax(420px,1fr)]">' +
      '<div class="min-w-0 rounded-lg border border-blue-100 bg-white/95 p-5 shadow-soft">' +
      '<div class="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 class="text-lg font-semibold">编辑简历内容</h2><p class="mt-1 text-sm text-muted-foreground">保存后可在简历管理中继续编辑或下载</p></div><button type="button" class="ob-b-save inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white shadow-[0_10px_22px_rgba(37,99,235,0.22)] hover:bg-blue-700">' + UI.icon('save', 'h-4 w-4') + '保存简历</button></div>' +
      '<div class="mb-5 flex flex-wrap items-center gap-3 rounded-lg border border-blue-50 bg-blue-50/40 p-3"><span class="text-xs font-medium text-muted-foreground">模板</span>' +
      [['standard', '标准版'], ['line', '线标标题'], ['arc', '弧形页眉']].map(t => '<button type="button" class="ob-b-template inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium transition-all ' + (template === t[0] ? 'border-transparent bg-primary text-primary-foreground shadow-[0_10px_22px_rgba(37,99,235,0.22)]' : 'border-[#D9E6FF] bg-white text-slate-600 hover:bg-blue-50 hover:text-primary') + '" data-tpl="' + t[0] + '">' + t[1] + '</button>').join('') +
      '<span class="ml-2 text-xs font-medium text-muted-foreground">主题色</span>' + ['#2563eb', '#dc2626', '#059669', '#475569'].map(c => '<button type="button" class="ob-b-color h-7 w-7 rounded-full border border-white shadow-sm ring-1 transition-transform hover:scale-105 ' + (accent === c ? 'ring-2 ring-primary' : 'ring-slate-200') + '" style="background-color:' + c + '" data-color="' + c + '" aria-label="主题色"></button>').join('') + '</div>' +
      '<div class="grid gap-4">' +
      '<section class="rounded-lg border border-blue-100 bg-white p-4"><h3 class="mb-3 text-sm font-semibold text-slate-950">基本信息</h3><div class="grid gap-3 sm:grid-cols-2">' + input('姓名', 'name', '请输入姓名') + input('电话', 'phone', '请输入手机号') + input('邮箱', 'email', '请输入邮箱') + input('现居城市', 'city', '如：北京') + '</div></section>' +
      '<section class="rounded-lg border border-blue-100 bg-white p-4"><h3 class="mb-3 text-sm font-semibold text-slate-950">求职意向</h3><div class="grid gap-3 sm:grid-cols-2">' + input('意向城市', 'targetCity', '请填写意向城市') + input('期望职位', 'targetJob', '请填写期望职位') + input('期望薪资', 'salary', '例如 18k-25k / 面议') + input('到岗时间', 'onboard', '例如 2026-07') + '</div></section>' +
      sectionHtml('education', '教育经历', '添加一段教育经历') +
      sectionHtml('internship', '实习经历', '添加一段实习经历') +
      sectionHtml('project', '项目经历', '添加一段项目经历') +
      sectionHtml('campus', '校园经历', '添加一段校园经历') +
      sectionHtml('honor', '荣誉奖项', '添加一项荣誉奖项') +
      sectionHtml('skill', '专业技能', '添加一组技能/证书') +
      '<section class="rounded-lg border border-blue-100 bg-white p-4"><h3 class="mb-3 text-sm font-semibold text-slate-950">自我评价</h3><textarea class="ob-b-field min-h-28 w-full rounded-lg border border-blue-100 bg-white px-3 py-2 text-sm leading-6 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" data-key="summary" placeholder="一句话介绍你的优势">' + UI.esc(data.summary || '') + '</textarea></section>' +
      '</div></div>' +
      '<div class="min-w-0"><div class="sticky top-20"><div class="mb-3 flex items-center justify-between"><h2 class="text-lg font-semibold">简历预览</h2><span class="text-xs text-muted-foreground">实时更新</span></div><div class="ob-b-preview overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl" style="--resume-accent:' + accent + '"></div></div></div>' +
      '</div>';
  }

  function sectionHtml(type, title, addText) {
    return '<section class="rounded-lg border border-blue-100 bg-white p-4" data-type="' + type + '"><div class="mb-3 flex items-center justify-between"><h3 class="text-sm font-semibold text-slate-950">' + title + '</h3><button type="button" class="ob-b-add inline-flex h-8 items-center gap-1 rounded-md border border-[#D9E6FF] bg-white px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-blue-50 hover:text-primary" data-type="' + type + '">' + UI.icon('plus', 'h-3.5 w-3.5') + addText + '</button></div><div class="ob-b-list space-y-3">' + (data[type] && data[type].length ? data[type].map(i => repeatBlock(type, i)).join('') : repeatBlock(type, {})) + '</div></section>';
  }

  function renderPreview() {
    const el = document.querySelector('.ob-b-preview');
    if (!el) return;
    const name = data.name || '你的姓名';
    const contact = [data.phone, data.email, data.city].filter(Boolean).join(' ｜ ');
    const head = template === 'arc' ? '<div class="bg-[linear-gradient(135deg,var(--resume-accent),#7c3aed)] px-8 pb-6 pt-8 text-white"><h1 class="text-3xl font-bold">' + UI.esc(name) + '</h1><p class="mt-2 text-sm opacity-90">' + UI.esc(contact) + '</p></div>' : template === 'line' ? '<div class="border-b-4 px-8 pb-5 pt-8" style="border-color:var(--resume-accent)"><h1 class="text-3xl font-bold">' + UI.esc(name) + '</h1><p class="mt-2 text-sm text-muted-foreground">' + UI.esc(contact) + '</p></div>' : '<div class="px-8 pb-4 pt-8 text-center"><h1 class="text-3xl font-bold" style="color:var(--resume-accent)">' + UI.esc(name) + '</h1><p class="mt-2 text-sm text-muted-foreground">' + UI.esc(contact) + '</p></div>';
    const block = (title, items, render) => items && items.length ? '<section class="break-inside-avoid px-8 py-4"><h2 class="mb-2 text-sm font-bold leading-7" style="color:var(--resume-accent);border-bottom:1px solid #e2e8f0">' + title + '</h2>' + items.map(render).join('') + '</section>' : '';
    const edu = data.education.map(e => '<div class="mb-2"><div class="flex justify-between text-sm"><span class="font-medium">' + UI.esc(e.school || '') + ' · ' + UI.esc(e.major || '') + '</span><span class="text-muted-foreground">' + UI.esc(e.period || '') + '</span></div><p class="text-xs leading-6 text-slate-600">' + UI.esc(e.degree || '') + (e.desc ? ' · ' + UI.esc(e.desc) : '') + '</p></div>');
    const exp = data.internship.map(e => '<div class="mb-2"><div class="flex justify-between text-sm"><span class="font-medium">' + UI.esc(e.company || '') + ' · ' + UI.esc(e.title || '') + '</span><span class="text-muted-foreground">' + UI.esc(e.period || '') + '</span></div><p class="text-xs leading-6 text-slate-600">' + UI.esc(e.desc || '') + '</p></div>');
    const proj = data.project.map(e => '<div class="mb-2"><div class="flex justify-between text-sm"><span class="font-medium">' + UI.esc(e.name || '') + ' · ' + UI.esc(e.role || '') + '</span><span class="text-muted-foreground">' + UI.esc(e.period || '') + '</span></div><p class="text-xs leading-6 text-slate-600">' + UI.esc(e.desc || '') + '</p></div>');
    const campus = data.campus.map(e => '<div class="mb-2"><div class="flex justify-between text-sm"><span class="font-medium">' + UI.esc(e.name || '') + ' · ' + UI.esc(e.role || '') + '</span><span class="text-muted-foreground">' + UI.esc(e.period || '') + '</span></div><p class="text-xs leading-6 text-slate-600">' + UI.esc(e.desc || '') + '</p></div>');
    const honor = data.honor.map(e => '<div class="mb-1.5 flex justify-between text-sm"><span>' + UI.esc(e.name || '') + (e.org ? ' · ' + UI.esc(e.org) : '') + '</span><span class="text-muted-foreground">' + UI.esc(e.period || '') + '</span></div>');
    const skill = data.skill.map(e => '<div class="mb-1.5 flex justify-between text-sm"><span>' + UI.esc(e.name || '') + '</span><span class="text-muted-foreground">' + UI.esc(e.level || '') + '</span></div>');
    el.innerHTML = head +
      '<div class="px-8 pb-8 pt-2 text-sm text-slate-800">' +
      (data.targetJob ? '<div class="mb-3 flex flex-wrap gap-2 pt-3"><span class="rounded-full px-3 py-1 text-xs font-medium text-white" style="background:var(--resume-accent)">' + UI.esc(data.targetJob) + '</span>' + (data.targetCity ? '<span class="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-600">' + UI.esc(data.targetCity) + '</span>' : '') + (data.salary ? '<span class="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-600">' + UI.esc(data.salary) + '</span>' : '') + '</div>' : '') +
      block('教育经历', data.education, e => edu[data.education.indexOf(e)]) +
      block('实习经历', data.internship, e => exp[data.internship.indexOf(e)]) +
      block('项目经历', data.project, e => proj[data.project.indexOf(e)]) +
      block('校园经历', data.campus, e => campus[data.campus.indexOf(e)]) +
      block('荣誉奖项', data.honor, e => honor[data.honor.indexOf(e)]) +
      block('专业技能', data.skill, e => skill[data.skill.indexOf(e)]) +
      (data.summary ? '<section class="px-8 py-4"><h2 class="mb-2 text-sm font-bold leading-7" style="color:var(--resume-accent);border-bottom:1px solid #e2e8f0">自我评价</h2><p class="text-xs leading-6 text-slate-600">' + UI.esc(data.summary) + '</p></section>' : '') +
      '</div>';
  }

  function collect() {
    const root = document.querySelector('.ob-b-editor');
    if (!root) return;
    root.querySelectorAll('.ob-b-field').forEach(el => {
      if (el.closest('.ob-b-repeat')) return;
      if (el.dataset.key) data[el.dataset.key] = el.value;
    });
    ['education', 'internship', 'project', 'campus', 'honor', 'skill'].forEach(type => {
      data[type] = [];
      root.querySelectorAll('section[data-type="' + type + '"] .ob-b-repeat').forEach(block => {
        const item = {};
        block.querySelectorAll('.ob-b-field').forEach(el => { item[el.dataset.key] = el.value; });
        data[type].push(item);
      });
    });
  }

  function save() {
    collect();
    const id = new URLSearchParams(location.search).get('id');
    const existing = id ? Store.state.resumes.find(r => r.id === id) : null;
    const name = data.name || (existing && existing.name) || '新建简历';
    const resume = {
      id: existing ? existing.id : Store.uid('res'),
      name: existing ? existing.name : name + '-版本' + (Store.state.resumes.length + 1),
      fileName: existing ? existing.fileName : '',
      target: data.targetJob || '通用',
      createdAt: existing ? existing.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      fields: { ...data }
    };
    Store.update(s => {
      const i = s.resumes.findIndex(r => r.id === resume.id);
      if (i >= 0) s.resumes[i] = resume; else s.resumes.unshift(resume);
    });
    UI.toast('简历已保存', 'success');
    setTimeout(() => { location.href = 'resumes.html'; }, 600);
  }

  function init() {
    Store.init();
    const id = new URLSearchParams(location.search).get('id');
    const existing = id ? Store.state.resumes.find(r => r.id === id) : null;
    if (existing && existing.fields) Object.assign(data, existing.fields);
    else Object.assign(data, { name: Store.state.user.name || '' });

    const main = document.querySelector('main');
    if (!main) return;
    const content = main.querySelector('section.grid.gap-5');
    if (!content) return;
    const editor = document.createElement('div');
    editor.className = 'ob-b-editor';
    editor.innerHTML = renderEditor();
    content.replaceWith(editor);
    bind();
    renderPreview();
  }

  function bind() {
    const root = document.querySelector('.ob-b-editor');
    root.querySelectorAll('.ob-b-field').forEach(el => el.addEventListener('input', () => { collect(); renderPreview(); }));
    root.querySelectorAll('.ob-b-template').forEach(b => b.addEventListener('click', () => {
      template = b.dataset.tpl;
      root.querySelectorAll('.ob-b-template').forEach(x => x.className = 'inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium transition-all ' + (x === b ? 'border-transparent bg-primary text-primary-foreground shadow-[0_10px_22px_rgba(37,99,235,0.22)]' : 'border-[#D9E6FF] bg-white text-slate-600 hover:bg-blue-50 hover:text-primary'));
      renderPreview();
    }));
    root.querySelectorAll('.ob-b-color').forEach(b => b.addEventListener('click', () => {
      accent = b.dataset.color;
      root.querySelectorAll('.ob-b-color').forEach(x => x.classList.toggle('ring-2', x === b));
      root.querySelectorAll('.ob-b-color').forEach(x => x.classList.toggle('ring-primary', x === b));
      root.querySelectorAll('.ob-b-color').forEach(x => x.classList.toggle('ring-slate-200', x !== b));
      const preview = document.querySelector('.ob-b-preview');
      if (preview) preview.style.setProperty('--resume-accent', accent);
      renderPreview();
    }));
    root.querySelectorAll('.ob-b-add').forEach(b => b.addEventListener('click', () => {
      const type = b.dataset.type;
      const list = root.querySelector('section[data-type="' + type + '"] .ob-b-list');
      const div = document.createElement('div');
      div.innerHTML = repeatBlock(type, {});
      list.appendChild(div.firstElementChild);
      list.querySelectorAll('.ob-b-field').forEach(el => el.addEventListener('input', () => { collect(); renderPreview(); }));
      bindRemove();
    }));
    bindRemove();
    root.querySelectorAll('.ob-b-save').forEach(b => b.addEventListener('click', save));
    const topSave = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('生成简历'));
    if (topSave) topSave.addEventListener('click', save);
  }

  function bindRemove() {
    document.querySelectorAll('.ob-b-remove').forEach(b => {
      b.onclick = null;
      b.addEventListener('click', () => {
        const list = b.closest('.ob-b-list');
        const blocks = list.querySelectorAll('.ob-b-repeat');
        if (blocks.length > 1) b.closest('.ob-b-repeat').remove();
        else UI.toast('至少保留一段', 'error');
        collect();
        renderPreview();
      });
    });
  }

  window.Page = { init };
})();
