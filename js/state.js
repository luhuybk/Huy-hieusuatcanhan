/* ============================================================
   state.js — dữ liệu, migration, tiện ích dùng chung
   ============================================================ */
"use strict";

/* ---------------- hằng số ---------------- */
const TIERS = {
  S: {label:'S',  name:'Gia đình', desc:'Ba mẹ, anh chị em, người trong nhà',      color:'var(--S)',  ping:14},
  S2:{label:'S2', name:'Họ hàng',  desc:'Cô dì chú bác, họ hàng gần',              color:'var(--S2)', ping:21},
  A: {label:'A',  name:'Tri kỷ',   desc:'Thân hơn bạn bè, chưa tới mức gia đình',  color:'var(--A)',  ping:30},
  B: {label:'B',  name:'Bạn bè',   desc:'Bạn bè, đồng nghiệp thân thiết',          color:'var(--B)',  ping:60},
  C: {label:'C',  name:'Xã giao',  desc:'Có qua lại nhưng không quá sâu',           color:'var(--C)',  ping:150}
};
const TIER_KEYS = ['S','S2','A','B','C'];

const COLS = [
  {id:'idea',     label:'Lên ý tưởng'},
  {id:'assigned', label:'Đã giao việc'},
  {id:'doing',    label:'Đang làm'},
  {id:'done',     label:'Hoàn thành'}
];
const COL_MAP = {backlog:'idea', todo:'assigned', doing:'doing', review:'doing', done:'done'};

const PRIO    = {high:'Cao', mid:'Bình thường', low:'Thấp'};

const LOG_KINDS = {
  meet:'☕ Gặp mặt', call:'📞 Gọi điện', text:'💬 Nhắn tin', meal:'🍚 Ăn uống',
  help:'🤝 Giúp đỡ', gift:'🎁 Quà cáp', event:'🎉 Sự kiện', other:'• Khác'
};

/* Nhóm "mw…" là hàng tháng theo THỨ chứ không theo ngày: thứ 7 cuối cùng
   của tháng không rơi vào một ngày cố định nên không cộng ngày ra được.
   Thứ lấy từ chính Ngày hạn — chọn thứ ở đây nữa là hai ô nói hai chuyện
   khác nhau về cùng một việc, và sớm muộn cũng có lần chúng cãi nhau. */
const REPEATS = {
  '':        'Không lặp',
  'd1':      'Hàng ngày',
  'd2':      'Cách 1 ngày',
  'w1':      'Hàng tuần',
  'w2':      '2 tuần một lần',
  'm1':      'Hàng tháng — đúng ngày',
  'mw1':     'Hàng tháng — tuần 1 (theo thứ)',
  'mw2':     'Hàng tháng — tuần 2 (theo thứ)',
  'mw3':     'Hàng tháng — tuần 3 (theo thứ)',
  'mw4':     'Hàng tháng — tuần 4 (theo thứ)',
  'mwL':     'Hàng tháng — tuần cuối (theo thứ)',
  'm3':      'Mỗi quý',
  'm6':      'Nửa năm',
  'y1':      'Hàng năm'
};
const ORD_NAME = {'1':'đầu tiên', '2':'thứ hai', '3':'thứ ba', '4':'thứ tư', 'L':'cuối cùng'};
function monthlyOrd(code){
  const m = /^mw([1-4L])$/.exec(String(code == null ? '' : code));
  return m ? m[1] : '';
}

const AREA_COLORS = ['#5b8cff','#3ddc97','#ffb84d','#ff6b6b','#8b5cff','#4dd4d4','#ff8fd1','#a3b18a'];

/* ---------------- tiện ích ---------------- */
const $  = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,8);
const now = () => new Date().toISOString();
const esc = s => String(s==null?'':s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* Bỏ dấu để tìm kiếm: gõ "tuan" vẫn ra "Tuấn", "do my linh" ra "Đỗ Mỹ Linh" */
function norm(s){
  return String(s == null ? '' : s).toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g,'')
    .replace(/đ/g,'d').trim();
}
/* ---- danh sách trong ghi chú ----
   Cùng luật với ô ghi chú bên Nhật ký giao dịch (lib/listContinue.js), để
   gõ ở hai app ra một kiểu: "1." / "•" / "-" / "☐" ở đầu dòng là một mục,
   mục con thụt vào hai dấu cách, "---" là đường kẻ chia đoạn. Phần gõ phím
   nằm ở app.js; ở đây là phần đọc dòng và phần hiện ra. */
const LIST_INDENT = '  ';
const LIST_ITEM = /^(\s*)(?:(\d{1,3})([.)])|([•\-+*☐☑]))(\s+)(.*)$/;
const HR_LINE = '────────────────────────';
const isRuleLine = l => /^\s*(-{3,}|─{3,})\s*$/.test(l);
function parseItem(line){
  const m = LIST_ITEM.exec(line);
  if (!m) return null;
  const [, indent, num, sep, mark, gap, text] = m;
  const marker = num ? num + sep : mark;
  return {indent, num:num ? Number(num) : null, sep:sep || '', mark:mark || '', gap, text,
          textCol:indent.length + marker.length + gap.length};
}
/* Chữ nhiều dòng → HTML. Không có danh sách thì y như trước (xuống dòng là
   <br>). Có thì mỗi mục một hàng, dòng dài canh thẳng dưới chữ chứ không
   chạy về sát mép, mục con lùi đúng cấp. */
function nl(s){
  const raw = s == null ? '' : String(s), lines = raw.split('\n');
  if (!lines.some(l => parseItem(l) || isRuleLine(l))) return esc(raw).replace(/\n/g, '<br>');
  let stack = [], level = -1;
  return lines.map(line => {
    const it = parseItem(line);
    if (it){
      const d = it.indent.length;
      if (level < 0) stack = [];
      while (stack.length && stack[stack.length - 1] > d) stack.pop();
      if (!stack.length || stack[stack.length - 1] < d) stack.push(d);
      level = stack.length - 1;
      const check = it.mark === '☐' || it.mark === '☑';
      const mark = it.num !== null ? it.num + it.sep : it.mark === '*' ? '•' : it.mark;
      return `<span class="nt-li${it.mark === '☑' ? ' nt-done' : ''}" style="--lvl:${level}"><span class="nt-mark${
        it.num === null ? ' nt-dot' : ''}${check ? ' nt-check' : ''}">${esc(mark)}</span><span class="nt-body">${esc(it.text)}</span></span>`;
    }
    if (isRuleLine(line)){ level = -1; return `<span class="nt-hr"></span>`; }
    if (level >= 0 && /^\s+\S/.test(line))
      return `<span class="nt-cont" style="--lvl:${level}">${esc(line.trim())}</span>`;
    if (!line.trim() || !/^\s/.test(line)) level = -1;
    return `<span class="nt-line">${line ? esc(line) : '&#8203;'}</span>`;
  }).join('');
}

/* Hiểu được: 250000 · 250.000 · 300k · 1tr2 · 1,5tr · 1tr250 · 2 tỷ */
function parseMoney(v){
  if (v == null) return 0;
  if (typeof v === 'number') return v;
  let s = String(v).toLowerCase().trim().replace(/[₫đ]|vnd|vnđ/g,'').replace(/\s/g,'');
  if (!s) return 0;
  const m = s.match(/^(\d+(?:[.,]\d+)?)(k|nghin|nghìn|tr|trieu|triệu|m|ty|tỷ|b)(\d*)$/);
  if (m){
    const u = m[2];
    const mult = (u==='k'||u==='nghin'||u==='nghìn') ? 1e3
               : (u==='ty'||u==='tỷ'||u==='b')      ? 1e9 : 1e6;
    const base = parseFloat(m[1].replace(',','.')) || 0;
    const frac = m[3] ? parseFloat('0.' + m[3]) : 0;
    return Math.round((base + frac) * mult);
  }
  const n = parseFloat(s.replace(/[.,]/g,''));
  return isNaN(n) ? 0 : Math.round(n);
}
const money = n => (n||0).toLocaleString('vi-VN') + '₫';
function moneyShort(n){
  n = n || 0; const a = Math.abs(n), s = n < 0 ? '-' : '';
  if (a >= 1e9) return s + (a/1e9).toFixed(a%1e9?1:0).replace('.',',') + ' tỷ';
  if (a >= 1e6) return s + (a/1e6).toFixed(a%1e6?1:0).replace('.',',') + 'tr';
  if (a >= 1e3) return s + Math.round(a/1e3) + 'k';
  return s + a;
}
/* Ngày phải tính theo giờ địa phương. Dùng toISOString() ở đây sẽ lệch một ngày
   với các múi giờ lệch UTC (Việt Nam UTC+7 lệch từ 0h đến 7h sáng). */
function ymd(d){
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}
const today = () => ymd(new Date());
/* Mốc giờ lưu trong bản ghi là giờ quốc tế ("…T23:30:00.000Z"). Cắt thẳng 10
   ký tự đầu thì từ 0h tới 7h sáng ra nhầm hôm trước — phải đổi về giờ máy. */
function localDay(ts){
  const s = String(ts || '');
  if (!/T.*Z$/.test(s)) return s.slice(0,10);
  const d = new Date(s);
  return isNaN(d.getTime()) ? '' : ymd(d);
}
const hhmmOf = d => String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0');
/* Ngày d tháng m năm y. Tháng không có ngày đó (31/2, 29/2 năm thường) thì lấy
   ngày cuối tháng — "2027-02-31" là một chuỗi không ứng với ngày nào cả. */
function isoClamp(y, m, d){
  const last = new Date(y, m, 0).getDate();
  return y + '-' + String(m).padStart(2,'0') + '-' + String(Math.min(d, last)).padStart(2,'0');
}
function fmtDate(iso){ if(!iso) return ''; const p = String(iso).slice(0,10).split('-'); return `${p[2]}/${p[1]}/${p[0]}`; }
function dayDiff(iso){
  if(!iso) return null;
  const a = new Date(String(iso).slice(0,10)+'T00:00:00'), b = new Date(today()+'T00:00:00');
  return Math.round((a-b)/86400000);
}
function addDays(iso, n){
  const d = new Date(String(iso).slice(0,10)+'T00:00:00');
  d.setDate(d.getDate()+n); return ymd(d);
}
function addMonths(iso, n){
  const d = new Date(String(iso).slice(0,10)+'T00:00:00');
  const day = d.getDate();
  d.setMonth(d.getMonth()+n);
  if (d.getDate() < day) d.setDate(0);       // 31/1 + 1 tháng → 28/2
  return ymd(d);
}
/* Ngày của "thứ <wd> lần thứ <ord>" trong tháng (mo tính từ 0 như Date).
   ord = '1'..'4' hoặc 'L' cho lần cuối cùng. */
function nthWeekday(y, mo, wd, ord){
  if (ord === 'L'){
    const d = new Date(y, mo + 1, 0);                      /* ngày cuối tháng */
    d.setDate(d.getDate() - ((d.getDay() - wd + 7) % 7));
    return ymd(d);
  }
  const d = new Date(y, mo, 1);
  d.setDate(1 + ((wd - d.getDay() + 7) % 7) + (Number(ord) - 1) * 7);
  /* tháng nào cũng có đủ bốn lần mỗi thứ, nhưng cứ chặn cho chắc */
  return d.getMonth() === mo ? ymd(d) : null;
}
/* Một bước lặp, không quan tâm quá khứ hay tương lai.
   `dom` là ngày trong tháng mà việc hằng tháng / hằng năm thật sự muốn. Thiếu
   nó thì chỉ biết bước từ ngày đang đứng: 31/1 → 28/2 → 28/3 → 28/4, đi qua
   tháng 2 một lần là việc "cuối tháng" mất luôn ngày 31. */
function stepRepeat(iso, code, dom){
  const ord = monthlyOrd(code);
  if (ord){
    const d = new Date(String(iso).slice(0,10) + 'T00:00:00');
    const nx = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    return nthWeekday(nx.getFullYear(), nx.getMonth(), d.getDay(), ord) || addMonths(iso, 1);
  }
  const unit = code[0], n = +code.slice(1) || 1;
  if (unit === 'd') return addDays(iso, n);
  if (unit === 'w') return addDays(iso, 7*n);
  const nx = addMonths(iso, unit === 'm' ? n : 12*n);
  return dom ? isoClamp(+nx.slice(0,4), +nx.slice(5,7), dom) : nx;
}
/* Ngày trong tháng mà việc này muốn: ghi lại ở `dom` lúc tick, chưa có thì là
   ngày của hạn hiện tại. 0 = loại lặp không cần (theo ngày, tuần, thứ). */
const domOf = t => t && /^[my]\d/.test(t.repeat || '') ? (+t.dom || +String(t.due || '').slice(8,10) || 0) : 0;
/* Chọn "tuần cuối" mà ngày hạn đang ở giữa tháng thì hạn phải nhảy về đúng
   mốc đó ngay lúc lưu. Không nắn thì mốc ĐẦU TIÊN đã sai, và vì mọi mốc sau
   đều đếm từ nó nên cả chuỗi lệch một nhịp mà nhìn vào không thấy vì sao. */
function snapMonthly(iso, code){
  const ord = monthlyOrd(code), day = String(iso || '').slice(0,10);
  if (!ord || day.length < 10) return iso;
  const d = new Date(day + 'T00:00:00'), wd = d.getDay();
  const here = nthWeekday(d.getFullYear(), d.getMonth(), wd, ord);
  if (here && here >= day) return here;
  const nx = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  return nthWeekday(nx.getFullYear(), nx.getMonth(), wd, ord) || iso;
}
/* Nhãn đọc được: "Thứ 7 cuối cùng hằng tháng" chứ không phải "mwL". Thứ suy
   ra từ ngày hạn nên phải có việc mới nói được, không chỉ có mã. */
function repeatText(t){
  const code = t && t.repeat;
  if (!code) return '';
  const ord = monthlyOrd(code);
  if (!ord) return REPEATS[code] || '';
  const day = String(t.due || '').slice(0,10);
  if (day.length < 10) return REPEATS[code];
  const wd = new Date(day + 'T00:00:00').getDay();
  return WDAY_NAME[wd] + ' ' + ORD_NAME[ord] + ' hằng tháng';
}
function nextRepeat(iso, code, dom){
  if (!code) return null;
  let base = iso || today(), guard = 0;
  // luôn nhảy tới mốc trong tương lai (tránh dồn việc khi bỏ lỡ nhiều kỳ)
  do { base = stepRepeat(base, code, dom); } while (dayDiff(base) < 0 && ++guard < 400);
  return base;
}
/* Hạn kế tiếp SAU KHI tick xong — phải nằm sau hôm nay, không được trùng hôm
   nay. Việc hằng ngày trễ một hôm mà tick xong lại hẹn đúng hôm nay thì mai nó
   vẫn trễ một hôm, tick mãi không đuổi kịp và chuỗi 🔥 cứ đứng ở 1. */
function nextAfterDone(iso, code, dom){
  let base = nextRepeat(iso, code, dom), guard = 0;
  while (base && dayDiff(base) <= 0 && ++guard < 4000) base = stepRepeat(base, code, dom);
  return base;
}

/* ---- ngoại lệ một lần ----
   Việc lặp chỉ giữ MỘT giờ và MỘT ngày gốc dùng chung cho mọi kỳ. Hôm nay
   bận nên đẩy việc sang tối, mà sửa thẳng vào đó thì mọi thứ 7 từ giờ tới
   cuối đời đều dời theo — trong khi mình chỉ muốn dời đúng hôm nay.
   Nên mốc dời riêng ghi vào một bảng phụ, khoá là NGÀY GỐC theo lịch lặp:
     exc['2026-08-22'] = {at:'20:00'}                đổi giờ, vẫn ngày đó
     exc['2026-08-22'] = {d:'2026-08-23'}            dời sang ngày khác
     exc['2026-08-22'] = {off:1}                     bỏ hẳn lần đó
   Khoá theo ngày gốc chứ không theo ngày mới, vì có vậy bỏ ngoại lệ đi là
   lần đó tự về đúng chỗ cũ, và nhịp lặp không bao giờ bị xê dịch. */
const excMap = o => (o && o.exc && typeof o.exc === 'object') ? o.exc : {};
const excAt  = (o, day) => excMap(o)[day] || null;
function excSet(o, day, v){
  if (!o || !day) return;
  if (!o.exc || typeof o.exc !== 'object') o.exc = {};
  if (v) o.exc[day] = v; else delete o.exc[day];
}
/* Ngoại lệ quá cũ thì bỏ — một lần đã trôi qua hai tháng chẳng còn ảnh
   hưởng gì, giữ lại chỉ làm phình dữ liệu đồng bộ theo thời gian. */
function excPrune(o){
  const cut = addDays(today(), -70), m = excMap(o);
  let n = 0;
  Object.keys(m).forEach(k => { if (String(k) < cut){ delete o.exc[k]; n++; } });
  return n > 0;                       /* có dọn thì bên gọi stamp() để đẩy lên máy chủ */
}
/* Câu mô tả ngoại lệ để hiện trên thẻ — nói cả giờ gốc, vì thứ dễ quên
   nhất là mình đã dời nó đi đâu so với chỗ cũ. */
function excText(o, day, base){
  const e = excAt(o, day); if (!e) return '';
  if (e.off) return 'bỏ riêng lần này';
  if (e.d && e.d !== day) return 'dời riêng sang ' + fmtDate(e.d) + (e.at ? ' ' + e.at : '');
  return 'dời riêng hôm đó → ' + (e.at || base || '') + (base ? ' (gốc ' + base + ')' : '');
}

/* ---- việc hằng ngày: giờ thật của một ngày ----
   Trả null khi ngày đó không có lần nào (không đúng thứ, hoặc đã bỏ). */
const wdOf = dstr => new Date(String(dstr).slice(0,10) + 'T00:00:00').getDay();
function remTimeOn(r, dstr){
  const day = String(dstr || '').slice(0,10);
  if (day.length < 10) return null;
  if (!(r.days || []).map(Number).includes(wdOf(day))) return null;
  const e = excAt(r, day);
  if (e && (e.off || (e.d && e.d !== day))) return null;
  return (e && e.at) || r.time || null;
}
const remOnDay = (r, dstr) => remTimeOn(r, dstr) !== null;

/* ---- việc lẻ: ngày & giờ thật của kỳ đang tới ----
   Việc không lặp thì dời thẳng vào due/remindAt nên không cần ngoại lệ. */
