/* ============================================================
   app.js — trạng thái giao diện, biểu mẫu, điều phối sự kiện
   ============================================================ */
"use strict";

const S = { view:'dash', q:'', personId:null, staffId:null, ideaFold:{__done:true}, assignee:'all', area:'all', side:false,
            dailytab:'today', dailyDay: new Date().getDay(), journeytab:'all', journeyCause:'',
            dashtab:'today', showDone:false, showStuck:false, showGiven:false,
            /* Lịch tháng: danh sách nhịp lặp mở sẵn, mục "ngày đã chọn" thu
               gọn — vào đây là để soi lịch định kỳ, không phải xem hôm nay. */
            showPlan:true, calList:false,
            reviewMonth:'', showOffInsight:false, openWhy:{}, sortInsight:false, movedInsight:'',
            showOffPledge:false, openPledge:{}, allSlips:{},
            wrange:'90', wper:'week', wall:false,
            calMonth: today().slice(0,7), calDay: today(), moneyMonth: today().slice(0,7) };

const TITLES = {
  dash:['Tổng quan','Việc và người cần chú ý hôm nay'],
  inbox:['Hộp ghi nhanh','Ghi trước, phân loại sau'],
  money:['Sổ tiền','Chi cho quan hệ và nhân viên'],
  calendar:['Lịch tháng','Việc, dịp và sinh nhật trên một lịch'],
  people:['Quan hệ','Năm vòng tròn: S · S2 · A · B · C'],
  occasions:['Dịp & lễ','Giỗ, Tết, kỷ niệm — có tính âm lịch'],
  work:['Công việc','Việc cần làm, có cả việc lặp lại'],
  ideas:['Ý tưởng','Nghĩ gì ghi đó — rồi xếp vào từng mục lớn'],
  daily:['Việc hằng ngày','Việc lặp lại — giờ và thời lượng'],
  board:['Giao việc','Bảng tiến độ nhân viên'],
  review:['Ôn lại tuần','Nhìn lại 7 ngày qua'],
  journey:['Hành trình phát triển','Lỗi lầm, bài học, và thứ rút ra được'],
  insights:['Sổ bài học','Điều đã nhận ra — xếp theo mức quan trọng'],
  pledges:['Sổ cam kết','Đã hứa là giữ — tái phạm là sai, không có ngoại lệ'],
  weight:['Cân nặng','Mỗi sáng một lần cân — nhìn xu hướng, không nhìn từng ngày'],
  myday:['Lịch của tôi','Việc trong ngày — theo giờ'],
  settings:['Cài đặt','Dữ liệu, nhắc nhở, đồng bộ']
};

/* ---------------- render ---------------- */
/* Chỉ cuộn lên đầu khi thật sự đổi màn hình. Nếu vẫn đang ở cùng màn
   (tick một ô, đánh dấu đã trả…) thì giữ nguyên chỗ đang xem. */
let _renderKey = '';
/* Nhớ đang ở màn nào để tải lại trang (hay mở lại app) thì về đúng chỗ đó,
   không phải lần nào cũng bị đá về Tổng quan. Chỉ là tiện ích của riêng
   máy này nên để localStorage; đọc/ghi hỏng thì thôi, không sao cả. */
const VIEW_KEY = 'lifehub.view';
const VIEWS = ['dash','people','person','work','ideas','daily','journey','insights','pledges','weight','board',
               'review','occasions','calendar','inbox','staff','myday','money','settings'];
function viewSave(){
  try { localStorage.setItem(VIEW_KEY, JSON.stringify({v:S.view, p:S.personId || '', s:S.staffId || ''})); } catch(e){}
}
function viewRestore(){
  let o = null;
  try { o = JSON.parse(localStorage.getItem(VIEW_KEY) || 'null'); } catch(e){}
  if (!o || !VIEWS.includes(o.v) || o.v === 'myday') return;
  if (o.v === 'person'){ if (!people().some(p => p.id === o.p)) return void (S.view = 'people'); S.personId = o.p; }
  if (o.v === 'staff'){ if (!staff().some(x => x.id === o.s)) return void (S.view = 'board'); S.staffId = o.s; }
  S.view = o.v;
}
function render(){
  if (idDrag) return;          /* đồng bộ chạy ngầm giữa lúc đang cầm ý tưởng — vẽ sau khi thả */
  const v = S.view;
  const key = v + ':' + (S.personId || '') + ':' + (S.staffId || '');
  const keepScroll = key === _renderKey;
  const y = window.scrollY;
  _renderKey = key;
  let html;
  try {
    if (v === 'dash')          html = vDash();
    else if (v === 'people')   html = vPeople();
    else if (v === 'person')   html = vPerson();
    else if (v === 'work')     html = vWork();
    else if (v === 'ideas')    html = vIdeas();
    else if (v === 'daily')    html = vDaily();
    else if (v === 'journey')  html = vJourney();
    else if (v === 'insights') html = vInsights();
    else if (v === 'pledges')  html = vPledges();
    else if (v === 'weight')   html = vWeight();
    else if (v === 'board')    html = vBoard();
    else if (v === 'review')   html = vReview();
    else if (v === 'occasions')html = vOccasions();
    else if (v === 'calendar') html = vCalendar();
    else if (v === 'inbox')    html = vInbox();
    else if (v === 'staff')    html = vStaff();
    else if (v === 'myday')    html = vMyDay();
    else if (v === 'money')    html = vMoney();
    else                       html = vSettings();
  } catch(e){ panic(e); return; }
  $('#view').innerHTML = html;
  viewTyped = false;           /* ô vừa dựng lại hết, không còn chữ nào gõ dở */
  viewSave();
  try { renderSide(); } catch(e){}

  /* Hỏi máy chủ một lần cho mỗi lần mở app, và chỉ khi vào Cài đặt — không
     ai cần biết dấu bản lúc đang xem lịch. */
  if (v === 'settings' && !buildAsked) buildCheck();

  if (v === 'staff'){
    const s2 = staff().find(x => x.id === S.staffId);
    $('#ttl').innerHTML = `<span data-act="nav" data-id="board" style="color:var(--acc);margin-right:6px;cursor:pointer">‹</span>${esc(s2 ? s2.name : '')}`;
    $('#sub').textContent = s2 ? (s2.role || 'Nhân sự') : '';
  } else if (v === 'person'){
    const p = people().find(x => x.id === S.personId);
    $('#ttl').innerHTML = `<span data-act="nav" data-id="people" style="color:var(--acc);margin-right:6px;cursor:pointer">‹</span>${esc(p?p.name:'')}`;
    $('#sub').textContent = p ? TIERS[p.tier].name : '';
  } else {
    $('#ttl').textContent = TITLES[v][0];
    const a = areaOf(S.area);
    $('#sub').textContent = TITLES[v][1] + (a && v !== 'people' && v !== 'settings' ? ' · lọc: ' + a.name : '');
  }
  /* đang sắp xếp sổ bài học thì nút nổi đè lên ↑ ↓ của dòng cuối — cất đi */
  $('#fab').style.display = ['person','staff','settings','review','occasions','calendar','money','myday'].includes(v)
    || (v === 'insights' && S.sortInsight) ? 'none' : 'grid';

  const q = $('#q');
  if (q) q.oninput = () => { S.q = q.value; $('#plist').innerHTML = peopleRows(); };
  window.scrollTo({top: keepScroll ? y : 0});
}
window.render = render;

/* ---- vẽ lại vì chuyện KHÔNG phải mình vừa bấm ----
   Dữ liệu từ máy khác về, hay đồng hồ sang ngày mới. Đang gõ dở trong một ô
   nằm ngay trên màn (số ký, ghi chú ngày cân, giờ của một việc) hay đang kéo
   một khối giờ thì phải chờ: vẽ lại lúc đó là mất đúng thứ đang làm, mà mất
   vì một lượt đồng bộ chạy ngầm thì không ai đoán ra được vì sao.
   Ô chỉ có con trỏ mà chưa gõ gì thì cứ vẽ, rồi trả con trỏ về chỗ cũ. */
let viewTyped = false, softWait = false;
document.addEventListener('input', e => {
  dropAt = 0;                  /* gõ tiếp thì "bấm lần nữa để bỏ" không còn hiệu lực */
  if (e.target.id !== 'q' && e.target.closest && e.target.closest('#view')) viewTyped = true;
});
function viewBusy(){
  if (idDrag || tlDrag || viewTyped) return true;
  const a = document.activeElement;
  if (a && a.id === 'q' && a.value) return true;      /* đang tìm: dựng lại ô là đứt bộ gõ giữa chữ */
  /* ô giờ, ô ngày: gõ được nửa chừng thì trình duyệt chưa báo gì cả */
  return !!(a && a.tagName === 'INPUT' && /^(time|date|month)$/.test(a.type) && a.closest('#view'));
}
function renderSoft(){
  if (viewBusy()){ softWait = true; return; }
  softWait = false;
  const a = document.activeElement, id = a && a.id && a.closest('#view') ? a.id : '';
  const pos = id && typeof a.selectionStart === 'number' ? a.selectionStart : null;
  render();
  const n = id && document.getElementById(id);
  if (n && n !== document.activeElement){
    n.focus({preventScroll:true});
    if (pos !== null) try { n.setSelectionRange(pos, pos); } catch(e){}
  }
}
window.renderSoft = renderSoft;
document.addEventListener('focusout', e => {
  if (softWait && e.target.closest && e.target.closest('#view')) setTimeout(() => { if (softWait) renderSoft(); }, 400);
});

/* App mở qua đêm: thứ gì đang đứng ở "hôm nay" thì sáng ra phải theo ngày
   mới. Không có nó thì màn Cân nặng vẫn để sẵn ngày hôm qua — sáng ra gõ số
   ký rồi Lưu là đè mất lần cân hôm qua, mà hôm nay thì vẫn trống. */
let dayOn = today();
function dayRoll(){
  const t = today(), was = dayOn;
  if (t === was || viewBusy()) return false;
  dayOn = t;
  if (S.dailyDay === wdOf(was)) S.dailyDay = wdOf(t);
  if (S.calDay === was){ if (S.calMonth === was.slice(0,7)) S.calMonth = t.slice(0,7); S.calDay = t; }
  if (S.moneyMonth === was.slice(0,7)) S.moneyMonth = t.slice(0,7);
  renderSoft();
  return true;
}

function setSide(open){
  S.side = open;
  $('#side').classList.toggle('open', open);
  $('#scrim').classList.toggle('on', open);
}

/* ---------------- biểu mẫu ---------------- */
function closeModal(){ Voice.stop(); formSnap = null; $('#modals').innerHTML = ''; }

/* ---- đang ghi dở ----
   Chụp lại mọi ô lúc biểu mẫu vừa mở; khác đi nghĩa là đã gõ gì đó. Bấm Esc,
   chạm ra nền tối, hay lỡ tay ⌘K / ⌘J giữa chừng thì không được nuốt mất. */
let formSnap = null, dropAt = 0;
const formState = () => Array.from($('#modals').querySelectorAll('input,select,textarea')).map(el => el.value)
  .concat(Array.from($('#modals').querySelectorAll('[data-pk].on,[data-seg].on')).map(b => b.dataset.pk || b.dataset.seg))
  .join('\u0001');
function formDirty(){
  const cap = $('#cap');
  if (cap) return !!cap.value.trim();
  return formSnap !== null && !!$('#theform') && formState() !== formSnap;
}
/* Esc hay chạm nền tối: có chữ gõ dở thì phải làm hai lần mới bỏ. Nút Huỷ là
   bấm có chủ ý nên vẫn đóng ngay. */
function askClose(){
  if (formDirty() && Date.now() - dropAt > 3000){
    dropAt = Date.now();
    toast('Đang ghi dở — bấm lần nữa để bỏ, hoặc bấm Lưu', 3000);
    return;
  }
  dropAt = 0; closeModal();
}
/* Phím tắt mở hộp khác thì dừng hẳn, không có "bấm lần nữa" */
function keepForm(){
  if (!formDirty()) return false;
  toast('Đang ghi dở — lưu hoặc huỷ xong rồi hãy mở cái khác');
  return true;
}

/* Ô chữ đầu tiên của biểu mẫu (tên việc, tên ý tưởng…) cũng viết hoa chữ
   đầu. Trừ mấy ô mã máy — mã bot, id nhóm, đường dẫn — hoa một chữ là hỏng. */
const NO_CAP = /token|chat|topic|url|link|mail|workspace|key|pass|code/i;
/* Mấy cờ dùng chung cho từng ô: half (nửa hàng), hint, ph, voice, upper,
   req:false (ô đầu được để trống), def, blank (ô số bỏ trống thì ra số này,
   mặc định 0), quick (ô ngày có sẵn Hôm nay / Hôm qua / Hôm kia),
   more (nằm trong phần "Thêm chi tiết", moreOpen = mở sẵn phần đó). */
const QUICK_DAYS = [[0, 'Hôm nay'], [-1, 'Hôm qua'], [-2, 'Hôm kia']];
function openForm({title, fields, values = {}, submit = 'Lưu', onSave, validate, extra, top, moreOpen}){
  const html = fields.map((f, fi) => {
    const v = values[f.k] != null ? values[f.k] : (f.def != null ? f.def : '');
    let inp;
    if (f.type === 'textarea')      inp = `<textarea id="f_${f.k}" autocapitalize="sentences" placeholder="${esc(f.ph||'')}"${
      f.upper ? ' class="up"' : ''}>${esc(v)}</textarea>`;
    else if (f.type === 'select')   inp = `<select id="f_${f.k}">` + f.opts.map(o =>
        `<option value="${esc(o[0])}"${String(o[0])===String(v)?' selected':''}>${esc(o[1])}</option>`).join('') + `</select>`;
    else if (f.type === 'money')    inp = `<input id="f_${f.k}" inputmode="text" placeholder="${esc(f.ph||'vd: 300k, 1tr2, 250000')}" value="${v?esc(String(v)):''}">`;
    else if (f.type === 'number')   inp = `<input id="f_${f.k}" type="number" inputmode="numeric" placeholder="${esc(f.ph||'')}" value="${esc(v)}">`;
    else if (f.type === 'date')     inp = `<input id="f_${f.k}" type="date" value="${esc(String(v).slice(0,10))}">` + (f.quick
        ? `<div class="pick qday">${QUICK_DAYS.map(([n, l]) =>
            `<button type="button" data-qday="${n}" data-for="f_${f.k}">${l}</button>`).join('')}</div>` : '');
    /* chọn đúng MỘT trong vài mục: bày hết ra, chạm một lần là xong — nhanh
       hơn ô thả xuống phải chạm mở rồi chạm chọn */
    else if (f.type === 'seg')      inp = `<div class="pick seg" id="f_${f.k}">` + f.opts.map(o => {
        const on = String(o[0]) === String(v);
        return `<button type="button" data-seg="${esc(o[0])}" class="${on ? 'on' : ''}" aria-pressed="${on}">${esc(o[1])}</button>`;
      }).join('') + `</div>`;
    else if (f.type === 'color')    inp = `<input id="f_${f.k}" type="color" value="${esc(v||'#5b8cff')}" style="height:44px;padding:4px">`;
    else if (f.type === 'tel')      inp = `<input id="f_${f.k}" type="tel" inputmode="tel" placeholder="${esc(f.ph||'')}" value="${esc(v)}">`;
    else if (f.type === 'time')     inp = `<input id="f_${f.k}" type="time" value="${esc(v || '')}">`;
    else if (f.type === 'days'){
      const sel = Array.isArray(v) ? v.map(Number) : [];
      inp = `<div class="wdays" id="f_${f.k}">` + WDAYS.map(([n, lbl]) =>
        `<button type="button" data-pk="${n}" class="${sel.includes(n)?'on':''}">${lbl}</button>`).join('') + `</div>`;
    }
    else if (f.type === 'people' || f.type === 'multi'){
      const sel = Array.isArray(v) ? v : [];
      const opts = f.type === 'people' ? people().map(p => [p.id, p.name]) : (f.opts || []);
      inp = `<div class="pick" id="f_${f.k}">` + (opts.length
        ? opts.map(o => `<button type="button" data-pk="${esc(o[0])}" class="${sel.includes(o[0])?'on':''}">${esc(o[1])}</button>`).join('')
        : `<span class="dim">Chưa có mục nào để chọn.</span>`) + `</div>`;
    }
    else if (f.type === 'slots'){
      /* Chỉ là chỗ trống lúc dựng — nội dung do fillSlots() điền vào, và điền
         lại mỗi lần đổi ngày hay số phút. Không thể dựng sẵn: lúc mở form
         chưa biết mình sẽ chọn ngày nào. */
      inp = `<div class="slotpick" id="f_${f.k}"></div>`;
    }
    else if (f.list && f.list.length){
      /* Gõ tự do vẫn được — danh sách chỉ để gợi ý. Dùng select thì mỗi lần
         gặp một gốc chưa có tên là phải đi sửa code, mà gốc thì mỗi người
         mỗi khác. */
      inp = `<input id="f_${f.k}" type="text" list="dl_${f.k}" autocomplete="off"
        placeholder="${esc(f.ph||'')}" value="${esc(v)}"><datalist id="dl_${f.k}">` +
        f.list.map(o => `<option value="${esc(o)}"></option>`).join('') + `</datalist>`;
    }
    else                            inp = `<input id="f_${f.k}" type="text" placeholder="${esc(f.ph||'')}" value="${esc(v)}"${
      fi === 0 && !NO_CAP.test(f.k) ? ' data-cap autocapitalize="sentences"' : ''}>`;
    const mic = f.voice && Voice.supported()
      ? `<button type="button" class="mic" data-mic="f_${f.k}" title="Đọc thành chữ">🎤</button>` : '';
    return `<div class="f ${f.half?'half':''}"><label class="${mic?'miclbl':''}">${esc(f.label)}${mic}</label>${inp}${
      f.hint ? `<div class="hint">${esc(f.hint)}</div>` : ''}</div>`;
  });
  const main = html.filter((_, i) => !fields[i].more).join(''), more = html.filter((_, i) => fields[i].more).join('');

  $('#modals').innerHTML = `
    <div class="ov" data-ovclose>
      <form class="sheet" id="theform">
        <h2>${esc(title)}</h2>
        ${top || ''}
        <div class="fgrid">${main}</div>
        ${more ? `${moreOpen ? '' : `<button type="button" class="btn full morebtn" data-more>＋ Thêm chi tiết</button>`}
          <div class="fgrid"${moreOpen ? '' : ' hidden'} id="fmore">${more}</div>` : ''}
        ${extra || ''}
        <div class="btns" style="margin-top:4px">
          <button type="submit" class="btn pri grow">${esc(submit)}</button>
          <button type="button" class="btn" data-close>Huỷ</button>
        </div>
      </form>
    </div>`;

  /* ô ghi chú mở ra đã có sẵn chữ thì cao vừa đủ chữ, khỏi phải cuộn trong ô */
  $('#theform').querySelectorAll('textarea').forEach(taFit);

  /* mấy nút ngày nhanh sáng theo đúng ngày đang điền trong ô */
  const qdaySync = () => $('#theform').querySelectorAll('[data-qday]').forEach(b =>
    b.classList.toggle('on', document.getElementById(b.dataset.for).value === addDays(today(), +b.dataset.qday)));
  qdaySync();
  $('#theform').addEventListener('input', qdaySync);

  /* chọn nhiều người + nút micro */
  $('#theform').addEventListener('click', e => {
    const pk = e.target.closest('[data-pk]');
    if (pk){ e.preventDefault(); pk.classList.toggle('on'); return; }
    const sg = e.target.closest('[data-seg]');
    if (sg){
      sg.parentNode.querySelectorAll('[data-seg]').forEach(b => {
        b.classList.toggle('on', b === sg); b.setAttribute('aria-pressed', String(b === sg)); });
      return;
    }
    const qd = e.target.closest('[data-qday]');
    if (qd){ document.getElementById(qd.dataset.for).value = addDays(today(), +qd.dataset.qday); qdaySync(); return; }
    /* chỉ mở ra chứ không gấp lại: gấp một ô đang gõ sai là bấm Lưu mãi
       không được mà chẳng thấy vì sao */
    const mo = e.target.closest('[data-more]');
    if (mo){
      const box = $('#fmore'); box.hidden = false; mo.remove();
      box.querySelectorAll('textarea').forEach(taFit);
      const f1 = box.querySelector('input,textarea,select'); if (f1) f1.focus({preventScroll:true});
      box.scrollIntoView({block:'nearest'});
      return;
    }
    const mic = e.target.closest('[data-mic]');
    if (mic){ e.preventDefault(); Voice.toggle(document.getElementById(mic.dataset.mic)); }
  });

  /* Gợi ý khung giờ trống: đọc ngày + số phút đang điền, dựng lại mấy nút.
     Chạy lại mỗi lần hai ô đó đổi, chứ tính một lần lúc mở form thì lúc đó
     mình còn chưa chọn ngày nào cả. */
  const slotF = fields.filter(f => f.type === 'slots');
  if (slotF.length){
    const fill = () => slotF.forEach(f => {
      const box = document.getElementById('f_' + f.k);
      const tEl = document.getElementById('f_' + (f.target || 'remindAt'));
      if (!box) return;
      const day  = (document.getElementById('f_' + (f.from || 'due')) || {}).value || '';
      const mins = cleanMins((document.getElementById('f_' + (f.mins || 'mins')) || {}).value, 30);
      const cur  = tEl ? tEl.value : '';
      if (!day){ box.innerHTML = `<span class="dim">Chọn ngày hạn trước đã.</span>`; return; }
      if (String(day).slice(0,10) < today()){
        box.innerHTML = `<span class="dim">Ngày này đã qua rồi.</span>`; return;
      }
      if (winIsOff(new Date(String(day).slice(0,10) + 'T00:00:00').getDay())){
        box.innerHTML = `<span class="dim">Ngày này đang đặt là ngày nghỉ.</span>`; return;
      }
      const list = freeSlots(day, mins, 5);
      box.innerHTML = list.length
        ? list.map(g => `<button type="button" data-slot="${min2hhmm(g.start)}"
            class="${cur === min2hhmm(g.start) ? 'on' : ''}"
            title="Khoảng này trống ${fmtDur(g.room)}"><b>${min2hhmm(g.start)}</b></button>`).join('')
          + `<span class="dim">còn trống ${fmtDur(freeMins(dateItems(day),
              new Date(String(day).slice(0,10) + 'T00:00:00').getDay()))} trong ngày</span>`
        : `<span class="dim">Ngày đó không còn khoảng nào đủ ${fmtDur(mins)} — chọn ngày khác, hoặc cứ để trống giờ.</span>`;
    });
    fill();
    $('#theform').addEventListener('input', fill);
    $('#theform').addEventListener('change', fill);
    $('#theform').addEventListener('click', e => {
      const b = e.target.closest('[data-slot]');
      if (!b) return;
      e.preventDefault();
      const f = slotF[0];
      const tEl = document.getElementById('f_' + (f.target || 'remindAt'));
      if (tEl){ tEl.value = b.dataset.slot; }
      fill();
    });
  }

  $('#theform').addEventListener('submit', e => {
    e.preventDefault();
    Voice.stop();
    const out = {};
    for (const f of fields){
      const el = document.getElementById('f_' + f.k);
      if (f.type === 'people' || f.type === 'multi'){
        out[f.k] = Array.from(el.querySelectorAll('.on')).map(b => b.dataset.pk);
        continue;
      }
      if (f.type === 'days'){
        out[f.k] = Array.from(el.querySelectorAll('.on')).map(b => +b.dataset.pk);
        continue;
      }
      if (f.type === 'slots') continue;   /* chỗ gợi ý, không phải một trường */
      if (f.type === 'seg'){
        const b = el.querySelector('.on'); out[f.k] = b ? b.dataset.seg : '';
        continue;
      }
      let v = el.value.trim();
      if (f.type === 'money')  v = parseMoney(v);
      if (f.type === 'number') v = v === '' ? (f.blank === undefined ? 0 : f.blank) : +v;
      out[f.k] = v;
    }
    if (fields[0] && !out[fields[0].k] && fields[0].req !== false){
      toast('Cần nhập ' + fields[0].label.toLowerCase()); return;
    }
    /* Kiểm trước khi đóng. Kiểm bên trong onSave thì form đã đóng mất rồi —
       báo lỗi xong người ta phải gõ lại từ đầu, và đó là lỗi của mình chứ
       không phải của người ta. */
    if (validate){
      const err = validate(out);
      if (err){ toast(err); return; }
    }
    closeModal(); onSave(out);
  });

  /* Ô đầu tiên nhận con trỏ luôn: bấm ⌘E (hay nút +) là gõ được ngay, khỏi
     phải bấm chuột vào ô. Trên điện thoại thì chỉ khi ô đang trống — mở ra
     sửa cái cũ mà bàn phím bật lên là che mất nội dung đang muốn xem. */
  const f0 = fields[0] && document.getElementById('f_' + fields[0].k);
  const fine = window.matchMedia && matchMedia('(hover:hover) and (pointer:fine)').matches;
  if (f0 && (f0.tagName === 'TEXTAREA' || (f0.tagName === 'INPUT' && /^(text|number|tel|)$/.test(f0.type)))
      && (fine || !f0.value)){
    f0.focus();
    try { const n = f0.value.length; f0.setSelectionRange(n, n); } catch(e){}   /* ô số không đặt được con trỏ */
  }
  formSnap = formState();
}
function confirmBox(text, onYes, label){
  formSnap = null;
  $('#modals').innerHTML = `<div class="ov" data-ovclose><div class="sheet">
      <h2>${esc(text)}</h2>
      <div class="btns"><button class="btn dngr grow" id="yes">${esc(label||'Xoá')}</button>
      <button class="btn" data-close>Huỷ</button></div></div></div>`;
  $('#yes').onclick = () => { closeModal(); onYes(); };
}
const areaOpts = () => [['','— không thuộc mảng nào —'], ...areas().map(a => [a.id, a.name])];

/* ---------------- người ---------------- */
const personFields = () => [
  {k:'name',  label:'Tên', half:true},
  {k:'tier',  label:'Nhóm', type:'select', half:true, opts:TIER_KEYS.map(k => [k, `${k} · ${TIERS[k].name}`])},
  {k:'phone', label:'Điện thoại', type:'tel', half:true},
  {k:'birthday', label:'Sinh nhật', type:'date', half:true},
  {k:'tags',  label:'Nhãn', half:true, ph:'đồng nghiệp, hàng xóm…'},
  {k:'areaId',label:'Thuộc mảng', type:'select', half:true, opts:areaOpts()},
  {k:'note',  label:'Ghi chú', type:'textarea', voice:true, ph:'sở thích, con cái, điều cần nhớ…'},
  {k:'lastContact', label:'Lần liên lạc gần nhất', type:'date', half:true}
];
function addPerson(){
  openForm({title:'Thêm người', fields:personFields(), values:{tier:'B', lastContact:today()},
    onSave(v){
      const p = stamp(Object.assign({logs:[], history:[{date:today(), from:null, to:v.tier}]}, v));
      db.people.push(p); save(); render(); toast('Đã thêm ' + p.name);
    }});
}
function editPerson(id){
  const p = db.people.find(x => x.id === id);
  openForm({title:'Sửa thông tin', fields:personFields(), values:p, onSave(v){
    if (v.tier !== p.tier){ p.history = p.history || []; p.history.push({date:today(), from:p.tier, to:v.tier}); }
    Object.assign(p, v); stamp(p); save(); render();
  }});
}
function quickLog(pid){
  const p = db.people.find(x => x.id === pid);
  openForm({title:'Ghi nhật ký · ' + p.name, submit:'Lưu',
    top:`<div class="dim" style="margin:-8px 0 12px">Một dòng thôi cũng được. Sau này nhìn lại sẽ nhớ mình đã ở đâu với ai.${
      Voice.supported() ? ' Bấm 🎤 để đọc thay vì gõ.' : ''}</div>`,
    fields:[
      {k:'kind', label:'Kiểu', type:'select', half:true, opts:Object.entries(LOG_KINDS)},
      {k:'date', label:'Ngày', type:'date', half:true},
      {k:'text', label:'Nội dung', type:'textarea', req:false, voice:true,
       ph:'cà phê ở quán cũ, nó kể chuyện mở tiệm…'}
    ],
    values:{kind:'meet', date:today()},
    onSave(v){
      p.logs = p.logs || [];
      p.logs.push({id:uid(), kind:v.kind, date:v.date, text:v.text});
      if (!p.lastContact || v.date > p.lastContact) p.lastContact = v.date;
      stamp(p); save(); render(); toast('Đã ghi vào nhật ký');
    }});
}
function chTier(id){
  const p = db.people.find(x => x.id === id);
  $('#modals').innerHTML = `<div class="ov" data-ovclose><div class="sheet">
    <h2>Chuyển nhóm cho ${esc(p.name)}</h2>` +
    TIER_KEYS.map(k => `<div class="item" data-act="setTier" data-id="${id}" data-t="${k}">
      <div class="av" style="background:${TIERS[k].color}">${k}</div>
      <div class="grow"><div class="t">${TIERS[k].name}</div><div class="s">${esc(TIERS[k].desc)}</div></div>
      ${p.tier===k?'<span class="chip ok">hiện tại</span>':''}</div>`).join('') +
    `<button class="btn full" data-close>Đóng</button></div></div>`;
}

