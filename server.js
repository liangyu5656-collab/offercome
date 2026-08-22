const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { execFile } = require('child_process');

const root = __dirname;
const port = Number(process.env.PORT) || 4173;
let actualPort = port;
const DB_FILE = path.join(root, 'db.json');
const CACHE_FILE = path.join(root, 'jobs_cache.json');
const FEISHU_LIBRARY_FILE = path.join(root, 'feishu_library_cache.json');
const FEISHU_LOGIN_MARKER = path.join(process.env.LOCALAPPDATA || root, 'Offercome', 'feishu_profile', 'feishu_logged_in.marker');
const UPSTREAM = 'https://offerbiu.com';
const FEISHU_BASE_URL = 'https://yal2at57cvq.feishu.cn/base/GtSLbyyR3aCENOsJYC6cdlsVnih?table=tblH4au5rnBcqHgJ&view=vewMjMLWkM';
const FEISHU_CLIENTVARS_URL = 'https://yal2at57cvq.feishu.cn/space/api/v1/bitable/GtSLbyyR3aCENOsJYC6cdlsVnih/clientvars?tableID=tblH4au5rnBcqHgJ&viewID=vewMjMLWkM&record=&recordLimit=3000&ondemandLimit=200&needBase=true&viewLazyLoad=true&ondemandVer=2&openType=0&noMissCS=true&optimizationFlag=1&removeFmlExtra=true';

const routes = {
  '/': 'index.html',
  '/home': 'home.html',
  '/jobs': 'jobs.html',
  '/companies': 'companies.html',
  '/jobs/new': 'jobs-new.html',
  '/jobs.htmlnew': 'jobs-new.html',
  '/resumes': 'resumes.html',
  '/resumes/builder': 'resumes-builder.html',
  '/resumes.htmlbuilder': 'resumes-builder.html',
  '/resume-autofill': 'resume-autofill.html',
  '/ai-match': 'ai-match.html',
  '/resumes/optimize': 'resumes-optimize.html',
  '/resumes.htmloptimize': 'resumes-optimize.html',
  '/review': 'review.html',
  '/profile': 'profile.html',
  '/login': 'login.html',
  '/legal/terms': 'terms.html',
  '/legal/privacy': 'privacy.html'
};

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg'
};

function emptyDb() {
  return {
    initialized: false,
    user: {},
    jobs: [],
    resumes: [],
    reports: [],
    summaries: [],
    infoVersions: [],
    optimizations: [],
    bills: []
  };
}

function loadDb() {
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const db = JSON.parse(raw);
    return { ...emptyDb(), ...db };
  } catch (e) {
    try { fs.copyFileSync(DB_FILE, DB_FILE + '.corrupt-' + Date.now()); } catch (e2) {}
    return emptyDb();
  }
}

function saveDb(db) {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmp, DB_FILE);
}

function getSetCookies(response) {
  if (typeof response.headers.getSetCookie === 'function') {
    try { return response.headers.getSetCookie(); } catch (e) {}
  }
  if (typeof response.headers.raw === 'function') {
    try { return response.headers.raw()['set-cookie'] || []; } catch (e) {}
  }
  return [];
}

function joinCookies(setCookies) {
  return (setCookies || []).map(cookie => String(cookie).split(';')[0]).join('; ');
}

function decodeFeishuTable(data) {
  if (!data || !data.table) throw new Error('Feishu clientvars has no table payload');
  const compressed = Buffer.from(data.table, 'base64');
  const json = zlib.gunzipSync(compressed).toString('utf8');
  return JSON.parse(json);
}

function textFromFeishuValue(value) {
  if (value == null) return '';
  if (Array.isArray(value)) {
    return value.map(item => {
      if (item && typeof item === 'object') return item.text || item.name || item.link || '';
      return String(item);
    }).filter(Boolean).join(' / ');
  }
  if (typeof value === 'object') return value.text || value.name || value.link || '';
  return String(value);
}

