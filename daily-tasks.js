/**
 * 일일 필수업무 체크 위젯 — 화면 오른쪽 고정 패널 (접기/펼치기)
 *
 *  - 순서: 통화요청 → 출고리스트 → Nessoft 마감 → URC코드 발송
 *  - 통화요청 / 출고리스트 : 각 페이지에서 [메일 발송] 시 자동 체크
 *  - Nessoft 마감 / URC코드 발송 : 위젯에서 클릭해 체크
 *  - 다음 근무일이 OWNER 연차(종일·오전반차)면 "일일업무현황 업데이트" 항목이 추가되고 빨간색으로 강조
 *
 * 사용법 (index.html):
 *   1) 메인 화면 영역 안에        <div id="daily-tasks"></div>
 *   2) </body> 바로 위에          <script src="daily-tasks.js"></script>
 *
 * 저장: localStorage  hiq_dailytask_YYYY-MM-DD = { taskId: { at:'HH:MM', by:'이름', auto:true|false } }
 *
 * DEVELOPED BY DONGGU KANG
 */
(function () {
  const OWNER = '강동구';   // 위젯을 보는 사람 + 연차 확인 대상
  const LEAVE_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbymUluI5lJ6PYRlDrAUIvZ5yCE0wjD0WVy6fpC7HkYfl8JhQjVbqsnvDVt9QOgl0mnY/exec';
  const LEAVE_REFRESH_MS = 30 * 60 * 1000;
  const STATE_KEY = 'hiq_dailytasks_open';
  const KEY_PREFIX = 'hiq_dailytask_';
  const KEEP_DAYS = 14;
  const WIDE_SCREEN = 1680;

  const TASKS = [
    { id: 'callreq', icon: '📞', label: '통화요청 파일', url: 'call-request-system.html', auto: true },
    { id: 'invoice', icon: '📦', label: '출고리스트 발송', url: 'invoice-list-mail.html', auto: true },
    { id: 'nessoft', icon: '🔄', label: 'Nessoft 마감' },
    { id: 'urc',     icon: '🏷️', label: 'URC코드 발송' },
  ];
  const REPORT_TASK = { id: 'dailyreport', icon: '📊', label: '일일업무현황 업데이트' };

  const CSS = `
  #daily-tasks{position:fixed;right:20px;top:70px;z-index:90;font-family:'Manrope','Pretendard','Malgun Gothic',sans-serif;color:#e8e8e8}
  .dt-panel{width:250px;max-height:calc(100vh - 90px);overflow-y:auto;background:#353535;border:1px solid #4a4a4a;border-radius:14px;padding:14px;box-shadow:0 10px 30px rgba(0,0,0,.35);box-sizing:border-box}
  .dt-panel.urgent{border-color:#e05555}
  .dt-head{display:flex;justify-content:space-between;align-items:flex-start;gap:6px}
  .dt-title{font-size:14px;font-weight:800;margin:0;line-height:1.3}
  .dt-title span{color:#4a90e2}
  .dt-sub{font-size:11px;color:#9a9a9a;margin-top:2px}
  .dt-x{border:1px solid #4a4a4a;background:#2a2a2a;color:#aaa;border-radius:6px;width:26px;height:26px;cursor:pointer;font-size:13px;line-height:1;flex:0 0 26px}
  .dt-x:hover{color:#fff;border-color:#4a90e2}
  .dt-bar{height:4px;border-radius:4px;background:#444;margin:10px 0 12px;overflow:hidden}
  .dt-bar i{display:block;height:100%;background:#27ae60;transition:width .3s}
  .dt-list{display:flex;flex-direction:column;gap:6px}
  .dt-item{display:flex;align-items:center;gap:8px;background:#2a2a2a;border:1px solid #444;border-radius:8px;padding:8px 9px;cursor:pointer;transition:border-color .15s,background .15s}
  .dt-item:hover{border-color:#4a90e2}
  .dt-item.next{border-color:#4a90e2;background:#2c3040}
  .dt-item.done{opacity:.75}
  .dt-item.report{border-color:#e05555;background:rgba(224,85,85,.1)}
  .dt-item.report.done{border-color:#3d6050;background:#2a2a2a}
  .dt-chk{width:20px;height:20px;border-radius:50%;border:2px solid #666;flex:0 0 20px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;color:#fff}
  .dt-item.done .dt-chk{background:#27ae60;border-color:#27ae60}
  .dt-body{flex:1;min-width:0}
  .dt-name{font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .dt-item.done .dt-name{text-decoration:line-through;text-decoration-color:#777}
  .dt-meta{font-size:10.5px;color:#9a9a9a;margin-top:1px}
  .dt-meta b{color:#5fd08f;font-weight:700}
  .dt-tag{font-size:10px;font-weight:800;color:#4a90e2;background:rgba(74,144,226,.15);border-radius:4px;padding:1px 5px;margin-left:4px}
  .dt-go{flex:0 0 auto;border:1px solid #4a4a4a;background:#353535;color:#aaa;border-radius:6px;font-size:11px;padding:3px 6px;cursor:pointer;text-decoration:none}
  .dt-go:hover{color:#fff;border-color:#4a90e2}
  .dt-leave{font-size:11.5px;line-height:1.5;background:rgba(214,69,69,.14);border:1px solid rgba(214,69,69,.45);color:#ff9b9b;border-radius:8px;padding:8px 9px;margin-bottom:10px}
  .dt-leave.ok{background:rgba(39,174,96,.12);border-color:rgba(39,174,96,.35);color:#7ddba3}
  .dt-allok{font-size:11.5px;background:rgba(39,174,96,.12);border:1px solid rgba(39,174,96,.35);color:#7ddba3;border-radius:8px;padding:7px 9px;margin-top:10px}
  .dt-legend{font-size:10.5px;color:#888;margin-top:8px;line-height:1.6}
  .dt-pill{display:flex;align-items:center;gap:8px;background:#353535;border:1px solid #4a4a4a;border-radius:24px;padding:8px 14px;cursor:pointer;font-size:12.5px;font-weight:700;box-shadow:0 6px 18px rgba(0,0,0,.3);color:#e8e8e8}
  .dt-pill:hover{border-color:#4a90e2}
  .dt-pill .dot{width:8px;height:8px;border-radius:50%;background:#27ae60}
  .dt-pill .dot.wait{background:#4a90e2}
  .dt-pill.urgent{border-color:#e05555;color:#ffb3b3;animation:dtPulse 1.6s ease-in-out infinite}
  .dt-pill.urgent .dot{background:#ff6b6b}
  @keyframes dtPulse{0%,100%{box-shadow:0 0 0 0 rgba(224,85,85,.45)}50%{box-shadow:0 0 0 8px rgba(224,85,85,0)}}
  @media (max-width:768px){
    #daily-tasks{top:auto;bottom:16px;right:12px}
    .dt-panel{max-height:70vh}
  }
  `;

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const pad = n => (n < 10 ? '0' : '') + n;
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const hm = d => pad(d.getHours()) + ':' + pad(d.getMinutes());

  let el, isOpen, leaveInfo = null;   // leaveInfo: { date, label, pending } | null

  // ---------- 저장 ----------
  function todayKey() { return KEY_PREFIX + ymd(new Date()); }
  function readDay() {
    try { return JSON.parse(localStorage.getItem(todayKey()) || '{}') || {}; } catch (_) { return {}; }
  }
  function writeDay(o) {
    try { localStorage.setItem(todayKey(), JSON.stringify(o)); } catch (_) {}
  }
  function prune() {
    try {
      const limit = new Date(); limit.setDate(limit.getDate() - KEEP_DAYS);
      const cut = KEY_PREFIX + ymd(limit);
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && k.indexOf(KEY_PREFIX) === 0 && k < cut) localStorage.removeItem(k);
      }
    } catch (_) {}
  }
  function toggle(id) {
    const o = readDay();
    if (o[id]) {
      if (!confirm('완료 표시를 취소할까요?')) return;
      delete o[id];
    } else {
      o[id] = { at: hm(new Date()), by: sessionStorage.getItem('userName') || '', auto: false };
    }
    writeDay(o);
    render();
  }

  // ---------- 연차 연동 ----------
  function toYmd(v) {
    if (!v) return '';
    v = String(v);
    if (v.indexOf('T') > -1) { const d = new Date(v); if (!isNaN(d)) return ymd(d); }
    const m = v.match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
    return m ? m[1] + '-' + pad(+m[2]) + '-' + pad(+m[3]) : '';
  }
  function nextWorkday(from) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    do { d.setDate(d.getDate() + 1); } while (d.getDay() === 0 || d.getDay() === 6);
    return d;
  }
  async function loadLeave() {
    if (!LEAVE_SCRIPT_URL || LEAVE_SCRIPT_URL === 'YOUR_SCRIPT_URL_HERE') return;
    try {
      const res = await fetch(LEAVE_SCRIPT_URL + '?action=getRequests&_t=' + Date.now(), { cache: 'no-store' });
      const data = await res.json();
      if (!data.success) throw new Error(data.message || '조회 실패');
      const nd = nextWorkday(new Date());
      const target = ymd(nd);
      const hit = (data.requests || []).find(r => {
        if (String(r.name || '').trim() !== OWNER) return false;
        if (r.status !== '승인' && r.status !== '대기') return false;           // 반려 제외
        if (String(r.leaveType || '').indexOf('오후') > -1) return false;       // 오후반차는 아침에 출근하므로 제외
        const s = toYmd(r.startDate), e = toYmd(r.endDate) || s;
        return s && target >= s && target <= e;
      });
      leaveInfo = hit ? {
        date: target,
        label: (nd.getMonth() + 1) + '/' + nd.getDate() + '(' + '일월화수목금토'[nd.getDay()] + ')',
        type: String(hit.leaveType || hit.type || '연차').replace(/\(.*$/, ''),
        pending: hit.status === '대기'
      } : null;
    } catch (e) {
      console.warn('[daily-tasks] 연차 조회 실패:', e);
    }
    render();
  }

  // ---------- 화면 ----------
  function activeTasks() {
    return leaveInfo ? TASKS.concat([REPORT_TASK]) : TASKS.slice();
  }
  function isUrgent(day) { return !!(leaveInfo && !day[REPORT_TASK.id]); }

  function loadOpenState() {
    try {
      const v = localStorage.getItem(STATE_KEY);
      if (v === '1') return true;
      if (v === '0') return false;
    } catch (_) {}
    return window.innerWidth >= WIDE_SCREEN;
  }
  function setOpen(v) {
    isOpen = v;
    try { localStorage.setItem(STATE_KEY, v ? '1' : '0'); } catch (_) {}
    render();
  }

  function renderPill(day, tasks, done) {
    const urgent = isUrgent(day);
    const dot = done >= tasks.length ? '' : 'wait';
    const text = urgent ? '내일 연차 · 일일업무현황!' : `일일업무 ${done}/${tasks.length}`;
    el.innerHTML = `<div class="dt-pill ${urgent ? 'urgent' : ''}" title="펼치기">◂ 📌 ${text}<span class="dot ${dot}"></span></div>`;
    el.querySelector('.dt-pill').onclick = () => setOpen(true);
  }

  function render() {
    if (!el) return;
    const day = readDay();
    const tasks = activeTasks();
    const done = tasks.filter(t => day[t.id]).length;
    if (!isOpen) { renderPill(day, tasks, done); return; }

    const now = new Date();
    const pct = Math.round(done / tasks.length * 100);
    const nextId = (tasks.find(t => !day[t.id]) || {}).id;

    let leaveLine = '';
    if (leaveInfo) {
      const p = leaveInfo.pending ? ' <small>(승인 대기)</small>' : '';
      leaveLine = day[REPORT_TASK.id]
        ? `<div class="dt-leave ok">🌴 ${esc(leaveInfo.label)} ${esc(leaveInfo.type)}${p} — 일일업무현황 미리 완료 ✓</div>`
        : `<div class="dt-leave">🌴 <b>${esc(leaveInfo.label)} ${esc(leaveInfo.type)}</b>${p}<br>퇴근 전 <b>일일업무현황 업데이트</b> 하고 가세요!</div>`;
    }

    const items = tasks.map(t => {
      const rec = day[t.id];
      const cls = ['dt-item', rec ? 'done' : '', t.id === nextId ? 'next' : '', t.id === REPORT_TASK.id ? 'report' : ''].join(' ');
      const meta = rec
        ? `<b>✓ ${esc(rec.at)}</b>${rec.auto ? ' · 메일 발송' : ''}${rec.by && rec.by !== OWNER ? ' · ' + esc(rec.by) : ''}`
        : (t.auto ? '메일 발송 시 자동 체크' : '클릭해서 완료 체크');
      const go = t.url ? `<a class="dt-go" href="${esc(t.url)}" title="바로가기">↗</a>` : '';
      return `<div class="${cls}" data-id="${t.id}">
        <span class="dt-chk">${rec ? '✓' : ''}</span>
        <div class="dt-body"><div class="dt-name">${t.icon} ${esc(t.label)}${t.id === nextId ? '<span class="dt-tag">다음</span>' : ''}</div>
          <div class="dt-meta">${meta}</div></div>${go}</div>`;
    }).join('');

    el.innerHTML = `<div class="dt-panel ${isUrgent(day) ? 'urgent' : ''}">
      <div class="dt-head">
        <div><h3 class="dt-title">◆ 일일 <span>필수업무</span></h3>
          <div class="dt-sub">${now.getMonth() + 1}/${now.getDate()}(${'일월화수목금토'[now.getDay()]}) · ${done} / ${tasks.length} 완료</div></div>
        <button class="dt-x" type="button" title="접기">▸</button>
      </div>
      <div class="dt-bar"><i style="width:${pct}%"></i></div>
      ${leaveLine}
      <div class="dt-list">${items}</div>
      ${done >= tasks.length ? '<div class="dt-allok">🎉 오늘 필수업무 모두 완료!</div>' : ''}
      <div class="dt-legend">위에서부터 순서대로 진행 · 체크 취소는 다시 클릭</div>
    </div>`;

    el.querySelector('.dt-x').onclick = () => setOpen(false);
    el.querySelectorAll('.dt-item').forEach(it => {
      it.onclick = e => { if (e.target.closest('.dt-go')) return; toggle(it.dataset.id); };
    });
  }

  function canSee() {
    return sessionStorage.getItem('userName') === OWNER || sessionStorage.getItem('hiqasc_isAdmin') === 'true';
  }

  function mount() {
    el = document.getElementById('daily-tasks');
    if (!el) return;
    if (!document.getElementById('dt-style')) {
      const st = document.createElement('style');
      st.id = 'dt-style'; st.textContent = CSS;
      document.head.appendChild(st);
    }
    let started = false;
    function start() {
      if (started) return;
      if (sessionStorage.getItem('hiqasc_authenticated') !== 'true' || !canSee()) return;
      started = true;
      prune();
      isOpen = loadOpenState();
      render();
      loadLeave().then(() => {
        // 내일 연차인데 아직 안 했으면 접혀 있어도 펼쳐서 보여줌
        if (isUrgent(readDay()) && !isOpen) { isOpen = true; render(); }
      });
      setInterval(loadLeave, LEAVE_REFRESH_MS);
      setInterval(render, 60 * 1000);                                   // 날짜 변경 반영
      window.addEventListener('storage', e => {                         // 다른 탭에서 메일 발송 시 즉시 반영
        if (e.key && e.key.indexOf(KEY_PREFIX) === 0) render();
      });
      document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
    }
    start();
    // 로그인 직후(페이지 새로고침 없이 허브 진입)에도 표시
    if (!started) {
      const iv = setInterval(() => {
        start();
        if (started || (sessionStorage.getItem('hiqasc_authenticated') === 'true' && !canSee())) clearInterval(iv);
      }, 1000);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