/* ---------------- trao đổi ---------------- */
function addGift(pid, dir){
  openForm({title: dir === 'in' ? 'Họ trao cho mình' : 'Mình trao cho họ',
    fields:[
      {k:'title', label:'Món / việc', ph:'giỏ quà Tết, cho mượn xe…'},
      {k:'value', label:'Giá trị ước tính', type:'money', half:true},
      {k:'date',  label:'Ngày', type:'date', half:true},
      {k:'occasion', label:'Dịp', ph:'sinh nhật, đám cưới, Tết…'},
      {k:'note',  label:'Ghi chú', type:'textarea'}
    ],
    values:{date:today()},
    onSave(v){
      db.gifts.push(stamp(Object.assign({personId:pid, dir:dir, repay:null}, v)));
      const p = db.people.find(x => x.id === pid);
      if (p && (!p.lastContact || v.date > p.lastContact)){ p.lastContact = v.date; stamp(p); }
      save(); render(); toast('Đã ghi nhận');
    }});
}
function repay(gid){
  const g = db.gifts.find(x => x.id === gid);
  if (g.repay){
    confirmBox('Bỏ đánh dấu "đã trả lại"?', () => { g.repay = null; stamp(g); save(); render(); }, 'Bỏ đánh dấu');
    return;
  }
  openForm({title:'Mình đã trả lại gì?',
    top:`<div class="dim" style="margin:-8px 0 12px">Đối ứng cho <b>${esc(g.title)}</b> — ${money(g.value)}</div>`,
    fields:[
      {k:'title', label:'Món trả lại', ph:'hộp bánh, bao lì xì…'},
      {k:'value', label:'Giá trị', type:'money', half:true},
      {k:'date',  label:'Ngày trả', type:'date', half:true}
    ],
    values:{date:today(), value:g.value},
    onSave(v){ g.repay = v; stamp(g); save(); render(); toast('Đã cân bằng ✓'); }});
}
function giftMenu(gid){
  const g = db.gifts.find(x => x.id === gid);
  $('#modals').innerHTML = `<div class="ov" data-ovclose><div class="sheet">
    <h2>${esc(g.title)}</h2>
    <div class="btns" style="flex-direction:column">
      <button class="btn full" data-act="editGift" data-id="${gid}">Sửa</button>
      ${g.dir==='in' ? `<button class="btn full" data-act="repay" data-id="${gid}">${g.repay?'Bỏ đánh dấu đã trả':'Đánh dấu đã trả lại'}</button>` : ''}
      <button class="btn full dngr" data-act="delGift" data-id="${gid}">Xoá</button>
      <button class="btn full" data-close>Đóng</button></div></div></div>`;
}
function editGift(gid){
  const g = db.gifts.find(x => x.id === gid);
  openForm({title:'Sửa ghi nhận', fields:[
      {k:'title', label:'Món / việc'},
      {k:'value', label:'Giá trị', type:'money', half:true},
      {k:'date',  label:'Ngày', type:'date', half:true},
      {k:'occasion', label:'Dịp'},
      {k:'note',  label:'Ghi chú', type:'textarea'}
    ], values:g, onSave(v){ Object.assign(g, v); stamp(g); save(); render(); }});
}

/* ---------------- việc cần làm ---------------- */
const taskFields = () => [
  {k:'title', label:'Việc cần làm'},
  {k:'areaId',label:'Mảng việc', type:'select', half:true, opts:areaOpts()},
  {k:'due',   label:'Hạn', type:'date', half:true},
  {k:'mins',  label:'Ước tính (phút)', type:'number', half:true, ph:'30',
   hint:'để xếp việc lên dòng thời gian hôm nay; bỏ trống thì tạm tính 30'},
  {k:'repeat',label:'Lặp lại', type:'select', half:true, opts:Object.entries(REPEATS),
   hint:'"theo thứ" lấy thứ từ chính Ngày hạn — hạn rơi vào thứ 7 thì "tuần cuối" nghĩa là thứ 7 cuối cùng của tháng. Lưu xong ngày hạn tự nhảy đúng vào mốc đó'},
  {k:'prio',  label:'Ưu tiên', type:'select', half:true, opts:Object.entries(PRIO), def:'mid'},
  {k:'remindAt', label:'Nhắn Telegram lúc', type:'time', half:true,
   hint:'đúng ngày hạn, để trống thì không nhắn'},
  {k:'remindBefore', label:'Báo trước (ngày)', type:'number', half:true, ph:'0',
   hint:'thêm một tin sớm cho việc lớn; 0 = chỉ nhắc đúng ngày hạn'},
  {k:'slotPick', label:'Khung giờ còn trống', type:'slots', from:'due', mins:'mins',
   target:'remindAt',
   hint:'tính theo ngày hạn và số phút ở trên — bấm một khung là điền luôn vào ô giờ'},
  {k:'note',  label:'Ghi chú', type:'textarea'}
];
/* ô số nhập tay nên có thể ra số âm hoặc số vô lý — chặn ngay tại đây */
function normalizeTask(v){
  v.remindBefore = Math.max(0, Math.min(60, +v.remindBefore || 0));
  /* Nắn hạn về đúng mốc "thứ … tuần mấy" ngay lúc lưu — xem snapMonthly() */
  v.due = snapMonthly(v.due, v.repeat);
  /* 0 = chưa ước tính, và số bậy cũng về 0 chứ không bịa ra một con số —
     giao diện phải phân biệt được "mình đoán 30" với "bạn bảo 30". */
  v.mins = cleanMins(v.mins, 0);
  return v;
}
function addTask(due){
  openForm({title:'Việc cần làm', fields:taskFields(),
    values:{prio:'mid', areaId:S.area==='all'?'':S.area, due: due || ''},
    onSave(v){
      normalizeTask(v);
      const t = stamp(Object.assign({done:false, streak:0, bestStreak:0, doneLog:[],
                                     createdAt:today()}, v));
      db.tasks.push(t);
      save();
      /* Việc rơi vào tuần đang xem thì nó đã nằm sẵn trên trục ngay trước mắt
         — nhảy sang mục Công việc lúc đó là kéo mình ra khỏi đúng chỗ mình
         vừa định xếp nó vào. Chỉ nhảy khi việc mới KHÔNG hiện ở đây. */
      const day = String(t.due || '').slice(0,10);
      const onWeek = day && WDAYS.some(([wd]) => wdDate(wd) === day);
      if (onWeek && (S.view === 'dash' || S.view === 'daily')){
        S.dailyDay = new Date(day + 'T00:00:00').getDay();
        toast(t.title + ' → ' + WDAY_NAME[S.dailyDay] + ' ' + fmtDate(day) +
              (t.remindAt ? ' · ' + t.remindAt : ' · chưa xếp giờ, kéo vào chỗ trống'));
      } else if (S.view !== 'calendar') S.view = 'work';
      render();
    }});
}
function editTask(id){
  const t = db.tasks.find(x => x.id === id);
  openForm({title:'Sửa việc', fields:taskFields(), values:t,
    extra:`${t.bestStreak>1?`<div class="dim" style="margin-bottom:10px">Chuỗi hiện tại ${t.streak||0} · kỷ lục ${t.bestStreak}</div>`:''}
      <button type="button" class="btn full" style="margin-bottom:10px" data-act="handOffTask" data-id="${id}"
        title="Chuyển thành thẻ việc đã giao, vẫn theo dõi được">→ Giao cho nhân viên</button>
      <button type="button" class="btn full dngr" style="margin-bottom:10px" data-act="delTask" data-id="${id}">Xoá việc này</button>`,
    onSave(v){
      /* Gõ thẳng giờ hay hạn trong biểu mẫu là nói về CẢ CHUỖI. Giữ lại mốc
         dời riêng của kỳ này thì con số vừa gõ không hiện ra ở đâu cả, và
         mình sẽ tưởng app nuốt mất thao tác. */
      const nv = normalizeTask(v), key = String(t.due || '').slice(0,10);
      /* đổi hạn hay đổi kiểu lặp là chọn lại ngày trong tháng từ đầu */
      if (String(nv.due || '').slice(0,10) !== key || nv.repeat !== t.repeat) nv.dom = 0;
      const moved = !!excAt(t, key);
      const touched = t.repeat && moved &&
                      (nv.remindAt !== t.remindAt || String(nv.due || '').slice(0,10) !== key);
      Object.assign(t, nv);
      if (touched){ excSet(t, key, null); toast('Đã bỏ mốc dời riêng của kỳ này'); }
      stamp(t); save(); render();
    }});
}
function toggleTask(id){
  const t = db.tasks.find(x => x.id === id);
  /* Việc lặp lại tick xong thì hạn nhảy sang kỳ sau chứ không mang cờ done,
     nên bấm ô tích lần nữa sẽ tick tiếp một kỳ nữa mà mình không hề biết.
     Bắt riêng trường hợp "kỳ này đã xong hôm nay" để bỏ tick cho tử tế:
     trả hạn về chỗ cũ (đã cất ở prevDue), gỡ ngày khỏi doneLog, lùi chuỗi. */
  if (t.repeat && taskDoneToday(t)){
    const t0 = today();
    t.doneLog = (t.doneLog || []).filter(d => String(d).slice(0,10) !== t0);
    if (t.prevDue) { t.due = t.prevDue; t.prevDue = ''; }
    t.pushes = t.prevPushes || 0; t.prevPushes = 0;
    t.streak = Math.max(0, (t.streak || 0) - 1);   /* kỷ lục thì giữ, đã lập được là đã lập được */
    t.doneAt = null; t.doneTime = '';
    stamp(t); save(); render(); toast('Đã bỏ đánh dấu kỳ này');
    return;
  }
  /* Xong rồi thì mốc dời nhắc phải bỏ luôn. Việc lặp lại không bao giờ mang
     cờ done, nên mốc cũ còn sót lại là máy chủ vẫn bắn tin "đến giờ dời"
     cho việc mình vừa tick xong. Nút Xong trên Telegram xưa nay đã xoá
     trường này rồi — bên app phải làm y hệt. */
  if (!t.done) t.snoozeUntil = '';
  if (t.done){
    /* gỡ luôn ngày đã ghi trong nhật ký — để sót thì tick rồi bỏ tick, "Ôn lại
       tuần" vẫn đếm là đã xong */
    const d0 = String(t.doneAt || '').slice(0,10), i = (t.doneLog || []).map(d => String(d).slice(0,10)).lastIndexOf(d0);
    if (i >= 0) t.doneLog = t.doneLog.filter((_, k) => k !== i);
    t.done = false; t.doneAt = null; t.doneTime = '';
  }
  else if (t.repeat){
    const onTime = !t.due || dayDiff(t.due) >= 0;
    t.streak = (onTime ? (t.streak||0) : 0) + 1;
    t.bestStreak = Math.max(t.bestStreak||0, t.streak);
    t.doneLog = (t.doneLog||[]).concat(today()).slice(-80);
    t.doneAt = today(); t.doneTime = nowStamp();
    t.prevDue = t.due || today();
    t.prevPushes = t.pushes || 0; t.pushes = 0;   /* kỳ mới, đếm lại từ đầu */
    t.dom = domOf(t);
    t.due = nextAfterDone(t.due || today(), t.repeat, t.dom);
    toast('Xong kỳ này · lần tới ' + fmtDate(t.due) + (t.streak > 1 ? ` · chuỗi ${t.streak} 🔥` : ''));
  } else { t.done = true; t.doneAt = today(); t.doneTime = nowStamp();
           t.doneLog = (t.doneLog||[]).concat(today()); }
  stamp(t); save(); render();
}

/* ---------------- dời nhắc ----------------
   Dùng chung cho việc cần làm và thẻ giao việc. Bấm dời ở đây hay bấm nút
   ⏰ dưới tin Telegram đều ghi vào cùng một trường snoozeUntil, nên hai bên
   luôn thấy giống nhau sau lượt đồng bộ kế tiếp.
   Bốn mức này phải khớp SNOOZE_MINS trong api/lib.php. */
const SNOOZE = [[240,'4 giờ'], [720,'12 giờ'], [1440,'1 ngày'], [4320,'3 ngày']];

/* Giờ địa phương chứ KHÔNG phải ISO/UTC: máy chủ đọc chuỗi này theo giờ VN,
   đổi sang UTC là lệch bảy tiếng, nhắc sai hẳn buổi. */
const snoozeStamp = ms => { const d = new Date(ms);
  return `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
function snoozeDate(s){
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})/.exec(String(s || ''));
  return m ? new Date(+m[1], +m[2]-1, +m[3], +m[4], +m[5]) : null;
}
const snoozeOn = o => { const d = snoozeDate(o && o.snoozeUntil); return !!d && d > new Date(); };
function snoozeText(s){
  const d = snoozeDate(s); if (!d) return '';
  const midnight = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dd = Math.round((midnight(d) - midnight(new Date())) / 86400000);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}` +
    (dd === 0 ? '' : dd === 1 ? ' mai' : ` ${pad2(d.getDate())}/${pad2(d.getMonth()+1)}`);
}
const snoozeItem = (kind, id) => (kind === 'cards' ? db.cards : db.tasks).find(x => x.id === id);

function snoozeBox(kind, id){
  const it = snoozeItem(kind, id); if (!it) return;
  const on = snoozeOn(it);
  $('#modals').innerHTML = `<div class="ov" data-ovclose><div class="sheet">
    <h2>Dời nhắc</h2>
    <div class="dim" style="margin:-8px 0 14px;line-height:1.65">
      <b>${esc(it.title || '')}</b><br>
      ${on ? `Đang dời tới <b>${esc(snoozeText(it.snoozeUntil))}</b>. Chọn mức khác để dời tiếp.`
           : 'Chỉ dời <b>lời nhắc</b>, hạn chót giữ nguyên — việc trễ vẫn hiện là trễ.'}
    </div>
    <div class="btns" style="flex-wrap:wrap">
      ${SNOOZE.map(([m, l]) =>
        `<button class="btn grow" data-act="snzSet" data-k="${esc(kind)}" data-id="${esc(id)}" data-m="${m}">⏰ ${esc(l)}</button>`).join('')}
    </div>
    ${on ? `<button class="btn full dngr" style="margin-top:10px"
              data-act="snzSet" data-k="${esc(kind)}" data-id="${esc(id)}" data-m="0">Bỏ dời</button>` : ''}
    <button class="btn full" style="margin-top:10px" data-close>Đóng</button>
  </div></div>`;
}
function snoozeApply(kind, id, mins){
  const it = snoozeItem(kind, id); if (!it) return;
  it.snoozeUntil = mins > 0 ? snoozeStamp(Date.now() + mins * 60000) : '';
  stamp(it); save(); closeModal(); render();
  toast(mins > 0 ? 'Nhắc lại lúc ' + snoozeText(it.snoozeUntil) : 'Đã bỏ dời');
}

/* ---------------- ý tưởng ---------------- */
const ideaFields = () => [
  {k:'title', label:'Ý tưởng'},
  {k:'gid',   label:'Mục', type:'select', req:false,
   opts:[['', '— Chưa xếp mục —']].concat(ideaGroups().map(g => [g.id, g.name]))},
  {k:'detail', label:'Nội dung', type:'textarea', voice:true, req:false,
   ph:'ý tưởng này là gì, giải quyết chuyện gì'}
];
/* vào mục nào thì nằm trên cùng mục đó — vừa ghi là thấy ngay */
function ideaToTop(i){
  const l = ideasIn(i.gid || '').filter(x => x.id !== i.id);
  i.ord = l.length ? Math.min(...l.map(ideaOrd)) - 1 : 0;
}
function newIdea(v){
  const i = {title:v.title, detail:v.detail || '', gid:v.gid || '', areaId:'', createdAt:today()};
  ideaToTop(i); db.ideas.push(stamp(i)); save();
  return i;
}
function addIdea(){
  openForm({title:'Ý tưởng mới', fields:ideaFields(), values:{gid:''},
    onSave(v){ newIdea(v); S.view = 'ideas'; render(); }});
}
function editIdea(id){
  const i = db.ideas.find(x => x.id === id); if (!i) return;
  const g = ideaGroupOf(i);
  openForm({title:'Sửa ý tưởng', fields:ideaFields(),
    values:{title:i.title, gid:g ? g.id : '', detail:ideaText(i)},
    extra:`<button type="button" class="btn full" style="margin-bottom:10px" data-act="ideaDone" data-id="${id}">${
        ideaDone(i) ? '↩ Chưa xong — trả về mục' : '✓ Đánh dấu hoàn thành'}</button>
      <button type="button" class="btn full dngr" style="margin-bottom:10px" data-act="delIdea" data-id="${id}">Xoá ý tưởng</button>
      <button type="button" class="btn full" style="margin-bottom:10px" data-act="ideaToCard" data-id="${id}">→ Đưa lên bảng giao việc</button>`,
    onSave(v){
      const moved = (v.gid || '') !== (g ? g.id : '');
      /* gộp hẳn phần "hướng triển khai" cũ vào nội dung, bỏ luôn hẹn xem lại */
      Object.assign(i, {title:v.title, detail:v.detail || '', gid:v.gid || '', done:ideaDone(i)});
      delete i.plan; delete i.reviewAt; delete i.status;
      if (moved) ideaToTop(i);
      stamp(i); save(); render();
    }});
}

/* Hoàn thành / trả về — cho ai không muốn kéo. Trả về thì nằm trên cùng
   mục cũ, vì đó là thứ vừa được nhắc tới. */
function ideaSetDone(i, on){
  i.done = on; delete i.status;
  if (on) i.doneAt = today(); else { delete i.doneAt; ideaToTop(i); }
  stamp(i);
}
function ideaToggleDone(id){
  const i = db.ideas.find(x => x.id === id); if (!i) return;
  const on = !ideaDone(i);
  ideaSetDone(i, on); save(); closeModal(); render();
  toast(on ? '✓ Hoàn thành: ' + i.title : '↩ Trả về ' + ((ideaGroupOf(i) || {}).name || 'Chưa xếp mục'));
}

/* ---- mục lớn ---- */
function ideaGroupNew(name){
  name = String(name || '').trim(); if (!name) return null;
  const gs = ideaGroups();
  const g = stamp({name, ord:gs.length ? gs[gs.length - 1].ord + 1 : 0});
  db.ideagroups.push(g); save(); render();
  return g;
}
function ideaGroupAdd(){
  openForm({title:'Mục lớn mới', submit:'Tạo mục',
    fields:[{k:'name', label:'Tên mục', ph:'vd: 💰 Đầu tư', hint:'thêm emoji ở đầu cho dễ nhìn'}],
    onSave(v){ ideaGroupNew(v.name); toast('Đã tạo mục ' + v.name.trim()); }});
}
function ideaGroupEdit(id){
  const g = db.ideagroups.find(x => x.id === id); if (!g) return;
  const gs = ideaGroups(), k = gs.findIndex(x => x.id === id);
  openForm({title:'Sửa mục', fields:[{k:'name', label:'Tên mục'}], values:{name:g.name},
    extra:`<div class="btns" style="margin-bottom:10px">
        <button type="button" class="btn sm grow" data-act="ideaGroupMove" data-id="${id}" data-d="-1" ${k ? '' : 'disabled'}>↑ Lên trên</button>
        <button type="button" class="btn sm grow" data-act="ideaGroupMove" data-id="${id}" data-d="1" ${k < gs.length - 1 ? '' : 'disabled'}>↓ Xuống dưới</button>
      </div>
      <button type="button" class="btn full dngr" style="margin-bottom:10px" data-act="ideaGroupDel" data-id="${id}">Xoá mục</button>`,
    onSave(v){ g.name = v.name.trim(); stamp(g); save(); render(); }});
}
function ideaGroupMove(id, dir){
  const gs = ideaGroups(), k = gs.findIndex(x => x.id === id), j = k + dir;
  if (k < 0 || j < 0 || j >= gs.length) return;
  [gs[k], gs[j]] = [gs[j], gs[k]];
  gs.forEach((g, n) => { if (g.ord !== n){ g.ord = n; stamp(g); } });
  save(); render(); ideaGroupEdit(id);           /* mở lại để bấm tiếp được */
}
/* Xoá mục không xoá ý tưởng — chúng về "Chưa xếp mục" để xếp lại */
function ideaGroupDel(id){
  const g = db.ideagroups.find(x => x.id === id); if (!g) return;
  const n = ideasIn(id).length;
  closeModal();
  confirmBox('Xoá mục ' + g.name + '?' + (n ? ' ' + n + ' ý tưởng bên trong sẽ về "Chưa xếp mục".' : ''), () => {
    ideasIn(id).forEach(i => { i.gid = ''; stamp(i); });
    g.deleted = true; stamp(g); save(); render();
  }, 'Xoá');
}

/* ---- kéo thả ý tưởng ----
   Tự viết bằng pointer chứ không dùng kéo-thả HTML5: cái đó không chạy bằng
   ngón tay trên điện thoại. Chỉ nắm ⠿ mới kéo được (touch-action:none ở
   CSS), nên vuốt vào chữ vẫn cuộn trang như thường. Tới sát mép trên/dưới
   thì trang tự cuộn, để kéo được tới mục nằm ngoài màn hình. */
let idDrag = null;
function idPlace(){
  const d = idDrag; if (!d) return;
  d.ghost.style.top = (d.y - d.dy) + 'px';
  const el = document.elementFromPoint(d.x, d.y);
  const g = el && el.closest('.idg');
  document.querySelectorAll('.idg.over').forEach(x => { if (x !== g) x.classList.remove('over'); });
  if (!g) return;                     /* lọt vào khe giữa hai mục: giữ chỗ cũ */
  g.classList.add('over');
  const list = g.querySelector('.idl');
  if (!list){ d.fold = g; d.ph.style.display = 'none'; return; }   /* mục đang thu gọn: thả vào cuối */
  d.fold = null; d.ph.style.display = '';
  const rows = [...list.querySelectorAll('.idr')].filter(x => x !== d.row);
  const before = rows.find(x => { const b = x.getBoundingClientRect(); return d.y < b.top + b.height / 2; });
  if (before){ if (d.ph.nextElementSibling !== before) list.insertBefore(d.ph, before); }
  else if (list.lastElementChild !== d.ph) list.appendChild(d.ph);
}
function idMove(e){ if (!idDrag) return; idDrag.x = e.clientX; idDrag.y = e.clientY; idPlace(); }
function idTick(){
  const d = idDrag; if (!d) return;
  const edge = 70, v = d.y < edge ? -(edge - d.y) / 4 : d.y > innerHeight - edge ? (d.y - innerHeight + edge) / 4 : 0;
  if (v){ window.scrollBy(0, v); idPlace(); }
  d.raf = requestAnimationFrame(idTick);
}
function idEnd(e){
  const d = idDrag; if (!d) return;
  idDrag = null;
  cancelAnimationFrame(d.raf);
  window.removeEventListener('pointermove', idMove);
  window.removeEventListener('pointerup', idEnd);
  window.removeEventListener('pointercancel', idEnd);
  document.body.classList.remove('iddrag');
  d.ghost.remove();
  const g = e.type === 'pointercancel' ? null
          : d.fold || (d.ph.isConnected && d.ph.style.display !== 'none' ? d.ph.closest('.idg') : null);
  const i = db.ideas.find(x => x.id === d.id);
  if (g && i && g.dataset.gid === IDEA_DONE){
    /* thả vào Hoàn thành: chỉ đánh dấu, giữ nguyên mục cũ và thứ tự cũ */
    if (!ideaDone(i)){ ideaSetDone(i, true); save(); toast('✓ Hoàn thành: ' + i.title); }
  }
  else if (g && i){
    const gid = g.dataset.gid || '', from = ideaDone(i) ? IDEA_DONE : (ideaGroupOf(i) || {}).id || '';
    let order;
    if (d.fold) order = ideasIn(gid).map(x => x.id).filter(x => x !== d.id).concat(d.id);
    else order = [...g.querySelectorAll('.idl > .idr, .idl > .idph')]
                   .filter(x => x !== d.row).map(x => x === d.ph ? d.id : x.dataset.iid);
    const same = gid === from && order.join() === ideasIn(gid).map(x => x.id).join();
    if (!same){
      order.forEach((id, n) => {
        const o = db.ideas.find(x => x.id === id); if (!o) return;
        if (o.id === d.id && ideaDone(o)){ o.done = false; delete o.doneAt; delete o.status; o.gid = gid; o.ord = n; stamp(o); }
        else if (o.gid !== gid || o.ord !== n){ o.gid = gid; o.ord = n; stamp(o); }
      });
      save();
      if (gid !== from){
        const gg = gid && db.ideagroups.find(x => x.id === gid);
        toast('→ ' + (gg ? gg.name : 'Chưa xếp mục'));
      }
    }
  }
  render();
}
document.addEventListener('pointerdown', e => {
  const h = e.target.closest('[data-idrag]'); if (!h || idDrag) return;
  const row = h.closest('.idr'); if (!row) return;
  e.preventDefault();
  const r = row.getBoundingClientRect();
  const ghost = row.cloneNode(true);
  ghost.classList.add('idghost');
  Object.assign(ghost.style, {width:r.width + 'px', left:r.left + 'px', top:r.top + 'px'});
  document.body.appendChild(ghost);
  const ph = document.createElement('div');
  ph.className = 'idph'; ph.style.height = r.height + 'px';
  row.after(ph); row.style.display = 'none';
  document.body.classList.add('iddrag');
  idDrag = {id:h.dataset.idrag, row, ghost, ph, fold:null, dy:e.clientY - r.top, x:e.clientX, y:e.clientY, raf:0};
  idDrag.raf = requestAnimationFrame(idTick);
  window.addEventListener('pointermove', idMove);
  window.addEventListener('pointerup', idEnd);
  window.addEventListener('pointercancel', idEnd);
});

/* ---------------- thẻ giao việc ---------------- */
const cardFields = () => [
  {k:'title', label:'Đầu việc'},
  {k:'assignee', label:'Giao cho', type:'select', half:true,
    opts:[['','— chưa giao —'], ...assigneeNames().map(n=>[n,n])]},
  {k:'col',   label:'Cột', type:'select', half:true, opts:COLS.map(c=>[c.id,c.label])},
  {k:'areaId',label:'Mảng việc', type:'select', half:true, opts:areaOpts()},
  {k:'due',   label:'Hạn chót', type:'date', half:true},
  {k:'remindAt', label:'Nhắn Telegram lúc', type:'time', half:true,
   hint:'đúng ngày hạn chót, để trống thì không nhắn'},
  {k:'remindBefore', label:'Báo trước (ngày)', type:'number', half:true, ph:'0',
   hint:'thêm một tin sớm cho việc lớn; 0 = chỉ nhắc đúng hạn'},
  {k:'mins',  label:'Mất bao lâu (phút)', type:'number', half:true, ph:'45',
   hint:'có giờ và số phút thì việc này lên được lịch trong ngày của người nhận'},
  {k:'prio',  label:'Ưu tiên', type:'select', half:true, opts:Object.entries(PRIO), def:'mid'},
  {k:'progress', label:'Tiến độ (%)', type:'number', half:true, ph:'0-100'},
  {k:'extra', label:'Loại việc', type:'select', half:true,
    opts:[['','Trong nhiệm vụ'], ['yes','Ngoài luồng — cần chi thêm']]},
  {k:'extraPay', label:'Tiền công / thưởng thêm', type:'money', half:true,
    hint:'chỉ dùng khi là việc ngoài luồng'},
  {k:'extraPaidDate', label:'Ngày đã chi trả', type:'date', half:true,
    hint:'để trống nghĩa là chưa trả'},
  {k:'desc',  label:'Mô tả / yêu cầu', type:'textarea', voice:true}
];
/* Ai bấm "xong" — mình hay nhân viên. Bản trên máy nhân viên chạy ở chế độ
   staff, nên phân biệt được bằng đúng một dòng. */
const iAmOwner = () => db.settings.role !== 'staff';
/* Thẻ vào cột Hoàn thành. Nhân viên bấm thì mới là "báo xong", còn phải chờ
   mình kiểm; mình bấm thì là duyệt luôn — mình vừa nhìn thấy nó xong thì
   không có gì để tự duyệt lại nữa. Rời khỏi cột Hoàn thành thì xoá cả hai
   mốc, không thì thẻ quay lại cột Đang làm mà vẫn mang tiếng đã duyệt. */
function cardDoneMark(c, prev){
  if (c.col !== 'done'){ c.doneAt = ''; c.okAt = ''; return c; }
  /* Chỉ đặt mốc duyệt đúng LÚC BƯỚC VÀO cột Hoàn thành. Thẻ đã nằm sẵn ở đó
     thì giữ nguyên: mở thẻ ra sửa mỗi dòng mô tả rồi bấm Lưu mà thành duyệt
     luôn thì cái đang chờ mình kiểm tự biến mất, và biến mất đúng lúc mình
     chưa kiểm gì cả. Duyệt phải là một cú bấm nói rõ ra. */
  const was = !!(prev && prev.col === 'done');
  c.doneAt = (was && prev.doneAt) || c.doneAt || today();
  c.okAt   = was ? (prev.okAt || '') : (iAmOwner() ? today() : '');
  return c;
}
/* select trả về chuỗi, chuẩn hoá lại trước khi lưu */
function normalizeCard(v, prev){
  v.extra = v.extra === 'yes' || v.extra === true;
  /* Tên nào khớp hồ sơ nhân viên thì nối luôn bằng id — từ đó đổi tên trong
     hồ sơ là thẻ đi theo, không phải sửa lại từng cái. */
  const rec = v.assignee ? staffByName(v.assignee) : null;
  v.staffId = rec ? rec.id : '';
  cardDoneMark(v, prev);
  if (!v.extra){ v.extraPay = 0; v.extraPaidDate = ''; }
  v.progress = Math.max(0, Math.min(100, +v.progress || 0));
  v.remindBefore = Math.max(0, Math.min(60, +v.remindBefore || 0));
  v.mins = cleanMins(v.mins, 0);      /* 0 = chưa ước tính, trục ghi rõ là số đoán */
  return v;
}
function addCard(col){
  openForm({title:'Thẻ việc mới', fields:cardFields(),
    values:{col:col||'idea', prio:'mid', progress:0, areaId:S.area==='all'?'':S.area,
            assignee: S.assignee!=='all' ? S.assignee : '', extra:'', extraPay:0, extraPaidDate:''},
    onSave(v){ db.cards.push(stamp(Object.assign({checklist:[], createdAt:today()}, normalizeCard(v))));
               save(); render(); }});
}
function openCard(id){
  const c = db.cards.find(x => x.id === id);
  const i = COLS.findIndex(x => x.id === c.col);
  openForm({title:'Thẻ việc', fields:cardFields(),
    values:Object.assign({}, c, {extra: c.extra ? 'yes' : ''}),
    extra:`${c.col === 'done' && !c.okAt ? `<div class="dim" style="margin-bottom:10px;line-height:1.6;color:var(--warn)">
        <b>Đang chờ bạn kiểm.</b> ${esc(cardWho(c) || 'Người nhận')} đã báo xong${
          c.doneAt ? ' ' + fmtDate(c.doneAt) : ''} — việc chỉ đóng lại khi bạn duyệt.</div>
      <div class="btns" style="margin-bottom:10px">
        <button type="button" class="btn sm grow pri" data-act="okCard" data-id="${id}">✓ Đã kiểm, duyệt</button>
        <button type="button" class="btn sm grow" data-act="redoCard" data-id="${id}">↩ Chưa đạt</button>
      </div>` : ''}
      ${c.okAt ? `<div class="dim" style="margin-bottom:10px">Bạn đã duyệt ${fmtDate(c.okAt)}.</div>` : ''}
      ${c.handedAt ? `<div class="dim" style="margin-bottom:10px">Việc này bạn giao đi ${
        fmtDate(c.handedAt)}${c.back && c.back.repeat ? ' · nhịp lặp cũ ' + esc(repeatText(c.back)) : ''}.</div>` : ''}
      <div class="btns" style="margin-bottom:10px">
        ${i>0 ? `<button type="button" class="btn sm grow" data-act="mv" data-id="${id}" data-d="-1">‹ ${esc(COLS[i-1].label)}</button>`:''}
        ${i<COLS.length-1 ? `<button type="button" class="btn sm grow" data-act="mv" data-id="${id}" data-d="1">${esc(COLS[i+1].label)} ›</button>`:''}
      </div>
      ${c.fromTask ? `<button type="button" class="btn full" style="margin-bottom:10px" data-act="takeBackCard" data-id="${id}"
        title="Đóng thẻ này và đưa việc trở lại danh sách của mình">↩ Lấy về danh sách của mình</button>` : ''}
      <button type="button" class="btn full dngr" style="margin-bottom:10px" data-act="delCard" data-id="${id}">Xoá thẻ</button>`,
    onSave(v){ Object.assign(c, normalizeCard(v, c)); stamp(c); save(); render(); }});
}

