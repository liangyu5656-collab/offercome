(function () {
  function currentPage() {
    const p = location.pathname.split('/').pop() || 'home.html';
    return p;
  }

  function normalizeWorkspaceNav() {
    document.querySelectorAll('a[href="pricing.html"], a[href="free-benefits.html"]').forEach(a => a.remove());
    document.querySelectorAll('a[href="home.html"]').forEach(a => {
      const span = a.querySelector('span:last-child');
      if (span && span.textContent.trim() === '总览') span.textContent = '工作台';
      const walker = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
      let last = null;
      while (walker.nextNode()) last = walker.currentNode;
      if (last && last.nodeValue && last.nodeValue.trim() === '总览') last.nodeValue = '工作台';
    });
    document.querySelectorAll('a[href="companies.html"]').forEach(a => {
      const span = a.querySelector('span:last-child');
      if (span && span.textContent.trim() === '校招信息库') span.textContent = '校招信息库';
      const walker = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
      let last = null;
      while (walker.nextNode()) last = walker.currentNode;
      if (last && last.nodeValue && last.nodeValue.trim() === '校招信息库') last.nodeValue = '校招信息库';
    });
  }

  async function init() {
    Store.init();
    await Store.bootstrap();
    const page = currentPage();
    const state = Store.state;

    if (!state.authed && page !== 'login.html' && page !== 'register.html') {
      location.href = 'login.html?redirect=' + encodeURIComponent(page);
      return;
    }

    if (state.authed) {
      document.querySelectorAll('a[href^="login.html"]').forEach(a => {
        const name = state.user.name || '同学';
        const span = document.createElement('span');
        span.className = 'inline-flex min-w-0 items-center gap-2';
        span.innerHTML = UI.icon('userRound', 'h-4 w-4 shrink-0 text-primary') + '<span class="min-w-0 truncate">' + UI.esc(name) + '</span>';
        a.textContent = '';
        a.appendChild(span);
        a.href = 'profile.html';
        a.title = '个人中心';
        if (a.classList.contains('justify-between')) a.classList.remove('justify-between');
      });
    }

    normalizeWorkspaceNav();
    if (page === 'home.html') document.title = 'Offercome - 秋招投递工作台';
    if (page === 'companies.html') document.title = 'Offercome - 校招信息库';

    if (window.Page && typeof window.Page.init === 'function') {
      window.Page.init();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