function taskDay(t){
  const due = String((t && t.due) || '').slice(0,10);
  if (!t || !t.repeat || due.length < 10) return due;
  const e = excAt(t, due);
  return (e && !e.off && e.d) ? e.d : due;
}
function taskAt(t){
  const due = String((t && t.due) || '').slice(0,10);
  const e = t && t.repeat ? excAt(t, due) : null;
  return (e && !e.off && e.at) || (t && t.remindAt) || '';
}
const taskSkipped = t => { const e = t && t.repeat ? excAt(t, String(t.due || '').slice(0,10)) : null;
                           return !!(e && e.off); };
/* các lần việc này rơi vào khoảng [from, to] — dùng cho lịch tháng */
function taskDatesIn(t, from, to){
  const out = [];
  if (!t.due || t.deleted) return out;
  /* Kỳ đang tới có thể đã được dời riêng — lịch tháng phải vẽ nó ở ngày
     mới, còn ngày gốc thì để trống. Các kỳ sau vẫn theo nhịp cũ. */
  const eff = taskDay(t), skip = taskSkipped(t);
  if (!t.repeat || t.done){
    if (t.due >= from && t.due <= to) out.push(t.due);
    return out;
  }
  const dom = domOf(t);
  let d = t.due, guard = 0;
  while (d < from && guard++ < 3000) d = stepRepeat(d, t.repeat, dom);
  guard = 0;
  while (d <= to && guard++ < 200){ out.push(d); d = stepRepeat(d, t.repeat, dom); }
  if (t.due >= from && t.due <= to && !out.includes(t.due)) out.unshift(t.due);
  if (skip || eff !== t.due){
    const i = out.indexOf(t.due);
    if (i >= 0) out.splice(i, 1);
    if (!skip && eff >= from && eff <= to && !out.includes(eff)) out.push(eff);
    out.sort();
  }
  return out;
}
/* các lần một dịp rơi vào khoảng [from, to] */
function occasionDatesIn(o, from, to){
  const out = [];
  for (let y = +from.slice(0,4) - 1; y <= +to.slice(0,4) + 1; y++){
    const iso = o.cal === 'lunar' ? lunarIso(o.day, o.month, y) : isoClamp(y, +o.month, +o.day);
    if (!iso) continue;
    if (iso >= from && iso <= to && !out.includes(iso)) out.push(iso);
  }
  return out;
}
/* sinh nhật rơi vào khoảng [from, to] */
function birthdayDatesIn(p, from, to){
  if (!p.birthday || String(p.birthday).length < 10) return [];
  const md = String(p.birthday).slice(5);
  const out = [];
  for (let y = +from.slice(0,4); y <= +to.slice(0,4); y++){
    const iso = isoClamp(y, +md.slice(0,2), +md.slice(3,5));
    if (iso >= from && iso <= to) out.push(iso);
  }
  return out;
}
function agoText(iso){
  const d = dayDiff(iso); if(d===null) return '';
  const n = -d;
  if (n <= 0) return 'hôm nay';
  if (n === 1) return 'hôm qua';
  if (n < 30) return n + ' ngày trước';
  if (n < 365) return Math.round(n/30) + ' tháng trước';
  return (n/365).toFixed(1).replace('.',',') + ' năm trước';
}
function dueText(iso){
  const d = dayDiff(iso); if(d===null) return '';
  if (d === 0) return 'hôm nay';
  if (d === 1) return 'ngày mai';
  if (d < 0)  return 'trễ ' + (-d) + ' ngày';
  if (d < 30) return 'còn ' + d + ' ngày';
  return fmtDate(iso);
}
function nextBirthday(iso){
  if(!iso) return null;
  const p = String(iso).slice(0,10).split('-'); if (p.length < 3) return null;
  const m = +p[1], d = +p[2], y = +today().slice(0,4); if (!m || !d) return null;
  const next = isoClamp(y, m, d);
  return dayDiff(next < today() ? isoClamp(y + 1, m, d) : next);
}
function initials(name){
  /* Bỏ ngoặc và dấu câu trước đã: "Cô Tư (dì ruột)" phải ra CT chứ không phải "(R" */
  const w = String(name || '?').replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean);
  if (!w.length) return '?';
  return (w.length > 1 ? w[w.length-2][0] + w[w.length-1][0] : w[0].slice(0,2)).toUpperCase();
}
function toast(msg, ms){
  /* cùng một chỗ trên màn hình: cái mới thay cái cũ, không đè lên nhau */
  document.querySelectorAll('.toast').forEach(x => x.remove());
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), ms || 2100);
}

/* Dấu bản của app. Không có bước dựng nên phải tự tay đổi số này mỗi lần
   sửa code — Cài đặt → Phiên bản đối chiếu số này với số trong file trên
   máy chủ, để biết web đã kéo bản mới về chưa hay chỉ là máy mình còn giữ
   bản cũ. Dạng: ngày.lần-trong-ngày — so bằng buildNewer() trong app.js,
   phần ngày so bằng chữ còn phần lần-trong-ngày so bằng số. */
const APP_BUILD = '2026-12-23.1';

/* Giờ trong header Last-Modified của máy chủ → "14:32 21/08/2026" */
function httpTime(v){
  const d = new Date(String(v || ''));
  if (isNaN(d.getTime())) return '';
  return String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0')
       + ' ' + fmtDate(ymd(d));
}

/* ---------------- kho dữ liệu ---------------- */
const KEY = 'lifehub.v2';
const OLD  = 'lifehub.v1';
const COLLECTIONS = ['people','gifts','tasks','ideas','cards','staff','areas','occasions','inbox','reminders','feeds','journey','insights','weights','wgoal','ideagroups','pledges'];

function blank(){
  return {
    people:[], gifts:[], tasks:[], ideas:[], cards:[], staff:[], areas:[], occasions:[], inbox:[],
    reminders:[], feeds:[], journey:[], insights:[], weights:[], wgoal:[], ideagroups:[], pledges:[],
    settings:{
      theme:'dark',
      notifyHour:8,
      notifyOn:false,
      supabaseUrl:'', supabaseKey:'', workspace:'',
      role:'owner',          // 'owner' | 'staff'
      staffName:''
    },
    meta:{ notified:{}, lastPull:null, lastPush:null, srvPull:'', srvPush:'', srvSeq:null, srvHealed:false }
  };
}
let db = blank();

/* mọi bản ghi đều có id + updatedAt + deleted để đồng bộ theo từng dòng.
   Giờ đóng luôn MỚI HƠN bản đang cầm trong tay. Hai máy lệch đồng hồ thì máy
   chạy chậm sửa lại thứ máy chạy nhanh vừa sửa sẽ ra giờ "cũ hơn": máy chủ bỏ
   qua, chữ vừa gõ chỉ còn trên đúng máy đó mà không báo gì. Cộng một số lẻ
   ngẫu nhiên chứ không cộng đúng 1, để hai máy cùng sửa từ một bản không ra
   trùng giờ mà khác chữ. */
function stamp(o){
  const t = Date.now(), cu = Date.parse(o.updatedAt || '');
  o.updatedAt = new Date(cu >= t ? cu + 1 + Math.floor(Math.random() * 999) : t).toISOString();
  if(!o.id) o.id = uid(); if(o.deleted===undefined) o.deleted = false; return o;
}
function alive(arr){ return (arr||[]).filter(x => !x.deleted); }

function load(){
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEY)); } catch(e){}
  if (raw) { db = merge(blank(), raw); }
  else {
    let v1 = null;
    try { v1 = JSON.parse(localStorage.getItem(OLD)); } catch(e){}
    db = v1 ? migrateV1(v1) : blank();
  }
  ensure();
  return db;
}
function merge(base, raw){
  const out = Object.assign({}, base, raw);
  out.settings = Object.assign({}, base.settings, raw.settings || {});
  out.meta     = Object.assign({}, base.meta,     raw.meta     || {});
  COLLECTIONS.forEach(k => { if (!Array.isArray(out[k])) out[k] = []; });
  return out;
}
function migrateV1(v1){
  const d = blank();
  d.settings.theme = v1.theme || 'dark';
  (v1.people||[]).forEach(p => d.people.push(stamp(Object.assign({logs:[], areaId:''}, p))));
  (v1.gifts ||[]).forEach(g => d.gifts.push(stamp(Object.assign({}, g))));
  (v1.tasks ||[]).forEach(t => d.tasks.push(stamp(Object.assign({repeat:'', streak:0, bestStreak:0, areaId:''}, t))));
  (v1.ideas ||[]).forEach(i => d.ideas.push(stamp(Object.assign({areaId:''}, i))));
  (v1.staff ||[]).forEach(s => d.staff.push(stamp(Object.assign({}, s))));
  (v1.cards ||[]).forEach(c => d.cards.push(stamp(Object.assign({}, c, {col: COL_MAP[c.col] || 'assigned', areaId:''}))));
  return d;
}
/* vá dữ liệu cũ / thiếu trường */
function ensure(){
  COLLECTIONS.forEach(k => db[k].forEach(o => {
    if (!o.id) o.id = uid();
    if (o.deleted === undefined) o.deleted = false;
    if (!o.updatedAt) o.updatedAt = now();
  }));
  /* Nhóm phải luôn là một trong S/A/B/C. Dữ liệu nhập từ file cũ hoặc
     đồng bộ về mà thiếu trường này sẽ làm sập cả app ở TIERS[p.tier]. */
  db.people.forEach(p => { if(!Array.isArray(p.logs)) p.logs = []; if(p.areaId===undefined) p.areaId='';
                           if(!TIERS[p.tier]) p.tier = 'B'; if(typeof p.name !== 'string') p.name = String(p.name || 'Không tên'); });
  db.tasks .forEach(t => { if(t.repeat===undefined) t.repeat=''; if(t.streak===undefined) t.streak=0;
                           if(t.bestStreak===undefined) t.bestStreak=0; if(t.areaId===undefined) t.areaId='';
                           /* giờ máy chủ đẩy tin nhắc riêng cho việc này; rỗng = không đẩy */
                           if(t.remindAt===undefined) t.remindAt='';
                           /* mốc đã bấm dời nhắc, "YYYY-MM-DD HH:MM" giờ VN; rỗng = không dời */
                           if(t.snoozeUntil===undefined) t.snoozeUntil='';
                           /* nhắc thêm một tin trước hạn bao nhiêu ngày; 0 = không báo trước */
                           if(t.remindBefore===undefined) t.remindBefore=0;
                           /* ước tính làm mất bao lâu, phút; 0 = chưa ước tính, trục
                              thời gian tạm tính 30 phút và ghi rõ là con số đoán */
                           if(t.mins===undefined) t.mins=0;
                           if(t.doneTime===undefined) t.doneTime='';
                           /* hạn của kỳ trước, để bỏ tick việc lặp lại thì trả hạn về chỗ cũ */
                           if(t.prevDue===undefined) t.prevDue='';
                           /* đã bấm "dời sang mai" bao nhiêu lần, và lần gần nhất là ngày nào */
                           if(t.pushes===undefined) t.pushes=0;
                           if(t.pushedAt===undefined) t.pushedAt='';
                           if(t.prevPushes===undefined) t.prevPushes=0;
                           /* mốc dời riêng từng lần, khoá là ngày gốc — xem khối
                              "ngoại lệ một lần" ở đầu tệp */
                           if(!t.exc || typeof t.exc!=='object') t.exc={};
                           else if (excPrune(t)) stamp(t); });
  /* Ý tưởng chỉ còn tên, nội dung và mục lớn. Trạng thái, hẹn xem lại và
     hướng triển khai của bản cũ để nguyên trong dữ liệu — không sửa ở đây,
     vì sửa mà không đóng dấu thì lần kéo về sau ghi đè lại, còn đóng dấu thì
     máy đang cũ có thể đè mất một lần kéo thả vừa làm ở máy kia. Phần hướng
     triển khai được gộp vào nội dung lúc hiện ra, và gộp hẳn khi sửa. */
  db.ideas .forEach(i => { if(i.areaId===undefined) i.areaId='';
                           if(typeof i.gid!=='string') i.gid='';
                           if(i.ord!==undefined && !Number.isFinite(i.ord)) delete i.ord; });
  db.ideagroups.forEach(g => { g.name = String(g.name || '').trim() || 'Mục không tên';
                               if(!Number.isFinite(g.ord)) g.ord = 0; });
  db.inbox.forEach(n => { if(n.processed===undefined) n.processed = false; if(!n.text) n.text = ''; });
  db.staff.forEach(s2 => { if(!Array.isArray(s2.areaIds)) s2.areaIds = [];
                           if(s2.phone===undefined) s2.phone = ''; if(s2.startDate===undefined) s2.startDate = '';
                           if(s2.birthday===undefined) s2.birthday = '';
                           if(s2.note===undefined) s2.note = ''; });
  db.reminders.forEach(r => { if(!Array.isArray(r.days)) r.days = [];
                              r.days = r.days.map(Number).filter(d => d >= 0 && d <= 6);
                              if(!r.time) r.time = '08:00'; if(r.topic===undefined) r.topic = '';
                              if(r.enabled===undefined) r.enabled = true;
                              if(r.note===undefined) r.note = ''; if(r.lastSent===undefined) r.lastSent = '';
                              /* việc này ngốn bao nhiêu phút — để xếp lên dòng thời gian
                                 và bắt trùng giờ. Bản cũ chưa có, cho tạm 15 phút. */
                              if(r.mins===undefined) r.mins = 15;
                              if(r.areaId===undefined) r.areaId = '';
                              /* Giao nhịp lặp này cho ai; rỗng = của mình. Việc lặp của
                                 nhân viên (mở cửa, lau sàn, chốt ca) dùng đúng bộ máy này —
                                 nó đã có thứ trong tuần, giờ, thời lượng, nhật ký hoàn
                                 thành và bảng ngoại lệ. Dựng một mô hình lặp thứ hai cho
                                 nhân viên là dựng chỗ để hai bên lệch nhau. */
                              if(r.staffId===undefined) r.staffId = '';
                              /* lần tick gần nhất, "YYYY-MM-DD HH:MM" — chỉ để hiện "xong 09:09".
                                 Để riêng khỏi doneLog vì doneLog là nguồn tính chuỗi 🔥, đổi
                                 định dạng của nó là đụng cả luật chuỗi lẫn bên PHP. */
                              if(r.doneTime===undefined) r.doneTime = '';
                              /* những ngày đã tick xong — nguồn duy nhất để tính chuỗi 🔥 */
                              if(!Array.isArray(r.doneLog)) r.doneLog = [];
                              if(!r.exc || typeof r.exc!=='object') r.exc={};
                              else if (excPrune(r)) stamp(r); });
  db.occasions.forEach(o => { if(!Array.isArray(o.personIds)) o.personIds = [];
                              if(o.remind===undefined) o.remind = 7; if(!o.cal) o.cal = 'solar';
                              /* Lần tới rơi vào ngày dương nào — tính sẵn ở đây để máy chủ
                                 gửi nhắc qua Telegram mà không phải cài lịch âm bên PHP. */
                              const n = occasionNext(o);
                              if (n && o.nextIso !== n.iso){ o.nextIso = n.iso; stamp(o); } });
  db.cards .forEach(c => { if(c.doneAt===undefined) c.doneAt = ''; if(c.extra===undefined) c.extra=false; if(c.extraPay===undefined) c.extraPay=0;
                           if(c.extraPaidDate===undefined) c.extraPaidDate='';
                           if(c.areaId===undefined) c.areaId=''; if(COL_MAP[c.col]) c.col = COL_MAP[c.col];
                           if(!COLS.some(x=>x.id===c.col)) c.col='assigned';
                           if(!Array.isArray(c.checklist)) c.checklist=[];
                           if(c.remindAt===undefined) c.remindAt='';
                           if(c.snoozeUntil===undefined) c.snoozeUntil='';
                           if(c.remindBefore===undefined) c.remindBefore=0;
                           /* Việc này ngốn bao lâu — không có thì thẻ không lên trục được.
                              0 = chưa ước tính, trục tạm tính 30 phút và ghi rõ là số đoán,
                              đúng như việc lẻ của mình. */
                           if(c.mins===undefined) c.mins=0;
                           /* Nối thẳng vào hồ sơ nhân viên bằng id. Trước đây chỉ có mỗi
                              cái TÊN, và mọi thứ khớp bằng so sánh chuỗi y hệt nhau: đổi
                              "Hà" thành "Thu Hà" một cái là thẻ cũ mồ côi hàng loạt — %
                              đúng hạn về 0, bảng mọc thêm một tab ma, tiền công còn nợ
                              biến mất khỏi trang người đó, mà không có gì báo lỗi cả.
                              Tên vẫn giữ, làm chỗ dựa cho người không nằm trong danh sách
                              nhân sự. Dò một lần lúc nạp, thẻ cũ tự nối. */
                           if(c.staffId===undefined){
                             const m = c.assignee ? staffByName(c.assignee) : null;
                             c.staffId = m ? m.id : '';
                             if (m) stamp(c);
                           }
                           /* Giao đi rồi thì vẫn nhớ nó sinh ra từ việc nào của mình, và
                              nhớ đủ để lấy lại được — nhịp lặp, giờ nhắc, ước tính. */
                           if(c.fromTask===undefined) c.fromTask='';
                           if(c.handedAt===undefined) c.handedAt='';
                           if(!c.back || typeof c.back!=='object') c.back={};
                           /* Ngày MÌNH duyệt là xong thật. Rỗng khi thẻ đang ở cột Hoàn
                              thành mà mình chưa xác nhận — tức là nhân viên báo xong, tới
                              lượt mình kiểm. Thẻ từ bản cũ chưa có trường này thì coi như
                              đã duyệt: không thì mở app lên thấy cả đống việc từ năm ngoái
                              đòi mình duyệt lại. Sau lần đó trường luôn tồn tại, nên
                              không bao giờ tự điền thêm lần nữa. */
                           if(c.okAt===undefined) c.okAt = c.col==='done' ? (c.doneAt || today()) : '';
                         });
  /* Lịch nhập từ app khác. Dữ liệu do bên ngoài đưa vào nên không tin gì cả:
     thiếu giờ hay thiếu ngày thì bỏ hẳn, chứ để lọt vào thì trục vẽ ra NaN. */
  db.feeds.forEach(f => { if(typeof f.src!=='string') f.src='';
                          if(typeof f.srcName!=='string') f.srcName = f.src || 'Lịch ngoài';
                          if(typeof f.title!=='string') f.title='';
                          if(typeof f.time!=='string') f.time='';
                          if(!Array.isArray(f.days)) f.days=[];
                          if(typeof f.date!=='string') f.date='';
                          if(typeof f.color!=='string') f.color='';
                          if(typeof f.importedAt!=='string') f.importedAt='';
                          f.mins = cleanMins(f.mins, 15);
                          if (!f.title || hhmm2min(f.time) === null || (!f.date && !f.days.length)) f.deleted = true; });
  /* Hành trình phát triển. Hai loại ghi: lỗi lầm và bài học. Loại lạ thì
     đưa về "bài học" — mất một cái nhãn còn hơn mất cả bản ghi. */
  db.journey.forEach(o => { if (!JOURNEY_KIND[o.kind]) o.kind = 'hoc';
    /* Gốc vấn đề: NHIỀU nhãn, vì một chuyện hỏng thường có mấy yếu tố cùng
       góp vào — cầu toàn cộng nóng vội cộng không hiểu người kia. Bắt chọn
       đúng một gốc thì phải chọn cái "chính", mà chọn xong là mất luôn mấy
       cái kia khỏi thống kê.
       Bản trước chỉ có một ô chữ; ai đã gõ mấy gốc ngăn bằng dấu phẩy vào đó
       thì tách ra đúng như vậy, không mất gì. */
    if (!Array.isArray(o.causes)) o.causes = [];
    if (typeof o.cause === 'string' && o.cause.trim())
      o.causes = o.causes.concat(splitCauses(o.cause));
    delete o.cause;
    o.causes = [...new Set(o.causes.map(cleanCause).filter(Boolean))].slice(0, 8);
    /* người trong danh bạ chịu ảnh hưởng — ô "who" vẫn giữ cho ai không có trong danh bạ */
    if (!Array.isArray(o.whoIds)) o.whoIds = [];
    o.whoIds = o.whoIds.filter(id => typeof id === 'string');
                            if (typeof o.date !== 'string' || o.date.length < 10) o.date = today();
                            ['title','story','who','root','fix','lesson','areaId']
                              .forEach(k => { if (typeof o[k] !== 'string') o[k] = ''; }); });
  /* Sổ bài học. Dữ liệu đồng bộ từ máy khác về thì không tin gì cả: mức
     quan trọng ngoài 1–3 là mục rơi khỏi mọi nhóm, và một mục mất chữ thì
     chẳng còn gì để đọc lại. Câu cũ chưa có mức thì cho vào Module 2 — ở
     giữa, để tự mình xếp lại, chứ không tự đẩy lên hàng quan trọng nhất. */
  db.insights.forEach(o => {
    ['text','why','areaId','jId','offWhy','createdAt'].forEach(k => { if (typeof o[k] !== 'string') o[k] = ''; });
    o.lv = INSIGHT_LV[o.lv] ? +o.lv : 2;
    /* vị trí tự xếp trong module; không có = chưa từng xếp, nằm cuối theo ngày ghi */
    if (typeof o.ord !== 'number' || !isFinite(o.ord)) delete o.ord;
    o.off = !!o.off;
    /* bản đầu có hẹn ngày và "hiện lúc giao việc", đã bỏ — dọn khỏi bản ghi */
    ['when','from','to','days','giao'].forEach(k => delete o[k]);
    if (!o.text.trim()) o.deleted = true;
  });
  /* Sổ cam kết. Mất chữ cam kết thì không còn gì để giữ — coi như xoá.
     Cam kết cũ chưa có cờ "không ngoại lệ" thì mặc định là có: cả sổ này
     sinh ra là để không xét lý do. Từng lần tái phạm phải có ngày, không
     thì không biết đếm lại từ đâu. */
  db.pledges.forEach(o => {
    ['text','story','consequence','areaId','createdAt'].forEach(k => { if (typeof o[k] !== 'string') o[k] = ''; });
    if (!PLEDGE_WHO[o.who]) o.who = 'vo';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(o.date || ''))) o.date = o.createdAt || today();
    o.before = Math.max(0, Math.round(+o.before || 0));
    o.strict = o.strict !== false;
    /* đã cất xuống cuối sổ thì thôi đếm, dừng ở ngày cất */
    o.off = !!o.off;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(o.offAt || ''))) o.offAt = o.off ? today() : '';
    /* Vá ngay trên từng lần tái phạm chứ không dựng cái mới: hàm này chạy sau
       mỗi lượt đồng bộ, thay object đi thì form đang mở ghi vào cái đã bỏ. */
    o.slips = (Array.isArray(o.slips) ? o.slips : [])
      .filter(x => x && /^\d{4}-\d{2}-\d{2}$/.test(String(x.date || '')));
    o.slips.forEach(x => {
      x.id = String(x.id || uid());
      if (typeof x.note !== 'string') x.note = '';
      if (x.by !== undefined && !PLEDGE_WHO[x.by]) delete x.by;
    });
    if (!o.text.trim()) o.deleted = true;
  });
  /* Cân nặng. Một ngày một bản ghi, id suy ra từ chính ngày đó — cân trên
     điện thoại lúc mất sóng rồi cân lại trên máy tính cùng ngày thì vẫn là
     MỘT bản ghi, lần sửa sau thắng, chứ không thành hai điểm cùng một ngày
     trên biểu đồ. Số ngoài 20–300 kg là gõ nhầm, bỏ. */
  db.weights.forEach(w => {
    if (typeof w.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(w.date)) { w.deleted = true; return; }
    w.kg = Math.round((+w.kg || 0) * 10) / 10;
    if (!(w.kg >= 20 && w.kg <= 300)) w.deleted = true;
    if (typeof w.note !== 'string') w.note = '';      /* "hôm qua đi ăn cùng vợ" */
  });
  db.wgoal.forEach(g => {
    if (g.id === 'motto'){ g.text = typeof g.text === 'string' ? g.text.slice(0, 400) : ''; return; }
    g.target = Math.round((+g.target || 0) * 10) / 10;
    g.startKg = Math.round((+g.startKg || 0) * 10) / 10;
    if (typeof g.startDate !== 'string') g.startDate = '';
  });
  if (!db.settings.workspace) db.settings.workspace = '';
  /* cửa sổ làm việc — mốc để tính khoảng trống trong ngày */
  if (!db.settings.workFrom) db.settings.workFrom = WORK_FROM_DEF;
  if (!db.settings.workTo)   db.settings.workTo   = WORK_TO_DEF;
  /* Cửa sổ riêng từng thứ. Bản trước chỉ có một cặp giờ dùng chung, nên
     điền sẵn cả bảy thứ bằng cặp đó — không ai bị đổi giờ sau khi cập nhật. */
  if (!db.settings.workWeek || typeof db.settings.workWeek !== 'object'){
    db.settings.workWeek = {};
    WDAYS.forEach(([wd]) => { db.settings.workWeek[wd] = db.settings.workFrom + '-' + db.settings.workTo; });
  }
}
/* Safari ở chế độ riêng tư, hoặc kho đầy, sẽ ném lỗi ở đây. Không bắt thì
   thao tác đang làm dở sẽ đứng im mà không báo gì. */