/* ---------------- hộp ghi nhanh ---------------- */
function quickCapture(){
  const mic = Voice.supported()
    ? `<button type="button" class="mic" id="capmic" title="Đọc thành chữ">🎤</button>` : '';
  const recent = inboxOpen().slice(0,3);
  $('#modals').innerHTML = `<div class="ov" data-ovclose><div class="sheet">
    <h2>Ghi nhanh</h2>
    <div class="dim" style="margin:-8px 0 12px">Chỉ cần một câu. Enter để lưu, Shift+Enter xuống dòng.${
      Voice.supported() ? ' Hoặc bấm 🎤 nói.' : ''}</div>
    <div class="f"><label class="${mic?'miclbl':''}">Nội dung${mic}</label>
      <textarea id="cap" placeholder="mua sáp cho tiệm · hỏi Nam về lô hàng · ý tưởng lớp tập sáng…"
        style="min-height:96px"></textarea></div>
    <div class="btns">
      <button class="btn pri grow" data-act="capSave">Lưu</button>
      <button class="btn" data-act="capMore">Lưu &amp; ghi tiếp</button>
      <button class="btn" data-close>Đóng</button>
    </div>
    ${recent.length ? `<div class="dim" style="margin-top:14px;line-height:1.7">
      Đang chờ phân loại:<br>${recent.map(n =>
        '· ' + esc((n.text||'').split('\n')[0])).join('<br>')}</div>` : ''}
  </div></div>`;

  const ta = $('#cap');
  if (mic) $('#capmic').onclick = () => Voice.toggle(ta);
  ta.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); saveCapture(false); }
  });
  setTimeout(() => ta.focus(), 60);
}
function saveCapture(keepOpen){
  const ta = $('#cap'); if (!ta) return;
  const text = ta.value.trim();
  if (!text){ toast('Chưa có gì để lưu'); return; }
  Voice.stop();
  db.inbox.push(stamp({text, processed:false, processedAs:'', createdAt:now()}));
  save();
  if (keepOpen){ ta.value = ''; ta.focus(); renderSide(); toast('Đã ghi · tiếp tục'); }
  else { closeModal(); render(); toast('Đã ghi vào hộp'); }
}

/* chuyển một mẩu ghi thành thứ đúng loại */
function inboxTo(kind, id){
  const n = db.inbox.find(x => x.id === id); if (!n) return;
  const lines = (n.text || '').split('\n');
  const first = lines[0].trim();
  const body  = lines.slice(1).join('\n').trim();
  const finish = as => { n.processed = true; n.processedAs = as; stamp(n); save(); render(); };

  if (kind === 'task'){
    openForm({title:'Chuyển thành việc cần làm', fields:taskFields(),
      values:{title:first, note:body, prio:'mid', areaId:S.area === 'all' ? '' : S.area},
      onSave(v){
        db.tasks.push(stamp(Object.assign({done:false, streak:0, bestStreak:0, doneLog:[], createdAt:today()}, normalizeTask(v))));
        finish('việc cần làm'); toast('Đã tạo việc');
      }});
  }
  else if (kind === 'idea'){
    openForm({title:'Chuyển thành ý tưởng', fields:ideaFields(),
      values:{title:first, detail:body, gid:''},
      onSave(v){
        newIdea(v);
        finish('ý tưởng'); toast('Đã tạo ý tưởng');
      }});
  }
  else if (kind === 'card'){
    openForm({title:'Chuyển thành thẻ giao việc', fields:cardFields(),
      values:{title:first, desc:body, col:'idea', prio:'mid', progress:0,
              areaId:S.area === 'all' ? '' : S.area, extra:'', extraPay:0, extraPaidDate:''},
      onSave(v){
        db.cards.push(stamp(Object.assign({checklist:[], createdAt:today()}, normalizeCard(v))));
        finish('thẻ giao việc'); toast('Đã đưa lên bảng giao việc');
      }});
  }
  else if (kind === 'log'){
    if (!people().length){ toast('Chưa có ai trong danh bạ'); return; }
    openForm({title:'Chuyển thành nhật ký gặp gỡ',
      fields:[
        {k:'personId', label:'Với ai', type:'select', opts:people().map(p => [p.id, p.name])},
        {k:'kind', label:'Kiểu', type:'select', half:true, opts:Object.entries(LOG_KINDS)},
        {k:'date', label:'Ngày', type:'date', half:true},
        {k:'text', label:'Nội dung', type:'textarea', req:false, voice:true}
      ],
      values:{kind:'meet', date:localDay(n.createdAt) || today(), text:n.text},
      onSave(v){
        const p = db.people.find(x => x.id === v.personId); if (!p) return;
        p.logs = p.logs || [];
        p.logs.push({id:uid(), kind:v.kind, date:v.date, text:v.text});
        if (!p.lastContact || v.date > p.lastContact) p.lastContact = v.date;
        stamp(p); finish('nhật ký'); toast('Đã ghi vào nhật ký của ' + p.name);
      }});
  }
}

/* ---------------- dịp & lễ ---------------- */
const occFields = () => [
  {k:'title', label:'Tên dịp', ph:'Giỗ ông nội, Kỷ niệm cưới…'},
  {k:'cal',   label:'Loại lịch', type:'select', half:true,
    opts:[['solar','Dương lịch'], ['lunar','Âm lịch (giỗ, Tết…)']]},
  {k:'remind',label:'Nhắc trước (ngày)', type:'number', half:true, blank:7, ph:'7'},
  {k:'day',   label:'Ngày', type:'number', half:true, ph:'1-31'},
  {k:'month', label:'Tháng', type:'number', half:true, ph:'1-12'},
  {k:'personIds', label:'Người liên quan', type:'people'},
  {k:'note',  label:'Ghi chú', type:'textarea', voice:true, ph:'năm ngoái làm ở nhà bác cả…'}
];
function occPreview(v){
  const d = Math.max(1, Math.min(31, +v.day || 1)), m = Math.max(1, Math.min(12, +v.month || 1));
  const iso = v.cal === 'lunar' ? nextLunarDate(d, m) : nextSolarDate(d, m);
  return iso ? `Lần tới rơi vào ${fmtDate(iso)} (còn ${dayDiff(iso)} ngày)` : 'Không tính được ngày này';
}
function addOcc(preset){
  const base = Object.assign({cal:'solar', remind:7, day:1, month:1, personIds:[]}, preset || {});
  openForm({title: preset ? 'Thêm: ' + preset.title : 'Dịp mới', fields:occFields(), values:base,
    top:`<div class="dim" style="margin:-8px 0 12px">Dịp lặp lại mỗi năm. Chọn âm lịch cho giỗ và Tết —
      app tự quy ra ngày dương từng năm.</div>`,
    onSave(v){
      v.day = Math.max(1, Math.min(31, +v.day || 1));
      v.month = Math.max(1, Math.min(12, +v.month || 1));
      v.remind = Math.max(0, Math.min(60, Math.round(+v.remind)));     /* 0 = chỉ nhắc đúng ngày */
      db.occasions.push(stamp(v));
      save(); closeModal(); S.view = 'occasions'; render();
      toast(occPreview(v));
    }});
}
function editOcc(id){
  const o = db.occasions.find(x => x.id === id);
  openForm({title:'Sửa dịp', fields:occFields(), values:o,
    top:`<div class="dim" style="margin:-8px 0 12px">${esc(occPreview(o))}</div>`,
    extra:`<button type="button" class="btn full dngr" style="margin-bottom:10px" data-act="delOcc" data-id="${id}">Xoá dịp này</button>`,
    onSave(v){
      v.day = Math.max(1, Math.min(31, +v.day || 1));
      v.month = Math.max(1, Math.min(12, +v.month || 1));
      v.remind = Math.max(0, Math.min(60, Math.round(+v.remind)));
      Object.assign(o, v); stamp(o); save(); render();
    }});
}
function presetOcc(){
  const have = occasions().map(o => o.title);
  $('#modals').innerHTML = `<div class="ov" data-ovclose><div class="sheet">
    <h2>Lễ & dịp thường gặp</h2>
    <div class="dim" style="margin-bottom:12px">Chọn một dịp để thêm, sau đó gắn người liên quan.</div>
    ${OCCASION_PRESETS.map((p, i) => {
      const n = p.cal === 'lunar' ? nextLunarDate(p.day, p.month) : nextSolarDate(p.day, p.month);
      return `<div class="item" ${have.includes(p.title)?'':`data-act="usePreset" data-id="${i}"`}
        style="${have.includes(p.title)?'opacity:.45':''}">
        <div class="grow"><div class="t">${esc(p.title)}</div>
          <div class="s">${p.cal==='lunar' ? `${p.day}/${p.month} âm` : `${p.day}/${p.month} dương`}${
            n ? ' · lần tới ' + fmtDate(n) : ''}</div></div>
        ${have.includes(p.title) ? '<span class="chip ok">đã có</span>' : '<span class="chip acc">thêm</span>'}
      </div>`;
    }).join('')}
    <button class="btn full" data-close>Đóng</button></div></div>`;
}

/* ---------------- mảng việc ---------------- */
function addArea(){
  openForm({title:'Mảng việc mới',
    top:`<div class="dim" style="margin:-8px 0 12px">Gym, Barbershop, Kinh doanh online, Gia đình…</div>`,
    fields:[
      {k:'name',  label:'Tên mảng', half:true},
      {k:'color', label:'Màu', type:'color', half:true}
    ],
    values:{color: AREA_COLORS[areas().length % AREA_COLORS.length]},
    onSave(v){ db.areas.push(stamp(v)); save(); render(); toast('Đã thêm mảng ' + v.name); }});
}
function areaBox(){
  $('#modals').innerHTML = `<div class="ov" data-ovclose><div class="sheet">
    <h2>Mảng việc</h2>
    ${areas().length ? areas().map(a => `<div class="item">
      <span class="sw" style="width:14px;height:14px;border-radius:4px;background:${esc(a.color)}"></span>
      <div class="grow"><div class="t">${esc(a.name)}</div></div>
      <button class="iconbtn" data-act="editArea" data-id="${a.id}">✎</button>
      <button class="iconbtn" data-act="delArea" data-id="${a.id}">✕</button></div>`).join('')
      : '<div class="empty">Chưa có mảng nào.</div>'}
    <div class="btns" style="margin-top:8px">
      <button class="btn pri grow" data-act="addArea">+ Thêm mảng</button>
      <button class="btn" data-close>Đóng</button></div></div></div>`;
}
function editArea(id){
  const a = db.areas.find(x => x.id === id);
  openForm({title:'Sửa mảng', fields:[
      {k:'name', label:'Tên mảng', half:true},
      {k:'color',label:'Màu', type:'color', half:true}
    ], values:a, onSave(v){ Object.assign(a, v); stamp(a); save(); render(); }});
}

/* ---------------- nhân sự ---------------- */
const staffFields = () => [
  {k:'name', label:'Tên', half:true},
  {k:'role', label:'Vai trò', half:true, ph:'Quản lý gym, Thợ chính…'},
  {k:'phone', label:'Điện thoại', type:'tel', half:true},
  {k:'birthday', label:'Sinh nhật', type:'date', half:true, hint:'để app nhắc tặng quà'},
  {k:'startDate', label:'Bắt đầu làm', type:'date', half:true},
  {k:'areaIds', label:'Phụ trách mảng', type:'multi',
    opts:areas().map(a => [a.id, a.name]), hint:'chọn được nhiều mảng'},
  {k:'note', label:'Ghi chú', type:'textarea', voice:true, ph:'điểm mạnh, điều cần lưu ý…'}
];
function addStaff(){
  openForm({title:'Thêm nhân sự', fields:staffFields(), values:{areaIds:[]},
    onSave(v){ db.staff.push(stamp(v)); save(); render(); toast('Đã thêm ' + v.name); }});
}
function editStaff(id){
  const s = db.staff.find(x => x.id === id);
  const oldName = s.name;
  openForm({title:'Sửa nhân sự', fields:staffFields(), values:s,
    extra:`<button type="button" class="btn full dngr" style="margin-bottom:10px" data-act="delStaff" data-id="${id}">Xoá nhân sự</button>`,
    onSave(v){
      Object.assign(s, v); stamp(s);
      /* Thẻ nối vào hồ sơ bằng id, nên đổi tên thì tự nó đã đúng trên màn
         hình. Vẫn viết lại cái tên đang lưu trên thẻ: máy chủ dựng tin
         Telegram từ trường đó và không biết gì về id, để nguyên thì bot nói
         tên cũ trong khi app nói tên mới. Dò theo id chứ không theo tên —
         thẻ nào lỡ mang tên cũ sai chính tả cũng được kéo về đúng. */
      if (v.name !== oldName){
        let n = 0;
        db.cards.forEach(c => {
          if ((c.staffId && c.staffId === s.id) || (!c.staffId && c.assignee === oldName)){
            c.assignee = v.name; c.staffId = s.id; stamp(c); n++;
          }
        });
        if (S.assignee === oldName) S.assignee = v.name;
        if (n) toast('Đã đổi tên trên ' + n + ' thẻ việc');
      }
      save(); render();
    }});
}
function staffBox(){
  const link = Sync.mode() === 'supabase';   /* link mang theo khoá Supabase, đi đường khác thì link rỗng */
  $('#modals').innerHTML = `<div class="ov" data-ovclose><div class="sheet">
    <h2>Nhân sự</h2>
    ${staff().length ? staff().map(s => `<div class="item">
      <div class="av sm" style="background:var(--acc);color:#fff">${esc(initials(s.name))}</div>
      <div class="grow" data-act="staffPage" data-id="${s.id}">
        <div class="t">${esc(s.name)}</div>
        <div class="s">${esc(s.role||'chưa ghi vai trò')}${
          (s.areaIds||[]).length ? ' · ' + s.areaIds.map(i => (areaOf(i)||{}).name).filter(Boolean).join(', ') : ''}</div></div>
      <button class="iconbtn" data-act="editStaff" data-id="${s.id}" title="Sửa">✎</button>
      ${link ? `<button class="iconbtn" data-act="staffLink" data-id="${s.id}" title="Tạo link cho nhân viên">🔗</button>` : ''}</div>`).join('')
      : '<div class="empty">Chưa có nhân sự nào.</div>'}
    <div class="btns" style="margin-top:8px">
      <button class="btn pri grow" data-act="addStaff">+ Thêm người</button>
      <button class="btn" data-close>Đóng</button></div>
    <div class="dim" style="margin-top:12px;line-height:1.6">
      Chạm vào tên để mở hồ sơ đầy đủ.${link
        ? ' Nút 🔗 tạo link để nhân viên mở trên máy họ và tự cập nhật tiến độ.' : ''}
    </div></div></div>`;
}
function staffLink(id){
  const s = staff().find(x => x.id === id);
  if (Sync.mode() !== 'supabase'){ toast('Link cho nhân viên chỉ chạy khi đồng bộ qua Supabase'); return; }
  const payload = {u:db.settings.supabaseUrl, k:db.settings.supabaseKey, w:db.settings.workspace, n:s.name};
  const code = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
  const link = location.href.split('#')[0] + '#s=' + code;
  $('#modals').innerHTML = `<div class="ov" data-ovclose><div class="sheet">
    <h2>Link cho ${esc(s.name)}</h2>
    <div class="dim" style="margin-bottom:10px">Gửi link này cho nhân viên. Mở ra là thấy đúng phần việc của họ.
      Link chứa khoá truy cập không gian làm việc — chỉ gửi cho người bạn tin.</div>
    <div class="f"><textarea readonly id="lnk" style="min-height:96px;font-size:12px">${esc(link)}</textarea></div>
    <div class="btns"><button class="btn pri grow" data-act="copyLink">Sao chép</button>
      <button class="btn" data-close>Đóng</button></div></div></div>`;
}

/* ---------------- nhắc lặp lại qua Telegram ---------------- */
const remFields = () => [
  {k:'title', label:'Việc gì', ph:'Tập gym, trả lời tin khách, chốt sổ…'},
  /* Giao nhịp này cho ai. Chọn một người là nó rời lịch của mình và sang lịch
     của người đó — cùng bộ máy lặp, chỉ khác chủ. */
  {k:'staffId', label:'Ai làm', type:'select', half:true,
   opts:[['','— mình làm —'], ...staff().map(s2 => [s2.id, s2.name])],
   hint:'giao cho thợ thì việc rời lịch của mình, và bot không nhắn vào group nữa'},
  {k:'time',  label:'Lúc mấy giờ', type:'time', half:true},
  {k:'mins',  label:'Mất bao lâu (phút)', type:'number', half:true, ph:'45',
   hint:'để xếp lên dòng thời gian và bắt việc chồng giờ'},
  {k:'areaId',label:'Mảng việc', type:'select', half:true, opts:areaOpts()},
  {k:'topic', label:'Nhánh riêng cho việc này', half:true, ph:'để trống = nhánh nhắc lặp lại',
   hint:'số ID của topic, xem hướng dẫn trong Cài đặt'},
  {k:'days',  label:'Những thứ nào trong tuần', type:'days'},
  {k:'note',  label:'Nội dung thêm', type:'textarea', req:false, voice:true,
   ph:'mang theo găng tay, tập chân…'},
  {k:'enabled', label:'Trạng thái', type:'select', half:true,
   opts:[['yes','Đang bật'], ['','Tạm tắt']]}
];
/* Tick xong hôm nay — cùng dữ liệu với nút "✅ Xong hôm nay" trên Telegram. */
function toggleRemDone(id){
  const r = db.reminders.find(x => x.id === id); if (!r) return;
  const t = today();
  const log = (r.doneLog || []).map(String);
  const i = log.indexOf(t);
  if (i >= 0) log.splice(i, 1); else log.push(t);
  r.doneLog = log.slice(-80);
  r.doneTime = i >= 0 ? '' : nowStamp();
  stamp(r); save(); render();
  const n = remStreak(r);
  toast(i >= 0 ? 'Đã bỏ đánh dấu hôm nay'
               : (n > 1 ? `Xong hôm nay · chuỗi ${n} 🔥` : 'Xong hôm nay'));
}

function normalizeRem(v){
  v.enabled = v.enabled === 'yes' || v.enabled === true;
  v.days = (v.days || []).map(Number).filter(d => d >= 0 && d <= 6);
  v.topic = String(v.topic || '').trim();
  v.mins = cleanMins(v.mins);
  if (!/^\d{1,2}:\d{2}$/.test(v.time || '')) v.time = '08:00';
  return v;
}
/* `sid` rỗng = việc lặp của mình. Có id thì mở sẵn với người đó, và lưu
   xong ở lại đúng trang người đó chứ không nhảy về màn Việc hằng ngày —
   đang xếp lịch cho thợ mà bị đá sang lịch của mình thì mất mạch. */
function addRem(sid){
  const s2 = sid ? staff().find(x => x.id === sid) : null;
  openForm({title: s2 ? 'Việc lặp cho ' + s2.name : 'Việc hằng ngày mới', fields:remFields(),
    values:{time:'08:00', mins:15, days:[1,2,3,4,5], enabled:'yes', staffId: s2 ? s2.id : '',
            areaId: S.area === 'all' ? '' : S.area},
    top:`<div class="dim" style="margin:-8px 0 12px;line-height:1.6">${s2
      ? `Việc này lặp lại theo thứ trong tuần và nằm trên <b>lịch của ${esc(s2.name)}</b>.
         Bot không nhắn nó vào group của bạn.`
      : 'Máy chủ sẽ gửi tin vào Telegram đúng giờ này, kể cả khi bạn không mở app.'}</div>`,
    onSave(v){
      const r = stamp(normalizeRem(v));
      db.reminders.push(r);
      save();
      if (r.staffId){ S.view = 'staff'; S.staffId = r.staffId; }
      else S.view = 'daily';
      render(); toast('Lần tới: ' + reminderNextText(v));
    }});
}
function editRem(id){
  const r = db.reminders.find(x => x.id === id);
  openForm({title:'Sửa việc hằng ngày', fields:remFields(),
    values:Object.assign({}, r, {enabled: r.enabled ? 'yes' : ''}),
    top:`<div class="dim" style="margin:-8px 0 12px">Lần tới: ${esc(reminderNextText(r))}</div>`,
    extra:`<button type="button" class="btn full dngr" style="margin-bottom:10px" data-act="delRem" data-id="${id}">Xoá việc này</button>`,
    onSave(v){ Object.assign(r, normalizeRem(v)); stamp(r); save(); render(); }});
}

/* ---------------- cửa sổ làm việc ----------------
   Mốc này nằm trong settings nên chỉ ở máy này; máy chủ không thấy. Mà bản
   tóm tắt sáng cũng nói "trống bao nhiêu", nên phải đẩy lên — hai nơi báo
   hai con số khác nhau cho cùng một ngày thì chẳng tin được cái nào. */
function pushWorkWindow(){
  if (!Server.available()) return Promise.resolve();
  return Server.call('work_save', {from:db.settings.workFrom, to:db.settings.workTo,
                                   week:db.settings.workWeek}).catch(() => {});
}
/* Đọc cả bảy hàng một lượt. Một ô viết sai thì dừng hẳn, không lưu nửa vời —
   lưu được ba thứ rồi báo lỗi là kiểu tệ nhất, không ai biết đã lưu tới đâu. */
function saveWorkWindow(){
  const week = {}, bad = [];
  WDAYS.forEach(([wd, lbl]) => {
    if (String((db.settings.workWeek || {})[wd] || '') === WORK_OFF){ week[wd] = WORK_OFF; return; }
    const f = winMin(($('[data-wf="' + wd + '"]') || {}).value, null);
    const t = winMin(($('[data-wt="' + wd + '"]') || {}).value, null);
    if (f === null || t === null || t <= f){ bad.push(lbl); return; }
    week[wd] = winText(f) + '-' + winText(t);
  });
  if (bad.length){
    toast(bad.join(', ') + ': giờ phải viết dạng 08:30, và giờ kết thúc phải sau giờ bắt đầu');
    return;
  }
  db.settings.workWeek = week;
  /* Cặp mặc định bám theo T2 — nó chỉ còn dùng khi bảng bảy thứ thiếu mục nào */
  const m = /^(.+)-(.+)$/.exec(week[1] || '');
  if (m){ db.settings.workFrom = m[1]; db.settings.workTo = m[2]; }
  save(); render(); pushWorkWindow();
  toast('Đã lưu cửa sổ làm việc cả tuần');
}
function toggleWorkOff(wd){
  const cur = String((db.settings.workWeek || {})[wd] || '');
  db.settings.workWeek[wd] = cur === WORK_OFF
    ? db.settings.workFrom + '-' + db.settings.workTo : WORK_OFF;
  save(); render(); pushWorkWindow();
}
function workAllLikeMonday(){
  const src = String((db.settings.workWeek || {})[1] || '');
  WDAYS.forEach(([wd]) => { db.settings.workWeek[wd] = src; });
  save(); render(); pushWorkWindow();
  toast(src === WORK_OFF ? 'Cả tuần đều là ngày nghỉ' : 'Cả tuần theo T2: ' + src.replace('-', '–'));
}
/* Dời hạn sang ngày mai. Mốc là ngày muộn hơn giữa hạn cũ và hôm nay: việc
   trễ ba ngày mà bấm "→ Mai" phải ra ngày mai thật, chứ không phải hai hôm
   trước. Đếm số lần dời để còn biết mình đang né việc nào. */
function pushTask(id){
  const t = db.tasks.find(x => x.id === id); if (!t) return;
  const cur = taskDay(t);
  const nxt = addDays(cur > today() ? cur : today(), 1);
  /* Việc lặp thì đẩy RIÊNG kỳ này sang mai, đừng đụng vào hạn gốc: sửa hạn
     là cả nhịp lặp trượt theo, việc "mỗi thứ 7" hoá thành "mỗi chủ nhật". */
  if (t.repeat){
    const due = String(t.due || '').slice(0,10);
    excSet(t, due, Object.assign({}, excAt(t, due) || {}, {d:nxt, off:0}));
  } else t.due = nxt;
  t.pushes = (t.pushes || 0) + 1;
  t.pushedAt = today();
  t.snoozeUntil = '';                    /* hạn đổi rồi thì mốc dời nhắc cũ vô nghĩa */
  stamp(t); save(); render();
  toast(t.title + ' → ' + fmtDate(nxt) + (t.repeat ? ' · chỉ kỳ này, nhịp lặp giữ nguyên' : '') + (t.pushes >= 3
    ? ' · đã dời ' + t.pushes + ' lần rồi, chia nhỏ ra hay bỏ hẳn đi?'
    : t.pushes > 1 ? ' · lần dời thứ ' + t.pushes : ''));
}
/* ---- xếp lại những việc đã lỡ giờ ----
   Hộp xem trước chứ không xếp thẳng: đây là sửa giờ của nhiều việc cùng
   lúc, mà một cú bấm không hoàn tác được thì lần sau không ai dám bấm.
   Nhìn thấy "18:30 → 21:15" của từng việc rồi mới quyết.

   Tính lại kế hoạch ở cả hai bước chứ không giữ lại bản đã tính: ngồi nhìn
   hộp này năm phút rồi mới bấm thì mấy mốc trong đó đã thành quá khứ. Tính
   lại nghĩa là giờ áp vào luôn là giờ còn xếp được, chỉ khác bản xem trước
   vài phút — còn hơn là ghi một mốc đã trôi qua. */
function reflowBox(){
  const p = reflowPlan(S.area);
  if (!p.move.length && !p.stuck.length) return render();
  const row = (x, at) => `<div class="row" style="gap:10px;padding:7px 0;align-items:baseline">
    <span class="dim" style="flex:none;width:96px;font-variant-numeric:tabular-nums">
      <s>${esc(min2hhmm(x.start))}</s> →
      <b style="color:var(--ok)">${at === null ? '—' : esc(min2hhmm(at))}</b></span>
    <span class="grow ell">${esc(x.title)}</span>
    <span class="dim" style="flex:none">${fmtDur(x.mins)}</span>
  </div>`;
  $('#modals').innerHTML = `<div class="ov"><div class="sheet">
    <h2>Xếp lại ${p.move.length} việc quá giờ</h2>
    <div class="dim" style="margin:-8px 0 12px;line-height:1.65">
      Dồn vào chỗ trống còn lại của hôm nay, nối tiếp nhau, giữ nguyên thứ tự cũ.
      Mỗi việc chỉ đổi giờ <b>của riêng hôm nay</b> — nhịp lặp không đụng tới.</div>
    ${p.move.map(m => row(m.x, m.at)).join('')}
    ${p.stuck.length ? `<div class="hr"></div>
      <div class="dim" style="color:var(--warn);line-height:1.6">
        ${p.stuck.length} việc không còn chỗ nào đủ rộng trước ${esc(winText(p.win.to))} —
        giữ nguyên giờ cũ. Việc lẻ thì bấm <b>→ Mai</b>, việc hằng ngày thì hôm nay coi như lỡ.</div>
      ${p.stuck.map(x => row(x, null)).join('')}` : ''}
    <button class="btn full pri" style="margin-top:14px" id="rfgo">Xếp lại ${p.move.length} việc</button>
    <button class="btn full" style="margin-top:10px" id="rfno">Thôi, giữ nguyên</button>
  </div></div>`;
  $('#rfgo').onclick = reflowApply;
  $('#rfno').onclick = () => { closeModal(); render(); };
}
/* Luôn ghi mốc DỜI RIÊNG HÔM NAY, không hỏi "mọi lần" như khi kéo tay một
   khối: mình đang cứu đúng một ngày đã trôi lệch, chứ không phải đổi ý về
   giờ của cả chuỗi. Bấm chip ↪ trên hàng là trả lần đó về giờ gốc. */
