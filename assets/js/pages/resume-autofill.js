(function () {
  let currentVersionId = null;

  function qsa(sel, root) { return Array.from((root || document).querySelectorAll(sel)); }

  function labelOf(el) {
    const wrap = el.closest('div.grid.gap-2, div.grid.gap-1\\.5, label, div');
    const label = wrap ? wrap.querySelector('label') : null;
    return label ? label.textContent.trim() : '';
  }

  function collectVersion() {
    const sections = qsa('main section.space-y-4');
    const fields = {};
    const repeats = {};
    sections.forEach(section => {
      const h3 = section.querySelector('h3');
      const title = h3 ? h3.textContent.trim() : '其他';
      const list = section.querySelector(':scope > div.space-y-4');
      if (!list) return;
      const blocks = qsa(':scope > div.rounded-lg.border.border-slate-100', list);
      if (!blocks.length) return;
      repeats[title] = blocks.map(block => {
        const item = {};
        qsa('input, select, textarea', block).forEach(el => {
          if (el.type === 'checkbox') item[labelOf(el) || 'check'] = el.checked;
          else item[labelOf(el) || 'value'] = el.value;
        });
        return item;
      });
      if (blocks.length === 1) {
        const item = repeats[title][0];
        Object.keys(item).forEach(k => { fields[k] = item[k]; });
      }
    });
    const nameInput = qsa('main input').find(el => labelOf(el) === '简历信息名称');
    return { name: nameInput ? nameInput.value.trim() : '通用简历信息', fields, repeats };
  }

  function applyVersion(version) {
    if (!version) return;
    currentVersionId = version.id;
    const nameInput = qsa('main input').find(el => labelOf(el) === '简历信息名称');
    if (nameInput) nameInput.value = version.name || '通用简历信息';
    const sections = qsa('main section.space-y-4');
    sections.forEach(section => {
      const h3 = section.querySelector('h3');
      const title = h3 ? h3.textContent.trim() : '其他';
      const list = section.querySelector(':scope > div.space-y-4');
      if (!list) return;
      const blocks = qsa(':scope > div.rounded-lg.border.border-slate-100', list);
      const data = (version.repeats && version.repeats[title]) || [];
      if (!data.length) return;
      blocks.forEach((block, bi) => {
        const item = data[bi] || {};
        qsa('input, select, textarea', block).forEach(el => {
          const k = labelOf(el);
          if (el.type === 'checkbox') el.checked = !!item[k];
          else if (k in item) el.value = item[k];
        });
      });
    });
  }

  function renderVersionSelect(holder) {
    const versions = Store.state.infoVersions;
    const sel = document.createElement('select');
    sel.className = 'h-10 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15';
    versions.forEach(v => {
      const o = document.createElement('option');
      o.value = v.id;
      o.textContent = v.name;
      o.selected = v.id === currentVersionId;
      sel.appendChild(o);
    });
    sel.addEventListener('change', () => {
      const v = Store.state.infoVersions.find(x => x.id === sel.value);
      if (v) applyVersion(v);
      UI.toast('已切换到「' + v.name + '」', 'success');
    });
    holder.replaceWith(sel);
  }

  function bindSections() {
    qsa('main section.space-y-4').forEach(section => {
      const list = section.querySelector(':scope > div.space-y-4');
      if (!list) return;
      const blocks = qsa(':scope > div.rounded-lg.border.border-slate-100', list);
      const addBtn = qsa('button', section).find(b => b.textContent.includes('添加'));
      if (addBtn) addBtn.addEventListener('click', () => {
        const last = list.lastElementChild;
        if (!last || !last.className.includes('rounded-lg')) return;
        const clone = last.cloneNode(true);
        const num = clone.querySelector('span');
        if (num) num.textContent = '第 ' + (blocks.length + 1) + ' 段';
        const del = clone.querySelector('button');
        if (del) del.disabled = false;
        qsa('input, select, textarea', clone).forEach(el => { if (el.type !== 'checkbox') el.value = ''; else el.checked = false; });
        list.appendChild(clone);
        bindDelete(clone);
      });
      blocks.forEach(bindDelete);
    });
  }

  function bindDelete(block) {
    const btn = qsa('button', block).find(b => b.textContent.includes('删除这段信息'));
    if (!btn) return;
    btn.disabled = false;
    btn.onclick = () => {
      const list = block.parentElement;
      if (list.querySelectorAll(':scope > div.rounded-lg.border.border-slate-100').length <= 1) {
        UI.toast('至少保留一段', 'error');
        return;
      }
      block.remove();
    };
  }

  function bindHeader() {
    const buttons = Array.from(document.querySelectorAll('button'));
    const newBtn = buttons.find(b => b.textContent.trim() === '新建');
    const copyBtn = buttons.find(b => b.textContent.trim() === '复制当前');
    const delBtn = buttons.find(b => b.textContent.trim() === '删除当前');
    const saveBtn = buttons.find(b => b.textContent.trim() === '已保存');
    const versionBtn = buttons.find(b => b.textContent.includes('简历信息') && b.querySelector('svg'));
    if (versionBtn) renderVersionSelect(versionBtn);

    if (newBtn) newBtn.addEventListener('click', () => {
      const v = { id: Store.uid('info'), name: '新建版本-' + (Store.state.infoVersions.length + 1), fields: collectVersion().fields, repeats: collectVersion().repeats, updatedAt: new Date().toISOString() };
      Store.update(s => s.infoVersions.unshift(v));
      currentVersionId = v.id;
      applyVersion(v);
      const holder = document.querySelector('select');
      if (holder) { const opt = document.createElement('option'); opt.value = v.id; opt.textContent = v.name; opt.selected = true; holder.appendChild(opt); }
      UI.toast('已创建新版本', 'success');
    });
    if (copyBtn) copyBtn.addEventListener('click', () => {
      const cur = Store.state.infoVersions.find(v => v.id === currentVersionId) || Store.state.infoVersions[0];
      const copy = { ...cur, id: Store.uid('info'), name: cur.name + '-副本', updatedAt: new Date().toISOString() };
      Store.update(s => s.infoVersions.unshift(copy));
      currentVersionId = copy.id;
      applyVersion(copy);
      UI.toast('已复制当前版本', 'success');
    });
    if (delBtn) delBtn.addEventListener('click', async () => {
      if (Store.state.infoVersions.length <= 1) { UI.toast('至少保留一个版本', 'error'); return; }
      const ok = await UI.confirmBox({ title: '删除简历信息版本', message: '确定删除当前版本吗？', confirmText: '删除', danger: true });
      if (!ok) return;
      Store.update(s => { s.infoVersions = s.infoVersions.filter(v => v.id !== currentVersionId); });
      currentVersionId = Store.state.infoVersions[0].id;
      applyVersion(Store.state.infoVersions[0]);
      UI.toast('版本已删除', 'success');
    });
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.addEventListener('click', () => {
      const collected = collectVersion();
      const existing = Store.state.infoVersions.find(v => v.id === currentVersionId);
      if (existing) {
        Store.update(s => { const v = s.infoVersions.find(x => x.id === currentVersionId); v.name = collected.name; v.fields = collected.fields; v.repeats = collected.repeats; v.updatedAt = new Date().toISOString(); });
      } else {
        const v = { id: Store.uid('info'), name: collected.name, fields: collected.fields, repeats: collected.repeats, updatedAt: new Date().toISOString() };
        Store.update(s => s.infoVersions.unshift(v));
        currentVersionId = v.id;
      }
      UI.toast('简历信息已保存', 'success');
      });
    }
  }

  function bindUpload() {
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('上传 PDF') || b.textContent.includes('选择文件') || b.textContent.includes('也可以直接粘贴简历文本'));
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.txt,.pdf,.doc,.docx';
    input.className = 'hidden';
    document.body.appendChild(input);
    if (btn) btn.addEventListener('click', () => input.click());
    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      if (!file) return;
      if (file.type === 'text/plain' || /\.txt$/i.test(file.name)) {
        const reader = new FileReader();
        reader.onload = () => {
          const text = String(reader.result || '');
          const fills = [
            ['姓名', /(?:姓名|name)[:：\s]*([\u4e00-\u9fa5a-zA-Z]{2,10})/i],
            ['手机号', /(?:手机号?|电话|mobile|phone)[:：\s]*(\d{11})/i],
            ['邮箱', /(?:邮箱|email)[:：\s]*([\w.+-]+@[\w-]+\.[\w.]+)/i],
            ['现居城市|当前所在地|居住城市', /(?:城市|所在地|居住)[:：\s]*([\u4e00-\u9fa5]{2,6})/]
          ];
          qsa('main input').forEach(el => {
            const label = labelOf(el);
            for (const [key, re] of fills) {
              if (key.split('|').some(k => label.includes(k))) {
                const m = text.match(re);
                if (m) el.value = m[1];
              }
            }
          });
          UI.toast('已从文本简历识别常用信息（演示模拟）', 'success');
        };
        reader.readAsText(file);
      } else {
        UI.toast('已记录文件：' + file.name + '（PDF 解析为本地演示模拟）', 'success');
      }
      input.value = '';
    });
  }

  function init() {
    Store.init();
    const version = Store.state.infoVersions[0];
    currentVersionId = version.id;
    applyVersion(version);
    bindSections();
    bindHeader();
    bindUpload();
    Array.from(document.querySelectorAll('button')).filter(b => b.textContent.includes('Edge') || b.textContent.includes('Chrome')).forEach(b => b.addEventListener('click', () => UI.toast('演示环境未安装浏览器插件', 'error')));
  }

  window.Page = { init };
})();