let _saveWarned = false;
function persist(){
  try { localStorage.setItem(KEY, JSON.stringify(db)); return true; }
  catch(e){
    if (!_saveWarned){
      _saveWarned = true;
      toast('Không lưu được xuống máy — hãy xuất sao lưu ngay và kiểm tra dung lượng trình duyệt');
    }
    return false;
  }
}
function save(){
  persist();
  if (window.Sync) Sync.markDirty();
}

/* ---------------- truy vấn ---------------- */
function people(){ return alive(db.people); }
function tasks(){  return alive(db.tasks);  }
function ideas(){  return alive(db.ideas);  }

/* ---- ý tưởng: các mục lớn ----
   Mục do mình đặt trước (Đầu tư, Kinh doanh…), ý tưởng ghi xong thì kéo vào.
   Ý tưởng trỏ tới mục đã xoá thì coi như chưa xếp — không để nó biến mất. */
function ideaGroups(){
  return alive(db.ideagroups).slice().sort((a, b) =>
    (a.ord - b.ord) || String(a.id).localeCompare(String(b.id)));
}
const ideaGroupOf = i => { const g = i.gid && db.ideagroups.find(x => x.id === i.gid && !x.deleted); return g || null; };
/* bản cũ có ô "hướng triển khai" riêng — giờ gộp chung vào nội dung */
const ideaText = i => [i.detail, i.plan].map(s => String(s || '').trim()).filter(Boolean).join('\n\n');
const ideaOrd = i => typeof i.ord === 'number' ? i.ord : 0;
/* chưa từng kéo thì cái mới nằm trên */
const ideaCmp = (a, b) => (ideaOrd(a) - ideaOrd(b))
  || String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
  || String(b.id).localeCompare(String(a.id));
/* Hoàn thành: một ô riêng ở cuối, thu gọn sẵn. Ý tưởng vào đó vẫn nhớ mục
   cũ của nó (gid giữ nguyên), kéo ra lại là về đúng chỗ mình thả.
   Bản cũ có trạng thái "Đã xong" — những cái đó tự vào ô này luôn. */
const IDEA_DONE = '__done';
const ideaDone = i => i.done !== undefined ? !!i.done : i.status === 'done';
/* Ý tưởng có sao được ghim lên đầu mục của nó; trong nhóm có sao và nhóm
   không sao thì vẫn giữ thứ tự mình tự kéo. Kéo một ý tưởng không sao lên
   trên ý tưởng có sao thì nó vẫn nằm ngay dưới nhóm có sao. */
function ideasIn(gid){
  return ideas().filter(i => !ideaDone(i) && ((ideaGroupOf(i) || {}).id || '') === gid)
    .sort((a, b) => ((b.star ? 1 : 0) - (a.star ? 1 : 0)) || ideaCmp(a, b));
}
function ideasDone(){
  return ideas().filter(ideaDone).sort((a, b) =>
    String(b.doneAt || b.updatedAt || '').localeCompare(String(a.doneAt || a.updatedAt || '')));
}
function cards(){  return alive(db.cards);  }
function gifts(){  return alive(db.gifts);  }
function staff(){  return alive(db.staff);  }
function areas(){  return alive(db.areas);  }
function occasions(){ return alive(db.occasions); }
/* ============================================================
   VIỆC NGOÀI LUỒNG — việc giao thêm ngoài nhiệm vụ thường ngày,
   cần chi trả hoặc thưởng riêng cho người làm.
   ============================================================ */
function extraCards(){ return cards().filter(c => c.extra); }
function staffByName(name){ return staff().find(s2 => s2.name === name) || null; }
/* ---- thẻ việc ↔ hồ sơ nhân viên ----
   Một hàm duy nhất trả lời "thẻ này của ai". Ưu tiên id, tên chỉ là chỗ dựa
   cho người không có hồ sơ (thợ thời vụ, người ngoài). Nhờ vậy đổi tên trong
   hồ sơ là mọi thẻ cũ đổi theo — bảng, thống kê, tiền công đều đi cùng một
   đường nên không có chỗ nào tụt lại. */
function staffOfCard(c){
  if (!c) return null;
  return (c.staffId ? staff().find(s2 => s2.id === c.staffId) : null)
         || (c.assignee ? staffByName(c.assignee) : null) || null;
}
const cardWho = c => { const s2 = staffOfCard(c); return s2 ? s2.name : (c && c.assignee) || ''; };
const cardsOf = s2 => cards().filter(c => staffOfCard(c) === s2
                                       || (!c.staffId && c.assignee === s2.name));
/* Mọi cái tên đang xuất hiện trên bảng: nhân viên có hồ sơ, cộng những tên
   trần còn sót lại trên thẻ cũ. */
function assigneeNames(){
  const out = staff().map(s2 => s2.name);
  cards().forEach(c => { const n = cardWho(c); if (n && !out.includes(n)) out.push(n); });
  return out;
}

/* toàn bộ số liệu của một nhân viên, dùng cho trang hồ sơ.
   Nhận hồ sơ chứ không nhận tên: tên đổi thì số liệu phải đi theo. */
function staffStats(s2){
  const rec = typeof s2 === 'string' ? staffByName(s2) : s2;
  const name = typeof s2 === 'string' ? s2 : (s2 && s2.name) || '';
  const mine = rec ? cardsOf(rec) : cards().filter(c => cardWho(c) === name);
  const done = mine.filter(c => c.col === 'done');
  const late = mine.filter(c => c.col !== 'done' && c.due && dayDiff(c.due) < 0);
  /* Chỉ chấm đúng hạn trên những thẻ có đủ cả mốc hoàn thành lẫn hạn chót.
     Không suy từ updatedAt vì trường đó đổi mỗi lần sửa thẻ. */
  const judged = done.filter(c => c.doneAt && c.due);
  const onTime = judged.filter(c => c.doneAt <= c.due);
  const ex = mine.filter(c => c.extra);
  const t  = extraTotals(ex);
  return {
    cards:mine, done, late, ex,
    total:mine.length,
    doneN:done.length,
    lateN:late.length,
    activeN:mine.filter(c => c.col === 'doing' || c.col === 'assigned').length,
    pct: mine.length ? Math.round(done.length / mine.length * 100) : 0,
    onTimePct: judged.length ? Math.round(onTime.length / judged.length * 100) : null,
    judgedN: judged.length,
    owed:t.owed, paid:t.paid, exCount:t.count
  };
}
function extraTotals(list){
  const src = list || extraCards();
  let owed = 0, paid = 0;
  src.forEach(c => { if (c.extraPaidDate) paid += c.extraPay || 0; else owed += c.extraPay || 0; });
  return {owed, paid, count:src.length, unpaid:src.filter(c => !c.extraPaidDate).length};
}
/* gom theo người làm, để biết còn nợ công ai bao nhiêu */
function extraByStaff(){
  const map = {};
  extraCards().forEach(c => {
    const who = cardWho(c) || '— chưa giao —';
    (map[who] = map[who] || []).push(c);
  });
  return Object.keys(map).map(who => Object.assign({who, items:map[who]}, extraTotals(map[who])))
               .sort((a,b) => b.owed - a.owed);
}

function inbox(){ return alive(db.inbox).sort((a,b) => (b.createdAt||'').localeCompare(a.createdAt||'')); }
function inboxOpen(){ return inbox().filter(n => !n.processed); }
function areaOf(id){ return areas().find(a => a.id === id) || null; }

/* lọc theo mảng việc đang chọn */
function byArea(arr, areaId){ return areaId === 'all' ? arr : arr.filter(x => x.areaId === areaId); }

function giftsOf(pid){ return gifts().filter(g => g.personId === pid); }
function balance(pid){
  let inV = 0, outV = 0, open = 0;
  for (const g of giftsOf(pid)){
    if (g.dir === 'in'){
      inV += g.value || 0;
      if (g.repay) outV += g.repay.value || 0; else open++;
    } else outV += g.value || 0;
  }
  return { in:inV, out:outV, diff:inV - outV, open };
}
/* điểm "chăm sóc" 0-100: càng lâu không liên lạc so với chu kỳ của nhóm thì càng thấp */
function careScore(p){
  const ping = TIERS[p.tier].ping;
  if (!p.lastContact) return 0;
  const gap = Math.max(0, -dayDiff(p.lastContact));
  return Math.max(0, Math.min(100, Math.round(100 - (gap / ping) * 100)));
}
function careColor(s){ return s >= 60 ? 'var(--ok)' : s >= 30 ? 'var(--warn)' : 'var(--bad)'; }

/* việc cần chú ý hôm nay, dùng cho badge + thông báo */
function dueTasks(){ return tasks().filter(t => !t.done && t.due && !taskSkipped(t)
                                                && dayDiff(taskDay(t)) <= 0); }

/* ---- việc đang bị né ----
   Dời một hai lần là bận. Dời tới lần thứ ba thì không phải bận nữa — nó là
   việc mình không muốn làm, và mỗi ngày nó lại chiếm một dòng trong danh
   sách để mình lướt qua. Gom riêng ra và bắt chọn một trong ba đường:
   chia nhỏ, giao cho ai, hay bỏ hẳn. Cảnh báo suông thì dời tiếp thôi. */
const PUSH_LIMIT = 3;
function duckedTasks(areaId){
  return byArea(tasks(), areaId === undefined ? 'all' : areaId)
    .filter(t => !t.done && (t.pushes || 0) >= PUSH_LIMIT)
    .sort((a, b) => (b.pushes || 0) - (a.pushes || 0)
                 || String(a.due || '').localeCompare(String(b.due || '')));
}
/* ---- việc tồn đọng ----
   Mục "Quá hạn" gom cả việc trễ một hôm lẫn việc trễ ba tuần vào chung một
   chỗ, nên nhìn vào không biết cái nào đang thật sự mắc. Tách riêng: trễ từ
   ba ngày, hoặc đã bấm dời từ ba lần. Trễ một hôm là bận; trễ một tuần, hay
   dời ba lần, là việc đang kẹt ở đâu đó và cần một QUYẾT ĐỊNH — chứ không
   phải thêm một lần cố nữa. */
const STUCK_DAYS = 3;
const stuckLate = t => { const d = taskSortDay(t); return d ? Math.max(0, -dayDiff(d)) : 0; };
/* Ngày dùng để xếp nhóm và để nói "trễ mấy ngày". Kỳ này đã bỏ qua thì tính
   theo kỳ kế tiếp: bỏ rồi mà vẫn nằm ở "Quá hạn" thì con số quá hạn nói sai,
   và mình sẽ đi tìm một việc mà chính mình đã quyết định là thôi. */
function taskSortDay(t){
  const d = taskDay(t);
  if (!t || !taskSkipped(t)) return d;
  return t.repeat ? (nextRepeat(String(t.due || '').slice(0,10), t.repeat, domOf(t)) || d) : d;
}
/* Nặng tới đâu: mỗi lần bấm dời tính bằng ba ngày trễ. Dời là hành động có
   ý thức — mình nhìn thấy việc đó rồi cố ý đẩy đi; còn trễ thì có khi chỉ
   là quên. Hai thứ không nặng như nhau. */
const stuckScore = t => stuckLate(t) + (t.pushes || 0) * 3;
/* Luật "tồn đọng" viết một chỗ: mục Tồn đọng và dấu ⚑ trên từng hàng phải
   nói cùng một chuyện, không thì nhìn thấy cờ mà mở mục ra không có nó. */