function reflowApply(){
  const p = reflowPlan(S.area), t0 = today();
  p.move.forEach(({x, at}) => {
    const hhmm = min2hhmm(at);
    if (x.kind === 'task'){
      const t = x.t; if (!t) return;
      const due = String(t.due || '').slice(0,10);
      if (t.repeat) excSet(t, due, Object.assign({}, excAt(t, due) || {}, {at:hhmm, off:0}));
      else t.remindAt = hhmm;
      t.snoozeUntil = '';            /* giờ mới rồi thì mốc dời nhắc cũ vô nghĩa */
      stamp(t);
    } else {
      const r = x.r; if (!r) return;
      excSet(r, t0, {at:hhmm});
      stamp(r);
    }
  });
  save(); closeModal(); render();
  const n = p.move.length;
  toast(n ? 'Đã xếp lại ' + n + ' việc — sớm nhất ' + min2hhmm(p.move[0].at)
            + (p.stuck.length ? ' · ' + p.stuck.length + ' việc không còn chỗ' : '')
            + (Server.available() ? ' · Telegram nhắc theo giờ mới' : '')
          : 'Không còn chỗ trống nào hôm nay');
}

/* Xếp một việc chưa có giờ vào chỗ trống gần nhất còn nhét vừa nó */
function slotTask(id, at){
  const t = db.tasks.find(x => x.id === id); if (!t || !at) return;
  t.remindAt = at; stamp(t); save(); render();
  toast(t.title + ' → ' + at + (Server.available() ? ' · Telegram sẽ nhắc đúng giờ này' : ''));
}

/* ---------------- hành trình phát triển ---------------- */
/* Hai bộ ô khác nhau cho hai loại. Ghi một bài học trong ngày mà phải nhìn
   sáu ô trống, trong đó bốn ô không liên quan, thì lần sau khỏi ghi.
   Ô loại vẫn để đó để đổi được về sau — dữ liệu của ô không hiện vẫn giữ
   nguyên, vì lưu là ghi đè từng trường chứ không thay cả bản ghi. */
const journeyFields = kind => kind === 'loi' ? [
  {k:'title',  label:'Lỗi lầm hôm đó', voice:true, ph:'một câu gọi tên chuyện đã hỏng'},
  {k:'date',   label:'Ngày', type:'date', half:true},
  {k:'areaId', label:'Mảng việc', type:'select', half:true, opts:areaOpts()},
  {k:'story',  label:'Mô tả sự việc', type:'textarea', voice:true, ph:'chuyện đã diễn ra thế nào'},
  {k:'who',    label:'Người ảnh hưởng', voice:true, ph:'khách, nhân viên, đối tác… ai chịu hậu quả'},
  {k:'whoIds', label:'…trong đó ai có trong danh bạ', type:'people',
   hint:'chọn ai thì trang của người đó hiện luôn chuyện này'},
  {k:'root',   label:'Vấn đề cốt lõi', type:'textarea', voice:true,
   hint:'không phải "ai làm sai", mà "vì sao chuyện này xảy ra được"'},
  {k:'fix',    label:'Cách khắc phục', type:'textarea', voice:true, ph:'chữa lần này, và chặn lần sau'},
  {k:'lesson', label:'Bài học rút ra', type:'textarea', voice:true,
   hint:'câu này là thứ sáu tháng nữa mình đọc lại — viết cho mình lúc đó hiểu'},
  {k:'causes', label:'Gốc vấn đề', type:'multi', opts:causeOptions().map(c => [c, c]),
   hint:'chọn hết những yếu tố đã góp vào — một chuyện hỏng thường có mấy gốc cùng lúc, ép chọn một cái thì mấy cái kia biến mất khỏi thống kê'},
  {k:'causeNew', label:'Gốc chưa có ở trên', ph:'gõ thêm, cách nhau bằng dấu phẩy'},
  {k:'kind',   label:'Loại', type:'select', opts:Object.entries(JOURNEY_KIND)}
] : [
  {k:'title',  label:'Hôm nay học được gì', voice:true, ph:'một câu gọn'},
  {k:'date',   label:'Ngày', type:'date', half:true},
  {k:'areaId', label:'Mảng việc', type:'select', half:true, opts:areaOpts()},
  {k:'story',  label:'Ghi lại kinh nghiệm hôm nay', type:'textarea', voice:true,
   ph:'chuyện gì dẫn tới điều này'},
  {k:'lesson', label:'Bài học tổng', type:'textarea', voice:true,
   hint:'rút gọn thành nguyên tắc dùng được cho lần sau'},
  {k:'whoIds', label:'Liên quan tới ai trong danh bạ', type:'people'},
  {k:'causes', label:'Gốc vấn đề', type:'multi', opts:causeOptions().map(c => [c, c]),
   hint:'để trống cũng được'},
  {k:'causeNew', label:'Gốc chưa có ở trên', ph:'gõ thêm, cách nhau bằng dấu phẩy'},
  {k:'kind',   label:'Loại', type:'select', opts:Object.entries(JOURNEY_KIND)}
];
/* Ô "gõ thêm" chỉ là lối vào, không phải một trường dữ liệu — gộp vào mảng
   gốc rồi bỏ đi, không thì nó theo cả sang máy chủ và lần sửa sau lại hiện
   ra nguyên si những gốc mình đã chọn thành nút. */
function mergeCauses(v){
  v.causes = [...new Set(causesOf(v).concat(splitCauses(v.causeNew)))].slice(0, 8);
  delete v.causeNew;
  return v;
}
function addJourney(kind){
  const k = JOURNEY_KIND[kind] ? kind : 'hoc';
  openForm({title:k === 'loi' ? 'Ghi một lỗi lầm' : 'Ghi một bài học',
    fields:journeyFields(k),
    values:{kind:k, date:today(), areaId:S.area === 'all' ? '' : S.area},
    onSave(v){
      db.journey.push(stamp(Object.assign(
        {kind:k, story:'', who:'', root:'', fix:'', lesson:'', causes:[], whoIds:[]},
        mergeCauses(v))));
      save(); S.view = 'journey'; S.journeytab = 'all'; render();
      toast('Đã ghi vào hành trình');
    }});
}
/* ---------------- ba lối thoát cho việc đang bị né ----------------
   Một việc dời tới lần thứ ba thì bấm "→ Mai" lần thứ tư cũng chẳng giải
   quyết gì. Ba đường ra khỏi vòng đó, và cả ba đều KẾT THÚC việc cũ — để
   nó nằm lại thì hôm sau nó lại xuất hiện y nguyên. */

/* Dán từ chỗ khác vào thì hay dính sẵn dấu đầu dòng — cắt đi cho gọn. */
const splitLines = v => String(v || '').split('\n')
  .map(x => { const it = parseItem(x); return (it ? it.text : x.replace(/^[\s•\-*.]+/, '')).trim(); }).filter(Boolean);

/* Chia nhỏ: việc to quá nên mãi không bắt đầu được. Cắt thành mấy mẩu làm
   được trong một lần ngồi, mỗi mẩu thừa hưởng mảng việc và hạn của việc cũ. */
function splitTask(id){
  const t = db.tasks.find(x => x.id === id); if (!t) return;
  openForm({title:'Chia nhỏ: ' + (t.title || 'việc này'),
    top:`<div class="dim" style="margin:-6px 0 14px;line-height:1.65">
      Đã dời <b>${t.pushes || 0} lần</b> — thường là vì nó to quá nên chẳng
      biết bắt đầu từ đâu. Cắt thành mấy mẩu <b>làm xong trong một lần ngồi</b>.
      Việc cũ sẽ được thay bằng những mẩu này.</div>`,
    fields:[{k:'lines', label:'Mỗi dòng một việc nhỏ', type:'textarea', voice:true,
             ph:'Gọi hỏi báo giá\nSoạn bản nháp\nGửi cho anh Nam duyệt'},
            {k:'due', label:'Hạn cho mẩu đầu tiên', type:'date', half:true}],
    values:{due: today()},
    submit:'Chia nhỏ',
    validate: v => splitLines(v.lines).length < 2
      ? 'Cần ít nhất hai mẩu — một mẩu thì có khác gì việc cũ' : '',
    onSave(v){
      const parts = splitLines(v.lines);
      /* Mẩu đầu nhận hạn mình chọn, mấy mẩu sau lùi dần mỗi mẩu một ngày —
         dồn hết vào một ngày thì mai lại là một ngày quá tải nữa. */
      parts.forEach((title, i) => {
        db.tasks.push(stamp({title, due:addDays(v.due || today(), i), areaId:t.areaId || '',
          prio:t.prio || 'mid', mins:0, remindAt:'', done:false, streak:0, bestStreak:0,
          doneLog:[], createdAt:today(), pushes:0, pushedAt:'', prevPushes:0,
          note:'Tách ra từ: ' + (t.title || '')}));
      });
      t.deleted = true; stamp(t); save(); render();
      toast('Đã tách thành ' + parts.length + ' việc nhỏ');
    }});
}

/* Giao cho ai: việc không phải của mình, hoặc không nên là của mình.
   Chuyển hẳn sang bảng thẻ việc để còn theo dõi được người ta làm tới đâu. */
function handOffTask(id){
  const t = db.tasks.find(x => x.id === id); if (!t) return;
  const names = assigneeNames();
  openForm({title:'Giao việc: ' + (t.title || ''),
    top:`<div class="dim" style="margin:-6px 0 14px;line-height:1.65">
      Việc này sẽ rời danh sách của mình và thành một <b>thẻ việc đã giao</b>
      trong mục Công việc — vẫn theo dõi được, chỉ là không còn nằm trong
      ngày của mình nữa.</div>`,
    fields:[{k:'assignee', label:'Giao cho', type:'select',
             opts:[['','— chọn người nhận —'], ...names.map(n => [n, n])]},
            {k:'due', label:'Hạn chót', type:'date', half:true},
            {k:'desc', label:'Dặn thêm', type:'textarea', voice:true}],
    values:{due: String(t.due || '').slice(0,10) || today(), desc:''},
    submit:'Giao đi',
    onSave(v){
      db.cards.push(stamp(normalizeCard({
        title:t.title || 'Việc được giao', assignee:v.assignee || '', col:'assigned',
        areaId:t.areaId || '', due:v.due || '', remindAt:'', remindBefore:0,
        prio:t.prio || 'mid', progress:0, extra:'', extraPay:0, extraPaidDate:'',
        desc:v.desc || '', checklist:[], createdAt:today(),
        /* Nhớ nó từ đâu ra, và nhớ đủ để lấy lại được. Nhịp lặp và giờ nhắc
           không có chỗ nào trên thẻ việc, mất ở đây là mất hẳn — người ta trả
           lại việc thì mình phải ngồi đặt lại "mỗi thứ 7, 12:30" từ đầu. */
        mins:t.mins || 0,
        fromTask:t.id, handedAt:today(),
        back:{repeat:t.repeat || '', remindAt:t.remindAt || '', mins:t.mins || 0,
              note:t.note || '', remindBefore:t.remindBefore || 0}})));
      t.deleted = true; stamp(t); save(); render();
      toast('Đã giao cho ' + (v.assignee || 'người nhận') + ' · theo dõi ở mục Đã giao đi');
    }});
}

/* ---- lấy việc về mình ----
   Đường ngược của giao đi. Người ta trả lại, hoặc mình đổi ý — không có nút
   này thì phải gõ lại từ đầu, và gõ lại thì mất nhịp lặp, mất giờ nhắc, mất
   cả ước tính thời lượng. Lấy tiêu đề / hạn / mảng việc từ THẺ (chúng có thể
   đã đổi trong lúc người ta cầm), còn mấy thứ thẻ không có chỗ để chứa thì
   lấy từ bản chụp lúc giao. */
function takeBackCard(id){
  const c = db.cards.find(x => x.id === id); if (!c) return;
  const b = c.back || {};
  confirmBox('Lấy "' + (c.title || 'việc này') + '" về danh sách của mình?' +
             (cardWho(c) ? ' Thẻ của ' + cardWho(c) + ' sẽ đóng lại.' : ''), () => {
    db.tasks.push(stamp(normalizeTask({
      title:c.title || 'Việc lấy lại', due:String(c.due || '').slice(0,10) || today(),
      repeat:b.repeat || '', remindAt:b.remindAt || '', remindBefore:b.remindBefore || 0,
      mins:b.mins || 0, prio:c.prio || 'mid', areaId:c.areaId || '',
      note:[b.note, c.desc].filter(Boolean).join('\n') || '',
      done:false, doneLog:[], exc:{}, pushes:0})));
    c.deleted = true; stamp(c); save(); closeModal(); render();
    toast('Đã lấy về · nằm trong Công việc' + (b.repeat ? ' · nhịp lặp giữ nguyên' : ''));
  }, '↩ Lấy về');
}
/* Duyệt: nhân viên báo xong, mình kiểm rồi gật. Đây mới là lúc việc thật sự
   đóng lại — cột Hoàn thành chỉ nói người ta đã làm xong phần của họ. */
function okCard(id){
  const c = db.cards.find(x => x.id === id); if (!c) return;
  c.col = 'done'; c.progress = 100; c.doneAt = c.doneAt || today(); c.okAt = today();
  stamp(c); save(); closeModal(); render();
  toast('Đã duyệt · ' + (c.title || 'việc này') + ' đóng lại');
}
/* Chưa đạt: trả về cột Đang làm. Xoá cả hai mốc, không thì thẻ mang tiếng
   đã xong trong khi nó đang được làm lại. */
function redoCard(id){
  const c = db.cards.find(x => x.id === id); if (!c) return;
  openForm({title:'Trả lại: ' + (c.title || ''),
    top:`<div class="dim" style="margin:-6px 0 14px;line-height:1.65">
      Thẻ quay về cột <b>Đang làm</b>. Viết rõ chỗ chưa đạt thì lần sau khỏi
      giải thích lại — dòng này nối vào phần yêu cầu của thẻ.</div>`,
    fields:[{k:'why', label:'Chưa đạt ở chỗ nào', type:'textarea', voice:true,
             ph:'thiếu ảnh sau khi dọn · sai giá ở 3 mã · chưa gọi lại khách'}],
    values:{why:''}, submit:'Trả lại',
    onSave(v){
      const w = (v.why || '').trim();
      if (w) c.desc = (c.desc ? c.desc + '\n\n' : '') +
                      '↩ ' + fmtDate(today()) + ' — trả lại: ' + w;
      c.col = 'doing'; c.doneAt = ''; c.okAt = ''; c.progress = Math.min(c.progress || 0, 90);
      stamp(c); save(); render();
      toast('Đã trả lại cho ' + (cardWho(c) || 'người nhận'));
    }});
}

/* Bỏ hẳn: đường ra tử tế nhất trong ba đường, và hay đúng nhất. */
function dropTask(id){
  const t = db.tasks.find(x => x.id === id); if (!t) return;
  confirmBox('Bỏ hẳn "' + (t.title || 'việc này') + '"? Đã dời ' + (t.pushes || 0) +
             ' lần rồi — không làm cũng là một quyết định.', () => {
    t.deleted = true; stamp(t); save(); closeModal(); render();
    toast('Đã bỏ · nhẹ được một dòng');
  });
}

/* Xem nhanh trước, sửa sau. Mở thẳng form sửa mỗi lần chỉ muốn đọc lại thì
   sớm muộn cũng có lần gõ nhầm vào đúng cái mình đang muốn giữ nguyên. */
function viewJourney(id){
  const o = db.journey.find(x => x.id === id); if (!o) return;
  $('#modals').innerHTML = journeyView(o);
}
function editJourney(id){
  const o = db.journey.find(x => x.id === id); if (!o) return;
  openForm({title:'Sửa mục hành trình', fields:journeyFields(o.kind), values:o,
    extra:`<button type="button" class="btn full dngr" style="margin-bottom:10px"
      data-act="delJourney" data-id="${id}">Xoá mục này</button>`,
    onSave(v){ Object.assign(o, mergeCauses(v)); stamp(o); save(); render(); }});
}
function delJourney(id){
  const o = db.journey.find(x => x.id === id); if (!o) return;
  confirmBox('Xoá "' + (o.title || 'mục này') + '"?', () => {
    o.deleted = true; stamp(o); save(); closeModal(); render(); toast('Đã xoá');
  });
}

/* ---------------- cân nặng ---------------- */
/* Lệch xu hướng quá 3 kg trong một lần cân thì gần như chắc là gõ nhầm
   (72 thành 27, 68,5 thành 86,5) — hỏi lại một câu, vẫn cho lưu nếu đúng
   thật. Một con số nhầm lọt vào là kéo lệch đường xu hướng cả tuần sau. */
/* note: chữ ghi chú của ngày đó. Ô nhập nhanh để trống thì GIỮ ghi chú cũ
   (gõ lại số ký cho đúng không làm mất ghi chú); form sửa thì ghi đè hẳn,
   xoá trắng là bỏ ghi chú. */
function weightSave(kg, date, force, note, replaceNote){
  if (!(kg >= 20 && kg <= 300)){ toast('Số ký phải trong khoảng 20–300'); return; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || date > today()) date = today();
  const tr = weightTrend(), near = tr.length ? tr[tr.length - 1].trend : null;
  if (!force && near !== null && Math.abs(kg - near) > 3){
    confirmBox(fmtKg(kg) + ' kg — lệch ' + fmtKg(Math.abs(kg - near)) + ' kg so với xu hướng ' + fmtKg(near)
      + ' kg. Có gõ nhầm không?', () => weightSave(kg, date, true, note, replaceNote), 'Đúng rồi, lưu');
    return;
  }
  const id = wId(date), n = String(note || '').trim().slice(0, 300);
  const w = db.weights.find(x => x.id === id);
  /* bản ghi đã xoá mà dựng lại thì ghi chú cũ cũng coi như đã xoá theo */
  if (w){ if (replaceNote || n || w.deleted) w.note = n; w.kg = kg; w.date = date; w.deleted = false; stamp(w); }
  else db.weights.push(stamp({id, date, kg, note:n}));
  save(); render();
  toast('Đã lưu ' + fmtKg(kg) + ' kg' + (date === today() ? '' : ' cho ngày ' + fmtDate(date)));
}
function weightEdit(id){
  const w = db.weights.find(x => x.id === id); if (!w) return;
  openForm({title:'Lần cân ' + fmtDate(w.date), submit:'Lưu',
    fields:[{k:'kg', label:'Số ký', ph:fmtKg(w.kg)},
            {k:'note', label:'Ghi chú', req:false, ph:'vd: hôm qua đi ăn cùng vợ', hint:'để trống là bỏ ghi chú'}],
    values:{kg:fmtKg(w.kg), note:w.note || ''},
    extra:`<button type="button" class="btn full dngr" style="margin-bottom:10px" data-act="wDel" data-id="${id}">Xoá lần cân này</button>`,
    onSave(v){ weightSave(parseKg(v.kg), w.date, false, v.note, true); }});
}
function weightDel(id){
  const w = db.weights.find(x => x.id === id); if (!w) return;
  confirmBox('Xoá lần cân ' + fmtDate(w.date) + ' (' + fmtKg(w.kg) + ' kg)?', () => {
    w.deleted = true; stamp(w); save(); closeModal(); render(); toast('Đã xoá');
  });
}
/* Mốc xuất phát mặc định là đường xu hướng hôm nay, không phải lần cân gần
   nhất — cân lẻ một hôm nặng nước thì cả thanh tiến độ lệch theo nó. */
function weightGoalForm(){
  const g = weightGoal(), tr = weightTrend();
  const now = tr.length ? tr[tr.length - 1].trend : 0;
  openForm({title:g ? 'Đổi mục tiêu' : 'Đặt mục tiêu cân nặng', submit:'Lưu mục tiêu',
    fields:[
      {k:'target', label:'Mục tiêu (kg)', ph:'vd: 65', half:true},
      {k:'startKg', label:'Xuất phát (kg)', half:true, hint:'mặc định là xu hướng hôm nay'},
      {k:'startDate', label:'Tính từ ngày', type:'date', hint:'tốc độ trung bình tính từ ngày này'}],
    values:{target:g ? fmtKg(g.target) : '', startKg:g ? fmtKg(g.startKg) : (now ? fmtKg(now) : ''),
            startDate:g ? g.startDate : today()},
    validate(v){
      const t = parseKg(v.target), s0 = parseKg(v.startKg);
      if (!(t >= 20 && t <= 300)) return 'Mục tiêu phải trong khoảng 20–300 kg';
      if (!(s0 >= 20 && s0 <= 300)) return 'Cần số ký lúc xuất phát';
      if (Math.abs(t - s0) < 0.1) return 'Mục tiêu đang trùng với lúc xuất phát';
      return '';
    },
    extra:g ? `<button type="button" class="btn full dngr" style="margin-bottom:10px" data-act="wGoalDel">Bỏ mục tiêu</button>` : '',
    onSave(v){
      let o = db.wgoal.find(x => x.id === 'goal');
      const val = {target:parseKg(v.target), startKg:parseKg(v.startKg),
                   startDate:/^\d{4}-\d{2}-\d{2}$/.test(v.startDate) ? v.startDate : today(), deleted:false};
      if (o) Object.assign(o, val); else db.wgoal.push(o = Object.assign({id:'goal'}, val));
      stamp(o); save(); render();
      toast('Mục tiêu ' + fmtKg(val.target) + ' kg · ' + (val.target < val.startKg ? 'giảm ' : 'tăng ')
            + fmtKg(Math.abs(val.target - val.startKg)) + ' kg');
    }});
}
function weightMottoForm(){
  openForm({title:'Câu tự nhắc', submit:'Lưu',
    fields:[{k:'text', label:'Mỗi dòng một câu', type:'textarea', req:false,
             hint:'để trống là ẩn đi'}],
    values:{text:mottoLines(weightMotto()).join('\n')},
    onSave(v){
      let o = db.wgoal.find(x => x.id === 'motto');
      const text = mottoLines(v.text).join('\n');
      if (o) Object.assign(o, {text, deleted:false}); else db.wgoal.push(o = {id:'motto', text});
      stamp(o); save(); render();
    }});
}
function weightGoalDel(){
  const o = db.wgoal.find(x => x.id === 'goal'); if (!o) return;
  confirmBox('Bỏ mục tiêu ' + fmtKg(o.target) + ' kg?', () => {
    o.deleted = true; stamp(o); save(); closeModal(); render();
  }, 'Bỏ');
}
/* Ô nhập ngay trên màn — Enter là lưu, khỏi mở form */
document.addEventListener('submit', e => {
  if (e.target.id !== 'wform') return;
  e.preventDefault();
  const d = $('#w_date');   /* chưa ai đụng vào ô ngày thì nghĩa là hôm nay, dù màn vẽ từ hôm qua */
  weightSave(parseKg($('#w_kg').value), d.value && d.value !== d.defaultValue ? d.value : today(), false,
             ($('#w_note') || {}).value || '');
});
/* Chạm hay rê lên biểu đồ: hiện đúng ngày đó cân bao nhiêu. Ngày không cân
   thì bám sang lần cân gần nhất — rơi vào chỗ trống mà báo "không cân" thì
   chạm mười lần mới trúng một lần. */
function wTip(e){
  const svg = e.target && e.target.closest ? e.target.closest('#wchart') : null;
  const tip = document.getElementById('wtip'), C = window._wchart;
  if (!svg || !tip || !C){ if (tip) tip.style.display = 'none'; return; }
  const r = svg.getBoundingClientRect(), n = C.pts.length;
  /* biểu đồ chưa kịp có kích thước (màn đang ẩn) thì thôi, đừng chia cho 0 */
  if (!r.width || !n){ tip.style.display = 'none'; return; }
  const x = (e.clientX - r.left) * (C.W / r.width);
  let i = Math.round((x - C.L) / ((C.W - C.L - C.R) / Math.max(1, n - 1)));
  i = Math.max(0, Math.min(n - 1, isFinite(i) ? i : 0));
  for (let k = 0; k < n; k++){
    if (C.pts[i + k] && C.pts[i + k].kg !== null){ i += k; break; }
    if (C.pts[i - k] && C.pts[i - k].kg !== null){ i -= k; break; }
  }
  const p = C.pts[i], px = C.xs(i), py = C.ys(p.kg !== null ? p.kg : p.trend);
  tip.style.display = '';
  tip.querySelector('line').setAttribute('x1', px); tip.querySelector('line').setAttribute('x2', px);
  const c = tip.querySelector('circle'); c.setAttribute('cx', px); c.setAttribute('cy', py);
  const [t1, t2] = tip.querySelectorAll('text');
  t1.textContent = p.date.slice(8, 10) + '/' + p.date.slice(5, 7) + ' · ' + (p.kg !== null ? fmtKg(p.kg) + ' kg' : 'không cân');
  t2.textContent = 'xu hướng ' + fmtKg(p.trend);
  const t3 = tip.querySelector('.wtipt3');
  t3.textContent = p.note ? '📝 ' + (p.note.length > 34 ? p.note.slice(0, 33) + '…' : p.note) : '';
  const bw = Math.max(t1.getComputedTextLength(), t2.getComputedTextLength(), t3.getComputedTextLength()) + 16;
  const bx = Math.max(C.L, Math.min(C.W - C.R - bw, px - bw / 2));
  const bh = p.note ? 50 : 36;
  const by = py > bh + 24 ? py - bh - 12 : py + 12;
  const b = tip.querySelector('rect'); b.setAttribute('x', bx); b.setAttribute('y', by); b.setAttribute('width', bw);
  b.setAttribute('height', bh);
  t3.setAttribute('x', bx + 8); t3.setAttribute('y', by + 43);
  t1.setAttribute('x', bx + 8); t1.setAttribute('y', by + 15);
  t2.setAttribute('x', bx + 8); t2.setAttribute('y', by + 29);
}
document.addEventListener('pointermove', wTip);
document.addEventListener('pointerdown', wTip);

/* ---------------- sổ bài học ---------------- */
const insightFields = () => [
  /* hiện IN HOA cho đập vào mắt — chỉ là cách hiện, chữ lưu vẫn y như gõ */
  {k:'text',  label:'Điều nhận ra', type:'textarea', voice:true, upper:true,
   ph:'vd: giao việc lớn trong 3 ngày sau khi nhận lương — lúc đó nhân viên làm hăng nhất',
   hint:'viết thành một câu dùng được cho lần sau, không phải kể lại chuyện'},
  {k:'lv',    label:'Mức quan trọng', type:'select', half:true,
   opts:Object.entries(INSIGHT_LV).map(([k, v]) => [k, 'Module ' + k + ' — ' + v.toLowerCase()])},
  {k:'areaId', label:'Mảng việc', type:'select', half:true, opts:areaOpts()},
  {k:'why',   label:'Vì sao / nhận ra từ đâu', type:'textarea', voice:true,
   ph:'đã thấy chuyện gì mà rút ra được điều này',
   hint:'trong sổ phần này thu gọn sẵn, bấm "Vì sao" mới mở ra'}
];
const insightOffFields = () => [
  {k:'off',    label:'Còn đúng không', type:'select',
   opts:[['', 'Vẫn đúng'], ['yes', 'Không còn đúng nữa — cất xuống cuối sổ']]},
  {k:'offWhy', label:'Vì sao không còn đúng', ph:'để lần sau khỏi nhận ra lại từ đầu'}
];
function insightNorm(v){
  if (v.off !== undefined) v.off = v.off === 'yes' || v.off === true;
  v.lv = INSIGHT_LV[v.lv] ? +v.lv : 2;
  return v;
}
const insightVals = o => Object.assign({}, o, {off: o.off ? 'yes' : ''});
function addInsight(pre){
  pre = pre || {};
  openForm({title:'Ghi một bài học', fields:insightFields(),
    values:insightVals(Object.assign({lv:2, areaId:S.area === 'all' ? '' : S.area}, pre)),
    onSave(v){
      const o = Object.assign({id:uid(), why:'', areaId:'', jId:pre.jId || '', off:false, offWhy:'',
                               createdAt:today()}, insightNorm(v));
      insightToEnd(o); db.insights.push(stamp(o)); save();
      S.view = 'insights'; render();
      toast('Đã ghi vào Module ' + o.lv);
    }});
}
function editInsight(id){
  const o = db.insights.find(x => x.id === id); if (!o) return;
  openForm({title:'Sửa bài học', fields:insightFields().concat(insightOffFields()),
    values:insightVals(o),
    extra:`<button type="button" class="btn full dngr" style="margin-bottom:10px"
        data-act="delInsight" data-id="${id}">Xoá hẳn câu này</button>`,
    onSave(v){
      /* bản ghi từ bản trước còn mang mấy ô hẹn ngày / lúc giao việc — bỏ đi */
      ['when','from','to','days','giao'].forEach(k => delete o[k]);
      const lvWas = o.lv;
      Object.assign(o, insightNorm(v));
      if (o.lv !== lvWas) insightToEnd(o);   /* sang module mới thì vào cuối module đó */
      stamp(o); save(); render(); }});
}
/* Đánh số lại một danh sách theo đúng thứ tự đang có; chỉ đóng dấu câu
   nào thật sự đổi số, để lượt đồng bộ nhẹ. */
const insightRenum = list => list.forEach((x, k) => { if (x.ord !== k){ x.ord = k; stamp(x); } });
/* Đặt một câu vào CUỐI module của nó. Không dựa vào ngày ghi được: câu cũ
   vừa chuyển module mang ngày ghi cũ, sẽ chen lên trước câu mới hơn. */
function insightToEnd(o){
  const list = insights().filter(x => !x.off && x.lv === o.lv && x.id !== o.id).sort(insightCmp);
  insightRenum(list);
  o.ord = list.length;
}
/* Đổi chỗ một câu lên/xuống một bậc.
   Đang lọc theo mảng thì chỉ thấy một phần module, nên đổi chỗ với câu ĐANG
   THẤY ngay trên/dưới nó, rồi đánh số lại cả module — không thì bấm ↑ mà
   câu đổi chỗ với một câu bị ẩn, nhìn như không có gì xảy ra.
   Lên khỏi đầu module thì sang cuối module trên, xuống khỏi đáy thì sang
   đầu module dưới: kéo một câu từ "nên nhớ" lên "quan trọng nhất" không cần
   mở form. Chỉ đóng dấu những câu thật sự đổi số, để lượt đồng bộ nhẹ. */
