(function () {
  const codes = { OFFERBIVIP: 'VIP', VIP2026: 'VIP', SVIP2026: 'SVIP', TESTVIP: 'VIP' };

  function init() {
    const form = document.querySelector('main form');
    if (form) form.addEventListener('submit', e => {
      e.preventDefault();
      const input = form.querySelector('input');
      const code = input ? input.value.trim().toUpperCase() : '';
      const plan = codes[code];
      if (!plan) { UI.toast('兑换码无效，演示可用 OFFERBIVIP / SVIP2026', 'error'); return; }
      Store.update(s => {
        s.user.plan = plan;
        s.bills.unshift({ id: Store.uid('bill'), type: '兑换码开通', title: plan + ' 会员', amount: 0, createdAt: new Date().toISOString() });
      });
      UI.toast('已成功开通 ' + plan + ' 会员', 'success');
      syncButtons();
    });
    syncButtons();
    Array.from(document.querySelectorAll('button')).filter(b => b.textContent.includes('开通 VIP') || b.textContent.includes('开通 SVIP')).forEach(b => b.addEventListener('click', async () => {
      const plan = b.textContent.includes('SVIP') ? 'SVIP' : 'VIP';
      const ok = await UI.confirmBox({ title: '开通 ' + plan + ' 会员', message: '演示环境将直接开通 ' + plan + ' 会员权益，原站需支付后由后端开通。', confirmText: '确认开通' });
      if (!ok) return;
      Store.update(s => {
        s.user.plan = plan;
        s.bills.unshift({ id: Store.uid('bill'), type: '会员开通', title: plan + ' 会员', amount: 0, createdAt: new Date().toISOString() });
      });
      UI.toast('已开通 ' + plan + ' 会员（演示）', 'success');
      syncButtons();
    }));
  }

  function syncButtons() {
    const plan = Store.state.user.plan;
    Array.from(document.querySelectorAll('button')).filter(b => b.textContent.includes('当前基础方案')).forEach(b => {
      if (plan === '普通用户') b.disabled = true;
    });
    Array.from(document.querySelectorAll('button')).forEach(b => {
      if (b.textContent.includes('开通 VIP') && plan === 'VIP') {
        b.textContent = '当前方案';
        b.disabled = true;
        b.className = 'inline-flex min-w-0 items-center justify-center gap-2 rounded-lg text-center text-sm font-medium leading-tight transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-emerald-500 text-white shadow-[0_10px_22px_rgba(16,185,129,0.22)] min-h-10 px-4 py-2 w-full';
      }
      if (b.textContent.includes('开通 SVIP') && plan === 'SVIP') {
        b.textContent = '当前方案';
        b.disabled = true;
        b.className = 'inline-flex min-w-0 items-center justify-center gap-2 rounded-lg text-center text-sm font-medium leading-tight transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-emerald-500 text-white shadow-[0_10px_22px_rgba(16,185,129,0.22)] min-h-10 px-4 py-2 w-full';
      }
    });
  }

  window.Page = { init };
})();