const isStuck = t => !!t && !t.done && !taskSkipped(t)
                  && ((t.pushes || 0) >= PUSH_LIMIT || stuckLate(t) >= STUCK_DAYS);
function stuckTasks(areaId){
  return byArea(tasks(), areaId === undefined ? 'all' : areaId)
    .filter(isStuck)
    .sort((a, b) => stuckScore(b) - stuckScore(a) || String(a.title).localeCompare(String(b.title)));
}

/* ---- ba dấu của một đầu việc ----
   Hình dạng nói ĐÓ LÀ CHUYỆN GÌ, màu nói NẶNG TỚI ĐÂU:

     ▲ đỏ   gấp      — mình đặt ưu tiên cao. Tính chất của VIỆC.
     ‼ vàng trễ      — hạn đã qua, tính bằng ngày. Tính chất của LÚC NÀY.
     ⚑ đỏ   tồn đọng — trễ từ 3 ngày, hoặc đã bấm dời từ 3 lần.

   Ba dấu độc lập nhau và hiện cùng lúc được. Có thể nói ⚑ đã hàm ý trễ rồi,
   bỏ bớt ‼ cho gọn — nhưng "tồn đọng" còn có đường vào thứ hai là dời nhiều
   lần, nên một việc mới trễ một hôm mà đã dời bốn lần vẫn cắm cờ. Giấu ‼ đi
   thì hai hàng cùng mang ⚑ trông giống hệt nhau trong khi một cái trễ nửa
   tháng còn cái kia thì không. Hiện đủ, để mắt tự đọc ra mức.

   Việc đã xong hoặc kỳ này đã bỏ qua thì không mang dấu nào: xong rồi thì
   không còn gì để giục. */
const TASK_FLAGS = ['hot', 'late', 'stuck'];
function taskFlags(t){
  if (!t || t.done || taskSkipped(t)) return [];
  const out = [];
  if (isHot(t))         out.push('hot');
  if (stuckLate(t) > 0) out.push('late');
  if (isStuck(t))       out.push('stuck');
  return out;
}
/* Vì sao nó nằm trong danh sách tồn đọng — nói thẳng con số, đừng bắt đoán */
function stuckWhy(t){
  const tre = stuckLate(t), n = t.pushes || 0, out = [];
  if (tre) out.push('trễ ' + tre + ' ngày');
  if (n)   out.push('đã dời ' + n + ' lần');
  return out.join(' · ') || 'chưa có hạn';
}

/* ---- lịch định kỳ ----
   Việc lặp lại nằm rải giữa danh sách chung nên không bao giờ nhìn được
   thành một bức tranh: tuần này mình đã xếp những gì, thứ nào còn trống,
   mục nào lặp mà quên đặt giờ. Gom hết về một chỗ để soi ra chỗ thiếu. */
const CADENCE = [
  ['day',   'Hằng ngày / cách ngày',  ['d1','d2']],
  ['week',  'Hằng tuần / hai tuần',   ['w1','w2']],
  ['month', 'Hằng tháng',             ['m1','mw1','mw2','mw3','mw4','mwL']],
  ['long',  'Mỗi quý trở lên',        ['m3','m6','y1']]
];
const cadenceOf = code => (CADENCE.find(c => c[2].includes(String(code))) || [])[0] || '';
function repeatPlan(areaId){
  const A = areaId === undefined ? 'all' : areaId;
  const reps = byArea(tasks(), A).filter(t => !t.done && t.repeat && !t.deleted);
  const rems = byArea(myRems(), A).filter(r => r.enabled && (r.days || []).length);
  const groups = CADENCE.map(([id, label]) => ({id, label,
    items: reps.filter(t => cadenceOf(t.repeat) === id)
               .sort((a, b) => String(taskDay(a)).localeCompare(String(taskDay(b))))}));
  /* Nhịp TUẦN: chỉ việc hằng ngày và việc lặp theo ngày/tuần mới nói được
     "thứ này có gì". Việc hằng tháng rơi đúng một thứ của một tuần, đếm nó
     vào đây là tuần nào cũng tưởng đã kín. */
  const hit = new Set();
  rems.forEach(r => (r.days || []).map(Number).forEach(d => hit.add(d)));
  reps.forEach(t => {
    /* Nhịp theo NGÀY (hằng ngày, cách ngày) chạm mọi thứ trong tuần — chỉ
       đếm cái thứ mà hạn hiện tại rơi vào thì sáu ngày còn lại bị báo là
       trống, trong khi ngày nào cũng có nó. */
    if (/^d/.test(t.repeat)){ WDAYS.forEach(([wd]) => hit.add(wd)); return; }
    if (!/^w/.test(t.repeat)) return;
    const d = taskDay(t); if (d) hit.add(wdOf(d));
  });
  /* Ngày nghỉ không có việc định kỳ nào thì đó là đúng ý mình, không phải lỗ hổng */
  const gaps = WDAYS.map(([wd]) => wd).filter(wd => !hit.has(wd) && !workWindow(wd).off);
  return {reps, rems, groups, gaps,
          /* lặp mà không đặt giờ thì máy chủ không có mốc nào để nhắc */
          noTime: reps.filter(t => hhmm2min(taskAt(t)) === null),
          late:   reps.filter(t => stuckLate(t) > 0)};
}

function lateCards(){ return cards().filter(c => c.col !== 'done' && c.due && dayDiff(c.due) < 0); }

/* ---- việc mình đã giao đi ----
   Giao xong là nó rời danh sách của mình — đúng, không thì giao để làm gì.
   Nhưng rời khỏi danh sách rất dễ thành rời khỏi đầu: ba tuần sau mới nhớ ra
   "ủa cái đó giao cho ai rồi nhỉ".

   Ba nhóm, xếp theo thứ cần mình động tay trước:

     chờ duyệt — nhân viên báo xong, tới lượt mình kiểm. Đây là nhóm dễ rơi
       nhất: người ta làm xong rồi, mình thì chưa biết, mà cũng không có gì
       nhắc. Xếp cái chờ lâu nhất lên đầu.
     đang trễ — quá hạn mà chưa thấy báo gì.
     đang chạy — còn trong hạn, chỉ cần biết là nó tồn tại.

   Cột "Lên ý tưởng" không kể vào đây: nó chưa giao cho ai, mới là dự định. */
function givenCards(areaId){
  const list = byArea(cards(), areaId === undefined ? 'all' : areaId)
    .filter(c => c.col !== 'idea' && (c.staffId || c.assignee));
  const wait = list.filter(c => c.col === 'done' && !c.okAt)
    .sort((a, b) => String(a.doneAt || '').localeCompare(String(b.doneAt || '')));
  const rest = list.filter(c => c.col !== 'done');
  const isLate = c => !!c.due && dayDiff(c.due) < 0;
  const byDue = (a, b) => String(a.due || '9999').localeCompare(String(b.due || '9999'));
  const late = rest.filter(isLate).sort(byDue);
  const run  = rest.filter(c => !isLate(c)).sort(byDue);
  return {wait, late, run, n: wait.length + late.length + run.length};
}
/* Nhân viên báo xong lúc nào — để nói được "chờ mình 3 ngày rồi" */
const waitDays = c => c.doneAt ? Math.max(0, -dayDiff(c.doneAt)) : 0;
function staleP(){
  return people().map(p => ({p, over: (p.lastContact ? -dayDiff(p.lastContact) : 999) - TIERS[p.tier].ping}))
                 .filter(x => x.over > 0).sort((a,b) => b.over - a.over);
}
function upcomingBirthdays(win){
  const w = (win == null ? 45 : win);          // win = 0 nghĩa là "đúng hôm nay"
  return people().map(p => ({p, d:nextBirthday(p.birthday)}))
                 .filter(x => x.d !== null && x.d <= w).sort((a,b) => a.d - b.d);
}
/* Sinh nhật của cả người quen lẫn nhân viên — nhân viên cũng cần được nhớ */
function allBirthdays(win){
  const w = (win == null ? 45 : win);
  const out = [];
  people().forEach(p => { const d = nextBirthday(p.birthday);
    if (d !== null && d <= w) out.push({kind:'person', id:p.id, name:p.name, birthday:p.birthday,
                                        sub:'nhóm ' + p.tier, tier:p.tier, d}); });
  staff().forEach(s2 => { const d = nextBirthday(s2.birthday);
    if (d !== null && d <= w) out.push({kind:'staff', id:s2.id, name:s2.name, birthday:s2.birthday,
                                        sub:s2.role || 'nhân sự', d}); });
  return out.sort((a,b) => a.d - b.d || a.name.localeCompare(b.name,'vi'));
}

/* ============================================================
   NHẮC LẶP LẠI THEO THỨ + GIỜ  (dùng cho thông báo Telegram)
   Ví dụ: tập gym T2·T3·T5·T6·T7 lúc 18:30
   Ngày dùng quy ước của JavaScript: 0 = Chủ nhật … 6 = Thứ 7
   ============================================================ */
const WDAYS = [[1,'T2'],[2,'T3'],[3,'T4'],[4,'T5'],[5,'T6'],[6,'T7'],[0,'CN']];
const WDAY_NAME = {0:'Chủ nhật',1:'Thứ 2',2:'Thứ 3',3:'Thứ 4',4:'Thứ 5',5:'Thứ 6',6:'Thứ 7'};

function reminders(){ return alive(db.reminders); }
/* Nhịp lặp của RIÊNG mình. Mấy con số của mình — badge trên menu, lịch định
   kỳ, bản tóm tắt — phải trừ việc của thợ ra, không thì mở app lên thấy
   "còn 14 việc" trong khi 9 cái là của tiệm chứ không phải của mình. */
const myRems   = () => reminders().filter(r => !r.staffId);
const remsOf   = sid => reminders().filter(r => String(r.staffId || '') === String(sid || ''));

function daysText(days){
  const d = (days || []).slice().sort((a,b) => (a === 0 ? 7 : a) - (b === 0 ? 7 : b));
  if (!d.length) return 'chưa chọn ngày';
  if (d.length === 7) return 'hằng ngày';
  if (d.length === 5 && [1,2,3,4,5].every(x => d.includes(x))) return 'thứ 2 → thứ 6';
  if (d.length === 2 && d.includes(6) && d.includes(0)) return 'cuối tuần';
  return d.map(x => (WDAYS.find(w => w[0] === x) || [])[1]).join(' · ');
}
/* Lần chạy kế tiếp của một lời nhắc, tính từ bây giờ — theo đúng giờ thật của
   từng ngày, kể cả mốc đã dời riêng hay bỏ riêng. Dò hai tuần chứ không phải
   một: việc mỗi tuần một lần mà tuần này bỏ thì lần tới nằm ở tuần sau. */
function reminderNext(r){
  if (!r.enabled || !(r.days || []).length) return null;
  const now = new Date();
  for (let i = 0; i < 15; i++){
    const day = addDays(today(), i), at = hhmm2min(remTimeOn(r, day));
    if (at === null) continue;
    const d = new Date(day + 'T00:00:00'); d.setMinutes(at);
    if (d > now) return d;
  }
  return null;
}
function reminderNextText(r){
  const d = reminderNext(r);
  if (!d) return r.enabled ? 'chưa chọn ngày' : 'đang tắt';
  const gap = Math.round((d - new Date()) / 60000);
  const hm = String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0');
  if (gap < 60) return `còn ${gap} phút`;
  if (ymd(d) === today()) return `hôm nay ${hm}`;
  if (ymd(d) === addDays(today(), 1)) return `mai ${hm}`;
  return `${WDAY_NAME[d.getDay()]} ${fmtDate(ymd(d))} ${hm}`;
}

/* Tick "xong hôm nay" cho lời nhắc lặp lại. Máy chủ (webhook Telegram) chỉ
   ghi thêm ngày vào doneLog; luật tính chuỗi để nguyên một chỗ ở đây, để
   hai bên không bao giờ tính ra hai con số khác nhau. */
const remDoneOn = (r, dstr) => (r.doneLog || []).map(String).includes(dstr);
const remDoneToday = r => remDoneOn(r, today());
function remStreak(r){
  const days = (r.days || []).map(Number);
  if (!days.length) return 0;
  const log = new Set((r.doneLog || []).map(String));
  const t0 = today();
  const d = new Date(); d.setHours(0, 0, 0, 0);
  let n = 0;
  for (let i = 0; i < 366; i++){                 // lùi tối đa một năm rồi thôi
    const iso = ymd(d);
    if (days.includes(d.getDay())){
      if (log.has(iso)) n++;
      /* Hôm nay chưa tick thì chưa coi là đứt chuỗi — ngày còn chưa hết. */
      else if (iso !== t0) break;
    }
    d.setDate(d.getDate() - 1);
  }
  return n;
}

/* ============================================================
   VIỆC HẰNG NGÀY — DÒNG THỜI GIAN
   Cùng một bản ghi với lời nhắc lặp lại (db.reminders): tập gym, trả lời
   tin khách… đều là việc lặp đi lặp lại có giờ. Thêm `mins` là đủ để xếp
   chúng lên một trục thời gian và thấy việc nào đè lên việc nào.
   ============================================================ */
const TL_SNAP = 5;               /* kéo khối thì nhích theo từng 5 phút */
const TL_MIN_SPAN = 240;         /* trục luôn rộng ít nhất 4 tiếng, không thì một
                                    việc 15 phút bị kéo giãn ra cả màn hình */

/* Bỏ trống, số âm, số 0 hay chữ vớ vẩn đều rơi về 15 phút; số quá lớn thì cắt
   xuống 12 tiếng. Dòng thời gian không bao giờ được nhận số âm — khối sẽ vẽ
   ngược. Mọi nơi phải gọi hàm này, kể cả bên PHP có bản y hệt. */
function cleanMins(v, def){
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? Math.min(n, 720) : (def === undefined ? 15 : def);
}
const remMins  = r => cleanMins(r && r.mins);
/* Việc lẻ chưa ước tính thì tạm tính 30 phút — phải cho nó một bề rộng nào
   đó mới xếp lên trục được, nhưng giao diện luôn ghi rõ đó là số đoán. */
const taskMins = t => cleanMins(t && t.mins, 30);
const taskEst  = t => cleanMins(t && t.mins, 0) > 0;
function hhmm2min(s){
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(s == null ? '' : s).trim());
  return m ? +m[1] * 60 + +m[2] : null;
}
function min2hhmm(m){
  const v = Math.max(0, Math.round(m));
  return String(Math.floor(v / 60) % 24).padStart(2,'0') + ':' + String(v % 60).padStart(2,'0');
}
function fmtDur(m){
  const v = Math.max(0, Math.round(m));
  if (v < 60) return v + 'p';
  const h = Math.floor(v / 60), r = v % 60;
  return r ? h + 'h' + String(r).padStart(2,'0') : h + 'h';
}
const snap5 = m => Math.max(0, Math.min(Math.round(m / TL_SNAP) * TL_SNAP, 23 * 60 + 55));

/* Mọi việc của một thứ trong tuần, kể cả việc đang tắt — bên dùng tự lọc
   theo `on` khi cộng tổng, để việc tắt vẫn hiện mờ chứ không biến mất. */
/* `dstr` là ngày thật ứng với thứ đó. Bỏ trống thì lấy ngày trong tuần này,
   nhưng bên gọi mà đang xem một ngày ngoài tuần thì phải truyền vào — mốc
   dời riêng gắn với NGÀY, suy từ thứ là ra nhầm tuần. */
/* ---- ngày này là của AI ----
   `who` rỗng hoặc 'me' = ngày của mình; còn lại là id một nhân viên. Cùng
   một bộ máy dựng trục cho cả hai — không tách ra làm hai bản, vì hai bản
   thì đúng lúc cần so lịch mình với lịch thợ mới lòi ra chúng đếm khác nhau.

   Của mình gồm: nhịp lặp không giao cho ai, việc lẻ của mình, lịch app khác.
   Của nhân viên gồm: nhịp lặp giao cho người đó, và thẻ việc đã có giờ. */
const MINE = 'me';
const whoId = who => (who === undefined || who === null || who === MINE) ? '' : String(who);
const isMine = who => whoId(who) === '';
function dayItems(wd, areaId, dstr, who){
  const day = String(dstr || wdDate(wd)).slice(0,10), sid = whoId(who);
  return byArea(reminders(), areaId === undefined ? 'all' : areaId)
    .filter(r => String(r.staffId || '') === sid)
    .map(r => ({id:r.id, r, day, start:hhmm2min(remTimeOn(r, day)), mins:remMins(r),
                on:!!r.enabled, title:r.title || 'Không tên', areaId:r.areaId || '',
                exc:excText(r, day, r.time)}))
    .filter(x => x.start !== null)
    .sort((a,b) => a.start - b.start || String(a.title).localeCompare(b.title));
}
/* Hai việc đè lên nhau khi khoảng giờ của chúng cắt nhau. Việc đang tắt
   không tính — tắt rồi thì có trùng cũng chẳng sao. */
function dayClash(items){
  const live = (items || []).filter(x => x.on);
  const ids = new Set();
  for (let i = 0; i < live.length; i++)
    for (let j = i + 1; j < live.length; j++){
      const a = live[i], b = live[j];
      if (b.start < a.start + a.mins && a.start < b.start + b.mins){ ids.add(a.id); ids.add(b.id); }
    }
  return ids;
}
function dayLoad(items){
  const live = (items || []).filter(x => x.on);
  return {count:live.length, mins:live.reduce((n,x) => n + x.mins, 0), clash:dayClash(live).size};
}
/* Bảy thứ theo đúng thứ tự T2 → CN, mỗi thứ gồm cả việc lẻ đến hạn ngày đó */
function weekLoad(areaId){
  return WDAYS.map(([wd, lbl]) => {
    const items = dayAll(wd, areaId);
    return {wd, lbl, items, un:dayUnsched(wd, areaId), load:dayLoad(items)};
  });
}
/* ---- cửa sổ làm việc ----
   Không có mốc này thì "còn trống bao nhiêu" chỉ tính được phần hở giữa hai
   việc — app không biết mình thức lúc mấy giờ. Đặt trước 08:30 → 24:00 thì
   mọi khoảng trống đều đo được, kể cả đầu ngày và cuối ngày. */
const WORK_FROM_DEF = '08:30', WORK_TO_DEF = '24:00';
/* Khác hhmm2min ở chỗ nhận cả 24:00 — mốc kết thúc là nửa đêm thì phải viết
   được là 24:00, chứ 00:00 sẽ thành số 0 và cửa sổ ra âm. */