function urlFromFeishuValue(value) {
  if (!value) return '';
  const candidates = Array.isArray(value) ? value : [value];
  for (const item of candidates) {
    if (item && typeof item === 'object') {
      if (item.link) return item.link;
      if (item.text && /^https?:\/\//i.test(item.text)) return item.text;
    }
    if (typeof item === 'string' && /^https?:\/\//i.test(item)) return item;
  }
  return '';
}

function optionNames(field, value) {
  if (value == null) return [];
  const ids = Array.isArray(value) ? value : [value];
  const options = (field && field.property && field.property.options) || [];
  const byId = Object.fromEntries(options.map(option => [option.id, option.name]));
  return ids.map(id => byId[id] || id).filter(Boolean);
}

function fieldValue(fieldMap, record, fieldId) {
  return textFromFeishuValue(record && record[fieldId] && record[fieldId].value);
}

function fieldOptions(fieldMap, record, fieldId) {
  const field = fieldMap[fieldId];
  const raw = record && record[fieldId] && record[fieldId].value;
  return optionNames(field, raw);
}

function parseTargetYears(optionValues) {
  const years = new Set();
  optionValues.forEach(value => {
    const match = String(value).match(/20\d{2}/);
    if (match) years.add(parseInt(match[0], 10));
  });
  if (!years.size && optionValues.join('').indexOf('不限') >= 0) years.add(2027);
  return Array.from(years).sort((a, b) => a - b);
}

function normalizeFeishuRecord(recordId, record, fieldMap, recordMeta) {
  const updatedTime = fieldValue(fieldMap, record, 'fldFybXZ5H');
  const locations = fieldOptions(fieldMap, record, 'fldbQGokSd');
  const industries = fieldOptions(fieldMap, record, 'fldu6e315A');
  const batches = fieldOptions(fieldMap, record, 'fldpBKyGy3');
  const targetLabels = fieldOptions(fieldMap, record, 'fldlitR3JY');
  const writtenLabels = fieldOptions(fieldMap, record, 'fldt3TG9de');
  const companyNature = fieldOptions(fieldMap, record, 'fldrX4a2T5')[0] || '';
  const meta = (recordMeta && recordMeta[recordId] && recordMeta[recordId].recMeta) || {};
  const sourceUpdatedAt = updatedTime && /^\d+$/.test(updatedTime) ? new Date(Number(updatedTime)).toISOString() : updatedTime;
  const createdAt = meta.modifiedTime ? new Date(meta.modifiedTime * 1000).toISOString() : new Date().toISOString();
  const targetYears = parseTargetYears(targetLabels);
  const tags = [
    companyNature,
    batches.join(' / '),
    industries.join(' / '),
    writtenLabels.includes('有笔试') ? '有笔试' : '',
    targetYears.length ? targetYears[0] + '届' : ''
  ].filter(Boolean);

  return {
    id: recordId,
    companyName: fieldValue(fieldMap, record, 'fldYWRUku6'),
    positionsText: fieldValue(fieldMap, record, 'fld7smuEYm'),
    locations,
    city: locations.join(' / '),
    industry: industries[0] || '',
    industries,
    companyNature,
    recruitType: batches[0] || '',
    recruitTypes: batches,
    batch: batches,
    targetYears,
    targetLabels,
    applyUrl: urlFromFeishuValue(record && record.fldcctPVpY && record.fldcctPVpY.value),
    announcementUrl: urlFromFeishuValue(record && record.fldoUd8sNY && record.fldoUd8sNY.value),
    deadlineText: fieldValue(fieldMap, record, 'fldTDbxIcV'),
    deadlineAt: '',
    noteText: fieldValue(fieldMap, record, 'fldO1dQgQs'),
    education: fieldValue(fieldMap, record, 'fldbqd4cur'),
    major: fieldValue(fieldMap, record, 'fldUdKfKvY'),
    source: fieldValue(fieldMap, record, 'fldcKJ2CoY'),
    hasWrittenTest: writtenLabels.includes('有笔试'),
    tags,
    createdAt,
    sourceUpdatedAt,
    recordUpdatedTime: sourceUpdatedAt
  };
}

function buildFeishuLibrary(data) {
  const table = decodeFeishuTable(data);
  const fieldMap = table.fieldMap || {};
  const recordMap = table.recordMap || {};
  const recordMeta = table.recordMeta || {};
  const items = Object.keys(recordMap).map(recordId => {
    return normalizeFeishuRecord(recordId, recordMap[recordId], fieldMap, recordMeta);
  }).filter(item => item.companyName || item.positionsText);
  items.sort((a, b) => String(b.sourceUpdatedAt || b.createdAt).localeCompare(String(a.sourceUpdatedAt || a.createdAt)));
  return {
    source: FEISHU_BASE_URL,
    sourceName: '【秋招/春招/实习】汇总表-婉清学姐',
    tableId: 'tblH4au5rnBcqHgJ',
    viewId: 'vewMjMLWkM',
    updatedAt: new Date().toISOString(),
    recordCount: items.length,
    items
  };
}

async function fetchFeishuClientVars() {
  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
    'Accept-Language': 'zh-CN,zh;q=0.9'
  };

  const baseResponse = await fetch(FEISHU_BASE_URL, { headers, redirect: 'follow' });
  await baseResponse.arrayBuffer();
  const cookies = joinCookies(getSetCookies(baseResponse));
  if (!cookies) console.warn('[feishu] no cookies returned from base page');

  const apiHeaders = {
    ...headers,
    'Accept': 'application/json, text/plain, */*',
    'Referer': FEISHU_BASE_URL,
    'Cookie': cookies
  };
  const apiResponse = await fetch(FEISHU_CLIENTVARS_URL, { headers: apiHeaders, redirect: 'follow' });
  if (!apiResponse.ok) throw new Error('Feishu clientvars request failed: HTTP ' + apiResponse.status);
  const payload = await apiResponse.json();
  if (payload.code !== 0) throw new Error(payload.msg || 'Feishu clientvars error');
  return payload.data;
}

function readFeishuLibraryCache() {
  try {
    return JSON.parse(fs.readFileSync(FEISHU_LIBRARY_FILE, 'utf8'));
  } catch (e) {
    return null;
  }
}

function isFeishuCacheFresh(cache) {
  if (!cache || !cache.updatedAt || !Array.isArray(cache.items)) return false;
  return Date.now() - new Date(cache.updatedAt).getTime() < 24 * 60 * 60 * 1000;
}

let feishuSyncPromise = null;

function runPythonScript(script, args) {
  return new Promise((resolve, reject) => {
    execFile('python', [script].concat(args || []), {
      timeout: 300000,
      maxBuffer: 1024 * 1024 * 40
    }, (err, stdout, stderr) => {
      if (err) return reject(new Error((stderr || err.message || String(err)).trim()));
      const line = (stdout || '').trim().split(/\r?\n/).pop();
      if (line) console.log('[feishu] ' + line);
      resolve();
    });
  });
}

async function syncFeishuLibrary() {
  if (!feishuSyncPromise) {
    feishuSyncPromise = (async () => {
      console.log('[feishu] Syncing resume library from ' + FEISHU_BASE_URL);
      const browserScript = path.join(root, 'feishu_selenium_sync.py');
      const fallbackScript = path.join(root, 'feishu_sync.py');
      if (fs.existsSync(FEISHU_LOGIN_MARKER)) {
        try {
          await runPythonScript(browserScript, ['--headless', '--no-input']);
        } catch (browserError) {
          console.warn('[feishu] Browser export unavailable, falling back to anonymous sync:', browserError.message || browserError);
          await runPythonScript(fallbackScript, []);
        }
      } else {
        console.warn('[feishu] Browser profile not logged in yet; using anonymous fallback. Run feishu_browser_sync.py once to log in.');
        await runPythonScript(fallbackScript, []);
      }
      return readFeishuLibraryCache();
    })().catch(err => {
      console.warn('[feishu] Sync failed:', err && err.message ? err.message : err);
      throw err;
    }).finally(() => {
      feishuSyncPromise = null;
    });
  }
  return feishuSyncPromise;
}

async function ensureFeishuLibrary() {
  const cache = readFeishuLibraryCache();
  if (isFeishuCacheFresh(cache)) return cache;
  try {
    return await syncFeishuLibrary();
  } catch (e) {
    if (cache) return { ...cache, stale: true, syncError: String(e && e.message || e) };
    throw e;
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => { data += chunk; });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  try {
  let url;
  let pathname;
  try {
    url = new URL(req.url, 'http://localhost');
    pathname = decodeURIComponent(url.pathname);
  } catch (e) {
    console.error('[server] Bad request URL:', req.url, e.message);
    if (!res.headersSent && !res.writableEnded) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'Bad request URL' }));
    } else {
      res.destroy();
    }
    return;
  }
  let pathname2 = pathname.replace(/\/+$/, '') || '/';
  const search = url.search;

  if (pathname === '/api/feishu-resume-library') {
    try {
      const cached = readFeishuLibraryCache();
      if (cached) {
        if (!isFeishuCacheFresh(cached)) {
          syncFeishuLibrary().catch(() => {});
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ...cached, stale: !isFeishuCacheFresh(cached) }));
        return;
      }
      syncFeishuLibrary().catch(() => {});
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ sourceName: '飞书秋招简历库', updatedAt: '', recordCount: 0, items: [], stale: true, syncing: true }));
    } catch (e) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: String(e && e.message || e) }));
    }
    return;
  }

  if (pathname === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, pid: process.pid, time: new Date().toISOString() }));
    return;
  }

  if (pathname === '/api/feishu-resume-library/sync') {
    try {
      syncFeishuLibrary().catch(() => {});
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, syncing: true }));
    } catch (e) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: String(e && e.message || e) }));
    }
    return;
  }

  if (pathname === '/api/recruitment/filter-options') {
    try {
      if (fs.existsSync(CACHE_FILE)) {
        var cache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
        var allItems = cache.items || [];
        var recruitTypes = [...new Set(allItems.map(function(i) { return i.recruitType; }).filter(Boolean))];
        var industries = [...new Set(allItems.map(function(i) { return i.industry; }).filter(Boolean))];
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({
          success: true, code: 'OK', message: 'success',
          data: { recruitTypes: recruitTypes, industries: industries, targetYears: [2027, 2026] },
          timestamp: new Date().toISOString()
        }));
        return;
      }
    } catch(e) { console.warn('Filter cache failed:', e.message); }
  }

  if (pathname === '/api/sync') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, message: 'Sync started, check cache in ~60s' }));
    runSync();
    return;
  }

  if (pathname === '/api/state') {
    if (req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(loadDb()));
      return;
    }
    if (req.method === 'POST') {
      try {
        const body = JSON.parse((await readBody(req)) || '{}');
        const db = loadDb();
        const merged = { ...db, ...body, initialized: true, updatedAt: new Date().toISOString() };
        saveDb(merged);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true }));
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: String(e) }));
      }
      return;
    }
  }

  if (pathname.startsWith('/api/')) {
    // Serve from local cache for postings (bypasses membership wall)
    if (pathname.startsWith('/api/recruitment/postings')) {
      try {
        if (fs.existsSync(CACHE_FILE)) {
          var cache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
          var qp = Object.fromEntries(url.searchParams);
          var pageNum = parseInt(qp.page) || 0;
          var sizeNum = Math.min(parseInt(qp.size) || 20, 100);
          var allItems = cache.items || [];
          
          // Apply basic filters
          var filtered = allItems.filter(function(item) {
            if (qp.recruitType && qp.recruitType !== 'all' && item.recruitType !== qp.recruitType) return false;
            if (qp.industry && qp.industry !== 'all' && item.industry !== qp.industry) return false;
            if (qp.q) {
              var keyword = qp.q.toLowerCase();
              var text = (item.companyName + ' ' + item.positionsText + ' ' + (item.locations || []).join(' ')).toLowerCase();
              if (text.indexOf(keyword) < 0) return false;
            }
            if (qp.city) {
              var cityLower = qp.city.toLowerCase();
              if (!(item.locations || []).some(function(l) { return l.toLowerCase().indexOf(cityLower) >= 0; })) return false;
            }
            return true;
          });
          
          var totalItems = filtered.length;
          var totalPages = Math.ceil(totalItems / sizeNum) || 1;
          var start = pageNum * sizeNum;
          var paged = filtered.slice(start, start + sizeNum);
          
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
          res.end(JSON.stringify({
            success: true, code: 'OK', message: 'success',
            data: {
              items: paged,
              page: pageNum, size: sizeNum,
              totalItems: totalItems, totalPages: totalPages,
              previewLimited: false
            },
            timestamp: new Date().toISOString()
          }));
          return;
        }
      } catch(e) { console.warn('Cache serve failed, falling back to proxy:', e.message); }
    }
    // Live proxy: job library always comes from the original site, never stored locally.
    try {
      const upstreamRes = await fetch(UPSTREAM + pathname + search, {
        method: req.method,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0 Safari/537.36',
          'Accept': 'application/json, text/plain, */*'
        },
        body: ['POST', 'PUT', 'PATCH'].includes(req.method) ? await readBody(req) : undefined
      });
      const text = await upstreamRes.text();
      res.writeHead(upstreamRes.status, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
      res.end(text);
    } catch (e) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: String(e) }));
    }
    return;
  }

  if (routes[pathname2]) pathname2 = '/' + routes[pathname2];
  let file = path.join(root, pathname2);
  if (!file.startsWith(root)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  let exists = false;
  try {
    exists = fs.statSync(file).isFile();
  } catch (e) {
    exists = false;
  }
  if (!exists) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>404</title></head><body style="font-family:sans-serif;background:#f8fbff;color:#334155;display:grid;place-items:center;height:100vh;margin:0"><div style="text-align:center"><h1 style="font-size:64px;margin:0;color:#2563eb">404</h1><p>页面不存在</p><a href="/" style="color:#2563eb">返回首页</a></div></body></html>');
    return;
  }
  const headers = { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' };
  if (/\.(html|js|css)$/.test(file)) headers['Cache-Control'] = 'no-store';
  res.writeHead(200, headers);
  const stream = fs.createReadStream(file);
  stream.on('error', () => res.destroy());
  stream.pipe(res);
  } catch (e) {
    console.error('[server] Request failed:', e && e.message || e);
    if (!res.headersSent && !res.writableEnded) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: String(e && e.message || e) }));
    } else {
      res.destroy();
    }
  }
});