function moveInsight(id, dir){
  const o = db.insights.find(x => x.id === id); if (!o || o.off) return;
  const mod = lv => insights().filter(x => !x.off && x.lv === lv).sort(insightCmp);
  const renum = insightRenum;
  const vis = insightList(S.area).filter(x => x.lv === o.lv);
  const nb = vis[vis.findIndex(x => x.id === id) + dir];
  const rest = mod(o.lv).filter(x => x.id !== id);
  if (nb){
    const j = rest.findIndex(x => x.id === nb.id);
    rest.splice(dir < 0 ? j : j + 1, 0, o);
    renum(rest);
  } else {
    const to = o.lv + dir; if (!INSIGHT_LV[to]) return;
    renum(rest);
    const dest = mod(to);
    o.lv = to;
    if (dir < 0) dest.push(o); else dest.unshift(o);
    renum(dest); stamp(o);
    toast('Chuyển sang Module ' + to + ' · ' + INSIGHT_LV[to].toLowerCase());
  }
  S.movedInsight = id;
  save(); render();
}
/* Mở từ chỗ khác (tìm kiếm, hành trình) — sang đúng mục rồi mới mở form,
   để đóng form ra là thấy nó nằm ở đâu trong sổ. */
function openInsight(id){
  const o = db.insights.find(x => x.id === id); if (!o) return;
  closeModal();
  S.view = 'insights'; if (o.off) S.showOffInsight = true;
  render(); editInsight(id);
}
function delInsight(id){
  const o = db.insights.find(x => x.id === id); if (!o) return;
  confirmBox('Xoá hẳn câu này? Nếu chỉ là không còn đúng thì nên cất đi thay vì xoá.', () => {
    o.deleted = true; stamp(o); save(); closeModal(); render(); toast('Đã xoá');
  });
}
/* ---------------- sổ cam kết ---------------- */
/* Mở ra chỉ ba thứ phải có: hứa gì, ai hứa, từ ngày nào. Phần còn lại nằm sau
   "Thêm chi tiết" — ghi một lời hứa mà phải đi qua tám ô thì lần sau ngại ghi. */
const pledgeFields = () => [
  /* hiện IN HOA như Sổ bài học — chữ lưu vẫn y như gõ */
  {k:'text', label:'Cam kết', type:'textarea', voice:true, upper:true,
   ph:'vd: không chat trên nhóm khi đang vận hành gym',
   hint:'viết thành một câu rõ ràng, đọc là biết thế nào là tái phạm'},
  {k:'who',  label:'Ai cam kết', type:'seg', opts:Object.entries(PLEDGE_WHO)},
  {k:'date', label:'Tính từ ngày', type:'date', quick:true},
  {k:'strict', label:'Khi tái phạm', type:'seg', more:true,
   opts:[['yes', '🔒 Không ngoại lệ'], ['', 'Có xét hoàn cảnh']],
   hint:'không ngoại lệ = lý do gì cũng là sai'},
  {k:'consequence', label:'Nếu tái phạm thì', req:false, more:true,
   ph:'điều hai người đã thống nhất, nếu có'},
  {k:'before', label:'Trước đó đã dính mấy lần', type:'number', half:true, ph:'0', more:true},
  {k:'areaId', label:'Mảng việc', type:'select', half:true, opts:areaOpts(), more:true},
  {k:'story', label:'Chuyện gì dẫn tới cam kết này', type:'textarea', voice:true, req:false, more:true,
   ph:'đã xảy ra mấy lần, vì sao hai người thống nhất như vậy'}
];
function pledgeNorm(v){
  v.strict = v.strict === 'yes';
  v.before = Math.max(0, Math.round(+v.before || 0));
  if (!v.date) v.date = today();
  return v;
}
const pledgeVals = o => Object.assign({}, o, {strict:o.strict ? 'yes' : '', before:o.before || ''});
function addPledge(){
  openForm({title:'Ghi một cam kết', fields:pledgeFields(),
    values:{who:'vo', date:today(), strict:'yes', before:'', areaId:S.area === 'all' ? '' : S.area},
    onSave(v){
      const o = Object.assign({id:uid(), story:'', consequence:'', areaId:'', slips:[], off:false, offAt:'',
                               createdAt:today()}, pledgeNorm(v));
      db.pledges.push(stamp(o)); save();
      S.view = 'pledges'; render();
      const st = pledgeStats(o);
      toast(st.wait ? 'Đã ghi — bắt đầu đếm từ ' + fmtDate(o.date)
          : st.now ? 'Đã ghi — tới hôm nay là ' + st.now + ' ngày giữ lời'
                   : 'Đã ghi cam kết — bắt đầu đếm ngày giữ lời');
    }});
}
function editPledge(id){
  const o = db.pledges.find(x => x.id === id); if (!o) return;
  openForm({title:'Sửa cam kết', fields:pledgeFields(), values:pledgeVals(o),
    moreOpen:!!(o.consequence || o.before || o.areaId || o.story || !o.strict),
    extra:`<button type="button" class="btn full" style="margin-bottom:10px" data-act="pledgeOff" data-id="${id}">${
        o.off ? '↩ Lấy lại, đếm tiếp' : '🗄 Cất đi — không theo dõi nữa'}</button>
      <button type="button" class="btn full dngr" style="margin-bottom:10px"
        data-act="delPledge" data-id="${id}">Xoá cam kết này</button>`,
    onSave(v){ Object.assign(o, pledgeNorm(v)); stamp(o); save(); render(); }});
}
/* Cất đi / lấy lại. Bấm ngay từ form thì chữ đang sửa dở trong form phải được
   giữ — bấm "Cất đi" mà mất câu vừa sửa là vô lý, nên bắt lưu trước đã. */
function pledgeOff(id){
  const o = db.pledges.find(x => x.id === id); if (!o) return;
  if (formDirty()){ toast('Đang sửa dở — bấm Lưu trước rồi hãy cất'); return; }
  o.off = !o.off; o.offAt = o.off ? today() : '';
  stamp(o); save(); closeModal(); render();
  toast(o.off ? 'Đã cất xuống cuối sổ — lúc nào cũng lấy lại được' : 'Đã lấy lại — đang đếm tiếp');
}
function delPledge(id){
  const o = db.pledges.find(x => x.id === id); if (!o) return;
  confirmBox('Xoá hẳn cam kết này cùng mọi lần tái phạm đã ghi? Nếu chỉ không theo dõi nữa thì nên cất đi.', () => {
    o.deleted = true; stamp(o); save(); closeModal(); render(); toast('Đã xoá');
  });
}
/* Ghi (hoặc sửa) một lần tái phạm. Cam kết "không ngoại lệ" thì form không
   có ô lý do — chỉ hỏi chuyện gì đã xảy ra, đúng như đã thống nhất.
   Con trỏ nằm sẵn ở ô chuyện gì đã xảy ra; ngày mặc định hôm nay. */
function pledgeSlip(id, slipId){
  const o = db.pledges.find(x => x.id === id); if (!o) return;
  const find = () => (o.slips || []).find(x => x.id === slipId);
  const old = slipId ? find() : null;
  if (slipId && !old) return;
  const was = old ? Object.assign({}, old) : null, both = o.who === 'ca2';
  openForm({title:old ? 'Sửa lần tái phạm' : 'Ghi một lần tái phạm',
    top:`<div class="plrule"><b>${o.strict ? '🔒 ' : ''}<span style="text-transform:uppercase">${nl(o.text)}</span></b>${
      o.strict ? '<div>Đã thống nhất: dù lý do gì cũng là sai.</div>' : ''}${
      o.consequence ? `<div>Nếu tái phạm: ${nl(o.consequence)}</div>` : ''}</div>`,
    fields:[
      {k:'note', label:'Chuyện gì đã xảy ra', type:'textarea', voice:true, req:false,
       ph:'vd: nhắn chuyện riêng lên nhóm lúc 9h tối',
       hint:o.strict ? 'chỉ ghi việc đã xảy ra — không cần ghi lý do' : 'ghi việc đã xảy ra và hoàn cảnh lúc đó'}
    ].concat(both ? [{k:'by', label:'Ai tái phạm', type:'seg', opts:Object.entries(PLEDGE_BY)}] : [],
             [{k:'date', label:'Ngày tái phạm', type:'date', quick:true}]),
    values:old ? {date:old.date, note:old.note, by:old.by || ''} : {date:today(), note:'', by:''},
    extra:old ? `<button type="button" class="btn full dngr" style="margin-bottom:10px"
        data-act="delSlip" data-id="${id}" data-k="${esc(old.id)}">Xoá lần tái phạm này</button>` : '',
    validate(v){
      const d = v.date || today();
      if (both && !v.by) return 'Chọn ai là người tái phạm';
      if (was && d === was.date) return '';
      if (d > today()) return 'Ngày tái phạm chưa tới';
      if (d < o.date) return 'Ngày này trước ngày cam kết (' + fmtDate(o.date) + ') — ghi ở “Trước đó đã dính mấy lần”';
      return '';
    },
    onSave(v){
      const x = {date:v.date || today(), note:String(v.note || '').trim()};
      if (both) x.by = v.by;
      if (!Array.isArray(o.slips)) o.slips = [];
      /* Tìm lại đúng lúc lưu chứ không dùng cái đã cầm từ lúc mở form: giữa
         chừng máy khác có thể vừa đổi danh sách này. Mất rồi thì thêm lại. */
      const cur = slipId ? find() : null;
      if (cur) Object.assign(cur, x); else o.slips.push(Object.assign({id:slipId || uid()}, was, x));
      stamp(o); save(); render();
      if (!old){
        const st = pledgeStats(o);
        toast('Đã ghi lần tái phạm thứ ' + st.slips + ' — đếm lại từ ' + (st.last === today() ? '0' : fmtDate(st.last)));
      }
    }});
}
function delSlip(id, slipId){
  const o = db.pledges.find(x => x.id === id); if (!o) return;
  confirmBox('Xoá lần tái phạm này? Chỉ nên xoá khi ghi nhầm.', () => {
    o.slips = (o.slips || []).filter(x => x.id !== slipId);
    stamp(o); save(); closeModal(); render(); toast('Đã xoá lần tái phạm');
  });
}
function insightFromJourney(jid){
  const j = db.journey.find(x => x.id === jid); if (!j) return;
  const had = insightOfJourney(jid);
  if (had){ openInsight(had.id); return; }
  closeModal();
  addInsight({text:j.lesson || '', why:(j.title || '') + (j.date ? ' (' + fmtDate(j.date) + ')' : ''),
              areaId:j.areaId || '', jId:j.id});
}

/* ---------------- bản đang chạy so với bản trên máy chủ ----------------
   Hai câu hỏi khác nhau mà nhìn bề ngoài giống hệt: "Hostinger kéo code mới
   về chưa?" và "máy mình còn giữ bản cũ à?". Hỏi thẳng file state.js trên
   máy chủ rồi so dấu bản là tách được hai chuyện đó ra.
   Phải no-store kèm tham số ngẫu nhiên: chính bộ nhớ đệm là thứ đang soi,
   hỏi qua nó thì bao giờ cũng ra "giống nhau". */
/* a có mới hơn b không. Phải tách đôi mà so: phần ngày so bằng chữ thì đúng
   (YYYY-MM-DD vốn xếp sẵn), nhưng phần lần-trong-ngày phải so bằng số —
   để nguyên thì "2026-08-21.10" lại bị coi là cũ hơn "2026-08-21.7". */
function buildNewer(a, b){
  const cut = v => {
    const s = String(v || ''), i = s.indexOf('.');
    return i < 0 ? [s, 0] : [s.slice(0, i), Number(s.slice(i + 1)) || 0];
  };
  const [da, na] = cut(a), [dbb, nb] = cut(b);
  return da !== dbb ? da > dbb : na > nb;
}

let BUILD = null, buildAsked = false, buildAt = 0;
function buildCheck(){
  buildAsked = true;
  buildAt = Date.now();
  BUILD = {busy:true};
  return fetch('js/state.js?v=' + Date.now(), {cache:'no-store'})
    .then(r => {
      if (!r.ok) throw new Error('máy chủ trả về ' + r.status);
      const at = r.headers.get('last-modified') || '';
      return r.text().then(t => {
        const m = /APP_BUILD\s*=\s*'([^']+)'/.exec(t);
        BUILD = {srv: m ? m[1] : '', at};
      });
    })
    .catch(e => { BUILD = {err: e.message || String(e)}; })
    .then(() => {
      /* Chỉ mời tải lại khi máy chủ có bản MỚI HƠN bản đang chạy. So bằng
         chữ là đủ vì dạng ngày.lần luôn tăng dần. Trước đây lời mời dựa vào
         "tệp có khác byte nào không", nên app đang chạy đúng bản mới nhất
         vẫn bị nhắc — nhắc xong tải lại thì tụt về bản cũ. */
      if (BUILD && BUILD.srv && buildNewer(BUILD.srv, APP_BUILD)) updateBar(BUILD.srv);
      if (S.view === 'settings') render();
    });
}

/* ---------------- lịch nhập từ app khác ---------------- */
/* Một chiều, bằng file. Lỗi phải nói ra bằng tiếng người và nói rõ mục nào
   hỏng, vì file do app khác sinh ra — mình không sửa được ở đây, chỉ có thể
   nhắn lại cho bên kia. */
/* replace = mã nguồn đang muốn thay. Nhập lại cùng mã thì importFeed() đã
   thay hẳn rồi; nhưng file mới có thể mang mã khác (bên kia đổi tên, hoặc
   đổi từ bản sao lưu sang bản xuất riêng) — lúc đó mã cũ thành rác nằm lại
   trên trục. Bấm "Thay" là bấm thay, không phải bấm thêm. */
function feedApply(text, replace){
  let p;
  try { p = parseFeed(text); }
  catch(e){ toast('Không nhập được — ' + e.message); return; }
  const n = importFeed(p);
  const gone = (replace && replace !== p.src) ? dropFeed(replace) : 0;
  render();
  toast('Đã nhập ' + n + ' mốc từ ' + p.name +
        (gone ? ' · bỏ ' + gone + ' mốc của lịch cũ' : '') +
        (p.skipped ? ' · bỏ qua ' + p.skipped + ' mục — ' + p.why : ''));
  if (Server.available()) Sync.run(true);
}
function feedPick(replace){
  const el = $('#feedfile'); if (!el) return;
  el.onchange = () => {
    const f = el.files && el.files[0];
    el.onchange = null;
    if (!f) return;
    if (f.size > 512 * 1024){ toast('File hơn 512KB — chắc không phải file lịch.'); el.value = ''; return; }
    const r = new FileReader();
    r.onload  = () => { feedApply(String(r.result || ''), replace); el.value = ''; };
    r.onerror = () => { toast('Không đọc được file.'); el.value = ''; };
    r.readAsText(f);
  };
  el.click();
}
/* Xoá hết lịch ngoài trong một lần — lịch đổi liên tục thì dọn sạch rồi nhập
   lại nhanh hơn là đi bỏ từng nguồn. */
function dropAllFeeds(){
  const src = feedSources();
  if (!src.length) return;
  confirmBox('Xoá hết ' + src.length + ' lịch ngoài?', () => {
    let n = 0; src.forEach(x => { n += dropFeed(x.src); });
    render(); toast('Đã xoá ' + n + ' mốc');
    if (Server.available()) Sync.run(true);
  }, 'Xoá hết');
}
function feedPasteBox(replace){
  openForm({title:replace ? 'Dán lịch mới thay cho lịch cũ' : 'Dán nội dung file lịch', submit:'Nhập',
    top:`<div class="dim" style="margin:-8px 0 12px;line-height:1.65">
      Mở file JSON bên kia, chép toàn bộ rồi dán vào đây. Dùng khi không tiện
      tải file về máy.</div>`,
    fields:[{k:'json', label:'Nội dung JSON', type:'textarea',
             ph:'{ "feed": "nkgd", "items": [ … ] }'}],
    onSave: v => feedApply(v.json, replace)});
}
function feedSpecBox(){
  $('#modals').innerHTML = `<div class="ov" data-ovclose><div class="sheet">
    <h2>Mẫu file lịch</h2>
    <div class="dim" style="line-height:1.65;margin-bottom:12px">
      Gửi mẫu này cho app bên kia. <b>feed</b> là tên mã cố định của nguồn —
      nhập lại cùng mã là thay hẳn bản cũ, nên bên đó cứ xuất trọn bộ mỗi lần.
      Mỗi mục cần <b>title</b>, <b>time</b> (24 giờ), và <b>days</b>
      (0 = CN … 6 = T7) cho việc lặp theo thứ, hoặc <b>date</b> (YYYY-MM-DD)
      cho việc một lần. Thiếu <b>mins</b> thì tạm tính 15 phút.
    </div>
    <div class="dim" style="line-height:1.65;margin-bottom:12px">
      Đó là dạng chuẩn, nhưng app đọc rộng tay: danh sách có thể là mảng trần
      hoặc nằm dưới <b>items / tasks / slots / timeline / events</b>; tên việc
      nhận cả <b>name</b>, giờ nhận cả <b>hour / start</b>, thời lượng nhận cả
      <b>minutes / duration</b>. Giờ viết <b>9</b>, <b>9h30</b>, <b>0900</b>,
      <b>9:00 PM</b> đều được; thứ viết <b>1</b>, <b>"T2"</b>, <b>"Mon"</b>,
      <b>"daily"</b>, <b>"weekday"</b> cũng vậy. Thiếu <b>feed</b> thì mã lấy
      từ <b>name</b> — giữ <b>name</b> cố định là nhập lại vẫn thay đúng bản cũ.
    </div>
    <pre class="code">${esc(FEED_SAMPLE)}</pre>
    <div class="btns" style="margin-top:12px">
      <button class="btn pri grow" id="feedcopy">Chép mẫu</button>
      <button class="btn" data-close>Đóng</button>
    </div></div></div>`;
  $('#feedcopy').onclick = () => {
    if (!navigator.clipboard) { toast('Máy không cho chép tự động — bôi đen rồi chép tay'); return; }
    navigator.clipboard.writeText(FEED_SAMPLE)
      .then(() => toast('Đã chép mẫu'), () => toast('Không chép được — bôi đen rồi chép tay'));
  };
}
function dropFeedAsk(src){
  const s = feedSources().find(x => x.src === src);
  confirmBox('Bỏ lịch "' + (s ? s.name : src) + '"?', () => {
    const n = dropFeed(src); render();
    toast('Đã bỏ ' + n + ' mốc' + (Server.available() ? '' : ''));
    if (Server.available()) Sync.run(true);
  }, 'Bỏ');
}

/* ---------------- Telegram ---------------- */
/* Cấu hình nằm ở máy chủ chứ không phải trong máy này: mã bot là thứ ai
   cầm được cũng nhắn được vào group của bạn, nên không để nó đi lung tung. */
let TG = null;
function tgLoad(){
  if (!Server.available()) return Promise.resolve(null);
  return Server.call('tg_get').then(d => {
    TG = d;
    /* Máy chủ đang giữ mốc khác với máy này thì đẩy lên cho khớp — app là
       nơi đặt, máy chủ chỉ giữ một bản để tính bản tóm tắt sáng. */
    if (d && (d.workFrom !== db.settings.workFrom || d.workTo !== db.settings.workTo
              || JSON.stringify(d.workWeek || {}) !== JSON.stringify(db.settings.workWeek || {})))
      pushWorkWindow();
    return d;
  }).catch(() => null);
}
/* giờ đang tắt (-1) thì hiện ô trống, đúng với lời dặn "để trống thì không gửi" */
const tgHour = (h, def) => h == null ? def : +h < 0 ? '' : +h;
function tgBox(){
  /* Chưa đọc được cấu hình đang có mà mở form ra thì toàn ô trống — bấm Lưu
     là ghi đè ID group và mọi nhánh bằng chữ trống. Hỏi máy chủ xong đã. */
  if (!TG && Server.available()){
    tgLoad().then(d => { if (d) tgBox(); else toast('Chưa đọc được cấu hình từ máy chủ — thử lại sau'); });
    return;
  }
  const t = TG || {};
  openForm({title:'Thông báo Telegram', submit:'Lưu cấu hình',
    validate:v => ['digestHour','workHour','enddayHour','weeklyHour'].some(k => v[k] > 23 || v[k] !== Math.round(v[k]))
      ? 'Giờ gửi phải là số tròn từ 0 đến 23, hoặc để trống' : '',
    top:`<div class="dim" style="margin:-8px 0 12px;line-height:1.65">
      1. Nhắn <b>@BotFather</b> → <b>/newbot</b> → chép mã bot.<br>
      2. Thêm bot vào group của bạn, cho quyền gửi tin.<br>
      3. Nhắn một câu bất kỳ vào group rồi bấm <b>Dò group</b> bên dưới.<br>
      4. Muốn tách nhánh: nhắn một câu vào <b>từng nhánh</b> rồi bấm dò —
      danh sách ID nhánh sẽ hiện ra để bạn chép vào bốn ô nhánh.</div>`,
    fields:[
      {k:'token', label:'Mã bot' + (t.hasToken ? ' (đã có — để trống nếu không đổi)' : ''),
       ph:'123456:AAE…', req:false},
      {k:'chatId', label:'ID group', half:true, ph:'-1001234567890', req:false},
      {k:'topic', label:'Nhánh mặc định', half:true, ph:'để trống = nhánh chính'},
      {k:'digestHour', label:'Giờ gửi bản tóm tắt hằng ngày', type:'number', half:true, blank:-1,
       ph:'0-23', hint:'để trống thì không gửi'},
      {k:'workHour', label:'Giờ gửi bảng công việc', type:'number', half:true, blank:-1,
       ph:'0-23', hint:'việc đến hạn, việc trễ, việc đã giao; để trống thì không gửi'},
      {k:'taskTopic', label:'Nhánh: việc cần làm', half:true,
       ph:'để trống = nhánh mặc định'},
      {k:'cardTopic', label:'Nhánh: giao việc', half:true,
       ph:'để trống = nhánh mặc định'},
      {k:'remTopic', label:'Nhánh: nhắc lặp lại', half:true,
       ph:'để trống = nhánh mặc định', hint:'gym, uống thuốc, chốt sổ…'},
      {k:'reportTopic', label:'Nhánh: báo cáo', half:true,
       ph:'để trống = nhánh mặc định', hint:'tóm tắt ngày, bảng công việc, tóm tắt tuần'},
      {k:'enddayHour', label:'Giờ nhắc sắp hết ngày', type:'number', half:true, blank:-1,
       ph:'0-23', hint:'điểm lại việc chưa tick; để trống thì không gửi'},
      {k:'weeklyHour', label:'Giờ gửi tóm tắt tuần (Chủ nhật)', type:'number', half:true, blank:-1,
       ph:'0-23', hint:'để trống thì không gửi'},
      {k:'staffWeekly', label:'Tổng kết tuần theo nhân sự', type:'select', half:true,
       opts:[['yes','Bật — mỗi người một tin'], ['','Tắt']],
       hint:'gửi cùng giờ với tóm tắt tuần, vào nhánh Giao việc'},
      {k:'escalate', label:'Báo trễ leo thang', type:'select', half:true,
       opts:[['yes','Bật — báo riêng ở mốc 3/7/14/30 ngày trễ'], ['','Tắt']]},
      {k:'enabled', label:'Trạng thái', type:'select', half:true,
       opts:[['yes','Đang bật'], ['','Tạm tắt']]}
    ],
    values:{token:'', chatId:t.chatId || '', topic:t.topic || '',
            digestHour: tgHour(t.digestHour, 7),
            workHour: tgHour(t.workHour, ''),
            /* lùi về nhánh công việc cũ để lần đầu mở ra không thấy ô trống trơn */
            taskTopic: t.taskTopic || t.workTopic || '',
            cardTopic: t.cardTopic || t.workTopic || '',
            remTopic: t.remTopic || '',
            reportTopic: t.reportTopic || t.workTopic || '',
            enddayHour: tgHour(t.enddayHour, 22),
            weeklyHour: tgHour(t.weeklyHour, ''),
            staffWeekly: t.staffWeekly ? 'yes' : '',
            escalate: t.escalate ? 'yes' : '',
            enabled: t.enabled ? 'yes' : ''},
    extra:`<div class="btns" style="margin-bottom:10px">
        <button type="button" class="btn sm grow" data-act="tgDiscover">Dò group</button>
        <button type="button" class="btn sm grow" data-act="tgTest">Gửi thử</button>
      </div>
      <div class="dim" id="tgout" style="margin-bottom:10px;line-height:1.6"></div>`,
    onSave(v){
      const body = {chatId:String(v.chatId || '').trim(), topic:String(v.topic || '').trim(),
                    digestHour: v.digestHour, workHour: v.workHour,
                    taskTopic:  String(v.taskTopic || '').trim(),
                    cardTopic:  String(v.cardTopic || '').trim(),
                    remTopic:   String(v.remTopic || '').trim(),
                    reportTopic:String(v.reportTopic || '').trim(),
                    ideaHour:   -1,       /* hẹn xem lại ý tưởng đã bỏ */
                    enddayHour: v.enddayHour, weeklyHour: v.weeklyHour,
                    staffWeekly: v.staffWeekly === 'yes',
                    escalate:   v.escalate === 'yes',
                    enabled: v.enabled === 'yes'};
      if (v.token) body.token = v.token.trim();
      Server.call('tg_save', body)
        .then(d => { TG = d; render(); toast('Đã lưu cấu hình Telegram'); })
        .catch(err => toast(err.message));
    }});
}

/* Máy chủ đang thấy gì? Câu hỏi "sao đặt giờ mà không có tin" có tới
   năm sáu nguyên nhân khác nhau, đoán mò rất mất thời gian. */
function tgWhyBox(){
  $('#modals').innerHTML = `<div class="ov" data-ovclose><div class="sheet">
    <h2>Máy chủ đang thấy gì</h2>
    <div class="dim" style="margin:-8px 0 14px">Đang hỏi máy chủ…</div></div></div>`;

  Server.call('tg_why').then(d => {
    const cron = d.lastCron == null
      ? `<span style="color:var(--bad)">chưa chạy lần nào</span> — hẹn giờ cron chưa hoạt động`
      : d.lastCron > 20
        ? `<span style="color:var(--bad)">${d.lastCron} phút trước</span> — quá lâu, cron có vẻ đã ngừng`
        : `<span style="color:var(--ok)">${d.lastCron} phút trước</span>`;

    const rows = (d.items || []).length
      ? d.items.map(i => `<div class="row" style="padding:7px 0;border-top:1px solid var(--line)">
          <div class="grow"><div class="ell" style="font-weight:600;font-size:14px">${esc(i.title)}</div>
            <div class="dim">${esc(i.kind)}${i.at ? ' · hẹn ' + esc(i.at) : ''}${
              i.due ? ' · hạn ' + esc(i.due) : ''}${
              i.snooze ? ' · ⏰ dời tới ' + esc(snoozeText(i.snooze)) : ''}</div></div>
          <span class="chip ${i.ok ? 'ok' : ''}">${esc(i.why)}</span></div>`).join('')
      : `<div class="dim" style="padding:8px 0">Máy chủ <b>không thấy</b> đầu việc nào có hẹn giờ.
         Nếu bạn vừa đặt trên máy này thì dữ liệu chưa đồng bộ lên —
         bấm <b>Đồng bộ ngay</b> ở mục Tài khoản rồi mở lại bảng này.</div>`;

    $('#modals').innerHTML = `<div class="ov" data-ovclose><div class="sheet">
      <h2>Máy chủ đang thấy gì</h2>
      <div class="dim" style="margin:-8px 0 14px;line-height:1.8">
        Giờ máy chủ: <b>${esc(String(d.now || ''))}</b><br>
        Cron chạy lần cuối: ${cron}<br>
        Telegram: ${d.enabled ? 'đang bật' : '<span style="color:var(--bad)">đang tắt</span>'} ·
        ${d.hasToken ? 'có mã bot' : '<span style="color:var(--bad)">chưa có mã bot</span>'} ·
        ${d.hasChat ? 'đã chọn group' : '<span style="color:var(--bad)">chưa chọn group</span>'}
      </div>
      ${rows}
      <button class="btn full" style="margin-top:14px" data-close>Đóng</button></div></div>`;
  }).catch(err => {
    $('#modals').innerHTML = `<div class="ov" data-ovclose><div class="sheet">
      <h2>Không hỏi được máy chủ</h2>
      <div class="dim" style="margin:-8px 0 14px">${esc(err.message)}</div>
      <button class="btn full" data-close>Đóng</button></div></div>`;
  });
}

/* Telegram đang thấy webhook thế nào. Câu "nhắn /ghi mà không thấy gì" hầu
   như lúc nào cũng là một trong ba thứ: chưa đăng ký lại sau khi cập nhật
   code, Telegram gọi về bị lỗi, hoặc gõ sai lệnh. Bảng này loại được hai
   cái đầu trong một cú bấm. */
