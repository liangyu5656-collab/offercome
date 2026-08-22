(function () {
  function init() {
    const h3 = Array.from(document.querySelectorAll('h3')).find(x => x.textContent.includes('登录查看邀请码'));
    const card = h3 ? h3.closest('div.rounded-lg, section') : null;
    if (card) {
      const user = Store.state.user;
      const code = 'OB-' + (user.name ? user.name.slice(0, 2) : 'XX').toUpperCase() + '-' + String(Math.abs((user.email || 'x').split('').reduce((a, c) => a + c.charCodeAt(0), 7)) % 9000 + 1000);
      const link = location.origin + '/login.html?invite=' + code;
      h3.outerHTML = '<h3 class="mt-4 font-semibold text-slate-950">我的专属邀请码</h3><div class="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center"><div class="rounded-lg border border-dashed border-primary/40 bg-blue-50/60 px-4 py-3 text-center"><p class="text-xl font-bold tracking-[0.2em] text-primary">' + UI.esc(code) + '</p><p class="mt-1 text-xs text-muted-foreground">好友注册并绑定手机号后各得 50 积分</p></div><button type="button" class="ob-copy inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white shadow-[0_10px_22px_rgba(37,99,235,0.22)] hover:bg-blue-700">' + UI.icon('copy', 'h-4 w-4') + '复制邀请码</button></div><div class="mt-3 rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-sm leading-6"><span class="text-muted-foreground">邀请链接：</span><code class="break-all text-primary">' + UI.esc(link) + '</code></div><div class="mt-4 grid gap-2 sm:grid-cols-3"><div class="rounded-lg border border-amber-100 bg-amber-50/50 p-3 text-center"><p class="text-2xl font-bold text-amber-600">' + (user.points || 0) + '</p><p class="mt-1 text-xs text-muted-foreground">当前积分</p></div><div class="rounded-lg border border-blue-100 bg-blue-50/50 p-3 text-center"><p class="text-2xl font-bold text-primary">50</p><p class="mt-1 text-xs text-muted-foreground">每邀请 1 人</p></div><div class="rounded-lg border border-emerald-100 bg-emerald-50/50 p-3 text-center"><p class="text-2xl font-bold text-emerald-600">1000</p><p class="mt-1 text-xs text-muted-foreground">VIP 兑换所需</p></div></div>';
      const copyBtn = card.querySelector('.ob-copy');
      if (copyBtn) copyBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(code).then(() => UI.toast('邀请码已复制', 'success')).catch(() => UI.toast('复制失败，请手动复制', 'error'));
      });
    }
    Array.from(document.querySelectorAll('button')).filter(b => b.textContent.includes('获取积分') || b.textContent.includes('积分商城')).forEach(b => b.addEventListener('click', () => UI.toast('积分商城为演示页面，原站需登录后跳转', 'success')));
  }

  window.Page = { init };
})();
