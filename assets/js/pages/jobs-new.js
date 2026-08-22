(function () {
  function byPlaceholder(root, text) {
    return Array.from(root.querySelectorAll('input, textarea, select')).find(el => (el.placeholder || '').startsWith(text));
  }

  function init() {
    const root = document.querySelector('main');
    if (!root) return;
    const companyInput = byPlaceholder(root, '例如：字节跳动');
    const titleInput = byPlaceholder(root, '例如：产品经理实习生');
    const cityInput = byPlaceholder(root, '例如：北京');
    const typeSelect = root.querySelectorAll('select')[0];
    const linkInput = byPlaceholder(root, 'https://...');
    const jdArea = byPlaceholder(root, '把招聘网站里的岗位职责');
    const notesArea = byPlaceholder(root, '记录内推人');
    const resumeSelect = root.querySelectorAll('select')[1] || null;

    const typeOptions = Array.from(typeSelect.options).map(o => o.value || o.text).filter(t => t && t !== '请选择岗位类型');
    if (typeSelect && !typeSelect.options.length) {
      typeOptions.forEach(t => { const o = document.createElement('option'); o.textContent = t; typeSelect.appendChild(o); });
    }
    const resumes = Store.state.resumes;
    if (resumeSelect) {
      resumeSelect.innerHTML = '<option value="">未绑定简历</option>' + resumes.map(r => '<option value="' + r.id + '">' + UI.esc(r.name) + '</option>').join('');
    }

    const dateBtn = Array.from(root.querySelectorAll('button')).find(b => b.textContent.includes('请选择截止日期'));
    let dateInput = null;
    if (dateBtn) {
      const wrap = dateBtn.parentElement;
      dateInput = document.createElement('input');
      dateInput.type = 'date';
      dateInput.className = 'h-10 w-full rounded-lg border border-blue-200 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15';
      dateBtn.replaceWith(dateInput);
    }

    const aiBtn = Array.from(root.querySelectorAll('button')).find(b => b.textContent.includes('使用 AI 解析 JD'));
    const saveBtn = Array.from(root.querySelectorAll('button')).find(b => b.textContent.includes('保存岗位'));

    if (aiBtn) aiBtn.addEventListener('click', () => {
      const jd = jdArea ? jdArea.value : '';
      if (!jd.trim()) { UI.toast('请先粘贴岗位描述 JD', 'error'); return; }
      const lines = jd.split(/\n/).map(s => s.trim()).filter(Boolean);
      const companyLine = lines.find(l => /公司|集团|银行|研究院|大学/.test(l) && l.length <= 40) || '';
      const titleLine = lines.find(l => /岗位|职位|实习生|工程师|经理|运营/.test(l) && l.length <= 60) || '';
      const cityLine = lines.find(l => /城市|地点|北京|上海|深圳|杭州|广州|南京|成都/.test(l)) || '';
      const cityMatch = (cityLine + jd).match(/北京|上海|深圳|杭州|广州|南京|成都|武汉|西安|苏州/);
      if (companyInput && companyLine) companyInput.value = companyLine.replace(/^.*?[:：]?\s*/, '').split(/[,，、]/)[0];
      if (titleInput && titleLine) titleInput.value = titleLine.replace(/^.*?[:：]?\s*/, '').split(/[,，、]/)[0];
      if (cityInput && cityMatch) cityInput.value = cityMatch[0];
      UI.toast('AI 已解析岗位信息（本地演示模拟）', 'success');
    });

    if (saveBtn) saveBtn.addEventListener('click', () => {
      const company = companyInput ? companyInput.value.trim() : '';
      const title = titleInput ? titleInput.value.trim() : '';
      if (!company || !title) { UI.toast('请填写公司名称和岗位名称', 'error'); return; }
      const job = {
        id: Store.uid('job'),
        company,
        title,
        city: cityInput ? cityInput.value.trim() : '',
        type: typeSelect ? (typeSelect.value || '校招') : '校招',
        link: linkInput ? linkInput.value.trim() : '',
        deadline: dateInput ? dateInput.value || '' : '',
        jd: jdArea ? jdArea.value.trim() : '',
        notes: notesArea ? notesArea.value.trim() : '',
        resumeId: resumeSelect ? resumeSelect.value : '',
        tags: [],
        status: 'todo',
        pinned: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      Store.update(s => { s.jobs.unshift(job); });
      UI.toast('岗位已保存', 'success');
      setTimeout(() => { location.href = 'jobs.html'; }, 500);
    });

    Array.from(root.querySelectorAll('button')).filter(b => b.textContent.includes('插件') || b.textContent.includes('从插件导入')).forEach(b => b.addEventListener('click', () => {
      UI.toast('演示环境未安装浏览器插件，请在浏览器商店安装原站插件', 'error');
    }));
  }

  window.Page = { init };
})();