function listenWithFallback(portToTry, attempts) {
  const onError = (err) => {
    if (err.code === 'EADDRINUSE' && attempts < 10) {
      const nextPort = portToTry + 1;
      console.warn('[server] Port ' + portToTry + ' is already in use, trying ' + nextPort);
      listenWithFallback(nextPort, attempts + 1);
      return;
    }
    console.error('[server] Failed to listen on port ' + portToTry + ':', err);
    process.exit(1);
  };

  server.once('error', onError);
  server.listen(portToTry, '127.0.0.1', () => {
    server.removeListener('error', onError);
    actualPort = portToTry;
    console.log('Offercome clone running at http://localhost:' + portToTry);
    console.log('Local database: ' + DB_FILE);
  });
}

listenWithFallback(port, 0);

process.on('uncaughtException', err => {
  console.error('[server] Uncaught exception:', err);
});
process.on('unhandledRejection', err => {
  console.error('[server] Unhandled rejection:', err);
});
server.on('clientError', (err, socket) => {
  console.error('[server] Client error:', err.message);
  if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
});

// Daily sync: fetch latest job data via Python script
const { exec } = require('child_process');
function runSync() {
  const syncScript = path.join(root, '..', 'daily_sync.py');
  // Also try workspace root
  const altScript = path.join(__dirname, '..', 'daily_sync.py');
  const cmd = 'python ' + (require('fs').existsSync(syncScript) ? syncScript : altScript);
  console.log('[sync] Starting: ' + new Date().toISOString());
  exec(cmd, {
    timeout: 120000,
    env: { ...process.env, OFFERCOME_URL: 'http://localhost:' + actualPort }
  }, (err, stdout, stderr) => {
    if (err) console.log('[sync] Error: ' + err.message);
    else console.log('[sync] OK: ' + (stdout || '').split('\n').pop());
  });
}
// Run legacy job sync on startup (after 30s delay) and every 6 hours
setTimeout(runSync, 30000);
setInterval(runSync, 6 * 60 * 60 * 1000);

// Run Feishu resume library sync after startup, then once per day
setTimeout(() => {
  syncFeishuLibrary().catch(() => {});
}, 30000);
setInterval(() => {
  syncFeishuLibrary().catch(() => {});
}, 24 * 60 * 60 * 1000);