function winMin(v, def){
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(v == null ? '' : v).trim());
  if (!m) return def;
  const n = +m[1] * 60 + +m[2];
  return (+m[2] < 60 && n >= 0 && n <= 1440) ? n : def;
}
const winText = m => m >= 1440 ? '24:00' : min2hhmm(m);
/* Cửa sổ của một thứ: "HH:MM-HH:MM", hoặc "off" cho ngày nghỉ. Thiếu mục
   nào thì lùi về cặp mặc định. Không truyền thứ thì lấy của hôm nay. */
const WORK_OFF = 'off';
function workWindow(wd){
  const d = wd === undefined ? new Date().getDay() : Number(wd);
  const raw = String((db.settings.workWeek || {})[d] || '');
  if (raw === WORK_OFF) return {from:0, to:0, off:true};
  const m = /^(\d{1,2}:\d{2})-(\d{1,2}:\d{2})$/.exec(raw);
  const f = winMin(m ? m[1] : db.settings.workFrom, 510);
  const t = winMin(m ? m[2] : db.settings.workTo, 1440);
  /* Đặt ngược hoặc bằng nhau thì quay về mặc định — không thì mọi phép trừ
     phía sau ra số âm và giao diện vẽ ngược. */
  return t > f ? {from:f, to:t, off:false}
               : {from:winMin(WORK_FROM_DEF, 510), to:1440, off:false};
}
const winIsOff = wd => workWindow(wd).off;

/* ---- xong hôm nay ----
   Việc lẻ tick xong thì cờ done bật; việc lặp lại tick xong thì hạn nhảy
   sang kỳ sau và chỉ có doneLog ghi lại — nên phải dò hai kiểu khác nhau. */
function taskDoneOn(t, dstr){
  if (t.repeat) return (t.doneLog || []).some(d => String(d).slice(0,10) === dstr);
  return !!t.done && String(t.doneAt || '').slice(0,10) === dstr;
}
const taskDoneToday = t => taskDoneOn(t, today());
/* Có mặt trong danh sách hôm nay khi: chưa xong mà đã đến hạn, hoặc vừa tick
   xong ngay hôm nay. Tick xong mà biến mất luôn thì mình tưởng bấm hụt. */
function taskOnToday(t){
  if (taskDoneToday(t)) return true;
  if (t.done || taskSkipped(t)) return false;
  const due = taskDay(t);
  return due.length === 10 && due <= today();
}
/* mốc tick, "YYYY-MM-DD HH:MM" giờ máy */
function nowStamp(){
  const d = new Date();
  return today() + ' ' + min2hhmm(d.getHours() * 60 + d.getMinutes());
}
/* "09:09" nếu tick đúng ngày đang xem, còn không thì để trống */
function doneHhmm(v, dstr){
  const s = String(v == null ? '' : v);
  return s.slice(0,10) === (dstr === undefined ? today() : dstr) ? s.slice(11,16) : '';
}

/* ---- một ngày cụ thể: gộp việc hằng ngày với việc lẻ ----
   Bảy cột của tab Cả tuần là nhịp lặp theo thứ, nhưng mỗi cột vẫn ứng với
   một ngày có thật trong tuần này — nên việc lẻ đến hạn ngày đó cũng chiếm
   giờ của nó. Không gộp thì bảng tuần báo "trống 6h" trong khi ngày ấy đã
   kín, rồi mình xếp thêm việc vào đúng chỗ không còn trống. */
const wdIdx = w => (Number(w) + 6) % 7;             /* T2 = 0 … CN = 6, khớp thứ tự bảy cột */
/* Ngày thật ứng với một thứ trong tuần đang xem. CN là cột cuối của tuần
   này chứ không phải ngày đầu tuần sau. */
function wdDate(wd){
  const d = new Date();
  d.setDate(d.getDate() + (wdIdx(wd) - wdIdx(d.getDay())));
  return ymd(d);
}
/* Việc lẻ rơi vào ngày đó — ba luật khác nhau cho ba loại ngày:
   · hôm nay ôm luôn việc quá hạn, nợ cũ đang chiếm giờ của hôm nay;
   · ngày đã qua chỉ kể việc thật sự đã làm hôm đó, vì việc chưa xong đã
     được đếm sang hôm nay rồi — kể cả hai chỗ là cộng đôi một việc;
   · ngày tới thì theo hạn. */
function dayTasks(wd, areaId){
  const dstr = wdDate(wd), t0 = today();
  return byArea(tasks(), areaId === undefined ? 'all' : areaId).filter(t => {
    if (dstr === t0) return taskOnToday(t);
    if (dstr <  t0)  return taskDoneOn(t, dstr);
    return !t.done && !taskSkipped(t) && taskDay(t) === dstr;
  });
}
/* ---- việc gấp ----
   Độ ưu tiên là tính chất của VIỆC; quá giờ là tính chất của LÚC NÀY. Hai
   thứ độc lập và hay xảy ra cùng lúc, nên chúng phải dùng hai kênh nhìn khác
   nhau — cùng tô viền thì cái này che mất cái kia, và mình chỉ đọc được một
   nửa sự thật. Ở đây: trạng thái theo thời gian giữ viền / nền / vệt trái,
   còn độ ưu tiên nằm ở CHỮ — một dấu ▲ đỏ trước tên và tên đậm hơn.

   Xong rồi thì hết gấp: việc gấp đã làm xong không còn gì để giục. */
const isHot = t => !!t && t.prio === 'high';
function taskSlot(t, dstr){
  const due = taskDay(t);
  /* id có tiền tố để không đụng id của việc hằng ngày khi dò chồng giờ */
  return {kind:'task', id:'t_' + t.id, t, day:dstr, start:hhmm2min(taskAt(t)), mins:taskMins(t), on:true,
          exc:excText(t, String(t.due || '').slice(0,10), t.remindAt),
          title:t.title || 'Việc cần làm', areaId:t.areaId || '', hot:isHot(t),
          late:due < dstr, est:taskEst(t),
          done:taskDoneOn(t, dstr), doneTime:doneHhmm(t.doneTime, dstr)};
}
/* Thẻ việc đã giao, xếp lên trục của người nhận. Ngày là HẠN CHÓT, giờ là
   giờ hẹn — cùng một ô giờ vốn dùng để nhắn Telegram, không đẻ thêm trường
   mới cho cùng một khái niệm. Chưa điền giờ thì nó xuống danh sách "chưa xếp
   giờ" như việc lẻ của mình, chứ không bị vứt đi. */
const cardMins = c => cleanMins(c && c.mins, 30);
const cardEst  = c => cleanMins(c && c.mins, 0) > 0;
function cardSlot(c, dstr){
  return {kind:'card', id:'c_' + c.id, c, day:dstr, start:hhmm2min(c.remindAt),
          mins:cardMins(c), on:true, exc:'',
          title:c.title || 'Việc được giao', areaId:c.areaId || '',
          est:cardEst(c), late:String(c.due || '') < dstr,
          done:c.col === 'done', doneTime:''};
}
function dayCards(wd, areaId, dstr, who){
  const sid = whoId(who), day = String(dstr || wdDate(wd)).slice(0,10);
  if (sid === '') return [];                 /* thẻ việc luôn là của người khác */
  return byArea(cards(), areaId === undefined ? 'all' : areaId)
    .filter(c => c.col !== 'idea' && String(c.due || '').slice(0,10) === day
                 && (c.staffId ? c.staffId === sid : false));
}
function dayAll(wd, areaId, who){
  const dstr = wdDate(wd), mine = isMine(who);
  const out = dayItems(wd, areaId, dstr, who).map(x => Object.assign({kind:'rem'}, x, {
    done:remDoneOn(x.r, dstr), doneTime:doneHhmm(x.r.doneTime, dstr)}));
  if (mine) dayTasks(wd, areaId).forEach(t => {
    const s = taskSlot(t, dstr);
    if (s.start !== null) out.push(s);              /* chưa xếp giờ → xuống danh sách riêng */
  });
  else dayCards(wd, areaId, dstr, who).forEach(c => {
    const s = cardSlot(c, dstr);
    if (s.start !== null) out.push(s);
  });
  /* Lịch nhập từ app khác chỉ hiện khi đang xem tất cả các mảng: nó không
     thuộc mảng nào của mình nên lọc theo mảng thì nó biến mất mà không rõ
     vì sao. Và nó là lịch của MÌNH, không phải của thợ. */
  if (mine && (areaId === undefined || areaId === 'all'))
    feedDay(wd, dstr).forEach(x => out.push(x));
  return out.sort((a,b) => a.start - b.start || String(a.title).localeCompare(b.title));
}

/* ============================================================
   LỊCH NHẬP TỪ APP KHÁC
   Bên kia xuất ra một file JSON, mình nhập vào đây. Một chiều: app này
   không sửa, không tick, chỉ vẽ ra để biết khung giờ đó đã có người ngồi.
   Đọc một danh sách phẳng thay vì gọi thẳng máy chủ bên kia, vì luật suy ra
   mốc việc phải nằm đúng một chỗ — hai bản cùng một luật thì sớm muộn lệch.
   ============================================================ */
const FEED_MAX = 400;
const FEED_STALE_DAYS = 10;
function feeds(){ return alive(db.feeds); }
const isHex = v => /^#[0-9a-fA-F]{3,8}$/.test(String(v == null ? '' : v));

/* Đọc file cho rộng tay. App bên kia không viết riêng cho mình, và mình
   không sửa được file của nó — nên chấp nhận nhiều cách gọi tên cho cùng một
   thứ, thay vì bắt bên kia sửa đúng từng chữ. Chỗ nào thật sự không đoán
   được thì mới báo, và báo kèm những trường file đang có để còn nhắn lại. */
const FEED_LISTS = ['items','tasks','slots','timeline','events','schedule','list','rows','data'];
const FEED_WD = {
  '0':0,'cn':0,'sun':0,'sunday':0,'chunhat':0,
  '1':1,'t2':1,'mon':1,'monday':1,
  '2':2,'t3':2,'tue':2,'tues':2,'tuesday':2,
  '3':3,'t4':3,'wed':3,'wednesday':3,
  '4':4,'t5':4,'thu':4,'thur':4,'thurs':4,'thursday':4,
  '5':5,'t6':5,'fri':5,'friday':5,
  '6':6,'t7':6,'sat':6,'saturday':6
};
const FEED_EVERY = ['daily','everyday','every day','hangngay','hằngngày','all','mỗingày','moingay'];
const FEED_WORK  = ['weekday','weekdays','ngaylamviec','ngàylàmviệc','t2-t6'];
function feedKey(x){ return String(x == null ? '' : x).trim().toLowerCase().replace(/[\s.]/g, ''); }
function feedSlug(v){
  return String(v == null ? '' : v).trim().toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
}
/* Nhận "09:00", "9:00", "9h30", "0900", "9", "9:00 PM" — cùng một giờ mà
   mỗi app viết một kiểu, bắt bẻ ở đây thì file nào cũng hỏng. */
function feedTime(v){
  let s = String(v == null ? '' : v).trim().toLowerCase().replace(/\s+/g, '');
  const pm = /pm$/.test(s), am = /am$/.test(s);
  s = s.replace(/[ap]m$/, '').replace(/[hg]/g, ':').replace(/:$/, ':00');
  if (/^\d{3,4}$/.test(s)) s = s.slice(0, -2) + ':' + s.slice(-2);
  if (/^\d{1,2}$/.test(s)) s += ':00';
  const m = /^(\d{1,2}):(\d{1,2})$/.exec(s);
  if (!m) return null;
  let h = +m[1];
  const mi = +m[2];
  if (pm && h < 12) h += 12;
  if (am && h === 12) h = 0;
  if (h > 23 || mi > 59) return null;
  return String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0');
}
function feedDays(v){
  const raw = Array.isArray(v) ? v : (v === undefined || v === null || v === '' ? [] : [v]);
  const out = [];
  raw.forEach(x => {
    if (typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= 6){ out.push(x); return; }
    const k = feedKey(x).replace(/^thứ|^thu(?=\d)/, 't');
    if (FEED_EVERY.includes(k)){ out.push(0,1,2,3,4,5,6); return; }
    if (FEED_WORK.includes(k)){ out.push(1,2,3,4,5); return; }
    if (FEED_WD[k] !== undefined) out.push(FEED_WD[k]);
  });
  return Array.from(new Set(out)).sort();
}
function feedNum(v){
  const m = /-?\d+(\.\d+)?/.exec(String(v == null ? '' : v));
  return m ? Number(m[0]) : null;
}
const pick = (o, keys) => { for (const k of keys) if (o[k] !== undefined && o[k] !== null && o[k] !== '') return o[k]; return ''; };

/* ---- bản sao lưu của app Nhật ký giao dịch ----
   App đó không có nút xuất riêng lịch, chỉ có nút sao lưu toàn bộ. Nên đọc
   thẳng năm chỗ sinh ra mốc giờ trong bản sao lưu. CHỈ lấy tên, giờ, thứ và
   số phút; lệnh, vốn, bài học, và nhất là mã bot Telegram trong file thì
   không đụng tới — chúng không có việc gì ở app này. */
const NKGD_MIN = {sl:5, setupCheck:30, symbolWatch:10, reminder:10, report:15};
function feedFromNkgd(j){
  const st = j.slReminderSettings || {};
  const dur = st.taskDurations || {};
  const out = [];
  const mins = (kind, over) => cleanMins(over, cleanMins(dur[kind], NKGD_MIN[kind]));
  const add = (title, hours, days, kind, over) => {
    (Array.isArray(hours) ? hours : [hours]).forEach(h => {
      if (h) out.push({title, time:h, days, mins:mins(kind, over)});
    });
  };
  (st.schedules || []).forEach(x => {
    /* Bên kia còn tắt mốc này khi tài khoản không có lệnh nào đang mở. Ở đây
       không biết được điều đó, nên cứ hiện — đây là lịch dự tính của ngày,
       thà thấy thừa còn hơn tưởng mình rảnh rồi nhận thêm việc. */
    if (!st.enabled || !x || !x.enabled) return;
    add('Dời SL · ' + (x.accountName || '—'), x.hours, x.activeDays, 'sl', x.minutes);
  });
  (st.setupCheckSchedules || []).forEach(x => {
    if (!st.setupCheckEnabled || !x || !x.enabled) return;
    add('Kiểm tra setup · ' + (x.accountName || '—'), x.hours, x.activeDays, 'setupCheck', x.minutes);
  });
  (j.symbolWatches || []).forEach(w => {
    if (!st.symbolWatchEnabled || !w || !w.enabled) return;
    add('Symbol · ' + (w.label || w.symbol || '—'), w.hours, w.activeDays, 'symbolWatch', w.minutes);
  });
  const one = (o, title) => { if (o && o.enabled) add(title, [o.time], [o.weekday], 'report', o.minutes); };
  one(st.incompleteReminder, 'Nhắc điền nốt lệnh');
  one(st.weeklySummary, 'Tổng kết tuần');
  (j.reminders || []).forEach(r => {
    if (!r || r.active === false || r.frequency !== 'weekly' || !r.notifyTelegram) return;
    add(r.title || 'Nhắc nhở', [r.notifyTime || '08:00'], [r.weekday], 'reminder', r.minutes);
  });
  return out;
}
const isNkgd = j => !!(j && !Array.isArray(j) && (j.slReminderSettings || j.symbolWatches));

function parseFeed(raw){
  let j = raw;
  if (typeof raw === 'string'){
    try { j = JSON.parse(raw); }
    catch(e){ throw new Error('File không phải JSON đọc được: ' + e.message); }
  }
  if (!j || typeof j !== 'object') throw new Error('File rỗng hoặc không phải JSON.');

  /* Danh sách mục có thể nằm ngay ở gốc, hoặc dưới một trong mấy tên quen
     thuộc — hoặc là cả một bản sao lưu mà mình tự rút lịch ra. */
  let list = null, known = '';
  if (isNkgd(j)){
    const its = feedFromNkgd(j);
    if (its.length){ list = its; known = 'Nhật ký giao dịch'; }
  }
  if (!list) list = Array.isArray(j) ? j : null;
  if (!list) for (const k of FEED_LISTS) if (Array.isArray(j[k])){ list = j[k]; break; }
  if (!list){
    const keys = Object.keys(j).slice(0, 10);
    throw new Error('Không thấy danh sách mục nào. File đang có: ' +
      (keys.length ? keys.join(', ') : '(rỗng)') +
      ' — cần một mảng tên "items" (hoặc tasks, slots, timeline, events).');
  }
  if (list.length > FEED_MAX)
    throw new Error('File có ' + list.length + ' mục, quá mức ' + FEED_MAX + ' — chắc có gì đó không ổn bên kia.');

  const head  = Array.isArray(j) ? {} : j;
  const name  = known ||
    String(pick(head, ['name','title','app','label','feed','src']) || 'Lịch ngoài').trim().slice(0, 40);
  /* Mã nguồn dùng để nhận ra "vẫn là lịch đó" khi nhập lại. Bên kia không
     đặt thì lấy từ tên — miễn là lần sau vẫn ra đúng mã đó. */
  const src   = known ? 'nkgd'
    : feedSlug(pick(head, ['feed','src','id','source','app','key','slug']) || name) || 'ngoai';
  const color = isHex(pick(head, ['color','colour'])) ? String(pick(head, ['color','colour'])) : '';
  /* Một mục mang cả một mảng giờ ("hours") thì tách thành nhiều mốc — nhiều
     app ghi kiểu đó, và một mốc một dòng mới vẽ được lên trục. */
  const flat = [];
  list.forEach(x => {
    if (x && typeof x === 'object' && !x.time && Array.isArray(x.hours) && x.hours.length)
      x.hours.forEach(h => flat.push(Object.assign({}, x, {time:h, hours:undefined})));
    else flat.push(x);
  });
  if (flat.length > FEED_MAX)
    throw new Error('Tách ra thành ' + flat.length + ' mốc, quá mức ' + FEED_MAX + '.');

  const at = nowStamp();
  const out = []; let bad = 0, why = '';
  flat.forEach((x, i) => {
    const note = m => { bad++; if (!why) why = 'mục ' + (i + 1) + ' ' + m; };
    if (!x || typeof x !== 'object'){ note('không phải một object'); return; }
    const title = String(pick(x, ['title','name','label','text','task']) || '').trim().slice(0, 80);
    if (!title){ note('thiếu tên'); return; }
    const time = feedTime(pick(x, ['time','hour','start','at','from','startTime']));
    if (time === null){ note('không đọc được giờ (' + title + ')'); return; }
    const rawDate = String(pick(x, ['date','on']) || '');
    let date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : '';
    let days = feedDays(pick(x, ['days','weekdays','dow','repeat']));
    /* "day" nhập nhằng: có thể là ngày cụ thể, có thể là thứ */
    if (!date && !days.length && x.day !== undefined){
      const d = String(x.day);
      if (/^\d{4}-\d{2}-\d{2}$/.test(d)) date = d; else days = feedDays(x.day);
    }
    if (!date && !days.length){ note('không có ngày lẫn thứ (' + title + ')'); return; }
    const mins = feedNum(pick(x, ['mins','minutes','duration','len','length','dur']));
    out.push({id:'feed_' + src + '_' + i, src, srcName:name,
              color: isHex(pick(x, ['color','colour'])) ? String(pick(x, ['color','colour'])) : color,
              title, time, mins:cleanMins(mins, 15), days, date,
              importedAt:at, deleted:false});
  });
  if (!out.length)
    throw new Error('Không có mục nào dùng được — ' + (why || 'danh sách rỗng') + '.');
  return {src, name, items:out, skipped:bad, why};
}
/* Bản nhập mới thay hẳn bản cũ của cùng nguồn. Giữ lại mục cũ thì lịch đã
   bỏ bên kia vẫn nằm đây mãi, và mình sẽ tránh một khung giờ không còn ai. */
