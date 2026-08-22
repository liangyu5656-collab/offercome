// Status change dropdown for jobs page
(function() {
  function init() {
    document.addEventListener('click', function(e) {
      var badge = e.target.closest('.ob-stage-badge');
      if (!badge) return;
      e.stopPropagation();
      showDropdown(badge);
    });
  }

  function showDropdown(badge) {
    var existing = document.querySelector('.ob-status-dropdown');
    if (existing) { existing.remove(); return; }

    var jobId = badge.dataset.jobId;
    var stages = Store.STAGES || [
      {id:'todo',label:'待投递'},{id:'applied',label:'已投递'},
      {id:'written',label:'笔试'},{id:'first',label:'一面'},
      {id:'second',label:'二面'},{id:'third',label:'三面'},{id:'hr',label:'HR面'},
      {id:'offer',label:'Offer'},{id:'rejected',label:'已拒绝'}
    ];

    var menu = document.createElement('div');
    menu.className = 'ob-status-dropdown';
    menu.style.cssText = 'position:absolute;z-index:9999;background:#fff;border:1px solid #D9E6FF;border-radius:8px;box-shadow:0 12px 32px rgba(0,0,0,0.12);min-width:120px;padding:4px';
    var rect = badge.getBoundingClientRect();
    menu.style.left = rect.left + 'px';
    menu.style.top = (rect.bottom + 4) + 'px';

    stages.forEach(function(s) {
      var item = document.createElement('div');
      item.className = 'ob-status-item';
      item.style.cssText = 'padding:8px 12px;cursor:pointer;border-radius:6px;font-size:13px;color:#334155;transition:background 0.15s';
      item.textContent = s.label;
      item.addEventListener('mouseenter', function() { item.style.background = '#EFF6FF'; });
      item.addEventListener('mouseleave', function() { item.style.background = ''; });
      item.addEventListener('click', function() {
        changeStatus(jobId, s.id, s.label);
        menu.remove();
      });
      menu.appendChild(item);
    });

    document.body.appendChild(menu);
    setTimeout(function() {
      document.addEventListener('click', function close() {
        if (menu.parentNode) menu.remove();
        document.removeEventListener('click', close);
      });
    }, 100);
  }

  function changeStatus(jobId, statusId, statusLabel) {
    if (!jobId) { UI.toast('无法识别岗位', 'error'); return; }
    Store.update(function(s) {
      var job = s.jobs.find(function(j) { return j.id === jobId; });
      if (job) {
        job.status = statusId;
        job.updatedAt = new Date().toISOString();
        Store.touchStageTime(job, statusId);
      }
    });
    UI.toast('已更新：' + statusLabel, 'success');
    setTimeout(function() { location.reload(); }, 500);
  }

  function enhanceCards() {
    // Find job cards with data-job attribute
    var cards = document.querySelectorAll('[data-job]');
    cards.forEach(function(card) {
      var jobId = card.dataset.job;
      if (!jobId) return;
      // Find status text in this card and make it clickable
      var labels = card.querySelectorAll('span, div, button');
      labels.forEach(function(el) {
        var t = el.textContent.trim();
        var stages = ['待投递','已投递','笔试','一面','二面','三面','HR面','HR 面','Offer','已拒绝'];
        if (stages.indexOf(t) >= 0 && !el.classList.contains('ob-stage-badge')) {
          el.classList.add('ob-stage-badge');
          el.dataset.jobId = jobId;
          el.style.cursor = 'pointer';
          el.title = '点击切换状态';
        }
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
      init();
      setTimeout(enhanceCards, 1500);
    });
  } else {
    init();
    setTimeout(enhanceCards, 1500);
  }

  var observer = new MutationObserver(function() {
    setTimeout(enhanceCards, 500);
  });
  setTimeout(function() {
    var main = document.querySelector('main');
    if (main) observer.observe(main, { childList: true, subtree: true });
  }, 2000);
})();
