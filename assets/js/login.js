(function () {
  function init() {
    Store.init();
    const state = Store.state;
    if (state.authed && location.search.includes('logout=1')) {
      Store.update(s => { s.authed = false; });
    } else if (state.authed) {
      const redirect = new URLSearchParams(location.search).get('redirect');
      location.href = decodeRedirect(redirect) || 'home.html';
      return;
    }

    const tabs = Array.from(document.querySelectorAll('button')).filter(b => b.textContent.trim() === '微信' || b.textContent.trim() === '账号密码');
    const wechatTab = tabs.find(b => b.textContent.trim() === '微信');
    const accountTab = tabs.find(b => b.textContent.trim() === '账号密码');
    const panel = document.querySelector('main .grid.justify-items-center.gap-2');
    if (!panel) return;
    const qrHtml = panel.innerHTML;

    function setTab(active) {
      [wechatTab, accountTab].forEach(b => {
        if (!b) return;
        const on = b === active;
        b.className = on ? 'inline-flex min-w-0 items-center justify-center gap-2 rounded-lg text-center text-sm font-medium leading-tight transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground shadow-[0_10px_22px_rgba(37,99,235,0.22)] hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-lift min-h-10 px-4 py-2 h-9' : 'inline-flex min-w-0 items-center justify-center gap-2 rounded-lg text-center text-sm font-medium leading-tight transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 hover:bg-blue-50 hover:text-primary min-h-10 px-4 py-2 h-9';
      });
    }

    function showQr() {
      panel.innerHTML = qrHtml;
      const agree = panel.querySelector('input[type="checkbox"]');
      const refresh = panel.querySelector('button[disabled]');
      if (agree) agree.addEventListener('change', () => {
        if (refresh) refresh.disabled = !agree.checked;
      });
    }

    function showAccount() {
      panel.innerHTML = '<div class="w-full max-w-sm space-y-4">' +
        '<label class="grid gap-1.5"><span class="text-sm font-medium text-muted-foreground">手机号 / 邮箱</span><input class="ob-account h-11 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15" placeholder="请输入手机号或邮箱"></label>' +
        '<label class="grid gap-1.5"><span class="text-sm font-medium text-muted-foreground">密码</span><input type="password" class="ob-password h-11 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15" placeholder="请输入密码"></label>' +
        '<button type="button" class="ob-login inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary text-sm font-medium text-white shadow-[0_10px_22px_rgba(37,99,235,0.22)] transition-all hover:bg-blue-700">' + UI.icon('lockKeyhole', 'h-4 w-4') + '登录</button>' +
        '<p class="text-center text-xs leading-5 text-muted-foreground">演示环境：任意手机号/邮箱和密码均可登录，建议使用 <span class="font-medium text-primary">demo@Offercome.local / 123456</span></p></div>';
      const loginBtn = panel.querySelector('.ob-login');
      const account = panel.querySelector('.ob-account');
      const password = panel.querySelector('.ob-password');
      const doLogin = () => {
        if (!account.value.trim() || !password.value.trim()) {
          UI.toast('请输入账号和密码', 'error');
          return;
        }
        const name = account.value.trim().split('@')[0];
        Store.update(s => {
          s.authed = true;
          s.user.name = name;
          s.user.email = account.value.trim();
          s.user.plan = s.user.plan || '普通用户';
        });
        UI.toast('登录成功，欢迎回来 ' + name, 'success');
        setTimeout(() => {
          const redirect = new URLSearchParams(location.search).get('redirect');
          location.href = decodeRedirect(redirect) || 'home.html';
        }, 500);
      };
      loginBtn.addEventListener('click', doLogin);
      password.addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); });
    }

    if (wechatTab) wechatTab.addEventListener('click', () => { setTab(wechatTab); showQr(); });
    if (accountTab) accountTab.addEventListener('click', () => { setTab(accountTab); showAccount(); });
    setTab(wechatTab);
    showQr();
  }

  function decodeRedirect(r) {
    if (!r) return null;
    const decoded = decodeURIComponent(r);
    const map = { home: 'home.html', jobs: 'jobs.html', companies: 'companies.html', resumes: 'resumes.html', 'jobs/new': 'jobs-new.html', 'resumes/builder': 'resumes-builder.html', 'resume-autofill': 'resume-autofill.html', 'ai-match': 'ai-match.html', 'resumes/optimize': 'resumes-optimize.html', review: 'review.html', profile: 'profile.html', pricing: 'pricing.html', 'free-benefits': 'free-benefits.html' };
    const key = decoded.replace(/^\//, '').replace(/\/$/, '');
    return map[key] || null;
  }

  window.Page = { init };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