function importFeed(parsed){
  const keep = new Set(parsed.items.map(x => x.id));
  db.feeds.forEach(f => {
    if (f.src === parsed.src && !f.deleted && !keep.has(f.id)){ f.deleted = true; stamp(f); }
  });
  parsed.items.forEach(x => {
    const cur = db.feeds.find(f => f.id === x.id);
    if (cur) stamp(Object.assign(cur, x, {deleted:false}));
    else db.feeds.push(stamp(x));
  });
  save();
  return parsed.items.length;
}
function dropFeed(src){
  let n = 0;
  db.feeds.forEach(f => { if (f.src === src && !f.deleted){ f.deleted = true; stamp(f); n++; } });
  save();
  return n;
}
function feedSources(){
  const m = {};
  feeds().forEach(f => {
    const s = m[f.src] || (m[f.src] = {src:f.src, name:f.srcName, color:f.color, n:0, at:f.importedAt});
    s.n++;
    if (String(f.importedAt) > String(s.at)) s.at = f.importedAt;
  });
  return Object.values(m).sort((a, b) => String(a.name).localeCompare(String(b.name)));
}
/* Nguồn lâu chưa nhập lại. Thà nói mình không chắc còn hơn báo một con số
   sai mà trông như thật. */
function feedStale(){
  return feedSources().filter(s => {
    const d = dayDiff(String(s.at || '').slice(0, 10));
    return d !== null && d <= -FEED_STALE_DAYS;
  });
}
/* Gộp những mốc CÙNG NGUỒN mà chồng giờ nhau thành một khối.

   Bên nhật ký giao dịch, 10:00 có "Dời SL · 5p", "Kiểm tra setup · 30p" và
   "Symbol theo dõi · 5p". Đó không phải ba việc đá nhau — đó là MỘT lần ngồi
   xuống làm ba việc. Để nguyên thì trục đầy khối chồng lên nhau, và con số
   "⚠ chồng giờ" đếm toàn chuyện không có thật (đã từng lên tới 112 lượt một
   tuần), khiến cảnh báo thật lẫn vào đó không ai còn nhìn.

   Chỉ gộp khi THỰC SỰ chồng nhau. 08:35 + 5p rồi 08:40 là hai việc nối đuôi
   chứ không phải cùng lúc — gộp cả những cái đó thì mất luôn nhịp thật của
   ngày. Và chỉ gộp trong cùng một nguồn: việc của mình đè lên lịch bên kia
   thì đúng là chuyện phải biết. */
function feedMerge(list){
  const bySrc = new Map();
  list.forEach(x => {
    const k = x.src || '';
    if (!bySrc.has(k)) bySrc.set(k, []);
    bySrc.get(k).push(x);
  });
  const out = [];
  bySrc.forEach(arr => {
    /* Cùng giờ thì việc DÀI NHẤT lên đầu — nó là cái neo của khung giờ đó,
       mấy mốc 5 phút chỉ là phụ. Xếp ngắn trước thì đọc ba dòng mới tới việc
       thật sự chiếm cả nửa tiếng. */
    arr.sort((a, b) => a.start - b.start || b.mins - a.mins);
    let cur = null;
    const flush = () => {
      if (!cur) return;
      const n = cur.parts.length;
      /* parts giữ nguyên cả mốc con (giờ, số phút, tên) chứ không chỉ tên:
         "3 việc cùng lúc" mà không nói là ba việc nào, mỗi việc mấy phút,
         thì gộp xong lại phải mở app kia ra xem — gộp kiểu đó là giấu bớt. */
      out.push(Object.assign({}, cur.first, {
        id: n > 1 ? cur.first.id + '_g' : cur.first.id,
        start: cur.start, mins: cur.end - cur.start,
        title: n > 1 ? n + ' việc cùng lúc' : cur.first.title,
        parts: cur.parts, n}));
      cur = null;
    };
    arr.forEach(x => {
      if (cur && x.start < cur.end){
        cur.end = Math.max(cur.end, x.start + x.mins);
        cur.parts.push(x);
        return;
      }
      flush();
      cur = {first:x, start:x.start, end:x.start + x.mins, parts:[x]};
    });
    flush();
  });
  return out.sort((a, b) => a.start - b.start);
}
function feedDay(wd, dstr){
  return feedMerge(feeds()
    .filter(f => f.date ? f.date === dstr : (f.days || []).map(Number).includes(Number(wd)))
    .map(f => ({kind:'feed', id:'f_' + f.id, f, start:hhmm2min(f.time), mins:cleanMins(f.mins, 15),
                on:true, title:f.title, areaId:'', done:false,
                color:f.color || 'var(--warn)', src:f.srcName}))
    .filter(x => x.start !== null));
}
/* Việc đến hạn mà chưa đặt giờ: chưa lên được trục, nhưng vẫn ngốn thời gian
   thật, nên vẫn phải kể ra kèm tổng ước tính. */
function dayUnsched(wd, areaId, who){
  if (!isMine(who))
    return dayCards(wd, areaId, wdDate(wd), who).filter(c => hhmm2min(c.remindAt) === null);
  return dayTasks(wd, areaId).filter(t => hhmm2min(taskAt(t)) === null)
    .sort((a,b) => (a.due || '').localeCompare(b.due || ''));
}
function todayItems(areaId, who){ return dayAll(new Date().getDay(), areaId, who); }
function todayUnscheduled(areaId, who){ return dayUnsched(new Date().getDay(), areaId, who); }

/* ---- khoảng trống ----
   Gộp các khoảng bận (kể cả chồng nhau) rồi lấy phần hở ở giữa. Chỉ tính
   trong khoảng từ việc đầu tới việc cuối: ngoài khoảng đó app không biết
   bạn thức lúc mấy giờ, đoán bừa còn tệ hơn không nói gì. */
function busySpans(items){
  const live = (items || []).filter(x => x.on)
    .map(x => [x.start, x.start + x.mins]).sort((a,b) => a[0] - b[0]);
  const out = [];
  for (const s of live){
    const last = out[out.length - 1];
    if (last && s[0] <= last[1]) last[1] = Math.max(last[1], s[1]);
    else out.push([s[0], s[1]]);
  }
  return out;
}
/* Khoảng hở bên trong cửa sổ làm việc, kể cả đoạn đầu ngày và cuối ngày.
   Chỉ kể khoảng từ 30 phút trở lên — dưới đó thì không làm được gì. */
function dayGaps(items, wd, minLen){
  const w = workWindow(wd);
  if (w.off) return [];
  const min = minLen === undefined ? 30 : minLen;
  const b = busySpans(items)
    .map(sp => [Math.max(sp[0], w.from), Math.min(sp[1], w.to)])
    .filter(sp => sp[1] > sp[0]);
  const out = [];
  let cur = w.from;
  for (const sp of b){
    if (sp[0] - cur >= min) out.push({from:cur, to:sp[0], mins:sp[0] - cur});
    cur = Math.max(cur, sp[1]);
  }
  if (w.to - cur >= min) out.push({from:cur, to:w.to, mins:w.to - cur});
  return out;
}
/* Bận thật trên đồng hồ, tính trong cửa sổ — hai việc chồng nhau chỉ tính
   một lần, nên nó nhỏ hơn tổng số phút của dayLoad() khi có việc trùng giờ.
   Kín + Trống luôn đúng bằng độ dài cửa sổ. */
function busyMins(items, wd){
  const w = workWindow(wd);
  if (w.off) return 0;
  return busySpans(items).reduce((n, sp) =>
    n + Math.max(0, Math.min(sp[1], w.to) - Math.max(sp[0], w.from)), 0);
}
function freeMins(items, wd){
  const w = workWindow(wd);
  return w.off ? 0 : Math.max(0, (w.to - w.from) - busyMins(items, wd));
}
/* Trống TỪ BÂY GIỜ tới hết cửa sổ. Khác freeMins ở chỗ nó không tính phần
   ngày đã trôi qua — 22 giờ tối mà app báo "còn trống 14h25" thì con số đó
   đúng về mặt số học nhưng vô dụng: chỗ trống hồi 9 giờ sáng đâu còn nhét
   được gì nữa. Chỉ dùng cho hôm nay. */
function freeAhead(items){
  const w = workWindow(new Date().getDay());
  if (w.off) return 0;
  const d = new Date(), nm = d.getHours() * 60 + d.getMinutes();
  const from = Math.max(nm, w.from);
  if (w.to <= from) return 0;
  const busy = busySpans(items).reduce((n, sp) =>
    n + Math.max(0, Math.min(sp[1], w.to) - Math.max(sp[0], from)), 0);
  return Math.max(0, (w.to - from) - busy);
}
/* Việc rơi ra ngoài cửa sổ — vẫn hiện, nhưng phải nói ra chứ đừng lặng lẽ
   bỏ nó khỏi mọi con số. Ngày nghỉ thì mọi việc đều nằm ngoài. */
function outsideWin(items, wd){
  const w = workWindow(wd);
  if (w.off) return (items || []).filter(x => x.on);
  return (items || []).filter(x => x.on && (x.start < w.from || x.start + x.mins > w.to));
}

/* ---- chỗ trống gần nhất còn nhét vừa ----
   Hôm nay thì chỉ tính từ bây giờ trở đi: xếp một việc vào 08:30 trong khi
   đã 15:00 thì chẳng để làm gì. Ngày mai trở đi lấy trọn cửa sổ, ngày đã
   qua thì thôi. Trả về null khi ngày đó không còn chỗ nào đủ rộng. */
const snap5up = m => Math.ceil(m / 5) * 5;
/* Mọi thứ đã chiếm giờ trong một ngày bất kỳ — kể cả ngày ngoài tuần này.
   dayAll() chỉ đi được trong tuần hiện tại vì nó suy ngày từ thứ; hàm này
   đi từ ngày thật nên đặt hạn tháng sau vẫn xem được ngày đó đã có gì. */
function dateItems(dstr, areaId){
  const day = String(dstr || '').slice(0,10);
  if (day.length < 10) return [];
  const wd = new Date(day + 'T00:00:00').getDay();
  const A = areaId === undefined ? 'all' : areaId;
  const out = dayItems(wd, A, day).filter(x => x.on).map(x => Object.assign({kind:'rem'}, x));
  byArea(tasks(), A).forEach(t => {
    if (t.done || taskSkipped(t) || taskDay(t) !== day) return;
    const st = hhmm2min(taskAt(t));
    if (st !== null) out.push({kind:'task', id:'t_' + t.id, t, start:st, mins:taskMins(t),
                               on:true, title:t.title || 'Việc cần làm'});
  });
  feedDay(wd, day).forEach(x => out.push(x));
  return out.sort((a,b) => a.start - b.start);
}
/* Mấy khung còn nhét vừa một việc dài `mins` phút trong ngày `dstr`.
   Lấy MỞ ĐẦU của từng khoảng hở chứ không cắt một khoảng lớn thành năm mốc
   dính nhau — năm mốc cách nhau 30 phút trong cùng một buổi thì chọn cái nào
   cũng như nhau, mà nhìn thì rối. Rải ra sáng/chiều/tối mới là gợi ý. */
function freeSlots(dstr, mins, max, areaId){
  const day = String(dstr || '').slice(0,10);
  if (day.length < 10) return [];
  const wd = new Date(day + 'T00:00:00').getDay();
  if (workWindow(wd).off) return [];
  const t0 = today();
  if (day < t0) return [];
  const need = cleanMins(mins, 30);
  const d = new Date();
  const floor = day === t0 ? snap5up(d.getHours() * 60 + d.getMinutes()) : 0;
  const cap = max || 5;
  const out = [];
  /* Làm tròn lên mốc :00 hoặc :30 — không ai hẹn việc lúc 12:47 */
  const round = m => { const r = m % 30; return r ? m + (30 - r) : m; };
  for (const g of dayGaps(dateItems(day, areaId), wd, 5)){
    let from = Math.max(g.from, floor), n = 0;
    while (g.to - from >= need && n < 3 && out.length < cap){
      out.push({start:from, room:g.to - from});
      n++;
      /* Mốc kế tiếp trong cùng khoảng phải cách xa ra: hai gợi ý cách nhau
         năm phút thì chọn cái nào cũng như nhau, mà nhìn thì rối. Một buổi
         trống cả ngày nên rải sáng / trưa / chiều chứ đừng dồn một cục. */
      const nxt = round(from + Math.max(need, 120));
      if (nxt <= from) break;
      from = nxt;
    }
    if (out.length >= cap) break;
  }
  return out;
}
/* ---- việc đã lỡ giờ ----
   Một luật duy nhất cho mọi chỗ đụng tới nó: khối trên trục, vạch trên
   thanh gọn, hàng trong danh sách, dòng cảnh báo, và nút xếp lại. Mỗi chỗ
   tự đếm riêng là mỗi chỗ để lệch nhau — mà lệch thì đúng lúc nhìn hai chỗ
   cạnh nhau mới lòi ra.

   Lịch nhập từ app khác không tính: chỉ bên đó mới tick được, kể ở đây chỉ
   làm mình lo một chuyện không tự xử lý được. `now === null` nghĩa là ngày
   đang xem không phải hôm nay, và ngày khác thì không có "quá giờ". */
const overdueAt = (x, now) => now !== null && now !== undefined && !x.done && x.kind !== 'feed'
                           && x.start !== null && x.start !== undefined
                           && x.start + x.mins <= now;
const minNow = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
function slipToday(items){
  const n = minNow();
  return (items || []).filter(x => x.on !== false && overdueAt(x, n));
}

/* ---- quá giờ: HAI trạng thái, không phải một ----
   Viền vàng cho việc quá giờ có một chỗ hỏng chỉ lộ ra với người không tick
   đều. Đo trên một ngày 8 việc, không tick cái nào: 8h sáng 1/7 dòng vàng,
   6h chiều 4/7, 9h tối 6/7, 11h đêm 7/7. Tô sáng tất cả thì bằng không tô
   gì — đúng lúc tối mở app ra xem còn gì thì nó hết tác dụng.

   Chỗ sai nằm ở khái niệm chứ không ở màu. "07:00 mở cửa" lúc 21:00 không
   phải quá giờ, nó LỠ HẲN — hôm nay không làm được nữa, hét lên cũng vô
   ích. "20:00 làm sổ" lúc 21:00 thì quá giờ nhưng CÒN KỊP, đây mới là thứ
   đáng hét. Tách ra thì số dòng vàng tự rơi về vài cái, và vài cái đó đúng
   là những việc làm được ngay bây giờ.

   Hai tiếng là ranh giới: đủ rộng để một việc lỡ buổi sáng vẫn kịp cứu
   trong buổi, đủ hẹp để cuối ngày danh sách vàng không phình lại. */
const SLIP_HOT = 120;
const slipMins = (x, now) => overdueAt(x, now) ? now - (x.start + x.mins) : null;
/* '' chưa quá giờ · 'qua' quá giờ còn kịp · 'lo' đã lỡ hôm nay */
const slipState = (x, now) => {
  const m = slipMins(x, now);
  return m === null ? '' : m <= SLIP_HOT ? 'qua' : 'lo';
};
/* Tách danh sách quá giờ làm hai. reflowPlan() vẫn ăn cả hai qua
   slipToday(): việc lỡ hẳn chính là thứ cần xếp lại nhất, chỉ là không cần
   hét lên — hét hay không là chuyện của cách vẽ, không phải của cách xếp. */
function slipSplit(items){
  const n = minNow(), out = {qua:[], lo:[], all:[]};
  (items || []).forEach(x => {
    if (x.on === false) return;
    const s = slipState(x, n);
    if (!s) return;
    out[s].push(x); out.all.push(x);
  });
  return out;
}

/* ---- xếp lại những việc đã lỡ giờ ----
   Việc quá giờ hiện chỉ đứng đó viền vàng: muốn cứu thì phải tự gõ lại giờ
   từng cái. Nhưng app đã biết đủ ba thứ để tự làm — còn trống khoảng nào
   TỪ BÂY GIỜ, mỗi việc cần bao lâu, và cửa sổ làm việc đóng lúc mấy giờ.

   Bỏ chính mấy việc đang xếp lại ra khỏi lịch trước khi đi tìm chỗ. Không
   thì chúng tự chắn chỗ của mình bằng đúng cái giờ đã trôi qua, và hàm này
   trả về "không còn chỗ nào" trong khi chỗ trống nằm ngay đó.

   Xếp theo thứ tự giờ cũ chứ không theo việc ngắn trước: nhét việc ngắn lên
   đầu thì tổng số việc cứu được nhiều hơn, nhưng thứ tự trong ngày là thứ
   tự mình đã cân nhắc khi lên lịch — máy không biết vì sao việc 9 giờ phải
   đứng trước việc 10 giờ. */
function reflowPlan(areaId){
  const wd = new Date().getDay(), items = todayItems(areaId);
  const late = slipToday(items).slice().sort((a, b) => a.start - b.start);
  const gone = new Set(late.map(x => x.id));
  const keep = items.filter(x => !gone.has(x.id));
  const move = [], stuck = [];
  late.forEach(x => {
    const at = nextFreeSlot(keep, x.mins, wd);
    if (at === null){ stuck.push(x); return; }
    keep.push({id:'rf_' + x.id, start:at, mins:x.mins, on:true});
    move.push({x, at, from:x.start});
  });
  return {late, move, stuck, room:freeAhead(items), win:workWindow(wd)};
}