function tgHookBox(){
  $('#modals').innerHTML = `<div class="ov" data-ovclose><div class="sheet">
    <h2>Telegram đang thấy gì</h2>
    <div class="dim" style="margin:-8px 0 14px">Đang hỏi Telegram…</div></div></div>`;

  Server.call('tg_webhook_info').then(d => {
    const yes = '<span style="color:var(--ok)">có</span>';
    const no  = '<span style="color:var(--bad)">KHÔNG</span>';
    const canhBao = !d.onMessage
      ? `<div class="card" style="margin-top:12px;border-color:var(--bad)">
           <b>Đây là lý do <code>/ghi</code> không chạy.</b><br>
           Webhook đăng ký từ trước bản cập nhật nên Telegram chưa gửi tin nhắn về.
           Bấm <b>Tắt nút bấm</b> rồi <b>Bật nút bấm</b> lại là xong.</div>`
      : '';
    $('#modals').innerHTML = `<div class="ov" data-ovclose><div class="sheet">
      <h2>Telegram đang thấy gì</h2>
      <div class="dim" style="margin:-8px 0 4px;line-height:1.8">
        Địa chỉ gọi về: ${d.url ? `<span class="mono" style="display:inline">${esc(d.url)}</span>` : no}<br>
        Nhận nút bấm: ${d.onButton ? yes : no}<br>
        Nhận tin nhắn (cho <code>/ghi</code>): ${d.onMessage ? yes : no}<br>
        Đang chờ xử lý: <b>${d.pending}</b> tin
        ${d.lastError ? `<br>Lỗi gần nhất: <span style="color:var(--bad)">${esc(d.lastError)}</span>${
          d.lastErrorAt ? ' (' + esc(d.lastErrorAt) + ')' : ''}` : ''}
      </div>
      ${canhBao}
      <div class="dim" style="margin-top:12px;line-height:1.65">
        Lệnh đúng là <code>/ghi</code> kèm nội dung, ví dụ
        <span class="mono" style="display:inline">/ghi mua thêm dầu gội</span>.
        Gõ dấu <b>/</b> trong group là Telegram hiện sẵn danh sách lệnh.
      </div>
      <button class="btn full" style="margin-top:14px" data-close>Đóng</button></div></div>`;
  }).catch(err => {
    $('#modals').innerHTML = `<div class="ov" data-ovclose><div class="sheet">
      <h2>Không hỏi được Telegram</h2>
      <div class="dim" style="margin:-8px 0 14px">${esc(err.message)}</div>
      <button class="btn full" data-close>Đóng</button></div></div>`;
  });
}

/* ---------------- sao lưu ---------------- */
function exportJSON(){
  const blob = new Blob([JSON.stringify(db, null, 2)], {type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'life-hub-' + today() + '.json';
  a.click(); toast('Đã xuất file');
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);   /* thu hồi ngay thì Safari chưa kịp tải */
}
function importJSON(){
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = () => {
    const f = inp.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      let next, n = 0;
      try {
        const d = JSON.parse(r.result);
        if (isNkgd(d)){
          toast('Đây là file sao lưu của Nhật ký giao dịch, không phải của Life Hub', 5000); return;
        }
        if (!d || typeof d !== 'object' || Array.isArray(d)
            || !COLLECTIONS.some(k => Array.isArray(d[k]))) throw 0;
        next = merge(blank(), d.people ? d : migrateV1(d));
        n = COLLECTIONS.reduce((m, k) => m + alive(next[k] || []).length, 0);
      } catch(e){ toast('File không phải bản sao lưu của Life Hub'); return; }
      const cur = COLLECTIONS.reduce((m, k) => m + alive(db[k]).length, 0);
      /* Nhập là thay hẳn chứ không gộp. Chọn nhầm file mà không hỏi thì mất
         sạch dữ liệu trên máy trong một cú chạm. */
      confirmBox(`Thay ${cur} mục đang có bằng ${n} mục trong file “${f.name}”?`, () => {
        db = next; ensure(); save(); render(); toast('Đã nhập ' + n + ' mục');
      }, 'Thay dữ liệu');
    };
    r.readAsText(f);
  };
  inp.click();
}
function seedDemo(){
  const D = n => addDays(today(), n);

  /* ---- mảng việc ---- */
  const A = [
    stamp({name:'Gym',               color:'#3ddc97'}),
    stamp({name:'Barbershop',        color:'#ffb84d'}),
    stamp({name:'Kinh doanh online', color:'#5b8cff'}),
    stamp({name:'Gia đình',          color:'#8b5cff'}),
    stamp({name:'Học & đọc',         color:'#4dd4d4'})
  ];
  db.areas.push(...A);
  const [gym, bar, onl, fam, hoc] = A.map(a => a.id);

  /* ---- người ---- */
  const P = (name, tier, o) => stamp(Object.assign(
    {name, tier, phone:'', birthday:'', tags:'', areaId:'', note:'', logs:[],
     lastContact:D(-3), history:[{date:D(-400), from:null, to:tier}]}, o));

  const ba    = P('Nguyễn Văn Hùng', 'S', {birthday:'1962-08-20', tags:'ba', areaId:fam,
    note:'Thích trà Thái Nguyên và cây cảnh. Huyết áp cao, nhớ hỏi thuốc.', lastContact:D(-2),
    logs:[{id:uid(), kind:'call', date:D(-2),  text:'Gọi hỏi thăm, ba nói cây mai bị sâu.'},
          {id:uid(), kind:'meal', date:D(-16), text:'Về ăn cơm, ba khoe mới mua ấm tử sa.'}]});
  const me    = P('Trần Thị Lan', 'S', {birthday:'1966-11-03', tags:'mẹ', areaId:fam,
    note:'Hay đau lưng. Thích ăn chè.', lastContact:D(-2),
    logs:[{id:uid(), kind:'call', date:D(-2), text:'Mẹ dặn Rằm tháng 7 nhớ về.'}]});
  const emgai = P('Nguyễn Thu Trang', 'S', {birthday:'1996-04-18', tags:'em gái', areaId:fam,
    note:'Đang học cao học, hay hỏi chuyện kinh doanh.', lastContact:D(-9), logs:[]});

  const tuan  = P('Trần Minh Tuấn', 'A', {birthday:'1992-09-02', tags:'bạn thân', areaId:'',
    note:'Hay giúp lúc khó khăn. Đang tính mở xưởng gỗ.', lastContact:D(-44),
    history:[{date:D(-400), from:null, to:'B'}, {date:D(-210), from:'B', to:'A'}],
    logs:[{id:uid(), kind:'meal', date:D(-44), text:'Ăn tối, nó kể muốn mở xưởng, đang thiếu vốn.'},
          {id:uid(), kind:'help', date:D(-65), text:'Cho mượn xe 3 ngày lúc xe mình hỏng.'}]});
  const nam   = P('Lê Hoàng Nam', 'A', {birthday:'1988-12-27', tags:'đối tác', areaId:onl,
    note:'Cùng nhập hàng. Sòng phẳng, nói là làm.', lastContact:D(-11),
    logs:[{id:uid(), kind:'meet', date:D(-11), text:'Cà phê bàn lô hàng tháng sau.'}]});

  const ha    = P('Lê Thu Hà', 'B', {birthday:'1994-08-25', tags:'đồng nghiệp cũ', areaId:onl,
    note:'Làm marketing, từng giúp chạy quảng cáo.', lastContact:D(-87), logs:[]});
  const khoa  = P('Phan Anh Khoa', 'B', {birthday:'1993-02-14', tags:'bạn đại học', areaId:'',
    note:'Ở xa, mỗi năm gặp 1-2 lần.', lastContact:D(-70), logs:[]});
  const linh  = P('Đỗ Mỹ Linh', 'B', {birthday:'1990-06-08', tags:'chủ tiệm bên cạnh', areaId:bar,
    note:'Hay giới thiệu khách qua lại.', lastContact:D(-21),
    logs:[{id:uid(), kind:'meet', date:D(-21), text:'Nói chuyện gộp khuyến mãi hai tiệm.'}]});
  const bacsi = P('BS. Trần Quốc', 'B', {birthday:'1975-05-30', tags:'bác sĩ gia đình', areaId:'',
    note:'Khám cho ba. Nên hỏi thăm dịp 27/2.', lastContact:D(-95), logs:[]});

  const chuba = P('Chú Ba hàng xóm', 'C', {tags:'hàng xóm', areaId:'',
    note:'Hay cho trái cây vườn.', lastContact:D(-14), logs:[]});
  const dung  = P('Anh Dũng sửa xe', 'C', {tags:'thợ quen', areaId:'',
    note:'Sửa xe uy tín, hay bớt tiền công.', lastContact:D(-40), logs:[]});
  const hanh  = P('Chị Hạnh kế toán', 'C', {tags:'kế toán thuê ngoài', areaId:bar,
    note:'Làm sổ sách cho tiệm theo tháng.', lastContact:D(-6), logs:[]});

  db.people.push(ba, me, emgai, tuan, nam, ha, khoa, linh, bacsi, chuba, dung, hanh);

  /* ---- trao đổi: có lịch sử để phần gợi ý mức quà hoạt động ---- */
  const G = (p, dir, title, value, date, occasion, note, repay) =>
    stamp({personId:p.id, dir, title, value, date, occasion:occasion||'', note:note||'', repay:repay||null});
  db.gifts.push(
    G(ba,   'out','Lì xì + giỏ quà Tết', 3000000, D(-186),'Tết'),
    G(ba,   'out','Ấm trà tử sa',        1200000, D(-360),'Sinh nhật'),
    G(me,   'out','Lì xì Tết',           2000000, D(-186),'Tết'),
    G(tuan, 'in', 'Giỏ quà Tết',          800000, D(-186),'Tết','',
      {title:'Rượu vang', value:750000, date:D(-181)}),
    G(tuan, 'in', 'Cho mượn xe 3 ngày',   900000, D(-65), '',  'Lúc xe mình hỏng'),
    G(nam,  'in', 'Giới thiệu mối hàng', 2000000, D(-120),'',  'Chốt được đơn sỉ đầu tiên'),
    G(nam,  'out','Cà phê + ăn trưa',     600000, D(-11)),
    G(ha,   'out','Quà cưới',            1000000, D(-130),'Đám cưới'),
    G(ha,   'out','Quà 20/11',            500000, D(-268),'Ngày Nhà giáo'),
    G(linh, 'in', 'Giới thiệu 5 khách',   750000, D(-50), '',  'Khách qua từ tiệm chị'),
    G(linh, 'out','Voucher cắt tóc',      400000, D(-30), '',  '', null),
    G(bacsi,'out','Giỏ trái cây',         450000, D(-95), 'Ngày Thầy thuốc'),
    G(chuba,'in', 'Trái cây vườn',        150000, D(-14)),
    G(chuba,'in', 'Trông nhà giúp 2 ngày',400000, D(-60)),
    G(dung, 'in', 'Sửa xe không lấy công',300000, D(-40)),
    G(khoa, 'in', 'Quà sinh nhật',        500000, D(-180),'Sinh nhật')
  );

  /* ---- việc cần làm: đủ kiểu lặp, chuỗi, quá hạn ---- */
  const T = (title, o) => stamp(Object.assign(
    {title, due:'', repeat:'', prio:'mid', areaId:'', note:'', done:false,
     streak:0, bestStreak:0, doneLog:[], createdAt:D(-30)}, o));
  db.tasks.push(
    T('Tập gym',                    {due:today(), repeat:'d2', prio:'high', areaId:gym,
                                     streak:6, bestStreak:11, doneLog:[D(-2),D(-4),D(-6),D(-8)]}),
    T('Đọc 20 trang sách',          {due:today(), repeat:'d1', areaId:hoc,
                                     streak:12, bestStreak:12, doneLog:[D(-1),D(-2),D(-3),D(-4),D(-5)]}),
    T('Kiểm tiền quỹ barbershop',   {due:D(2),  repeat:'w1', areaId:bar, streak:3, bestStreak:5,
                                     doneLog:[D(-5),D(-12)]}),
    T('Chốt sổ doanh thu online',   {due:D(1),  repeat:'w1', areaId:onl, streak:2, bestStreak:6,
                                     doneLog:[D(-6)]}),
    T('Đóng tiền mặt bằng tiệm',    {due:D(-2), repeat:'m1', prio:'high', areaId:bar,
                                     streak:0, bestStreak:4, note:'Chuyển khoản cho chị chủ nhà'}),
    T('Gọi điện hỏi thăm ba mẹ',    {due:today(), repeat:'w1', prio:'high', areaId:fam,
                                     streak:4, bestStreak:9, doneLog:[D(-7),D(-14)]}),
    T('Bảo trì máy chạy bộ',        {due:D(-5), repeat:'m3', prio:'high', areaId:gym,
                                     note:'Gọi thợ quen, lần trước 1tr2'}),
    T('Đóng bảo hiểm xe',           {due:D(21), repeat:'y1', areaId:''}),
    T('Nhập thêm sáp vuốt tóc',     {due:D(3),  prio:'high', areaId:bar}),
    T('Chụp lại ảnh sản phẩm',      {due:D(5),  areaId:onl, note:'Thuê studio hoặc tự chụp'}),
    T('Tìm hiểu gói quảng cáo mới', {areaId:onl, prio:'low'}),
    T('Hỏi chị Hạnh về thuế quý',   {due:D(6),  areaId:bar}),
    T('Đặt bàn giỗ ông nội',        {due:D(7),  prio:'high', areaId:fam}),
    T('Thay lưới lọc máy lạnh',     {done:true, doneAt:D(-3), doneLog:[D(-3)], areaId:bar}),
    T('Gia hạn tên miền',           {done:true, doneAt:D(-5), doneLog:[D(-5)], areaId:onl})
  );

  /* ---- ý tưởng ---- */
  const I = (title, status, areaId, detail, plan) =>
    stamp({title, status, areaId, detail, plan, createdAt:D(-20)});
  db.ideas.push(
    I('Gói tập 3 tháng kèm cắt tóc miễn phí','explore', gym,
      'Khách gym và khách barbershop trùng nhau nhiều, có thể bán chéo.',
      '1. Thử với 20 khách quen\n2. Tính lại giá vốn\n3. Ổn thì làm poster'),
    I('Bán combo sáp + lược online','doing', onl,
      'Khách hỏi mua sáp sau khi cắt tóc, hiện chưa có kênh bán.',
      '1. Chụp ảnh sản phẩm\n2. Đăng thử 2 tuần\n3. Đo tỉ lệ chốt'),
    I('Lớp tập nhóm buổi sáng','seed', gym,
      'Khung 6-7h sáng phòng trống, có thể mở lớp nhóm 8 người.', ''),
    I('Thẻ thành viên tích điểm chung 2 tiệm','seed', bar,
      'Chị Linh bên cạnh cũng muốn làm chung.','Cần bàn lại chuyện chia doanh thu.')
  );

  /* ---- nhân sự & bảng giao việc ---- */
  const st = [
    stamp({name:'Phạm Quốc Anh', role:'Quản lý gym', areaIds:[gym], phone:'',
      startDate:D(-700), note:'Chắc tay, tự lo được. Hơi ngại việc giấy tờ.'}),
    stamp({name:'Ngô Bích Ngọc', role:'Bán hàng online', areaIds:[onl], phone:'',
      startDate:D(-300), note:'Nhanh nhẹn, hay trễ hạn khi ôm nhiều việc một lúc.'}),
    stamp({name:'Trần Văn Hải',  role:'Thợ chính barbershop', areaIds:[bar], phone:'',
      startDate:D(-1100), note:'Tay nghề tốt nhất tiệm, khách quen hay hỏi.'}),
    stamp({name:'Lý Thu Uyên',   role:'Lễ tân', areaIds:[bar, gym], phone:'',
      startDate:D(-120), note:'Mới vào, đang học thêm phần gội đầu.'})
  ];
  db.staff.push(...st);
  const C = (title, o) => stamp(Object.assign(
    {title, assignee:'', col:'assigned', due:'', prio:'mid', progress:0, areaId:'',
     desc:'', checklist:[], extra:false, extraPay:0, extraPaidDate:'', doneAt:'', createdAt:D(-20)}, o));
  db.cards.push(
    C('Kiểm kê kho phụ kiện',      {assignee:'Phạm Quốc Anh', col:'doing', due:D(4),  prio:'high',
                                    progress:40, areaId:gym, desc:'Đếm thực tế và đối chiếu sổ.'}),
    C('Soạn báo giá khách sỉ',     {assignee:'Ngô Bích Ngọc', col:'doing', due:D(-3), prio:'high',
                                    progress:80, areaId:onl, desc:'Khách hỏi 3 lần rồi.'}),
    C('Dọn kho cuối tháng',        {assignee:'Phạm Quốc Anh', col:'done',  due:D(-6),
                                    progress:100, areaId:gym, doneAt:D(-7)}),
    C('Lên lịch trực tháng sau',   {assignee:'Lý Thu Uyên',   col:'assigned', due:D(6), areaId:bar}),
    C('Đăng 12 bài sản phẩm',      {assignee:'Ngô Bích Ngọc', col:'assigned', due:D(9),
                                    areaId:onl, desc:'Mỗi ngày 1 bài, dùng ảnh mới.'}),
    C('Thiết kế poster khuyến mãi',{col:'idea', areaId:bar, prio:'low',
                                    desc:'Chờ chốt nội dung combo.'}),
    C('Thử nghiệm lớp tập nhóm',   {col:'idea', areaId:gym, desc:'Khung 6-7h sáng.'}),
    C('Vệ sinh ghế cắt',           {assignee:'Trần Văn Hải',  col:'done', due:D(-9),
                                    progress:100, areaId:bar, doneAt:D(-9)}),
    C('Đào tạo gội đầu cho Uyên',  {assignee:'Trần Văn Hải',  col:'doing', due:D(10),
                                    progress:30, areaId:bar}),
    C('Gọi lại 20 khách cũ',       {assignee:'Lý Thu Uyên',   col:'assigned', due:D(-1),
                                    prio:'high', areaId:gym, desc:'Khách hết hạn thẻ tháng trước.'}),
    C('Trực thay ca chủ nhật',     {assignee:'Trần Văn Hải',  col:'done', due:D(-5), progress:100,
                                    areaId:bar, extra:true, extraPay:500000, extraPaidDate:'', doneAt:D(-5),
                                    desc:'Làm thay ca của Uyên nghỉ ốm.'}),
    C('Chở hàng giúp buổi tối',    {assignee:'Phạm Quốc Anh', col:'done', due:D(-11), progress:100,
                                    areaId:onl, extra:true, extraPay:300000, extraPaidDate:D(-9), doneAt:D(-11),
                                    desc:'Ngoài giờ, đã bồi dưỡng.'}),
    C('Quay clip giới thiệu tiệm', {assignee:'Ngô Bích Ngọc', col:'doing', due:D(6), progress:30,
                                    areaId:bar, extra:true, extraPay:800000, extraPaidDate:'',
                                    desc:'Việc ngoài chuyên môn, thoả thuận trả riêng.'}),
    C('Kiểm tra tồn kho sáp',      {assignee:'Trần Văn Hải',  col:'done', due:D(-4),
                                    progress:100, areaId:bar, doneAt:D(-2)}),
    C('Dựng bảng giá mới',         {assignee:'Phạm Quốc Anh', col:'assigned', due:D(12), areaId:gym}),
    C('Trả lời tin nhắn tồn',      {assignee:'Ngô Bích Ngọc', col:'doing', due:today(),
                                    prio:'high', progress:60, areaId:onl}),
    C('Nghiên cứu app đặt lịch',   {col:'idea', areaId:bar, prio:'low'})
  );

  /* ---- dịp & lễ ---- */
  const O = (title, cal, day, month, remind, personIds, note) =>
    stamp({title, cal, day, month, remind, personIds:personIds||[], note:note||''});
  db.occasions.push(
    O('Giỗ ông nội',        'lunar', 12, 7,  10, [ba.id, me.id],        'Làm ở nhà bác cả'),
    O('Lễ Vu Lan',          'lunar', 15, 7,  7,  [ba.id, me.id],        'Về nhà thắp hương'),
    O('Tết Trung Thu',      'lunar', 15, 8,  10, [linh.id, chuba.id],   'Tặng bánh khách quen'),
    O('Tết Nguyên Đán',     'lunar', 1,  1,  21, [ba.id, me.id, tuan.id, nam.id, chuba.id],
      'Chuẩn bị quà cho gia đình, đối tác và hàng xóm'),
    O('Ngày Nhà giáo 20/11','solar', 20, 11, 7,  [ha.id]),
    O('Ngày Thầy thuốc VN', 'solar', 27, 2,  5,  [bacsi.id],            'Bác sĩ khám cho ba'),
    O('Kỷ niệm ngày mở tiệm','solar', 9, 9,  14, [linh.id],             'Năm nay làm khuyến mãi 2 tiệm')
  );

  save(); closeModal(); render(); toast('Đã nạp dữ liệu mẫu đầy đủ');
}

/* ---------------- điều phối sự kiện ---------------- */
/* Bấm nền tối để đóng — nhưng phải bấm XUỐNG ở nền tối mới tính. Trình duyệt
   gán cú bấm cho ông tổ chung của chỗ nhấn và chỗ nhả: kéo góc ô ghi chú cho
   to ra, hay bôi đen chữ rồi nhả tay ra ngoài khung, đều thành "bấm vào nền"
   → đang điền dở thì mất trắng. Nhớ lấy chỗ nhấn xuống là hết. */
let ovDown = null;
document.addEventListener('pointerdown', e => { ovDown = e.target; }, true);

/* ---- kéo khối trên dòng thời gian ----
   Kéo ngang để dời giờ. Trong lúc kéo chỉ sửa thẳng style của khối chứ không
   vẽ lại cả màn — vẽ lại giữa chừng là mất luôn cái khối đang cầm trên tay.
   Nghe trên window chứ không trên khối, để thả tay ở đâu cũng kết thúc gọn,
   kể cả khi kéo vượt hẳn ra ngoài trục. */
let tlDrag = null;

function tlMove(e){
  const d = tlDrag; if (!d) return;
  const dx = e.clientX - d.x0;
  if (!d.moved && Math.abs(dx) < 3) return;   /* nhích vài pixel là bấm nhầm chứ không phải kéo */
  d.moved = true;
  d.at = snap5(d.start + (dx / d.width) * d.span);
  d.el.style.left = (((d.at - d.from) / d.span) * 100).toFixed(3) + '%';
  d.lbl.textContent = min2hhmm(d.at) + d.tail + (d.at !== d.start ? '  ← ' + min2hhmm(d.start) : '');
}
function tlEnd(){
  const d = tlDrag; tlDrag = null;
  window.removeEventListener('pointermove', tlMove);
  window.removeEventListener('pointerup', tlEnd);
  window.removeEventListener('pointercancel', tlEnd);
  if (!d) return;
  d.el.classList.remove('mv');
  if (!d.moved) return;
  if (d.at === undefined || d.at === d.start){ render(); return; }
  setSlotTime(d.id, min2hhmm(d.at), d.day);
}
/* ---- dời riêng một lần, hay dời cả chuỗi ----
   Việc lặp chỉ giữ MỘT giờ dùng chung cho mọi kỳ, nên kéo khối ở thứ 7 này
   là kéo luôn mọi thứ 7 về sau. Gần như không bao giờ là ý mình: hôm nay
   bận nên đẩy việc sang tối, chứ không phải từ nay việc đó chuyển sang tối.
   Nên hỏi thẳng thay vì đoán, và để "chỉ hôm đó" đứng trước. */
function scopeBox(o){
  $('#modals').innerHTML = `<div class="ov"><div class="sheet">
    <h2>Dời riêng hôm đó, hay mọi lần?</h2>
    <div class="dim" style="margin:-8px 0 14px;line-height:1.65">
      <b>${esc(o.title)}</b>${o.rep ? ' · lặp ' + esc(o.rep.toLowerCase()) : ''}<br>
      ${esc(o.dayText)}: <b>${esc(o.from || 'chưa xếp giờ')} → ${esc(o.to)}</b>
    </div>
    <button class="btn full pri" id="once">Chỉ ${esc(o.dayText)}</button>
    <button class="btn full" style="margin-top:10px" id="all">Mọi lần — đổi hẳn lịch</button>
    <button class="btn full" style="margin-top:10px" id="nope">Thôi, giữ nguyên</button>
  </div></div>`;
  $('#once').onclick = () => { closeModal(); o.once(); };
  $('#all').onclick  = () => { closeModal(); o.all(); };
  $('#nope').onclick = () => { closeModal(); render(); };
}
/* "Thứ 7 22/08" — đủ để biết hộp đang nói về ngày nào. Bỏ năm đi cho gọn:
   mốc dời riêng chỉ sống được vài tuần, không ai cần nhìn năm ở đây. */
const dayLabel = d => WDAY_NAME[wdOf(d)] + ' ' + fmtDate(d).slice(0, 5);
/* Bỏ mốc dời riêng: lần đó tự về đúng giờ gốc của chuỗi */
function excDrop(kind, id, day){
  const o = (kind === 'rem' ? db.reminders : db.tasks).find(x => x.id === id); if (!o) return;
  excSet(o, day, null); stamp(o); save(); closeModal(); render();
  toast('Đã bỏ mốc dời riêng — về lại lịch gốc');
}

/* Trên trục có hai loại khối, cả hai đều là việc lặp. `day` là ngày thật của
   cột đang kéo — mốc dời riêng gắn với ngày, thiếu nó thì ghi nhầm hôm. */
function setSlotTime(id, hhmm, day){
  const s = String(id), d = String(day || today()).slice(0,10);
  /* Thẻ việc đã giao: một lần, không lặp, nên kéo là đổi thẳng — không có
     "kỳ này hay mọi kỳ" nào để hỏi. */
  if (s.slice(0, 2) === 'c_'){
    const c = db.cards.find(x => x.id === s.slice(2)); if (!c) return render();
    c.remindAt = hhmm; stamp(c); save(); render();
    return toast(c.title + ' → ' + hhmm);
  }
  if (s.slice(0, 2) === 't_'){
    const t = db.tasks.find(x => x.id === s.slice(2)); if (!t) return render();
    const due = String(t.due || '').slice(0,10);
    const all = () => { t.remindAt = hhmm; stamp(t); save(); render();
                        toast(t.title + ' → ' + hhmm + (t.repeat ? ' · mọi kỳ' : '')); };
    /* Việc không lặp thì chỉ có đúng một lần, dời là dời chính nó */
    if (!t.repeat) return all();
    scopeBox({title:t.title, rep:repeatText(t), dayText:dayLabel(d), from:taskAt(t), to:hhmm,
      once(){ excSet(t, due, Object.assign({}, excAt(t, due) || {}, {at:hhmm, off:0}));
              stamp(t); save(); render();
              toast(t.title + ' → ' + hhmm + ' · chỉ ' + dayLabel(d)); },
      all});
    return;
  }
  const r = db.reminders.find(x => x.id === s); if (!r) return render();
  scopeBox({title:r.title, rep:daysText(r.days), dayText:dayLabel(d),
    from:remTimeOn(r, d) || r.time, to:hhmm,
    once(){ excSet(r, d, {at:hhmm}); stamp(r); save(); render();
            toast(r.title + ' → ' + hhmm + ' · chỉ ' + dayLabel(d)); },
    all(){ r.time = hhmm; stamp(r); save(); render();
           toast(r.title + ' → ' + hhmm + ((r.days || []).length > 1 ? ' · cả ' + daysText(r.days) : '')); }});
}

/* ---- vạch "bây giờ" tự trôi ----
   Mở app lúc 9h rồi để đó, tới 11h nhìn vào vẫn thấy vạch đứng ở 9h thì nó
   hại hơn là không có. Nửa phút một lần chỉ nhích lại vị trí của vạch —
   không vẽ lại cả màn, vì vẽ lại giữa chừng là mất khối đang cầm trên tay.
   Năm phút một lần mới vẽ lại thật, để nhãn "quá giờ" khỏi nói sai, và cũng
   chỉ vẽ khi tay đang rảnh: không kéo khối, không mở biểu mẫu nào. */
function tlNowTick(){
  const d = new Date(), n = d.getHours() * 60 + d.getMinutes();
  document.querySelectorAll('[data-tlnow]').forEach(el => {
    const from = +el.dataset.from, span = +el.dataset.span;
    if (!span) return;
    const p = ((n - from) / span) * 100;
    el.style.display = (p < 0 || p > 100) ? 'none' : '';
    el.style.left = p.toFixed(3) + '%';
    const b = el.querySelector('b'); if (b) b.textContent = min2hhmm(n);
  });
}
/* Vẽ lại được hay không: đang kéo khối, đang mở biểu mẫu, hay đang gõ vào
   một ô nào đó thì tuyệt đối không — vẽ lại giữa chừng là mất thứ đang làm
   dở, mà mất vì một cái đồng hồ chạy ngầm thì không tài nào đoán ra vì sao. */
function tlIdle(){
  if (tlDrag || $('#modals').innerHTML) return false;
  const a = document.activeElement;
  if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return false;
  return S.view === 'daily' || S.view === 'dash';
}
let tlTock = 0;
function tlClock(){
  setInterval(() => {
    if (document.visibilityState !== 'visible') return;   /* tab ẩn thì khỏi làm gì */
    tlNowTick();
    if (dayRoll()) return;
    if (softWait) renderSoft();
    if (++tlTock % 10 === 0 && tlIdle()) render();
  }, 30000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible'){ tlNowTick(); dayRoll(); }
  });
  window.addEventListener('focus', dayRoll);
}

document.addEventListener('pointerdown', e => {
  const el = e.target.closest('[data-tlblk]'); if (!el) return;
  const width = el.parentElement.getBoundingClientRect().width;   /* mốc % tính theo hàng chứa khối */
  if (!width) return;
  e.preventDefault();
  const lbl = el.querySelector('.tllbl');
  tlDrag = {id:el.dataset.tlblk, el, lbl, x0:e.clientX, width, moved:false, day:el.dataset.day || '',
            start:+el.dataset.start, span:+el.dataset.span, from:+el.dataset.from,
            tail:lbl.textContent.trim().slice(5)};   /* phần sau "HH:MM" của nhãn */
  el.classList.add('mv');
  window.addEventListener('pointermove', tlMove);
  window.addEventListener('pointerup', tlEnd);
  window.addEventListener('pointercancel', tlEnd);
});

/* ô giờ và ô phút ngay trong danh sách — sửa xong là ghi luôn, không cần mở
   biểu mẫu. Kéo cho nhanh, gõ ô này khi cần đúng phút. */
