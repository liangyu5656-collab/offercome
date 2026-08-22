(function () {
  function init() {
    var main = document.querySelector('main');
    if (!main) return;

    var sections = Array.from(main.querySelectorAll('section'));
    var contentArea = sections.length > 1 ? sections[1] : null;
    if (!contentArea) {
      contentArea = document.createElement('section');
      main.appendChild(contentArea);
    }

    // File upload input
    var fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.pdf,.doc,.docx,.txt';
    fileInput.style.display = 'none';
    document.body.appendChild(fileInput);

    var openPicker = function() { fileInput.click(); };
    Array.from(main.querySelectorAll('button')).filter(function(b) {
      return b.textContent.indexOf('上传') >= 0 || b.textContent.indexOf('选择文件') >= 0;
    }).forEach(function(b) { b.addEventListener('click', openPicker); });

    fileInput.addEventListener('change', function() {
      var file = fileInput.files && fileInput.files[0];
      if (!file) return;
      var base = file.name.replace(/\.[^.]+$/, '');
      var resume = {
        id: Store.uid('res'),
        name: base,
        fileName: file.name,
        fileSize: file.size,
        target: '',
        directions: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        fields: { name: Store.state.user.name || '', targetJob: '', summary: '' }
      };
      Store.update(function(s) { s.resumes.unshift(resume); });
      UI.toast('简历已上传', 'success');
      render();
      fileInput.value = '';
    });

    render();
  }

  function render() {
    var main = document.querySelector('main');
    if (!main) return;
    var resumes = Store.state.resumes || [];
    var jobs = Store.state.jobs || [];

    // Find or create content area
    var contentArea = main.querySelector('.ob-resumes');
    if (!contentArea) {
      var sections = Array.from(main.querySelectorAll('section'));
      if (sections.length > 1) {
        contentArea = sections[1];
        contentArea.className = 'ob-resumes';
      } else {
        contentArea = document.createElement('section');
        contentArea.className = 'ob-resumes';
        main.appendChild(contentArea);
      }
    }

    if (!resumes.length) {
      contentArea.innerHTML = '<div class="rounded-lg border border-dashed border-[#E5EDFF] bg-white/70 p-10 text-center text-sm text-muted-foreground">还没有简历版本，点击上方"上传新简历"添加你的第一份简历</div>';
      updateCount(0);
      return;
    }

    updateCount(resumes.length);

    var cardsHTML = resumes.map(function(r, i) {
      var boundJobs = jobs.filter(function(j) { return j.resumeId === r.id; });
      var boundCount = boundJobs.length;
      var reportCount = (Store.state.reports || []).filter(function(rp) { return rp.resumeId === r.id; }).length;
      var fileExt = r.fileName ? r.fileName.split('.').pop().toUpperCase() : '';
      var dirs = r.directions || [];
      if (!dirs.length && r.target) dirs = [r.target];

      return '<div class="group rounded-lg border border-[#E5EDFF] bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-soft" data-resume="' + r.id + '">' +
        // Header
        '<div class="flex items-start justify-between gap-3">' +
          '<div class="min-w-0 flex-1">' +
            '<h3 class="truncate text-base font-semibold text-slate-900">' + UI.esc(r.name) + '</h3>' +
            '<div class="mt-1.5 flex flex-wrap gap-1">' +
              (dirs.length ? dirs.map(function(d) { return '<span class="inline-flex items-center rounded bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">' + UI.esc(d) + '</span>'; }).join('') : '<span class="text-xs text-muted-foreground">未设置求职方向</span>') +
            '</div>' +
          '</div>' +
          (fileExt ? '<span class="shrink-0 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-primary">' + UI.esc(fileExt) + '</span>' : '') +
        '</div>' +
        // Meta row
        '<div class="mt-3 flex items-center gap-3 text-xs text-muted-foreground">' +
          '<span>' + UI.icon('calendar', 'h-3.5 w-3.5 inline mr-1') + formatDate(r.createdAt) + '</span>' +
          '<span class="text-slate-300">|</span>' +
          '<span title="绑定岗位数">' + UI.icon('briefcase', 'h-3.5 w-3.5 inline mr-1') + boundCount + ' 个岗位</span>' +
          '<span class="text-slate-300">|</span>' +
          '<span title="优化记录">' + UI.icon('sparkles', 'h-3.5 w-3.5 inline mr-1') + reportCount + ' 条记录</span>' +
        '</div>' +
        // File info
        (r.fileName ? '<div class="mt-2 text-xs text-muted-foreground">' + UI.icon('fileText', 'h-3.5 w-3.5 inline mr-1') + UI.esc(r.fileName) + (r.fileSize ? ' · ' + formatSize(r.fileSize) : '') + '</div>' : '') +
        // Actions
        '<div class="mt-3 flex items-center gap-2">' +
          '<button class="ob-edit-resume inline-flex h-8 items-center gap-1 rounded-lg border border-[#D9E6FF] bg-white px-3 text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-primary" data-id="' + r.id + '">' + UI.icon('pencil', 'h-3.5 w-3.5') + '编辑</button>' +
          '<button class="ob-bind-resume inline-flex h-8 items-center gap-1 rounded-lg border border-[#D9E6FF] bg-white px-3 text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-primary" data-id="' + r.id + '">' + UI.icon('link', 'h-3.5 w-3.5') + '绑定岗位</button>' +
          '<div class="flex-1"></div>' +
          '<button class="ob-del-resume inline-flex h-8 items-center gap-1 rounded-lg border border-red-100 bg-white px-2.5 text-xs font-medium text-red-500 hover:bg-red-50" data-id="' + r.id + '">' + UI.icon('trash2', 'h-3.5 w-3.5') + '</button>' +
        '</div>' +
      '</div>';
    }).join('');

    contentArea.innerHTML = '<div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">' + cardsHTML + '</div>';
    bindEvents(contentArea);
  }

  function bindEvents(box) {
    // Edit
    box.querySelectorAll('.ob-edit-resume').forEach(function(btn) {
      btn.addEventListener('click', function() { editResume(btn.dataset.id); });
    });
    // Bind to jobs
    box.querySelectorAll('.ob-bind-resume').forEach(function(btn) {
      btn.addEventListener('click', function() { bindResume(btn.dataset.id); });
    });
    // Delete
    box.querySelectorAll('.ob-del-resume').forEach(function(btn) {
      btn.addEventListener('click', function() { deleteResume(btn.dataset.id); });
    });
  }

  function editResume(id) {
    var r = (Store.state.resumes || []).find(function(x) { return x.id === id; });
    if (!r) return;
    var name = prompt('简历名称:', r.name);
    if (name === null) return;
    var dirs = prompt('求职方向（用逗号分隔，如：产品经理,数据分析）:', (r.directions || []).join(','));
    if (dirs === null) return;
    Store.update(function(s) {
      var x = s.resumes.find(function(y) { return y.id === id; });
      if (x) {
        x.name = name || x.name;
        x.directions = dirs ? dirs.split(',').map(function(d) { return d.trim(); }).filter(Boolean) : [];
        x.updatedAt = new Date().toISOString();
      }
    });
    UI.toast('简历已更新', 'success');
    render();
  }

  function bindResume(id) {
    var jobs = Store.state.jobs || [];
    var bound = jobs.filter(function(j) { return j.resumeId === id; });
    var msg = '当前已绑定 ' + bound.length + ' 个岗位。\n\n输入岗位名称来绑定（输入序号选择）：\n';
    var unbound = jobs.filter(function(j) { return !j.resumeId || j.resumeId !== id; });
    if (!unbound.length) { UI.toast('所有岗位都已绑定', 'error'); return; }
    var list = unbound.map(function(j, i) { return (i+1) + '. ' + j.company + ' - ' + j.title; }).join('\n');
    var choice = prompt(msg + list + '\n\n输入序号绑定（0 取消）：');
    if (!choice || choice === '0') return;
    var idx = parseInt(choice) - 1;
    if (idx >= 0 && idx < unbound.length) {
      Store.update(function(s) {
        var j = s.jobs.find(function(x) { return x.id === unbound[idx].id; });
        if (j) j.resumeId = id;
      });
      UI.toast('已绑定：' + unbound[idx].company, 'success');
      render();
    }
  }

  function deleteResume(id) {
    var r = (Store.state.resumes || []).find(function(x) { return x.id === id; });
    if (!r) return;
    if (!confirm('确定删除简历 "' + r.name + '" 吗？')) return;
    Store.update(function(s) {
      s.resumes = s.resumes.filter(function(x) { return x.id !== id; });
      s.jobs.forEach(function(j) { if (j.resumeId === id) j.resumeId = ''; });
    });
    UI.toast('已删除', 'success');
    render();
  }

  function updateCount(n) {
    var main = document.querySelector('main');
    if (!main) return;
    var el = main.querySelector('.ob-count');
    if (!el) {
      var h2 = main.querySelector('h2');
      if (h2) {
        el = document.createElement('span');
        el.className = 'ob-count text-sm font-normal text-muted-foreground ml-2';
        h2.appendChild(el);
      }
    }
    if (el) el.textContent = '当前简历版本：' + n + '/10 份';
  }

  function formatDate(iso) {
    if (!iso) return '';
    return iso.slice(0, 10);
  }

  function formatSize(bytes) {
    if (!bytes) return '';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024*1024) return (bytes/1024).toFixed(1) + ' KB';
    return (bytes/(1024*1024)).toFixed(1) + ' MB';
  }

  window.Page = { init: init };
})();