function nextFreeSlot(items, mins, wd){
  const d = new Date(), w = wd === undefined ? d.getDay() : Number(wd);
  const dstr = wdDate(w), t0 = today();
  if (dstr < t0) return null;
  const floor = dstr === t0 ? snap5up(d.getHours() * 60 + d.getMinutes()) : 0;
  for (const g of dayGaps(items, w, 5)){
    const from = Math.max(g.from, floor);
    if (g.to - from >= mins) return from;
  }
  return null;
}

/* Còn mấy việc chưa tick hôm nay — con số trên menu */
function dailyLeft(){
  return myRems().filter(r => r.enabled && remOnDay(r, today()) && !remDoneToday(r)).length;
}

/* ============================================================
   HÀNH TRÌNH PHÁT TRIỂN
   Nhật ký bài học. Hai loại: "lỗi lầm" ghi lại chuyện đã hỏng và cách chữa,
   "bài học" ghi lại kinh nghiệm rút ra trong ngày. Cả hai đều kết ở cùng một
   chỗ — dòng bài học — vì đó mới là thứ đáng đọc lại sau nửa năm.
   ============================================================ */
const JOURNEY_KIND = {loi:'Lỗi lầm', hoc:'Bài học'};
/* Gợi ý sẵn cho ô "gốc vấn đề". Không bắt buộc chọn trong danh sách này —
   gõ chữ khác cũng được, và chữ đã gõ sẽ tự vào danh sách gợi ý lần sau.
   Cố ý viết ở ngôi mình, không phải ngôi kể tội người khác. */
const CAUSE_HINTS = ['cầu toàn', 'nóng vội', 'không hỏi lại', 'chủ quan',
  'thiếu chuẩn bị', 'ôm đồm', 'nể nang', 'thiếu thông tin', 'quên',
  'nói không rõ ý', 'không đặt giới hạn', 'để cảm xúc dẫn',
  'không hiểu cảm xúc người khác', 'không đặt mình vào vị trí họ'];
/* Đưa về một dạng duy nhất để đếm cho đúng — "Cầu Toàn " với "cầu toàn"
   mà tính thành hai gốc khác nhau thì con số lặp lại vô nghĩa. */
const cleanCause = v => String(v == null ? '' : v)
  .trim().replace(/\s+/g, ' ').toLowerCase().slice(0, 32);
/* Gõ tay thì ngăn bằng dấu phẩy, chấm phẩy hay xuống dòng đều được. */
const splitCauses = v => String(v == null ? '' : v)
  .split(/[,;\n]/).map(cleanCause).filter(Boolean);
const causesOf = o => (o && Array.isArray(o.causes) ? o.causes : []).filter(Boolean);
const JOURNEY_ICON = {loi:'⚠', hoc:'💡'};
function journeys(){ return alive(db.journey); }
/* Mới nhất lên trước. Cùng ngày thì cái vừa sửa lên trên, để vừa ghi xong
   là thấy ngay chứ không phải đi tìm. */
function journeyList(areaId, kind, cause){
  return byArea(journeys(), areaId === undefined ? 'all' : areaId)
    .filter(o => !kind || kind === 'all' || o.kind === kind)
    .filter(o => !cause || causesOf(o).includes(cause))
    .sort((a, b) => String(b.date).localeCompare(String(a.date))
                 || String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
}
/* Gom theo tháng để cuộn xuống còn biết mình đang ở đâu */
/* Mọi gốc đang dùng, kèm số lần — nhiều nhất lên trước. Đây là thứ biến
   cuốn nhật ký thành cái gương: một chuyện là chuyện, ba chuyện cùng gốc
   là tính cách. */
function causeStats(areaId){
  const m = new Map();
  byArea(journeys(), areaId === undefined ? 'all' : areaId)
    .forEach(o => causesOf(o).forEach(c => m.set(c, (m.get(c) || 0) + 1)));
  return [...m.entries()].map(([cause, n]) => ({cause, n}))
    .sort((a, b) => b.n - a.n || a.cause.localeCompare(b.cause));
}
/* Danh sách gợi ý cho ô nhập: gốc đã dùng lên trước, rồi tới gợi ý sẵn. */
function causeOptions(){
  const used = causeStats('all').map(x => x.cause);
  return used.concat(CAUSE_HINTS.filter(c => !used.includes(c)));
}
/* Mục này là lần thứ mấy của MỘT gốc cụ thể, tính theo thứ tự ngày.
   Tính riêng từng gốc: cùng một chuyện có thể là lần thứ 3 của "cầu toàn"
   nhưng mới là lần đầu của "nóng vội". */
function causeNth(o, c){
  if (!c) return 0;
  const same = journeys().filter(x => causesOf(x).includes(c))
    .sort((a, b) => String(a.date).localeCompare(String(b.date))
                 || String(a.id).localeCompare(String(b.id)));
  return same.findIndex(x => x.id === o.id) + 1;
}
/* Hành trình có nhắc tới một người — dùng ở trang của người đó. */
function journeyOfPerson(pid){
  return journeys().filter(o => (o.whoIds || []).includes(pid))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

/* ---- nhìn lại một tháng ----
   Ghi chép nhiều mà không bao giờ đọc lại thì chỉ là tốn công ghi. Mỗi con số
   ở đây đều lấy từ dấu vết có thật trong dữ liệu, không suy diễn: xong là có
   ngày xong, dời là có ngày dời gần nhất. Chỗ nào chỉ đo được gần đúng thì
   nói thẳng ra trong nhãn chứ không làm tròn thành một con số nghe cho oai. */
const monthEnd = ym => {
  const y = +String(ym).slice(0,4), m = +String(ym).slice(5,7);
  return ymd(new Date(y, m, 0));
};
const inMonth = (v, ym) => String(v || '').slice(0,7) === ym;

function monthReview(ym){
  const from = ym + '-01', to = monthEnd(ym);
  const R = {ym, from, to};

  /* Việc lặp lại không mang cờ done nên phải đếm theo lịch sử hoàn thành */
  let doneN = 0;
  tasks().forEach(t => {
    if (t.repeat) doneN += (t.doneLog || []).filter(d => inMonth(d, ym)).length;
    else if (t.done && inMonth(t.doneAt, ym)) doneN++;
  });
  R.done = doneN;
  R.cardsDone = cards().filter(c => c.col === 'done' && inMonth(c.doneAt, ym)).length;

  /* Chỉ có ngày dời GẦN NHẤT chứ không có lịch sử từng lần, nên đây là "số
     việc bị dời trong tháng", không phải "số lần dời". Nhãn nói đúng vậy. */
  const pushed = tasks().filter(t => inMonth(t.pushedAt, ym));
  R.pushed = pushed.length;
  R.pushedMost = pushed.slice().sort((a,b) => (b.pushes||0) - (a.pushes||0))[0] || null;
  R.ducked = duckedTasks('all').length;

  const js = journeys().filter(o => inMonth(o.date, ym));
  R.jLoi = js.filter(o => o.kind === 'loi').length;
  R.jHoc = js.filter(o => o.kind === 'hoc').length;
  const m = new Map();
  js.forEach(o => causesOf(o).forEach(c => m.set(c, (m.get(c) || 0) + 1)));
  const all = causeStats('all');
  R.causes = [...m.entries()].map(([cause, n]) => ({
      cause, n, all: (all.find(x => x.cause === cause) || {n:n}).n}))
    .sort((a,b) => b.n - a.n || b.all - a.all).slice(0, 4);
  R.lessons = js.filter(o => (o.lesson || '').trim()).slice(0, 3);

  R.touched   = people().filter(p => inMonth(p.lastContact, ym)).length;
  R.people    = people().length;
  R.forgotten = staleP().length;
  R.debt      = people().map(p => balance(p.id).diff).filter(d => d > 0)
                  .reduce((a,b) => a + b, 0);
  /* Tháng đang diễn ra thì mọi con số còn chạy tiếp — phải nói ra */
  R.running = ym === today().slice(0,7);
  return R;
}
/* Những tháng có dấu vết gì đó, mới nhất trước — để nút lùi tháng không đưa
   mình về một dãy tháng trắng trơn không có gì để đọc. */
function reviewMonths(){
  const set = new Set([today().slice(0,7)]);
  journeys().forEach(o => set.add(String(o.date).slice(0,7)));
  tasks().forEach(t => {
    if (t.doneAt) set.add(String(t.doneAt).slice(0,7));
    (t.doneLog || []).forEach(d => set.add(String(d).slice(0,7)));
  });
  cards().forEach(c => { if (c.doneAt) set.add(String(c.doneAt).slice(0,7)); });
  return [...set].filter(x => /^\d{4}-\d{2}$/.test(x)).sort().reverse();
}

function journeyMonths(list){
  const out = [];
  list.forEach(o => {
    const m = String(o.date).slice(0, 7);
    const last = out[out.length - 1];
    if (last && last.m === m) last.items.push(o);
    else out.push({m, items:[o]});
  });
  return out;
}
const monthName = m => 'Tháng ' + (+String(m).slice(5, 7)) + '/' + String(m).slice(0, 4);

/* ============================================================
   SỔ BÀI HỌC
   Khác Hành trình ở chỗ: Hành trình ghi CHUYỆN đã xảy ra, có ngày, có
   diễn biến. Sổ này ghi điều RÚT RA — một câu dùng được cho lần sau, kiểu
   "giao việc lớn trong 3 ngày sau khi nhận lương". Chia ba module theo mức
   quan trọng: mở sổ ra là thấy ngay mấy câu không được quên, chứ không phải
   lội qua cả chục câu "nên nhớ" mới tới.
   ============================================================ */
const INSIGHT_LV = {1:'Quan trọng nhất', 2:'Quan trọng', 3:'Nên nhớ'};
function insights(){ return alive(db.insights); }

/* Module 1 trước. Trong cùng module: theo thứ tự mình tự xếp (ord); câu
   chưa từng xếp — vừa ghi, hay vừa chuyển module — nằm cuối, theo ngày ghi.
   Không xếp theo lần sửa gần nhất: sửa một chữ mà câu nhảy chỗ thì số thứ
   tự vô nghĩa. */
const insightOrd = o => typeof o.ord === 'number' ? o.ord : 1e9;
const insightCmp = (a, b) => (a.lv - b.lv) || (insightOrd(a) - insightOrd(b))
  || String(a.createdAt || '').localeCompare(String(b.createdAt || ''))
  || String(a.id).localeCompare(String(b.id));
/* Câu không gắn mảng nào là câu dùng chung — đang lọc Barbershop thì nó
   vẫn phải hiện, chứ không biến mất. */
function insightList(areaId, off){
  const A = areaId === undefined ? 'all' : areaId;
  return insights()
    .filter(o => A === 'all' || !o.areaId || o.areaId === A)
    .filter(o => !!o.off === !!off)
    .sort(insightCmp);
}
/* ============================================================
   SỔ CAM KẾT — "không ngoại lệ"
   Những điều hai vợ chồng đã thống nhất sẽ không tái phạm. Cam kết loại
   "không ngoại lệ" thì tái phạm vì bất kỳ lý do gì cũng là sai: lúc ghi lại
   chỉ hỏi chuyện gì đã xảy ra, không có ô lý do để bào chữa. Thước đo là số
   ngày giữ được lời kể từ lúc hứa (hoặc từ lần tái phạm gần nhất).
   ============================================================ */
const PLEDGE_WHO = {vo:'Vợ', minh:'Mình', ca2:'Cả hai vợ chồng'};
function pledges(){ return alive(db.pledges); }
/* cam kết không gắn mảng là chuyện chung — lọc mảng nào cũng vẫn hiện.
   off = true: lấy những cam kết đã cất, mới cất nằm trên. */
function pledgeList(areaId, off){
  const A = areaId === undefined ? 'all' : areaId, day = off ? 'offAt' : 'date';
  return pledges().filter(o => A === 'all' || !o.areaId || o.areaId === A)
    .filter(o => !!o.off === !!off)
    .sort((a, b) => String(b[day]).localeCompare(String(a[day])) || String(b.id).localeCompare(String(a.id)));
}
const pledgeSlips = o => (o.slips || []).slice().sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
/* Đang giữ được bao nhiêu ngày, và lâu nhất từng giữ được bao nhiêu ngày.
   Tái phạm ngay hôm hứa vẫn tính là một lần, chuỗi về 0. Mọi thứ đếm từ ngày
   hứa: dời ngày hứa về sau (hứa lại từ đầu) thì mấy lần cũ vẫn nằm trong sổ
   nhưng không tính vào lời hứa mới. Đã cất thì dừng đếm ở ngày cất.
   wait = còn mấy ngày nữa mới bắt đầu, cho lời hứa hẹn trước ("từ đầu năm sau"). */
function pledgeStats(o){
  const end = o.off && o.offAt ? o.offAt : today();
  const sl = pledgeSlips(o).filter(x => x.date >= o.date && x.date <= end);
  const marks = [o.date, ...sl.map(x => x.date)];
  const gap = (a, b) => Math.max(0, Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000));
  const now = gap(marks[marks.length - 1], end), by = {};
  let best = now;
  for (let i = 1; i < marks.length; i++) best = Math.max(best, gap(marks[i - 1], marks[i]));
  sl.forEach(x => { if (x.by) by[x.by] = (by[x.by] || 0) + 1; });
  return {now, best, slips:sl.length, last:sl.length ? sl[sl.length - 1].date : '', by,
          wait:Math.max(0, dayDiff(o.date))};
}
/* ============================================================
   CÂN NẶNG
   Cân mỗi sáng lên xuống 0,5–1,5 kg chỉ vì nước, muối, bữa tối hôm trước —
   không phải mỡ. Lấy hiệu của hai lần cân lẻ thì con số nhảy loạn, hôm nay
   "tăng 1 kg" mai "giảm 1,2 kg", nhìn mãi thì nản. Nên mọi thứ đọc ra
   (thay đổi, tốc độ, ngày về đích) đều dựa trên ĐƯỜNG XU HƯỚNG hoặc trung
   bình cả tuần/tháng; từng lần cân chỉ là chấm mờ phía sau.
   ============================================================ */
const WEIGHT_ALPHA = 0.1;        // mỗi lần cân kéo đường xu hướng đi 10% quãng lệch
const wId = d => 'w' + d;
const fmtKg = v => (Math.round(v * 10) / 10).toLocaleString('vi-VN', {minimumFractionDigits:1, maximumFractionDigits:1});
/* dấu theo số ĐÃ làm tròn — không thì −0,04 hiện thành "−0,0" */
const fmtDelta = v => { const r = Math.round(v * 10) / 10; return (r > 0 ? '+' : r < 0 ? '−' : '±') + fmtKg(Math.abs(r)); };
/* "72,4" hay "72.4" đều được — bàn phím điện thoại Việt hay ra dấu phẩy */
const parseKg = v => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isNaN(n) ? 0 : Math.round(n * 10) / 10; };
function weights(){
  return alive(db.weights).slice().sort((a, b) => a.date.localeCompare(b.date));
}
const weightGoal = () => alive(db.wgoal).find(g => g.id === 'goal' && g.target > 0) || null;
/* Câu tự nhắc nằm ngay trên mục tiêu. Bản ghi riêng (id 'motto') chứ không
   dính vào mục tiêu — bỏ mục tiêu không kéo câu này đi theo. Chưa từng sửa
   thì dùng câu mặc định; xoá trắng là tắt hẳn. Mỗi dòng (hoặc mỗi đoạn cách
   nhau bằng " - ") là một câu riêng. */
const WEIGHT_MOTTO = 'TAO LÀ 1 FITNESS MODEL\nTAO LÀ 1 THẰNG 6 MÚI\nTAO LÀ ĐỈNH CAO CHO CÁC THẰNG KHÁC NHÌN';
const weightMotto = () => { const m = db.wgoal.find(g => g.id === 'motto'); return m ? m.text : WEIGHT_MOTTO; };
const mottoLines = s => String(s || '').split(/\n|\s+-\s+/).map(x => x.trim()).filter(Boolean);

/* Xu hướng từng ngày, từ lần cân đầu tới hôm nay. Ngày không cân thì giữ
   nguyên — không bịa ra số, chỉ là đường xu hướng không có gì để kéo. */
function weightTrend(){
  const list = weights(); if (!list.length) return [];
  const by = new Map(list.map(w => [w.date, w.kg]));
  const notes = new Map(list.filter(w => w.note).map(w => [w.date, w.note]));
  const out = []; let t = list[0].kg;
  const end = today() > list[list.length - 1].date ? today() : list[list.length - 1].date;
  for (let d = list[0].date, i = 0; d <= end && i < 4000; d = addDays(d, 1), i++){
    if (by.has(d)) t += WEIGHT_ALPHA * (by.get(d) - t);
    out.push({date:d, kg:by.has(d) ? by.get(d) : null, trend:t, note:notes.get(d) || ''});
  }
  return out;
}
/* Tốc độ kg/ngày trên các lần cân trong N ngày gần nhất (hồi quy tuyến tính).
   Cần ít nhất 4 lần cân trải trên 7 ngày — ít hơn thì con số chỉ là nhiễu. */
function weightRate(days){
  const from = addDays(today(), -days);
  const pts = weights().filter(w => w.date > from);
  if (pts.length < 4) return null;
  const x0 = new Date(pts[0].date + 'T00:00:00').getTime();
  const xs = pts.map(w => (new Date(w.date + 'T00:00:00').getTime() - x0) / 86400000), ys = pts.map(w => w.kg);
  if (xs[xs.length - 1] < 7) return null;
  const n = xs.length, mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
  let num = 0, den = 0;
  xs.forEach((x, i) => { num += (x - mx) * (ys[i] - my); den += (x - mx) * (x - mx); });
  return den ? num / den : null;
}
/* Còn bao nhiêu ngày tới mục tiêu với một tốc độ cho trước.
   null = đang đi ngược hướng hoặc gần như đứng yên (dưới 0,05 kg/tuần). */