document.addEventListener('change', e => {
  const cl = e.target.closest('[data-tgclean]');
  if (cl){
    const v = +cl.value || 0;
    Server.call('tg_clean', {cleanHours:v})
      .then(() => tgLoad()).then(() => { render();
        toast(v ? 'Sẽ tự dọn tin cũ hơn ' + v + ' giờ' : 'Đã tắt tự dọn'); })
      .catch(err => toast(err.message));
    return;
  }
  const t = e.target.closest('[data-tlt]');
  if (t){ if (hhmm2min(t.value) !== null) setSlotTime(t.dataset.tlt, t.value, t.dataset.day); else render(); return; }
  const m = e.target.closest('[data-tlm]');
  if (m){
    const id = String(m.dataset.tlm);
    if (id.slice(0, 2) === 'c_'){
      const c = db.cards.find(x => x.id === id.slice(2)); if (!c) return;
      c.mins = cleanMins(m.value, 30);
      stamp(c); save(); render();
      return;
    }
    if (id.slice(0, 2) === 't_'){
      const tk = db.tasks.find(x => x.id === id.slice(2)); if (!tk) return;
      tk.mins = cleanMins(m.value, 30);
      stamp(tk); save(); render();
      return;
    }
    const r = db.reminders.find(x => x.id === id); if (!r) return;
    r.mins = cleanMins(m.value);
    stamp(r); save(); render();
  }
});

document.addEventListener('click', e => {
  if (e.target.hasAttribute('data-ovclose')){
    if (ovDown === e.target) askClose();   /* nhả tay ngoài khung sau khi kéo thì bỏ qua */
    return;
  }
  if (e.target.closest('[data-close]')){ closeModal(); return; }
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act, id = el.dataset.id;

  switch(a){
    /* điều hướng */
    case 'nav':     S.view = id; S.q = ''; setSide(false); render(); break;
    case 'burger':  setSide(!S.side); break;
    case 'scrim':   setSide(false); break;
    case 'area':    S.area = id; setSide(false); render(); break;
    case 'dailytab': S.dailytab = id; render(); break;
    case 'dailyDay': S.dailyDay = +id; render(); break;
    case 'asg':     S.assignee = (S.assignee === id ? 'all' : id); closeModal(); S.view='board'; render(); break;
    case 'person':  S.personId = id; S.view = 'person'; render(); break;
    case 'theme':
      db.settings.theme = db.settings.theme === 'dark' ? 'light' : 'dark';
      applyTheme(); save(); renderSide(); break;
    case 'fab':
      if (S.view === 'inbox') quickCapture();
      else if (S.view === 'people') addPerson();
      else if (S.view === 'work') addTask();
      else if (S.view === 'ideas') addIdea();
      else if (S.view === 'daily') addRem();
      else if (S.view === 'journey') addJourney('hoc');
      else if (S.view === 'insights') addInsight();
      else if (S.view === 'pledges') addPledge();
      else if (S.view === 'weight') { const k = $('#w_kg'); if (k){ window.scrollTo({top:0}); k.focus(); } }
      else if (S.view === 'board') addCard('idea');
      else quickAdd();
      break;

    /* người */
    case 'addPerson':  addPerson(); break;
    case 'editPerson': editPerson(id); break;
    case 'chTier':     chTier(id); break;
    case 'setTier': {
      const p = db.people.find(x => x.id === id), t = el.dataset.t;
      if (p.tier !== t){ p.history = p.history || []; p.history.push({date:today(), from:p.tier, to:t}); p.tier = t; stamp(p); save(); }
      closeModal(); render(); break;
    }
    case 'delPerson':
      confirmBox('Xoá người này và toàn bộ ghi nhận?', () => {
        const p = db.people.find(x => x.id === id);
        p.deleted = true; stamp(p);
        db.gifts.filter(g => g.personId === id).forEach(g => { g.deleted = true; stamp(g); });
        save(); S.view = 'people'; render();
      }); break;
    case 'quickLog': closeModal(); quickLog(id); break;
    case 'delLog': {
      const p = db.people.find(x => x.id === id);
      p.logs = (p.logs||[]).filter(l => l.id !== el.dataset.lid); stamp(p); save(); render(); break;
    }

    /* trao đổi */
    case 'addGift':  addGift(id, el.dataset.dir); break;
    case 'repay':    closeModal(); repay(id); break;
    case 'giftMenu': giftMenu(id); break;
    case 'editGift': closeModal(); editGift(id); break;
    case 'delGift':  closeModal(); confirmBox('Xoá ghi nhận này?', () => {
        const g = db.gifts.find(x => x.id === id); g.deleted = true; stamp(g); save(); render(); }); break;

    /* việc */
    case 'addTask':    addTask(); break;
    case 'editTask':   editTask(id); break;
    case 'toggleTask': toggleTask(id); break;
    case 'delTask':    closeModal(); confirmBox('Xoá việc này?', () => {
        const t = db.tasks.find(x => x.id === id); t.deleted = true; stamp(t); save(); render(); }); break;

    /* ý tưởng */
    case 'addIdea':  addIdea(); break;
    case 'ideaFold': S.ideaFold[id] = !S.ideaFold[id]; render(); break;
    case 'ideaGroupAdd':   ideaGroupAdd(); break;
    case 'ideaDone':       ideaToggleDone(id); break;
    case 'ideaStar': {
      const i = db.ideas.find(x => x.id === id); if (!i) break;
      i.star = !i.star; stamp(i); save(); render();
      toast(i.star ? '★ Ghim lên đầu mục: ' + i.title : 'Đã bỏ sao');
      break;
    }
    case 'ideaGroupQuick': ideaGroupNew(id); break;
    case 'ideaGroupEdit':  ideaGroupEdit(id); break;
    case 'ideaGroupMove':  closeModal(); ideaGroupMove(id, +el.dataset.d); break;
    case 'ideaGroupDel':   ideaGroupDel(id); break;
    case 'editIdea': editIdea(id); break;
    case 'delIdea':  closeModal(); confirmBox('Xoá ý tưởng này?', () => {
        const i = db.ideas.find(x => x.id === id); i.deleted = true; stamp(i); save(); render(); }); break;
    case 'ideaToCard': {
      const i = db.ideas.find(x => x.id === id);
      db.cards.push(stamp({title:i.title, desc:ideaText(i), assignee:'',
        col:'idea', areaId:i.areaId, due:'', prio:'mid', progress:0, checklist:[], createdAt:today()}));
      save(); closeModal(); S.view='board'; render(); toast('Đã đưa lên bảng giao việc'); break;
    }

    /* thẻ */
    case 'addCard': addCard(id); break;
    case 'addCardFor': { S.assignee = id; addCard('assigned'); break; }
    case 'addRemFor':  addRem(id); break;
    case 'card':    openCard(id); break;
    case 'mv': {
      const c = db.cards.find(x => x.id === id);
      const i = COLS.findIndex(x => x.id === c.col) + (+el.dataset.d);
      if (i >= 0 && i < COLS.length){
        c.col = COLS[i].id;
        if (c.col === 'done'){ c.progress = 100; c.snoozeUntil = ''; }
        cardDoneMark(c, null);
        stamp(c); save(); closeModal(); render();
        toast('→ ' + COLS[i].label + (c.col === 'done' && !c.okAt ? ' · chờ bạn duyệt' : ''));
      } break;
    }
    case 'payExtra': {
      const c = db.cards.find(x => x.id === id);
      if (c.extraPaidDate){ c.extraPaidDate = ''; toast('Bỏ đánh dấu đã trả'); }
      else if (!c.extraPay){ closeModal(); openCard(id); toast('Nhập số tiền trước đã'); break; }
      else { c.extraPaidDate = today(); toast('Đã trả ' + money(c.extraPay) + ' cho ' + (c.assignee || 'người làm')); }
      stamp(c); save(); render(); break;
    }
    case 'payAllExtra': {
      const who = el.dataset.who;
      const list = extraCards().filter(c => (cardWho(c) || '— chưa giao —') === who && !c.extraPaidDate && c.extraPay);
      if (!list.length){ toast('Không còn khoản nào chưa trả'); break; }
      const total = list.reduce((a2,c) => a2 + c.extraPay, 0);
      confirmBox(`Đánh dấu đã trả ${money(total)} cho ${who}? (${list.length} việc)`, () => {
        list.forEach(c => { const r = db.cards.find(x => x.id === c.id); r.extraPaidDate = today(); stamp(r); });
        save(); render(); toast('Đã ghi nhận chi trả');
      }, 'Đã trả');
      break;
    }
    case 'toggleCard': {
      const c = db.cards.find(x => x.id === id);
      /* Qua cardDoneMark() chứ không tự set cột: chỗ này trước đây bỏ quên
         mốc duyệt, nên tick thẻ ngay trên lịch xong nó vẫn nằm trong "Chờ
         bạn kiểm" — chờ chính người vừa tick nó. */
      if (c.col === 'done'){ c.col = 'doing'; if (c.progress === 100) c.progress = 90; }
      else { c.col = 'done'; c.progress = 100; c.snoozeUntil = ''; }
      cardDoneMark(c, null);
      stamp(c); save(); render();
      toast(c.col === 'done'
        ? 'Đã hoàn thành: ' + c.title + (c.okAt ? '' : ' · chờ chủ duyệt')
        : 'Mở lại: ' + c.title);
      break;
    }
    case 'delCard': closeModal(); confirmBox('Xoá thẻ này?', () => {
        const c = db.cards.find(x => x.id === id); c.deleted = true; stamp(c); save(); render(); }); break;

    /* hộp ghi nhanh */
    case 'capture':  quickCapture(); break;
    case 'capSave':  saveCapture(false); break;
    case 'capMore':  saveCapture(true); break;
    case 'inboxTo':  inboxTo(el.dataset.k, id); break;
    case 'inboxDone': {
      const n = db.inbox.find(x => x.id === id);
      n.processed = true; n.processedAs = ''; stamp(n); save(); render(); break;
    }
    case 'inboxReopen': {
      const n = db.inbox.find(x => x.id === id);
      n.processed = false; stamp(n); save(); render(); break;
    }
    case 'inboxDel': {
      const n = db.inbox.find(x => x.id === id);
      n.deleted = true; stamp(n); save(); render(); break;
    }
    case 'inboxClear': confirmBox('Xoá hết các mẩu đã xử lý?', () => {
        inbox().filter(n => n.processed).forEach(n => {
          const r = db.inbox.find(x => x.id === n.id); r.deleted = true; stamp(r);
        });
        save(); render();
      }); break;

    /* tìm kiếm + lịch */
    case 'search': searchBox(); break;
    case 'goto': {
      closeModal();
      const k = el.dataset.k;
      if (k === 'person' || k === 'gift'){ S.personId = id; S.view = 'person'; }
      else if (k === 'task'){ S.view = 'work'; render(); editTask(id); break; }
      else if (k === 'reminder'){ S.view = 'daily'; S.dailytab = 'all'; render(); editRem(id); break; }
      else if (k === 'idea'){
        S.view = 'ideas'; render(); editIdea(id); break; }
      else if (k === 'card'){ S.view = 'board'; render(); openCard(id); break; }
      else if (k === 'journey'){ S.view = 'journey'; S.journeytab = 'all'; render(); viewJourney(id); break; }
      else if (k === 'insight'){ openInsight(id); break; }
      else if (k === 'pledge'){
        const o = db.pledges.find(x => x.id === id);
        S.view = 'pledges'; if (o && o.off) S.showOffPledge = true;
        render(); editPledge(id); break;
      }
      else if (k === 'occasion'){ S.view = 'occasions'; }
      render(); break;
    }
    case 'calDay':  S.calDay = id; S.calMonth = id.slice(0,7); render(); break;
    case 'calNav':  S.calMonth = addMonths(S.calMonth + '-01', +id).slice(0,7); render(); break;
    case 'calToday': S.calMonth = today().slice(0,7); S.calDay = today(); render(); break;
    case 'moneyNav': S.moneyMonth = shiftMonth(S.moneyMonth, +id); render(); break;
    case 'moneyNow': S.moneyMonth = today().slice(0,7); render(); break;
    case 'moneyGo':  S.moneyMonth = id; render(); break;
    case 'addTaskOn': addTask(id); break;

    /* dịp & lễ */
    case 'addOcc':     addOcc(); break;
    case 'editOcc':    editOcc(id); break;
    case 'presetOcc':  presetOcc(); break;
    case 'usePreset':  closeModal(); addOcc(OCCASION_PRESETS[+id]); break;
    case 'delOcc':     closeModal(); confirmBox('Xoá dịp này?', () => {
        const o = db.occasions.find(x => x.id === id); o.deleted = true; stamp(o); save(); render(); }); break;

    /* mảng việc */
    case 'addArea':  closeModal(); addArea(); break;
    case 'areaBox':  areaBox(); break;
    case 'editArea': closeModal(); editArea(id); break;
    case 'delArea':  confirmBox('Xoá mảng này? Các việc thuộc mảng vẫn còn.', () => {
        const x = db.areas.find(y => y.id === id); x.deleted = true; stamp(x);
        if (S.area === id) S.area = 'all'; save(); render(); }); break;

    /* nhân sự */
    case 'staffBox': staffBox(); break;
    case 'addStaff':  closeModal(); addStaff(); break;
    case 'editStaff': closeModal(); editStaff(id); break;
    case 'staffPage': closeModal(); S.staffId = id; S.view = 'staff'; render(); break;
    case 'delStaff':  closeModal(); confirmBox('Xoá nhân sự này? Thẻ việc đã giao vẫn giữ nguyên tên.', () => {
        const s = db.staff.find(x => x.id === id); s.deleted = true; stamp(s);
        save(); if (S.view === 'staff') S.view = 'board'; render(); }); break;
    case 'staffLink': closeModal(); staffLink(id); break;
    case 'copyLink': {
      const ta = $('#lnk'); ta.select();
      navigator.clipboard ? navigator.clipboard.writeText(ta.value).then(()=>toast('Đã sao chép'))
                          : (document.execCommand('copy'), toast('Đã sao chép'));
      break;
    }

    /* dữ liệu */
    case 'export': exportJSON(); break;
    case 'import': importJSON(); break;
    case 'seed':   seedDemo(); break;
    case 'wipe':   closeModal(); confirmBox(
      Sync.on() ? 'Xoá TOÀN BỘ dữ liệu? Đang bật đồng bộ nên các máy khác cũng mất theo.'
                : 'Xoá TOÀN BỘ dữ liệu trên máy này?', () => {
        /* Khi đang đồng bộ, xoá trắng ở máy này là vô nghĩa: lần kéo về sau
           máy chủ sẽ trả lại đúng ngần ấy bản ghi. Phải đánh dấu đã xoá để
           thông tin đó lan sang các máy còn lại. */
        if (Sync.on()){
          COLLECTIONS.forEach(k => db[k].forEach(o => { if (!o.deleted){ o.deleted = true; stamp(o); } }));
        } else {
          const keep = db.settings;
          db = blank(); db.settings = keep;
        }
        save(); render(); toast('Đã xoá sạch'); }); break;

    /* nhắc nhở */
    case 'toggleNotify':
      if (db.settings.notifyOn){ db.settings.notifyOn = false; save(); Notify.start(); render(); }
      else Notify.request().then(() => render());
      break;
    case 'testNotify': Notify.testFire(); break;
    case 'saveWork': saveWorkWindow(); break;
    case 'workOff':  toggleWorkOff(+id); break;
    case 'workAll':  workAllLikeMonday(); break;
    case 'slotTask': slotTask(id, el.dataset.at); break;
    case 'reflowBox': reflowBox(); break;
    case 'pushTask': pushTask(id); break;
    case 'excDrop':  excDrop(el.dataset.k, id, el.dataset.day); break;
    case 'buildAgain': buildCheck(); render(); break;
    case 'hardReset': confirmBox('Gỡ service worker và xoá sạch bộ nhớ đệm, rồi tải lại từ máy chủ?',
      hardReset, 'Gỡ sạch & tải lại'); break;
    case 'reviewMonth': S.reviewMonth = id; render(); break;
    case 'dashtab':  S.dashtab = id; render(); window.scrollTo(0, 0); break;
    case 'showDone':  S.showDone  = !S.showDone;  render(); break;
    case 'showStuck': S.showStuck = !S.showStuck; render(); break;
    case 'showPlan':  S.showPlan  = !S.showPlan;  render(); break;
    case 'calList':   S.calList   = !S.calList;   render(); break;
    case 'journeytab': S.journeytab = id; render(); break;
    case 'addJourney': addJourney(id); break;
    case 'splitTask':   splitTask(id); break;
    case 'handOffTask': handOffTask(id); break;
    case 'takeBackCard': takeBackCard(id); break;
    case 'okCard':   okCard(id); break;
    case 'redoCard': redoCard(id); break;
    case 'showGiven': S.showGiven = !S.showGiven; render(); break;
    case 'dropTask':    dropTask(id); break;
    case 'journeyCause': S.journeyCause = (S.journeyCause === id ? '' : id); render(); break;
    case 'viewJourney': viewJourney(id); break;
    case 'editJourney': editJourney(id); break;
    case 'delJourney': delJourney(id); break;
    case 'addInsight':  addInsight(); break;
    case 'addPledge':   addPledge(); break;
    case 'editPledge':  editPledge(id); break;
    case 'delPledge':   delPledge(id); break;
    case 'pledgeOff':   pledgeOff(id); break;
    case 'showOffPledge': S.showOffPledge = !S.showOffPledge; render(); break;
    case 'pledgeWhy':   S.openPledge[id] = !S.openPledge[id]; render(); break;
    case 'allSlips':    S.allSlips[id] = !S.allSlips[id]; render(); break;
    case 'pledgeSlip':  pledgeSlip(id); break;
    case 'editSlip':    pledgeSlip(id, el.dataset.k); break;
    case 'delSlip':     delSlip(id, el.dataset.k); break;
    case 'editInsight': editInsight(id); break;
    case 'openInsight': openInsight(id); break;
    case 'delInsight':  delInsight(id); break;
    case 'insightFromJourney': insightFromJourney(id); break;
    case 'showOffInsight': S.showOffInsight = !S.showOffInsight; render(); break;
    case 'wrange': S.wrange = id; render(); break;
    case 'wper':   S.wper = id; render(); break;
    case 'wall':   S.wall = !S.wall; render(); break;
    case 'wGoal':  weightGoalForm(); break;
    case 'wMotto': weightMottoForm(); break;
    case 'wEdit':  weightEdit(id); break;
    case 'wDel':   weightDel(id); break;
    case 'wGoalDel': weightGoalDel(); break;
    case 'sortInsight': S.sortInsight = !S.sortInsight; S.movedInsight = ''; render(); break;
    case 'moveInsight': moveInsight(id, +el.dataset.d); break;
    case 'insightWhy': S.openWhy[id] = !S.openWhy[id]; render(); break;
    case 'feedPick':  feedPick(); break;
    case 'feedPaste': feedPasteBox(); break;
    case 'feedSwap':  feedPick(id); break;
    case 'feedSwapPaste': feedPasteBox(id); break;
    case 'dropAllFeeds': dropAllFeeds(); break;
    case 'feedSpec':  feedSpecBox(); break;
    case 'dropFeed':  dropFeedAsk(id); break;
    case 'saveHour': {
      const h = $('#set_hour').value.trim();
      db.settings.notifyHour = h === '' ? 8 : Math.max(0, Math.min(23, Math.round(+h)));
      save(); Notify.start(); render(); toast('Đã lưu giờ nhắc · ' + db.settings.notifyHour + ' giờ'); break;
    }

    /* bản mới của app */
    case 'doRefresh': doRefresh(); break;
    case 'hideUpd': { const b = el.closest('.updbar'); if (b) b.remove(); break; }
    case 'whyNoServer': whyNoServer(); break;

    /* nhắc lặp lại */
    case 'addRem':  addRem(); break;
    case 'editRem': editRem(id); break;
    case 'delRem':  closeModal(); confirmBox('Xoá lời nhắc này?', () => {
        const r = db.reminders.find(x => x.id === id); r.deleted = true; stamp(r); save(); render(); }); break;
    case 'toggleRem': {
      const r = db.reminders.find(x => x.id === id);
      r.enabled = !r.enabled; stamp(r); save(); render();
      toast(r.enabled ? 'Bật: ' + reminderNextText(r) : 'Đã tắt ' + r.title);
      break;
    }
    case 'remNow': {
      /* Đẩy lên trước rồi mới nhờ máy chủ gửi: máy chủ dựng tin từ bản ghi
         của nó, nên lời nhắc vừa sửa mà chưa đồng bộ sẽ gửi ra nội dung cũ. */
      toast('Đang gửi…');
      Promise.resolve(Sync.run(true))
        .then(() => Server.call('tg_rem_now', {id}))
        .then(d => toast(d.buttons ? 'Đã gửi — có nút "Xong hôm nay"'
                                   : 'Đã gửi (bật nút bấm để có nút Xong)'))
        .catch(err => toast(err.message));
      break;
    }

    case 'remDone': toggleRemDone(id); break;

    /* dời nhắc */
    case 'snooze': snoozeBox(el.dataset.k, id); break;
    case 'snzSet': snoozeApply(el.dataset.k, id, +el.dataset.m); break;

    /* Telegram */
    case 'tgBox':  tgBox(); break;
    case 'workNow':
      toast('Đang gửi…');
      Server.call('tg_work_now')
        .then(d => toast(d.empty ? 'Không có việc nào đang treo — chưa gửi gì cả'
                                 : 'Đã đẩy bảng công việc vào Telegram'))
        .catch(err => toast(err.message));
      break;
    case 'tgWhy': tgWhyBox(); break;
    case 'tgHook': tgHookBox(); break;
    case 'weeklyNow':
      toast('Đang gửi…');
      Server.call('tg_weekly_now')
        .then(() => toast('Đã đẩy tóm tắt tuần vào Telegram'))
        .catch(err => toast(err.message));
      break;
    case 'staffNow':
      toast('Đang gửi…');
      Server.call('tg_staff_now')
        .then(d => toast(d.empty ? 'Chưa có ai đang giữ thẻ việc nào — không gửi gì cả'
                                 : `Đã gửi tổng kết cho ${d.people} người`))
        .catch(err => toast(err.message));
      break;
    case 'tgClean':
    case 'tgWipe': {
      const keep = a === 'tgClean' ? 12 : 0;
      const go = () => {
        toast('Đang dọn…');
        Server.call('tg_clean', {run:1, keepHours:keep})
          .then(d => tgLoad().then(() => {
            render();
            /* Nói đủ ba con số: xoá được bao nhiêu, Telegram từ chối bao
               nhiêu, còn tồn bao nhiêu. Chỉ khoe con số đầu thì lần sau mở
               group ra thấy tin cũ vẫn nằm đó, không hiểu vì sao. */
            toast(!d.gone && !d.kept ? 'Không có tin nào để dọn'
              : 'Đã xoá ' + d.gone + ' tin'
                + (d.kept ? ' · ' + d.kept + ' tin quá 48 giờ, Telegram không cho xoá' : '')
                + (d.left ? ' · còn ' + d.left + ', bấm lại lần nữa' : ''));
          }))
          .catch(err => toast(err.message));
      };
      if (keep) go();
      else confirmBox('Xoá toàn bộ tin bot đã gửi trong group, kể cả tin hôm nay?',
                      go, '🧹 Dọn sạch');
      break;
    }
    /* Quét dải khác hẳn hai nút kia: nó không tra sổ mà bảo Telegram xoá cả
       một dải số hiệu. Đó là đường duy nhất với tới đống tin cũ, cũng là
       đường duy nhất động tới tin không phải của bot — nên câu hỏi phải nói
       thẳng cái giá, chứ không phải một câu "bạn chắc chứ?" cho có. */
    case 'tgSweep':
      confirmBox('Quét ' + TG_SWEEP_BACK + ' tin gần nhất trong group và xoá mọi thứ '
               + 'Telegram cho phép. Nếu bot đang là quản trị viên thì tin bạn tự gõ '
               + 'và tin ở nhánh khác cũng bị xoá. Việc trong app thì không đụng tới.',
        () => {
          toast('Đang quét…');
          Server.call('tg_clean', {run:1, sweep:1})
            .then(d => tgLoad().then(() => {
              render();
              /* Xoá theo dải thì Telegram lặng lẽ bỏ qua cái nào không xoá
                 được, không đếm giúp. Nên chỉ nói đúng thứ mình biết chắc:
                 đã quét bao nhiêu số hiệu. Bịa ra "đã xoá N tin" ở đây là
                 nói điều mình không biết. */
              toast(!d.scanned ? 'Không quét được số hiệu nào'
                : 'Đã quét ' + d.scanned + ' số hiệu — mở group xem còn gì');
            }))
            .catch(err => toast(err.message));
        }, '🧹 Quét');
      break;
    case 'webhookOn':
      toast('Đang bật…');
      Server.call('tg_webhook_enable')
        .then(() => tgLoad()).then(() => { render(); toast('Đã bật nút Xong'); })
        .catch(err => toast(err.message));
      break;
    case 'webhookOff':
      Server.call('tg_webhook_disable')
        .then(() => tgLoad()).then(() => { render(); toast('Đã tắt nút Xong'); })
        .catch(err => toast(err.message));
      break;
    case 'tgTest': {
      const out = $('#tgout');
      if (out) out.textContent = 'Đang gửi…';
      Server.call('tg_send', {text:'✅ Life Hub nối được với group này rồi.',
                              topic: ($('#f_topic') || {}).value || ''})
        .then(() => { if (out) out.textContent = 'Đã gửi. Kiểm tra group xem tin đã vào đúng nhánh chưa.'; })
        .catch(err => { if (out) out.textContent = 'Lỗi: ' + err.message; });
      break;
    }
    case 'tgDiscover': {
      const out = $('#tgout');
      if (out) out.textContent = 'Đang dò… hãy chắc là bạn vừa nhắn một câu vào group.';
      const tok = ($('#f_token') || {}).value || '';
      Server.call('tg_discover', tok ? {token:tok.trim()} : {})
        .then(d => {
          if (!d.chats.length){ out.textContent = 'Chưa thấy group nào. Nhắn một câu vào group rồi bấm lại.'; return; }
          const c = d.chats[0];
          if ($('#f_chatId')) $('#f_chatId').value = c.id;
          /* Liệt kê đủ mọi nhánh dò được: giờ có bốn ô nhánh phải điền, chỉ
             gợi ý mỗi cái đầu tiên thì vẫn phải mò thủ công ba cái còn lại. */
          out.innerHTML = 'Đã điền ID group <b>' + esc(c.title || c.id) + '</b> vào ô bên trên.' +
            '<br>Các nhánh bot nhìn thấy — chép số vào ô nhánh tương ứng:<br>' +
            d.chats.map(x => '· ' + (x.topic
                ? '<b>' + esc(String(x.topic)) + '</b>' + (x.name ? ' — ' + esc(x.name) : '')
                : '<b>nhánh chính</b>') +
              (String(x.id) !== String(c.id) ? ' <i>(group ' + esc(x.title || x.id) + ')</i>' : '')).join('<br>') +
            '<br>Nhánh nào chưa thấy thì nhắn một câu vào đó rồi bấm dò lại.';
        })
        .catch(err => { if (out) out.textContent = 'Lỗi: ' + err.message; });
      break;
    }

    /* tài khoản trên máy chủ */
    case 'logout': logoutBox(); break;
    case 'doLogout': {
      const wipe = el.dataset.wipe === '1';
      closeModal();
      Server.logout().then(() => {
        if (wipe){
          /* Chỉ xoá bản sao trên máy này. Dữ liệu trên máy chủ không đụng tới —
             đăng nhập lại là tải về đủ. */
          const keep = db.settings;
          db = blank(); db.settings = keep;
          persist();
        }
        Gate.show(wipe ? 'Đã đăng xuất và xoá dữ liệu trên máy này.' : 'Đã đăng xuất.');
      });
      break;
    }
    case 'logoutAll': confirmBox('Đá tất cả thiết bị ra khỏi phiên đăng nhập?', () => {
        Server.logoutAll().then(() => Gate.show('Mọi thiết bị đã bị đăng xuất.'))
                          .catch(err => toast(err.message));
      }, 'Đăng xuất hết'); break;
    case 'srvStats': {
      Server.stats().then(d => {
        const kb = Math.round(d.size / 1024);
        $('#srvinfo').innerHTML = `${d.records} bản ghi · ${d.trashed} đã xoá · ${d.devices} thiết bị đang đăng nhập
          · ${kb} KB${d.last ? ' · thay đổi gần nhất ' + fmtDate(d.last) : ''}`
          + (d.dbInWebRoot ? `<div class="chip bad" style="margin-top:8px;white-space:normal;text-align:left">
              ⚠︎ File dữ liệu đang nằm trong thư mục web (${esc(d.dbDir)}).
              Deploy bằng Git có thể xoá mất nó. Xem mục "Chỗ để file dữ liệu" trong README
              để chuyển ra ngoài public_html.</div>` : '');
      }).catch(err => { $('#srvinfo').textContent = err.message; });
      break;
    }

    /* đồng bộ */
    case 'saveSync': {
      db.settings.supabaseUrl = $('#set_url').value.trim();
      db.settings.supabaseKey = $('#set_key').value.trim();
      db.settings.workspace   = $('#set_ws').value.trim();
      db.settings.role        = $('#set_role').value;
      db.settings.staffName   = $('#set_staff').value.trim();
      save();
      if (!Sync.on()){ toast('Đã tắt đồng bộ'); render(); break; }
      Sync.test().then(() => { toast('Kết nối tốt, đang đồng bộ…'); Sync.start(); })
                 .catch(err => toast(err.message)).finally(() => render());
      break;
    }
    case 'syncNow': Sync.run(); break;
    case 'genWs': {
      const w = 'ws-' + Math.random().toString(36).slice(2,8) + Math.random().toString(36).slice(2,6);
      $('#set_ws').value = w; toast('Đã tạo: ' + w); break;
    }
  }
});

/* ---- gõ danh sách trong ô ghi chú ----
   Bản chép từ lib/listContinue.js của Nhật ký giao dịch, để hai app gõ y nhau:
     "1." / "*" / "-" + dấu cách ở đầu dòng → "  1. " / "  • " / "  - "
     Enter → mục kế tiếp cùng cấp; Enter ở mục trống → lùi ra một cấp, hết cấp thì thoát
     Tab / Shift+Tab ở một mục → thụt vào / đưa ra một cấp (mục con đánh số lại từ 1)
     Shift+Enter trong mục → xuống dòng, chữ canh thẳng dưới chữ của mục
     "[]" / "[x]" + dấu cách → ô tích ☐ / ☑;  "---" + dấu cách → đường kẻ
   Số thứ tự trong cụm đang sửa luôn được đánh lại cho liền mạch.
   Gắn một lần ở document: mọi <textarea> đều có, ô nào không muốn thì thêm
   data-no-list. Ô đã tự xử lý phím (Enter để lưu…) gọi preventDefault trước
   — listener gắn trên chính ô chạy trước listener ở document — nên bỏ qua. */