function weightEta(now, target, rate){
  if (rate === null || rate === undefined) return null;
  const need = target - now;
  if (Math.abs(need) < 0.05) return 0;
  if (Math.abs(rate) * 7 < 0.05 || Math.sign(rate) !== Math.sign(need)) return null;
  return Math.ceil(need / rate);
}
/* Gom theo tuần (thứ 2 → CN) hoặc theo tháng: trung bình các lần cân trong
   kỳ, và chênh với kỳ trước CÓ cân. Mới nhất lên trước. */
function weightPeriods(kind, max){
  const key = w => {
    if (kind === 'month') return w.date.slice(0, 7);
    const d = new Date(w.date + 'T00:00:00'), back = (d.getDay() + 6) % 7;
    return addDays(w.date, -back);
  };
  const m = new Map();
  weights().forEach(w => { const k = key(w); if (!m.has(k)) m.set(k, []); m.get(k).push(w.kg); });
  const rows = [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]))
    .map(([k, v]) => ({key:k, n:v.length, avg:v.reduce((a, b) => a + b) / v.length}));
  rows.forEach((r, i) => { r.delta = i ? r.avg - rows[i - 1].avg : null; });
  return rows.reverse().slice(0, max || 12);
}

/* Mục hành trình này đã được đưa sang sổ chưa */
const insightOfJourney = jid => insights().find(o => o.jId === jid) || null;

/* ============================================================
   DỊP & LỄ
   Ngày lưu dạng ngày/tháng + loại lịch (dương hoặc âm), lặp mỗi năm.
   ============================================================ */
const OCCASION_PRESETS = [
  {title:'Tết Nguyên Đán',      cal:'lunar', day:1,  month:1,  remind:21},
  {title:'Rằm tháng Giêng',     cal:'lunar', day:15, month:1,  remind:5},
  {title:'Giỗ Tổ Hùng Vương',   cal:'lunar', day:10, month:3,  remind:5},
  {title:'Tết Đoan Ngọ',        cal:'lunar', day:5,  month:5,  remind:5},
  {title:'Lễ Vu Lan',           cal:'lunar', day:15, month:7,  remind:7},
  {title:'Tết Trung Thu',       cal:'lunar', day:15, month:8,  remind:10},
  {title:'Ông Công ông Táo',    cal:'lunar', day:23, month:12, remind:5},
  {title:'Tết Dương lịch',      cal:'solar', day:1,  month:1,  remind:5},
  {title:'Ngày Thầy thuốc VN',  cal:'solar', day:27, month:2,  remind:5},
  {title:'Quốc tế Phụ nữ 8/3',  cal:'solar', day:8,  month:3,  remind:7},
  {title:'Quốc tế Thiếu nhi',   cal:'solar', day:1,  month:6,  remind:5},
  {title:'Doanh nhân Việt Nam', cal:'solar', day:13, month:10, remind:5},
  {title:'Phụ nữ Việt Nam 20/10', cal:'solar', day:20, month:10, remind:7},
  {title:'Ngày Nhà giáo 20/11', cal:'solar', day:20, month:11, remind:7},
  {title:'Giáng sinh',          cal:'solar', day:24, month:12, remind:7}
];

/* ngày dương kế tiếp của một dịp + số ngày còn lại */
function occasionNext(o){
  const iso = o.cal === 'lunar' ? nextLunarDate(o.day, o.month) : nextSolarDate(o.day, o.month);
  return iso ? {iso, d:dayDiff(iso)} : null;
}
function upcomingOccasions(win){
  const w = (win == null ? 60 : win);
  return occasions().map(o => {
    const n = occasionNext(o);
    return n ? {o, iso:n.iso, d:n.d} : null;
  }).filter(x => x && x.d <= w).sort((a,b) => a.d - b.d);
}
/* dịp đang tới hạn nhắc (theo số ngày báo trước của từng dịp) */
function dueOccasions(){
  return upcomingOccasions(400).filter(x => x.d <= (x.o.remind ?? 7));
}

/* ---- gợi ý mức quà ----
   Ưu tiên theo lịch sử tặng cho chính người đó vào chính dịp đó.
   Không có lịch sử thì lấy mức trung bình đã tặng người đó, rồi tới
   mức mặc định theo nhóm. Nếu đang nợ ân tình nhiều hơn thì nâng lên
   cho bằng phần đang nợ.                                            */
const TIER_GIFT = {S:1000000, S2:800000, A:700000, B:400000, C:200000};
function roundGift(n){
  if (n <= 0) return 0;
  const step = n >= 2000000 ? 500000 : n >= 500000 ? 100000 : 50000;
  return Math.round(n/step)*step;
}
function suggestGift(personId, occasionTitle){
  const p = people().find(x => x.id === personId);
  if (!p) return null;
  const out = giftsOf(personId).filter(g => g.dir === 'out' && g.value > 0);
  const key = String(occasionTitle||'').toLowerCase();
  const same = key ? out.filter(g => (g.occasion||'').toLowerCase().includes(key)
                                  || key.includes((g.occasion||'').toLowerCase()) && g.occasion) : [];
  const avg = a => Math.round(a.reduce((s,g) => s + g.value, 0)/a.length);

  let base, why;
  if (same.length){ base = avg(same); why = `lần trước tặng ${moneyShort(same[same.length-1].value)}`; }
  else if (out.length){ base = avg(out); why = `trung bình bạn tặng ${moneyShort(base)}`; }
  else { base = TIER_GIFT[p.tier]; why = `mức thường thấy cho nhóm ${p.tier}`; }

  const debt = balance(personId).diff;
  if (debt > base){ return {amount:roundGift(debt), why:`đang nợ ${moneyShort(debt)} ân tình`}; }
  return {amount:roundGift(base), why};
}

/* ============================================================
   LỊCH — gom mọi thứ rơi vào khoảng ngày, theo từng ngày
   Trả về { 'YYYY-MM-DD': [ {kind, title, color, id, ...} ] }
   ============================================================ */
function calendarMap(from, to, areaId){
  const map = {};
  const put = (iso, ev) => { (map[iso] = map[iso] || []).push(ev); };
  const colorOf = id => (areaOf(id) || {}).color || 'var(--acc)';

  byArea(tasks(), areaId || 'all').forEach(t => {
    /* kỳ hiện tại nằm ở ngày ĐÃ dời riêng (nếu có), không phải ở hạn gốc */
    const seen = new Set(), cur = taskDay(t);
    taskDatesIn(t, from, to).forEach(d => {
      seen.add(d);
      const ghost = !!t.repeat && d !== cur;     // kỳ lặp trong tương lai
      /* Mang theo cả bản ghi để lịch vẽ được ba dấu ▲ ‼ ⚑ — nhưng CHỈ ở kỳ
         hiện tại. Kỳ lặp tháng sau mà cắm cờ "trễ" thì nó nói dối: cái trễ
         là kỳ này, không phải kỳ đó. */
      put(d, {kind:'task', id:t.id, title:t.title, color:colorOf(t.areaId),
              done:t.done, prio:t.prio, repeat:t.repeat, ghost, t: ghost ? null : t,
              canTick: !ghost});                 // chỉ tick được kỳ hiện tại
    });
    /* việc lặp không giữ trạng thái "done", nên lấy lịch sử hoàn thành
       để lịch còn ghi lại được những buổi đã làm */
    if (t.repeat) (t.doneLog || []).forEach(d => {
      if (d < from || d > to || seen.has(d)) return;
      seen.add(d);
      put(d, {kind:'task', id:t.id, title:t.title, color:colorOf(t.areaId),
              done:true, repeat:t.repeat, record:true, canTick:false});
    });
  });

  byArea(cards(), areaId || 'all').forEach(c => {
    if (c.due && c.due >= from && c.due <= to)
      put(c.due, {kind:'card', id:c.id, title:c.title, color:colorOf(c.areaId),
                  done:c.col === 'done', who:cardWho(c), canTick:true});
  });

  occasions().forEach(o =>
    occasionDatesIn(o, from, to).forEach(d => put(d, {
      kind:'occasion', id:o.id, title:o.title, color:'var(--acc2)', cal:o.cal})));

  people().forEach(p =>
    birthdayDatesIn(p, from, to).forEach(d => put(d, {
      kind:'birthday', id:p.id, title:'Sinh nhật ' + p.name, color:'var(--A)'})));

  staff().forEach(s2 =>
    birthdayDatesIn(s2, from, to).forEach(d => put(d, {
      kind:'staffBirthday', id:s2.id, title:'Sinh nhật ' + s2.name + ' (nhân viên)', color:'var(--acc)'})));

  /* Việc lặp hằng ngày rất dễ chiếm hết chỗ hiển thị của ô, nên xếp
     dịp và sinh nhật lên trước, kỳ lặp tương lai xuống cuối. */
  const rank = e => e.kind === 'occasion' ? 0 : (e.kind === 'birthday' || e.kind === 'staffBirthday') ? 1
                  : e.done ? 5 : e.ghost ? 4 : e.kind === 'card' ? 2 : 3;
  Object.keys(map).forEach(d => map[d].sort((a,b) => rank(a) - rank(b)));
  return map;
}

/* ============================================================
   TÌM KIẾM TOÀN CỤC — bỏ dấu, xuyên mọi loại dữ liệu
   ============================================================ */
function searchAll(q, limit){
  const k = norm(q);
  if (!k) return [];
  const hit = (...parts) => norm(parts.filter(Boolean).join(' ')).includes(k);
  const out = [];
  const areaName = id => (areaOf(id) || {}).name || '';

  people().forEach(p => { if (hit(p.name, p.note, p.tags, areaName(p.areaId),
      (p.logs||[]).map(l => l.text).join(' ')))
    out.push({kind:'person', id:p.id, title:p.name,
      sub:`${p.tier} · ${TIERS[p.tier].name}` + (p.lastContact ? ' · gặp ' + agoText(p.lastContact) : ''),
      color:TIERS[p.tier].color}); });

  tasks().forEach(t => { if (hit(t.title, t.note, areaName(t.areaId)))
    out.push({kind:'task', id:t.id, title:t.title,
      sub:(t.done ? 'đã xong' : t.due ? dueText(taskSortDay(t)) : 'không hạn')
          + (areaName(t.areaId) ? ' · ' + areaName(t.areaId) : ''),
      color:(areaOf(t.areaId)||{}).color || 'var(--ok)'}); });

  /* Việc hằng ngày dùng chung bản ghi với lời nhắc lặp lại — trước nay tìm
     không ra vì searchAll bỏ sót hẳn, dù nhãn đã có sẵn trong KIND_LABEL. */
  reminders().forEach(r => { if (hit(r.title, r.note, areaName(r.areaId)))
    out.push({kind:'reminder', id:r.id, title:r.title,
      sub:daysText(r.days) + ' · ' + r.time + ' · ' + fmtDur(remMins(r)) + (r.enabled ? '' : ' · đang tắt'),
      color:(areaOf(r.areaId)||{}).color || 'var(--warn)'}); });

  /* Bài học tìm được thì mới có ích. Ghi xong cất đi không đọc lại thì đó
     là nhật ký, không phải học. */
  journeys().forEach(o => { if (hit(o.title, o.story, o.who, o.root, o.fix, o.lesson, areaName(o.areaId)))
    out.push({kind:'journey', id:o.id, title:o.title || (JOURNEY_KIND[o.kind] || ''),
      sub:JOURNEY_KIND[o.kind] + ' · ' + fmtDate(o.date) +
          (o.lesson ? ' · ' + String(o.lesson).slice(0, 60) : ''),
      color:(areaOf(o.areaId)||{}).color || 'var(--ok)'}); });

  insights().forEach(o => { if (hit(o.text, o.why, areaName(o.areaId)))
    out.push({kind:'insight', id:o.id, title:o.text,
      sub:'Sổ bài học · ' + (o.off ? 'không còn đúng' : 'Module ' + o.lv),
      color:(areaOf(o.areaId)||{}).color || 'var(--acc)'}); });

  pledges().forEach(o => { if (hit(o.text, o.story, o.consequence, areaName(o.areaId),
      o.slips.map(x => x.note).join(' '))){
    const n = pledgeStats(o).slips;
    out.push({kind:'pledge', id:o.id, title:o.text,
      sub:'Cam kết · ' + PLEDGE_WHO[o.who] + ' · từ ' + fmtDate(o.date) +
          (n ? ' · tái phạm ' + n + ' lần' : '') + (o.off ? ' · đã cất' : ''),
      color:'var(--bad)'});
  }});

  ideas().forEach(i => { const g = ideaGroupOf(i);
    if (hit(i.title, i.detail, i.plan, g && g.name))
    out.push({kind:'idea', id:i.id, title:i.title,
      sub:(i.star ? '★ ' : '') + 'Ý tưởng · ' + (ideaDone(i) ? 'đã hoàn thành' : g ? g.name : 'chưa xếp mục'), color:'var(--warn)'}); });

  cards().forEach(c => { if (hit(c.title, c.desc, cardWho(c), areaName(c.areaId)))
    out.push({kind:'card', id:c.id, title:c.title,
      sub:(COLS.find(x => x.id === c.col)||{}).label + (cardWho(c) ? ' · ' + cardWho(c) : ''),
      color:(areaOf(c.areaId)||{}).color || 'var(--acc)'}); });

  occasions().forEach(o => { if (hit(o.title, o.note)){
    const n = occasionNext(o);
    out.push({kind:'occasion', id:o.id, title:o.title,
      sub:n ? fmtDate(n.iso) + ' · còn ' + n.d + ' ngày' : '', color:'var(--acc2)'});
  }});

  gifts().forEach(g => { if (hit(g.title, g.occasion, g.note)){
    const p = people().find(x => x.id === g.personId); if (!p) return;
    out.push({kind:'gift', id:g.personId, title:g.title,
      sub:`${g.dir === 'in' ? 'nhận từ' : 'tặng'} ${p.name} · ${money(g.value)}`,
      color:'var(--tx3)'});
  }});

  return limit ? out.slice(0, limit) : out;
}
const KIND_LABEL = {person:'Người', task:'Việc', idea:'Ý tưởng', card:'Thẻ giao việc',
                    occasion:'Dịp', gift:'Trao đổi', birthday:'Sinh nhật',
                    staffBirthday:'Sinh nhật nhân viên', reminder:'Việc hằng ngày',
                    journey:'Hành trình', insight:'Bài học', pledge:'Cam kết'};

/* ============================================================
   SỔ TIỀN — gom mọi khoản đã ghi trong app về một dòng chảy
   Chi: quà mình tặng, món trả lại, tiền ngoài luồng đã trả cho nhân viên.
   Nhận: quà người khác tặng mình (không phải tiền mặt, chỉ để đối chiếu).
   ============================================================ */
function cashFlow(from, to){
  const out = [], inc = [];
  gifts().forEach(g => {
    const p = people().find(x => x.id === g.personId);
    const who = p ? p.name : '—';
    if (g.dir === 'out' && g.date >= from && g.date <= to && g.value)
      out.push({date:g.date, group:'quan hệ', title:g.title, who, amount:g.value,
                occasion:g.occasion || '', personId:g.personId});
    if (g.repay && g.repay.date >= from && g.repay.date <= to && g.repay.value)
      out.push({date:g.repay.date, group:'quan hệ', title:g.repay.title + ' (trả lại)', who,
                amount:g.repay.value, occasion:g.occasion || '', personId:g.personId});
    if (g.dir === 'in' && g.date >= from && g.date <= to && g.value)
      inc.push({date:g.date, group:'quan hệ', title:g.title, who, amount:g.value,
                occasion:g.occasion || '', personId:g.personId});
  });
  cards().forEach(c => {
    if (c.extra && c.extraPaidDate && c.extraPaidDate >= from && c.extraPaidDate <= to && c.extraPay)
      out.push({date:c.extraPaidDate, group:'nhân viên', title:c.title,
                who:cardWho(c) || 'chưa giao', amount:c.extraPay, cardId:c.id});
  });
  out.sort((a,b) => b.date.localeCompare(a.date));
  inc.sort((a,b) => b.date.localeCompare(a.date));
  const sum = a => a.reduce((s,x) => s + x.amount, 0);
  return {
    out, inc,
    totalOut: sum(out),
    totalIn: sum(inc),
    outRelation: sum(out.filter(x => x.group === 'quan hệ')),
    outStaff: sum(out.filter(x => x.group === 'nhân viên'))
  };
}
const monthRange = ym => [ym + '-01', addDays(addMonths(ym + '-01', 1), -1)];
function monthFlow(ym){ const [a,b] = monthRange(ym); return cashFlow(a,b); }
function prevMonth(ym){ return addMonths(ym + '-01', -1).slice(0,7); }
function shiftMonth(ym, n){ return addMonths(ym + '-01', n).slice(0,7); }

/* ============================================================
   CÂN BẰNG GIỮA CÁC MẢNG
   Đếm "lượt chạm" trong N ngày qua: việc hoàn thành, thẻ giao việc
   được động tới, ghi nhật ký với người thuộc mảng đó.
   ============================================================ */
function areaStats(days){
  const win = addDays(today(), -(days || 7));
  const rows = areas().map(a => ({area:a, touch:0, open:0, late:0, last:null}));
  const other = {area:{id:'', name:'Chưa gắn mảng', color:'var(--tx3)'}, touch:0, open:0, late:0, last:null};
  const find = id => rows.find(r => r.area.id === id) || other;
  const hit = (id, date) => {
    const r = find(id); r.touch++;
    if (date && (!r.last || date > r.last)) r.last = date;
  };

  tasks().forEach(t => {
    if (!t.done) { find(t.areaId).open++; if (t.due && dayDiff(taskDay(t)) < 0) find(t.areaId).late++; }
    const log = t.doneLog || (t.doneAt ? [t.doneAt] : []);
    log.forEach(d => { if (d >= win) hit(t.areaId, d); });
  });
  cards().forEach(c => {
    const upd = localDay(c.updatedAt);
    if (c.col !== 'done'){ find(c.areaId).open++; if (c.due && dayDiff(c.due) < 0) find(c.areaId).late++; }
    if (upd >= win) hit(c.areaId, upd);
  });
  people().forEach(p => (p.logs||[]).forEach(l => { if (l.date >= win) hit(p.areaId, l.date); }));

  const all = rows.concat(other.touch || other.open ? [other] : []);
  const total = all.reduce((s,r) => s + r.touch, 0);
  all.forEach(r => {
    r.pct  = total ? Math.round(r.touch/total*100) : 0;
    r.idle = r.last ? -dayDiff(r.last) : null;      // số ngày chưa đụng tới
  });
  return {rows:all, total, days:days || 7};
}