const CHECK_OF = {'[]':'☐', '[ ]':'☐', '[x]':'☑', '[X]':'☑'};
const nextMark = mark => mark === '*' ? '•' : mark === '☑' ? '☐' : mark;
const itemLine = (indent, it, num) =>
  indent + (it.num !== null ? (num == null ? it.num : num) + it.sep : it.mark) + it.gap + it.text;
/* cụm danh sách chứa dòng i: các dòng liền nhau là mục, hoặc dòng thụt lề nối tiếp một mục */
function blockRange(lines, i){
  const inBlock = k => lines[k].trim() !== '' && (parseItem(lines[k]) || /^\s/.test(lines[k]));
  let a = i;
  while (a > 0 && inBlock(a - 1)) a--;
  while (a < i && !parseItem(lines[a])) a++;
  let b = i;
  while (b < lines.length - 1 && inBlock(b + 1)) b++;
  return [a, b];
}
/* đánh lại số trong cụm: mỗi cấp đếm liền mạch từ số của mục đầu tiên ở cấp đó */
function renumber(lines, a, b){
  const stack = [];
  for (let k = a; k <= b; k++){
    const it = parseItem(lines[k]); if (!it) continue;
    const d = it.indent.length;
    while (stack.length && stack[stack.length - 1].indent > d) stack.pop();
    let top = stack[stack.length - 1];
    if (!top || top.indent < d){ top = {indent:d, next:null}; stack.push(top); }
    if (it.num === null){ top.next = null; continue; }
    const n = top.next == null ? it.num : top.next;
    if (n !== it.num) lines[k] = itemLine(it.indent, it, n);
    top.next = n + 1;
  }
}
function findAbove(lines, i, a, test){
  for (let k = i - 1; k >= a; k--){ const it = parseItem(lines[k]); if (it && test(it.indent.length)) return it; }
  return null;
}
function reindent(lines, i, a, it, indent){
  const sib = findAbove(lines, i, a, d => d <= indent.length);
  const num = it.num === null ? null
            : sib && sib.indent.length === indent.length && sib.num !== null ? sib.num + 1 : 1;
  lines[i] = itemLine(indent, it, num);
}
/* key: 'space' | 'enter' | 'tab'. Trả {value, caret} mới, hoặc null nếu phím này không dính tới danh sách. */
function applyListKey(value, caret, key, shift){
  const lineStart = value.lastIndexOf('\n', caret - 1) + 1;
  const lines = value.split('\n');
  const i = value.slice(0, lineStart).split('\n').length - 1;
  const col = caret - lineStart;
  const done = (caretLine, caretCol) => {
    const out = lines.join('\n');
    const pos = lines.slice(0, caretLine).reduce((n, l) => n + l.length + 1, 0) + caretCol;
    return out === value && pos === caret ? null : {value:out, caret:pos};
  };
  const finish = (caretLine, colOf) => {
    const [a, b] = blockRange(lines, caretLine);
    renumber(lines, a, b);
    return done(caretLine, colOf());
  };

  if (key === 'space'){
    if (shift) return null;
    const head = lines[i].slice(0, col);
    if (/^\s*-{3,}$/.test(head) && !lines[i].slice(col).trim()){
      lines.splice(i, 1, HR_LINE, '');
      return done(i + 1, 0);
    }
    const m = /^(\s*)(\d{1,3}[.)]|\*|-|\[ ?\]|\[[xX]\])$/.exec(head);
    if (!m) return null;
    const marker = m[2] === '*' ? '•' : CHECK_OF[m[2]] || m[2];
    if (m[1] && marker === m[2]) return null;
    const indent = m[1] || LIST_INDENT;
    lines[i] = indent + marker + ' ' + lines[i].slice(col);
    return finish(i, () => indent.length + marker.length + 1);
  }

  const it = parseItem(lines[i]);

  if (key === 'enter' && shift){
    let pad;
    if (it) pad = ' '.repeat(it.textCol);
    else {
      const [a] = blockRange(lines, i);
      if (!/^\s+\S/.test(lines[i]) || !parseItem(lines[a])) return null;
      pad = lines[i].match(/^\s*/)[0];
    }
    if (col < pad.length && it) return null;
    lines.splice(i, 1, lines[i].slice(0, col), pad + lines[i].slice(col).replace(/^\s+/, ''));
    return done(i + 1, pad.length);
  }

  if (!it){
    if (key !== 'enter' || !/^\s+\S/.test(lines[i])) return null;
    const [a] = blockRange(lines, i);
    const owner = findAbove(lines, i + 1, a, () => true);
    if (!owner || lines[i].match(/^\s*/)[0].length < owner.textCol) return null;
    const head = lines[i].slice(0, col), tail = lines[i].slice(col).replace(/^\s+/, '');
    const next = itemLine(owner.indent, Object.assign({}, owner, {mark:nextMark(owner.mark), gap:' ', text:tail}),
      owner.num === null ? null : owner.num + 1);
    lines.splice(i, 1, head, next);
    return finish(i + 1, () => parseItem(lines[i + 1]).textCol);
  }
  const [a] = blockRange(lines, i);

  if (key === 'tab'){
    /* trong một mục thì Tab luôn là thụt lề — không thụt được cũng đừng nhảy sang ô khác */
    const stay = {value, caret};
    const d = it.indent.length;
    let indent;
    if (shift){
      const parent = findAbove(lines, i, a, x => x < d);
      if (!parent) return stay;
      indent = parent.indent;
    } else {
      const prev = findAbove(lines, i, a, () => true);
      if (!prev) return stay;
      if (prev.indent.length > d) indent = prev.indent;
      else if (prev.indent.length === d) indent = ' '.repeat(prev.textCol);
      else return stay;
    }
    reindent(lines, i, a, it, indent);
    return finish(i, () => parseItem(lines[i]).textCol + Math.max(0, col - it.textCol));
  }

  if (key === 'enter'){
    if (col < it.textCol) return null;
    if (!it.text.trim()){
      const parent = findAbove(lines, i, a, x => x < it.indent.length);
      if (parent){ reindent(lines, i, a, it, parent.indent); return finish(i, () => parseItem(lines[i]).textCol); }
      lines[i] = '';
      return finish(i, () => 0);
    }
    const head = lines[i].slice(0, col), tail = lines[i].slice(col).replace(/^\s+/, '');
    const next = itemLine(it.indent, Object.assign({}, it, {mark:nextMark(it.mark), gap:it.gap.length > 1 ? it.gap : ' ', text:tail}),
      it.num === null ? null : it.num + 1);
    lines.splice(i, 1, head, next);
    return finish(i + 1, () => parseItem(lines[i + 1]).textCol);
  }
  return null;
}
/* Chèn qua execCommand để Cmd+Z vẫn hoàn tác được; chỉ thay đúng đoạn khác nhau. */
function applyListEdit(el, next){
  const old = el.value;
  if (old === next.value && el.selectionStart === next.caret) return;
  let p = 0;
  while (p < old.length && p < next.value.length && old[p] === next.value[p]) p++;
  let s = 0;
  while (s < old.length - p && s < next.value.length - p
         && old[old.length - 1 - s] === next.value[next.value.length - 1 - s]) s++;
  const text = next.value.slice(p, next.value.length - s);
  el.setSelectionRange(p, old.length - s);
  const ok = document.execCommand && (text ? document.execCommand('insertText', false, text)
                                           : document.execCommand('delete'));
  if (!ok){ el.value = next.value; el.dispatchEvent(new Event('input', {bubbles:true})); }
  el.setSelectionRange(next.caret, next.caret);
}
/* ---- viết hoa đầu câu ----
   Bản chép từ lib/autoCap.js của Nhật ký giao dịch. Viết hoa chữ cái đầu câu
   ngay lúc gõ: đầu ô, đầu dòng, ngay sau "1." / "•" / "☐" của một mục, và
   sau dấu kết câu . ! ? có dấu cách. Không đụng "..." (câu bỏ lửng), số thập
   phân, đường dẫn (không có dấu cách sau dấu chấm).
   Chỉ sửa khi con trỏ đứng ở CUỐI chữ đầu câu (đang gõ tới) — sửa giữa chữ
   cũ thì để yên, nên muốn viết thường ("iPhone") thì sửa lại chữ cái đó là
   xong. Bộ gõ macOS ghép chữ thì sửa lúc chốt chữ; EVKey / Unikey xoá rồi gõ
   lại cả chữ bằng chữ thường thì lần gõ lại đó cũng được viết hoa lại.
   Mọi <textarea> đều có (trừ data-no-cap); ô một dòng thì chỉ ô có data-cap. */
const CAP_LETTER = /\p{L}/u;
function capTarget(el){
  if (!el || el.readOnly || el.disabled || el.hasAttribute('data-no-cap')) return false;
  return el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && el.hasAttribute('data-cap'));
}
/* vị trí chữ cái cần viết hoa (đầu câu, đang thường, con trỏ ở cuối chữ đó), hoặc -1 */
function autoCapIndex(value, caret){
  let w = caret;
  while (w > 0 && CAP_LETTER.test(value[w - 1])) w--;
  if (w === caret) return -1;
  if (CAP_LETTER.test(value[caret] || '')) return -1;
  const ch = value[w];
  if (ch === ch.toLocaleUpperCase('vi') || ch !== ch.toLocaleLowerCase('vi')) return -1;
  const lineStart = value.lastIndexOf('\n', w - 1) + 1;
  const head = value.slice(lineStart, w);
  if (/^\s*$/.test(head)) return w;
  const it = parseItem(head + 'x');
  if (it && it.textCol === head.length) return w;
  /* dấu kết câu (không phải "..."), có thể kèm ngoặc / nháy đóng, rồi ít nhất một dấu cách */
  if (/(^|[^.])[.!?]["'”’)\]]*[ \t]+$/.test(head)) return w;
  return -1;
}
let capBusy = false;
function autoCap(el){
  if (capBusy || listBusy || !capTarget(el) || el.selectionStart !== el.selectionEnd) return;
  const caret = el.selectionStart, i = autoCapIndex(el.value, caret);
  if (i < 0) return;
  const up = el.value[i].toLocaleUpperCase('vi');
  capBusy = true;
  try {
    /* qua execCommand để Cmd+Z vẫn hoàn tác được; xong thì đặt con trỏ lại
       đúng chỗ cũ — không thì chữ vừa sửa bị bôi đen, phím kế tiếp đè mất */
    el.setSelectionRange(i, i + 1);
    const ok = document.execCommand && document.execCommand('insertText', false, up);
    if (!ok) el.setRangeText(up, i, i + 1);
    el.setSelectionRange(caret, caret);
  } finally { capBusy = false; }
}

/* ---- danh sách khi bộ gõ tiếng Việt đang ghép chữ ----
   Bộ gõ đang ghép chữ thì phím Enter / dấu cách đến tay mình dưới dạng
   "đang ghép" (keyCode 229) — đoạn bắt phím ở trên phải bỏ qua, không thì vỡ
   chữ. Hậu quả: gõ "1. Mở tài khoản" rồi Enter thì không ra "2." — đúng lỗi
   đã gặp. Nên đọc lại SAU khi bộ gõ đã chốt xong: vừa có một dấu xuống dòng
   (hay dấu cách) mà đoạn trên không xử lý, thì bỏ nó ra, tính như thể vừa
   bấm phím đó, rồi ghi kết quả vào. Không phải danh sách thì để nguyên. */
let listBusy = false, enterShift = false;
/* Shift+Enter là cố ý xuống dòng trong cùng một mục — đừng biến nó thành mục mới */
document.addEventListener('keydown', e => { if (e.key === 'Enter') enterShift = e.shiftKey; }, true);
function listAfter(el, key){
  if (key === 'enter' && enterShift) return;
  if (listBusy || !el || el.tagName !== 'TEXTAREA' || el.readOnly || el.disabled || el.hasAttribute('data-no-list')) return;
  const caret = el.selectionStart, v = el.value;
  if (caret !== el.selectionEnd || !caret || v[caret - 1] !== (key === 'enter' ? '\n' : ' ')) return;
  const next = applyListKey(v.slice(0, caret - 1) + v.slice(caret), caret - 1, key, false);
  if (!next) return;
  listBusy = true;
  try { applyListEdit(el, next); } finally { listBusy = false; }
}
document.addEventListener('input', e => {
  if (e.isComposing) return;
  const t = e.inputType || '';
  if (t === 'insertLineBreak' || t === 'insertParagraph') listAfter(e.target, 'enter');
  else if (t === 'insertText' && e.data === ' ') listAfter(e.target, 'space');
  if (t === '' || t === 'insertText' || t === 'insertReplacementText') autoCap(e.target);
});
document.addEventListener('compositionend', e => {
  const el = e.target, d = e.data || '';
  setTimeout(() => {
    if (d.endsWith('\n')) listAfter(el, 'enter');
    else if (d.endsWith(' ')) listAfter(el, 'space');
    autoCap(el);
  }, 0);
});

/* Ô ghi chú trong biểu mẫu tự cao theo chữ — gõ danh sách dài mà ô chỉ
   bốn dòng thì cứ phải cuộn trong ô. Trần ở nửa màn hình, quá thì cuộn. */
function taFit(el){
  if (!el.closest('.f')) return;
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight + 2, Math.round(innerHeight * 0.5)) + 'px';
}
document.addEventListener('input', e => { if (e.target.tagName === 'TEXTAREA') taFit(e.target); });
document.addEventListener('keydown', e => {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.isComposing || e.keyCode === 229) return;     /* bộ gõ tiếng Việt đang ghép chữ */
  const key = e.key === ' ' ? 'space' : e.key === 'Enter' ? 'enter' : e.key === 'Tab' ? 'tab' : null;
  if (!key) return;
  const el = e.target;
  if (!el || el.tagName !== 'TEXTAREA' || el.readOnly || el.disabled || el.hasAttribute('data-no-list')) return;
  if (el.selectionStart !== el.selectionEnd) return;
  const next = applyListKey(el.value, el.selectionStart, key, e.shiftKey);
  if (!next) return;
  e.preventDefault();
  applyListEdit(el, next);
});

document.addEventListener('keydown', e => {
  /* ⌘S / ⌘Enter khi đang mở biểu mẫu = bấm Lưu (như form lệnh bên Nhật ký) */
  if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 's' || e.key === 'Enter') && $('#theform')){
    e.preventDefault(); $('#theform').requestSubmit(); return;
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k'){ e.preventDefault(); if (!keepForm()) searchBox(); }
  /* Ctrl/Cmd + J mở thẳng ô "Việc cần làm". Ghi nhanh vẫn còn nút ✎ trên
     thanh đầu — nó là chỗ trút ý nghĩ, còn phím tắt thì nên dành cho thứ
     mình gõ nhiều lần trong ngày. */
  else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j'){ e.preventDefault(); if (!keepForm()) addTask(); }
  /* Cmd/Ctrl + E = bấm nút + tròn của màn đang mở: Ý tưởng thì thêm ý tưởng,
     Công việc thì thêm việc… Màn nào không có nút + thì mở Thêm nhanh.
     Đang mở biểu mẫu thì thôi — bấm nhầm là mất chữ đang gõ dở. */
  else if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && (e.code === 'KeyE' || e.key.toLowerCase() === 'e')){
    e.preventDefault();
    if ($('#modals').innerHTML) return;
    const fab = $('#fab');
    if (fab && fab.style.display !== 'none') fab.click(); else quickAdd();
  }
  /* đang ghép chữ tiếng Việt thì Esc là của bộ gõ, không phải của mình */
  else if (e.key === 'Escape' && !e.isComposing && e.keyCode !== 229 && $('#modals').innerHTML) askClose();
});

function logoutBox(){
  $('#modals').innerHTML = `<div class="ov" data-ovclose><div class="sheet">
    <h2>Đăng xuất</h2>
    <div class="dim" style="margin:-8px 0 14px;line-height:1.6">
      Dữ liệu trên máy chủ không bị đụng tới trong cả hai lựa chọn.
    </div>
    <div class="btns" style="flex-direction:column">
      <button class="btn full pri" data-act="doLogout" data-wipe="0">Chỉ đăng xuất</button>
      <div class="dim" style="margin:-4px 0 6px">Giữ bản sao trên máy này, lần sau mở lại rất nhanh.</div>
      <button class="btn full dngr" data-act="doLogout" data-wipe="1">Đăng xuất và xoá dữ liệu trên máy này</button>
      <div class="dim" style="margin:-4px 0 6px">Dùng khi đang mượn máy người khác. Đăng nhập lại sẽ tải về từ máy chủ.</div>
      <button class="btn full" data-close>Huỷ</button>
    </div></div></div>`;
}

function quickAdd(){
  $('#modals').innerHTML = `<div class="ov" data-ovclose><div class="sheet">
    <h2>Thêm nhanh</h2>
    <div class="btns" style="flex-direction:column">
      <button class="btn full pri" data-act="capture">✎ Ghi nhanh (chưa phân loại)</button>
      <button class="btn full" data-act="addTask">✓ Việc cần làm</button>
      <button class="btn full" data-act="addPerson">◍ Người quen</button>
      <button class="btn full" data-act="addIdea">💡 Ý tưởng</button>
      <button class="btn full" data-act="addCard" data-id="idea">▦ Thẻ giao việc</button>
      <button class="btn full" data-close>Đóng</button>
    </div></div></div>`;
}

/* ---------------- khởi động ---------------- */
function applyShareLink(){
  const m = location.hash.match(/#s=(.+)$/);
  if (!m) return false;
  try {
    const p = JSON.parse(decodeURIComponent(escape(atob(m[1]))));
    db.settings.supabaseUrl = p.u; db.settings.supabaseKey = p.k;
    db.settings.workspace = p.w;   db.settings.staffName = p.n || '';
    db.settings.role = p.n ? 'staff' : 'owner';
    history.replaceState(null, '', location.pathname + location.search);
    save(); toast(p.n ? 'Chào ' + p.n + '! Đang tải việc của bạn…' : 'Đã nhận cấu hình đồng bộ');
    return true;
  } catch(e){ return false; }
}

/* Lưu riêng một khoá nhỏ cho chủ đề: thẻ <script> ở <head> đọc được ngay
   mà không phải phân tích cả kho dữ liệu, nên không loé màu lúc mở app. */
function applyTheme(){
  const t = db.settings.theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('lifehub.theme', t); } catch(e){}
  const tc = document.getElementById('tc');
  if (tc) tc.content = t === 'light' ? '#f4f6fa' : '#0e1014';
}

/* Thanh mời tải lại khi máy chủ đã có bản mới. Chỉ hiện một lần,
   và không tự tải lại — đang gõ dở mà trang nhảy thì rất khó chịu. */
let _updateShown = false;
function updateBar(srv){
  if (_updateShown) return;
  _updateShown = true;
  const el = document.createElement('div');
  el.className = 'updbar';
  el.innerHTML = `<span>Đã có bản mới${srv ? ' (' + esc(srv) + ')' : ''} của app.</span>
    <button class="btn sm pri" data-act="doRefresh">Tải lại</button>
    <button class="iconbtn" data-act="hideUpd" title="Để sau">✕</button>`;
  document.body.appendChild(el);
}

/* Cảnh báo app đang chạy mà không có máy chủ đăng nhập. Cố tình khó bỏ qua:
   nếu bạn tưởng dữ liệu đang được bảo vệ mà thật ra không, đó là chuyện lớn. */
function noServerBar(reason){
  const el = document.createElement('div');
  el.className = 'updbar warn';
  el.innerHTML = `<span title="${esc(reason)}">⚠︎ Đang chạy KHÔNG có đăng nhập — dữ liệu chỉ nằm trên máy này.</span>
    <button class="btn sm" data-act="whyNoServer">Vì sao?</button>
    <button class="iconbtn" data-act="hideUpd" title="Để sau">✕</button>`;
  document.body.appendChild(el);
  el._reason = reason;
}
function whyNoServer(){
  const bar = document.querySelector('.updbar.warn');
  $('#modals').innerHTML = `<div class="ov" data-ovclose><div class="sheet">
    <h2>Chưa nối được máy chủ</h2>
    <div class="dim" style="margin:-8px 0 14px;line-height:1.65">${esc((bar && bar._reason) || '')}</div>
    <div class="dim" style="line-height:1.7">
      Vì vậy app đang chạy như một sổ tay chỉ lưu trong trình duyệt này:
      không hỏi mật khẩu, và dữ liệu <b>không</b> đồng bộ sang điện thoại.<br><br>
      Cách kiểm tra nhanh: mở <b>${esc(location.origin + location.pathname.replace(/[^/]*$/, ''))}api/index.php</b>
      trên một tab mới.<br>
      · Thấy <b>{"ok":false,"error":"Chỉ nhận POST"}</b> → PHP chạy tốt, lỗi nằm chỗ khác.<br>
      · Thấy trang lỗi 404 → thư mục <b>api/</b> chưa lên máy chủ.<br>
      · Thấy mã PHP hiện ra → hosting chưa bật PHP cho tên miền này.
    </div>
    <button class="btn full" style="margin-top:14px" data-close>Đóng</button></div></div>`;
}

/* Gỡ sạch rồi cài lại: bỏ service worker, xoá mọi bộ nhớ đệm, nạp lại từ máy
   chủ với một tham số lạ để qua luôn cả đệm HTTP. Dùng khi nút "Tải lại"
   thường không ăn — thủ phạm hay gặp là một service worker đời cũ vẫn đang
   cầm trịch, và nó không tự chết chỉ vì mình bấm F5.
   Dữ liệu trong máy không đụng tới; mà dù có mất thì máy chủ vẫn giữ đủ. */
/* Đúng những tệp làm nên app. Phải liệt kê tay vì không có bước dựng. */
const CODE_FILES = [
  'index.html', 'sw.js', 'css/style.css',
  'js/state.js', 'js/lunar.js', 'js/voice.js', 'js/api.js',
  'js/sync.js', 'js/notify.js', 'js/views.js', 'js/app.js'
];

/* Gỡ sạch rồi cài lại. Ba tầng đệm chứ không phải một, và phải dọn cả ba:

   1. service worker  — gỡ hẳn đăng ký.
   2. Cache API       — xoá mọi kho.
   3. đệm HTTP của chính trình duyệt — tầng này mới là tầng hay bị bỏ sót.
      Thêm "?fresh=…" chỉ làm mới đúng cái TRANG; tám thẻ <script src="js/…">
      bên trong vẫn xin đúng URL cũ, nên bản cũ nằm trong đệm HTTP vẫn được
      đưa ra như thường và app tải lại xong vẫn là bản cũ.
      cache:'reload' bắt tải mới từ máy chủ VÀ ghi đè luôn vào đệm HTTP, nên
      lần tải trang ngay sau đó chắc chắn nhận code mới.

   Xong việc thì để lại một mẩu ghi chép; lần mở kế tiếp app nói ra đã dọn
   được những gì — không thì bấm nút mà chẳng biết nó có làm gì hay không.
   Dữ liệu trong máy không đụng tới; mà dù có mất thì máy chủ vẫn giữ đủ. */
function hardReset(){
  const rep = {sw:0, cache:0, file:0, fail:0, skip:[]};
  let went = false;
  const go = () => {
    if (went) return; went = true;
    try { sessionStorage.setItem('lifehub.reset', JSON.stringify(rep)); } catch(_){}
    location.replace(location.pathname + '?fresh=' + Date.now());
  };
  const jobs = [];

  if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations)
    jobs.push(navigator.serviceWorker.getRegistrations()
      .then(rs => Promise.all(rs.map(r => r.unregister().then(() => rep.sw++, () => {}))))
      .catch(() => {}));
  else rep.skip.push('service worker');

  if (window.caches)
    jobs.push(caches.keys()
      .then(ks => Promise.all(ks.map(k => caches.delete(k).then(() => rep.cache++, () => {}))))
      .catch(() => {}));
  else rep.skip.push('bộ nhớ đệm');

  jobs.push(Promise.all(CODE_FILES.map(u =>
    fetch(u, {cache:'reload', credentials:'same-origin'})
      .then(r => { if (r && r.ok) rep.file++; else rep.fail++; }, () => { rep.fail++; }))));

  Promise.all(jobs).then(go, go);
  setTimeout(go, 6000);   /* vài trình duyệt treo ở unregister — đừng kẹt luôn ở đây */
}

/* Kể lại lần gỡ sạch vừa rồi, ngay sau khi app mở lại. */
function resetReport(){
  let r;
  try { r = sessionStorage.getItem('lifehub.reset'); sessionStorage.removeItem('lifehub.reset'); }
  catch(_){ return; }
  if (!r) return;
  try { r = JSON.parse(r); } catch(_){ return; }
  const bit = [];
  bit.push('gỡ ' + r.sw + ' service worker');
  bit.push('xoá ' + r.cache + ' bộ nhớ đệm');
  bit.push('tải mới ' + r.file + '/' + CODE_FILES.length + ' tệp code');
  if (r.fail) bit.push(r.fail + ' tệp không tải được');
  if (r.skip && r.skip.length) bit.push('trình duyệt này không có ' + r.skip.join(' và '));
  toast('Đã dọn sạch · ' + bit.join(' · ') + ' · đang chạy bản ' + APP_BUILD, 7000);
}
function doRefresh(){
  /* Bảo service worker bỏ bộ nhớ đệm, và ĐỢI NÓ BÁO XONG rồi mới tải lại.
     Bản trước chỉ đợi bừa 220ms: điện thoại dọn chậm hơn chừng đó là lần
     tải kế tiếp vẫn gặp nguyên bộ đệm cũ — bấm "Tải lại" xong lại rơi về
     đúng bản cũ vừa thoát ra. */
  const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
  if (!sw){ location.reload(); return; }
  let went = false;
  const go = () => { if (went) return; went = true; location.reload(); };
  try {
    const ch = new MessageChannel();
    ch.port1.onmessage = go;
    sw.postMessage({type:'lifehub-refresh'}, [ch.port2]);
  } catch(_){ sw.postMessage({type:'lifehub-refresh'}); }
  setTimeout(go, 3000);   /* service worker im lặng thì cũng đừng kẹt ở đây */
}

/* Nếu dữ liệu hỏng tới mức không vẽ được, đừng để lại trang trắng —
   phải còn đường lấy sao lưu ra trước khi xoá. */
function panic(err){
  document.getElementById('view').innerHTML = `
    <div class="empty" style="padding-top:50px">
      <b style="font-size:18px">App không mở được màn hình này</b>
      Dữ liệu có thể bị hỏng. Hãy xuất sao lưu trước, rồi thử xoá sạch.
      <div class="btns" style="justify-content:center;margin-top:18px">
        <button class="btn pri" data-act="export">⬇︎ Xuất sao lưu</button>
        <button class="btn dngr" data-act="wipe">Xoá sạch</button>
      </div>
      <div class="dim" style="margin-top:16px;font-size:11.5px">${esc(String(err && err.message || err))}</div>
    </div>`;
}

function boot(){
  load();
  applyShareLink();
  /* ?fresh=… là dấu vết của lần gỡ sạch, xong việc rồi thì dọn khỏi thanh địa
     chỉ — không thì nó theo vào cả dấu trang. */
  if (/[?&]fresh=/.test(location.search)){
    history.replaceState(null, '', location.pathname + location.hash);
    setTimeout(resetReport, 900);
  }
  applyTheme();
  /* Nhân viên mở app ra là thấy lịch hôm nay của chính mình, không phải bảng
     thẻ: câu hỏi đầu tiên của một ca làm là "giờ này làm gì", không phải
     "mình đang có bao nhiêu việc". */
  if (db.settings.role === 'staff')
    S.view = staffByName(db.settings.staffName) ? 'myday' : 'board';
  else viewRestore();
  /* mở kèm ?demo để nạp sẵn dữ liệu mẫu (chỉ khi còn trống, không đè dữ liệu thật) */
  const wantDemo = /[?&]demo\b/.test(location.search);
  const isEmpty  = COLLECTIONS.every(k => !alive(db[k]).length);

  Sync.onChange(() => renderSide());
  if (location.protocol.startsWith('http') && 'serviceWorker' in navigator){
    /* updateViaCache:'none' — chính tệp sw.js cũng phải hỏi lại máy chủ mỗi
       lần. Mặc định trình duyệt được phép giữ nó tới 24 tiếng, nghĩa là bản
       service worker cũ có thể cầm trịch cả ngày sau khi đã deploy. */
    navigator.serviceWorker.register('sw.js', {updateViaCache:'none'}).catch(() => {});
  }
  /* Lúc mở app thì code vừa lấy thẳng từ máy chủ nên chắc chắn là mới nhất —
     không cần hỏi gì. Chỉ cần để ý trường hợp app mở suốt cả ngày trên điện
     thoại rồi mình đẩy bản mới lên: quay lại app là hỏi máy chủ một lần,
     thưa thôi, mười phút một lần là đủ. */
  buildAt = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - buildAt > 600000) buildCheck();
  });
  tlClock();

  /* Có thư mục api/ trên máy chủ thì phải đăng nhập mới vào được.
     Không có (mở bằng file, hay bản gộp một tệp) thì chạy như cũ. */
  Server.probe().then(m => {
    if (m === 'anon'){ Gate.show(); return; }
    /* Đang ở một địa chỉ web thật mà không nối được máy chủ nghĩa là app
       đang chạy KHÔNG có đăng nhập. Không được im lặng chuyện đó. */
    if (m === 'none' && Server.problem()) noServerBar(Server.problem());
    render();
    if (wantDemo && isEmpty) seedDemo();
    Sync.start();
    Notify.start();
    tgLoad().then(t => { if (t && S.view === 'settings') render(); });
  });
}
boot();
