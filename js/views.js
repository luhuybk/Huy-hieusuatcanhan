/* ============================================================
   views.js — dựng HTML cho từng màn hình
   ============================================================ */
"use strict";

/* ---------------- mảnh dùng lại ---------------- */
function avatar(p, cls){
  return `<div class="av ${cls||''}" style="background:${TIERS[p.tier].color}">${esc(initials(p.name))}</div>`;
}
function ring(score){
  return `<div class="ring" style="--p:${score};--rc:${careColor(score)}"><i>${score}</i></div>`;
}
function areaChip(id, small){
  const a = areaOf(id); if (!a) return '';
  return `<span class="chip"><span class="sw" style="background:${esc(a.color)}"></span>${esc(a.name)}</span>`;
}
function areaDot(id){
  const a = areaOf(id); if (!a) return '';
  return `<span class="sw" style="display:inline-block;width:8px;height:8px;border-radius:3px;background:${esc(a.color)}"></span>`;
}
function secHd(title, action){
  return `<div class="sec">${esc(title)}<span class="ln"></span>${action||''}</div>`;
}

/* ---------------- SIDEBAR ---------------- */
function renderSide(){
  const st = Sync.status();
  const dotCls = !st.on ? '' : st.state === 'error' ? 'bad' : st.state === 'syncing' ? 'sync' : 'ok';
  const stText = !st.on ? 'Chỉ lưu trên máy này'
               : st.state === 'error' ? 'Đồng bộ lỗi'
               : st.state === 'syncing' ? 'Đang đồng bộ…'
               : st.mode === 'server' ? 'Đã đồng bộ · máy chủ' : 'Đã đồng bộ · ' + st.workspace;

  const nDue  = dueTasks().length;
  const nLate = lateCards().length;
  const nStale = staleP().length;
  const isStaff = db.settings.role === 'staff';

  /* Nhân viên mở link riêng: thêm màn lịch của chính họ. Trước nay họ chỉ
     thấy bảng thẻ — biết có những việc gì, nhưng không biết hôm nay xếp ra
     sao, cái nào trước cái nào. */
  const me = isStaff ? staffByName(db.settings.staffName) : null;
  const navs = isStaff
    ? (me ? [['myday','◷','Lịch của tôi', 0], ['board','▦','Việc của tôi', nLate]]
          : [['board','▦','Việc của tôi', nLate]])
    : [['dash','◉','Tổng quan', nDue + nLate],
       ['inbox','✎','Hộp ghi nhanh', inboxOpen().length],
       ['calendar','▤','Lịch tháng', 0],
       ['people','◍','Quan hệ', nStale],
       ['occasions','🎊','Dịp & lễ', dueOccasions().length],
       ['work','✓','Công việc', tasks().filter(t=>!t.done).length],
       ['daily','🔁','Việc hằng ngày', dailyLeft()],
       ['ideas','💡','Ý tưởng', 0],
       ['journey','🌱','Hành trình', 0],
       ['insights','🧭','Sổ bài học', 0],
       ['pledges','🤝','Cam kết', 0],
       ['weight','⚖︎','Cân nặng', 0],
       ['money','₫','Sổ tiền', 0],
       ['board','▦','Giao việc', nLate],
       ['review','◷','Ôn lại tuần', 0]];

  const as = areas();
  const cnt = id => byArea(tasks().filter(t=>!t.done), id).length
                  + byArea(cards().filter(c=>c.col!=='done'), id).length;

  $('#side').innerHTML = `
    <div class="side-hd">
      <div class="logo">LH</div>
      <div class="grow">
        <div class="nm">Life Hub</div>
        <div class="st"><span class="dot ${dotCls}"></span><span class="ell">${esc(stText)}</span></div>
      </div>
    </div>
    <div class="side-scroll">
      ${navs.map(([id,i,label,badge]) => `
        <button class="navi ${S.view===id||(id==='people'&&S.view==='person')?'on':''}" data-act="nav" data-id="${id}">
          <span class="i">${i}</span>${esc(label)}
          ${badge ? `<span class="b ${id==='dash'&&badge?'hot':''}">${badge}</span>` : ''}
        </button>`).join('')}

      <div class="side-lbl">Mảng việc <button data-act="addArea" title="Thêm mảng">＋</button></div>
      <button class="area-i ${S.area==='all'?'on':''}" data-act="area" data-id="all">
        <span class="sw" style="background:var(--tx3)"></span>Tất cả<span class="n">${cnt('all')}</span></button>
      ${as.map(a => `<button class="area-i ${S.area===a.id?'on':''}" data-act="area" data-id="${a.id}">
        <span class="sw" style="background:${esc(a.color)}"></span><span class="ell">${esc(a.name)}</span>
        <span class="n">${cnt(a.id)}</span></button>`).join('')}
      ${!as.length ? `<div class="dim" style="padding:4px 12px 0;line-height:1.5">
        Ví dụ: Gym, Barbershop, Kinh doanh online…</div>` : ''}
    </div>
    <div class="side-ft">
      <button data-act="theme">${db.settings.theme==='dark'?'☀︎ Sáng':'☾ Tối'}</button>
      <button data-act="nav" data-id="settings">⚙︎ Cài đặt</button>
    </div>`;
}

/* ---------------- TỔNG QUAN ---------------- */
/* ---------------- TỔNG QUAN: TRỤC CẢ TUẦN ----------------
   Đây là màn hình mở ra nhiều nhất trong ngày, nên thứ nằm ở đây phải là
   thứ dùng để sắp xếp — mà sắp xếp thì cần nhìn cả tuần chứ không chỉ hôm
   nay: dời một việc khỏi thứ Sáu là phải biết thứ Bảy đang trống bao nhiêu.
   Dùng thẳng khối của mục Hằng ngày, không dựng bản rút gọn riêng: kéo thả
   được luôn, và hai màn hình không bao giờ lệch nhau vì chúng là một. */
/* Việc đã dời từ ba lần trở lên. Ba nút, không có nút thứ tư nào tên là
   "để đó" — cái đó bấm bằng cách không làm gì cả. */
/* Thẻ của một việc tồn đọng, dùng chung cho Tổng quan và Công việc — hai
   chỗ nói về cùng một việc thì không được nói khác nhau. Ba nút, không có
   nút thứ tư nào tên là "để đó": cái đó bấm bằng cách không làm gì cả. */
function stuckCard(t){
  const tre = stuckLate(t), n = t.pushes || 0, day = taskDay(t);
  return `<div class="card duck" style="margin-bottom:10px">
    <div class="row">
      <div class="grow ell" style="font-weight:650" data-act="editTask" data-id="${t.id}">
        ${areaDot(t.areaId)} ${
        /* Chỉ dấu ▲ ở đây. ‼ và ⚑ là lý do việc này đang nằm trong mục Tồn
           đọng — cắm lại lên từng thẻ thì cả mục cái nào cũng giống cái nào,
           mà dòng ngay dưới đã ghi rõ "trễ 5 ngày · đã dời 4 lần" bằng số.
           Còn ưu tiên cao thì không có chỗ nào khác trong thẻ nói ra. */
        isHot(t) && !t.done ? markHtml(['hot']) + ' ' : ''}${esc(t.title || 'Việc chưa đặt tên')}</div>
      ${n >= PUSH_LIMIT ? `<span class="chip bad">đã dời ${n} lần</span>`
        : tre ? `<span class="chip bad">trễ ${tre} ngày</span>` : ''}
    </div>
    <div class="dim" style="margin-top:6px">${esc(stuckWhy(t))}${
      day ? ' · hạn ' + fmtDate(day) : ''}${
      t.repeat ? ' · ' + esc(repeatText(t)) : ''}${
      t.pushedAt ? ' · dời lần cuối ' + fmtDate(t.pushedAt) : ''}</div>
    <div class="btns" style="margin-top:10px">
      <button class="btn sm grow pri" data-act="splitTask" data-id="${t.id}"
        title="Cắt thành mấy mẩu làm được trong một lần ngồi">✂ Chia nhỏ</button>
      <button class="btn sm grow" data-act="handOffTask" data-id="${t.id}"
        title="Chuyển thành thẻ việc đã giao">→ Giao cho ai</button>
      <button class="btn sm dngr" data-act="dropTask" data-id="${t.id}"
        title="Không làm cũng là một quyết định">Bỏ hẳn</button>
    </div>
  </div>`;
}
/* ---- một dòng của mục "Đã giao đi" ----
   `mode` quyết định thẻ nói gì và cho bấm gì:
     wait — nhân viên báo xong, chờ mình kiểm. Hai nút: duyệt, hoặc trả lại.
     late — quá hạn mà chưa thấy báo. Không có nút "xong" ở đây: mình không
            làm nên mình không tick hộ được, chỉ mở thẻ ra hỏi hoặc lấy về.
     run  — còn trong hạn, chỉ cần biết nó tồn tại. */
function givenRow(c, mode){
  const who = cardWho(c), tre = c.due ? -dayDiff(c.due) : 0, cho = waitDays(c);
  const chip = mode === 'wait'
    ? `<span class="chip warn">báo xong${cho ? ' · chờ ' + cho + ' ngày' : ' hôm nay'}</span>`
    : mode === 'late' ? `<span class="chip bad">trễ ${tre} ngày</span>`
    : c.due ? `<span class="chip">${dueText(c.due)}</span>` : '';
  const sub = [
    who ? esc(who) : 'chưa giao',
    (COLS.find(x => x.id === c.col) || {}).label,
    c.handedAt ? 'mình giao ' + fmtDate(c.handedAt) : '',
    mode !== 'wait' && c.progress ? c.progress + '%' : ''
  ].filter(Boolean).join(' · ');
  return `<div class="card${mode === 'wait' ? ' duck' : ''}" style="margin-bottom:8px">
    <div class="row">
      <div class="av sm" style="background:var(--${mode === 'late' ? 'bad' : mode === 'wait' ? 'warn' : 'acc'})"
        >${esc(initials(who || '?'))}</div>
      <div class="grow ell" style="font-weight:650" data-act="card" data-id="${c.id}">
        ${areaDot(c.areaId)} ${esc(c.title || 'Thẻ chưa đặt tên')}</div>
      ${chip}
    </div>
    <div class="dim" style="margin-top:6px">${sub}</div>
    ${mode === 'wait' ? `<div class="btns" style="margin-top:10px">
      <button class="btn sm grow pri" data-act="okCard" data-id="${c.id}"
        title="Mình đã kiểm, việc đóng lại">✓ Đã kiểm, duyệt</button>
      <button class="btn sm grow" data-act="redoCard" data-id="${c.id}"
        title="Trả về cột Đang làm kèm lý do">↩ Chưa đạt</button>
    </div>` : `<div class="btns" style="margin-top:10px">
      <button class="btn sm grow" data-act="card" data-id="${c.id}">Mở thẻ</button>
      ${c.fromTask ? `<button class="btn sm" data-act="takeBackCard" data-id="${c.id}"
        title="Đưa lại vào danh sách việc của mình">↩ Lấy về</button>` : ''}
    </div>`}
  </div>`;
}
/* ---- mục "Đã giao đi" ----
   Giao xong là việc rời danh sách của mình. Đúng — nhưng rời khỏi danh sách
   rất dễ thành rời khỏi đầu. Mục này là chỗ duy nhất trả lời được câu "mình
   đang chờ ai cái gì".

   Nhóm CHỜ DUYỆT luôn hiện đủ, không bị thu gọn: nó là lý do mục này tồn
   tại. Người ta làm xong rồi, đang chờ mình — mà thu gọn thì mình lại quên
   đúng cái đang chờ mình. */
function givenBlock(A){
  const g = givenCards(A);
  if (!g.n) return '';
  /* So với mốc THU GỌN cố định, không so với `cap` đang thay đổi: lấy cap thì
     mở ra xong nút tự biến mất, và không còn đường nào gấp lại. */
  const FOLD = 4, foldable = g.late.length + g.run.length;
  const cap = S.showGiven ? 99 : FOLD;
  let h = secHd('Đã giao đi — ' + g.n + ' việc', foldable > FOLD
    ? `<button data-act="showGiven">${S.showGiven ? '▲ Thu gọn' : '▼ Xem hết ' + foldable}</button>` : '');
  h += `<div class="dim" style="margin:-4px 0 10px;line-height:1.6">
    Việc đã sang tay người khác. ${g.wait.length
      ? `<b style="color:var(--warn)">${g.wait.length} việc nhân viên báo xong đang chờ bạn kiểm.</b>`
      : 'Chưa có việc nào chờ bạn duyệt.'}</div>`;
  if (g.wait.length){
    h += `<div class="dim" style="margin:0 0 8px;font-weight:650">Chờ bạn kiểm (${g.wait.length})</div>`;
    h += g.wait.map(c => givenRow(c, 'wait')).join('');
  }
  const rest = g.late.map(c => [c, 'late']).concat(g.run.map(c => [c, 'run']));
  if (rest.length){
    h += `<div class="dim" style="margin:12px 0 8px;font-weight:650">Đang ở tay người khác (${
      rest.length})${g.late.length ? ` · <span style="color:var(--bad)">${g.late.length} trễ</span>` : ''}</div>`;
    h += rest.slice(0, cap).map(([c, m]) => givenRow(c, m)).join('');
    if (rest.length > cap)
      h += `<div class="dim" style="margin-top:4px">+${rest.length - cap} việc nữa đang chạy</div>`;
  }
  return h;
}
function dashDucked(A){
  const list = duckedTasks(A);
  if (!list.length) return '';
  let h = secHd('Đang bị né — ' + list.length + ' việc');
  h += `<div class="dim" style="margin:-4px 0 10px;line-height:1.6">
    Dời một hai lần là bận. Dời tới lần thứ ba thì không phải bận nữa.
    Chọn một trong ba đường — <b>bấm "→ Mai" lần thứ ${PUSH_LIMIT + 1}</b> thì
    ngày mai vẫn đúng dòng này thôi.</div>`;
  h += list.slice(0, 5).map(stuckCard).join('');
  if (list.length > 5)
    h += `<div class="dim" style="margin-top:4px">+${list.length - 5} việc nữa cùng cảnh</div>`;
  return h;
}

function dashWeek(A){
  return secHd('Trục cả tuần', `<button data-act="nav" data-id="daily">Hằng ngày →</button>`)
       + dailyWeek(A, true);
}

/* Ba tab. Trước đây mọi thứ xếp một mạch từ trên xuống, nên hộp ghi nhanh
   và dịp sắp tới nằm sau cả trục tuần — muốn xem phải cuộn qua nguyên một
   màn hình, mà thứ phải cuộn mới thấy thì coi như không có. Ba tab, mỗi tab
   một câu hỏi, và con số trên tab cho biết có đáng bấm vào không. */
const DASH_TABS = [['today','Lịch hôm nay'], ['inbox','Ghi nhanh'], ['occ','Dịp sắp tới']];

function dashSoonCount(){
  return dueOccasions().length + allBirthdays(45).filter(x => x.d <= 14).length;
}

/* Tab 1 — sắp xếp: trục tuần, việc đang né, việc đã giao đang trễ. */
function dashToday(A){
  let h = feedNote() + dashWeek(A) + dashDucked(A);
  const lcs = byArea(lateCards(), A);
  if (lcs.length){
    h += secHd('Việc đã giao đang trễ', `<button data-act="nav" data-id="board">Mở bảng</button>`);
    h += lcs.slice(0, 6).map(c => `<div class="item" data-act="card" data-id="${c.id}">
        <div class="av sm" style="background:var(--bad)">${esc(initials(cardWho(c)||'?'))}</div>
        <div class="grow"><div class="t ell">${esc(c.title)}</div>
        <div class="s">${esc(cardWho(c)||'chưa giao')} · ${dueText(c.due)}</div></div>
        ${areaDot(c.areaId)}</div>`).join('');
  }
  /* Việc đến hạn mà KHÔNG lọt vào trục hôm nay — cùng một danh sách hiện hai
     lần trên một màn hình là hai chỗ để lệch nhau, và hai lần phải đọc. */
  const onBoard = new Set(todayItems(A).filter(x => x.kind === 'task').map(x => x.t.id)
    .concat(todayUnscheduled(A).map(t => t.id)));
  const dueRest = byArea(dueTasks(), A).filter(t => !onBoard.has(t.id));
  if (dueRest.length){
    h += secHd('Việc đến hạn — chưa nằm trong hôm nay');
    h += dueRest.sort((a,b) => (a.due||'').localeCompare(b.due||'')).slice(0,8).map(taskItem).join('');
  }
  return h;
}

/* Tab 2 — hộp ghi nhanh, lần này hiện đủ chứ không cắt còn ba dòng. */
function dashInbox(){
  const inb = inboxOpen();
  if (!inb.length) return `<div class="empty" style="padding:34px 22px">
    <b>Hộp ghi nhanh đang trống</b>
    Bấm ✎ trên thanh trên cùng để ném nhanh một mẩu vào đây,
    khỏi phải quyết định nó là việc hay ý tưởng ngay lúc đó.</div>`;
  let h = secHd('Chờ phân loại (' + inb.length + ')',
    `<button data-act="nav" data-id="inbox">Mở hộp đầy đủ →</button>`);
  h += `<div class="dim" style="margin:-4px 0 10px;line-height:1.6">
    Đẩy từng mẩu về đúng chỗ: việc, ý tưởng, thẻ giao việc, hay nhật ký của một người.</div>`;
  /* Dùng thẳng thẻ của mục Ghi nhanh, kèm nguyên sáu nút phân loại: mở tab
     ra là phân loại được luôn, không phải bấm thêm một lần nữa để sang màn
     khác rồi mới làm được việc. */
  h += inb.map(inboxCard).join('');
  return h;
}

/* Tab 3 — người và dịp: thứ có ngày giờ riêng, lỡ là lỡ hẳn. */
function dashOcc(A){
  let h = '';
  const occs = dueOccasions();
  if (occs.length){
    h += secHd('Dịp sắp tới', `<button data-act="nav" data-id="occasions">Xem tất cả</button>`);
    h += occs.slice(0, 6).map(occasionCard).join('');
  }
  const bdays = allBirthdays(45);
  if (bdays.length){
    h += secHd('Sinh nhật sắp tới (' + bdays.length + ')');
    h += bdays.slice(0, 10).map(x => `<div class="item"
        data-act="${x.kind === 'staff' ? 'staffPage' : 'person'}" data-id="${x.id}">
        <div class="av" style="background:${x.kind === 'staff' ? 'var(--acc)' : TIERS[x.tier].color}${
          x.kind === 'staff' ? ';color:#fff' : ''}">${esc(initials(x.name))}</div>
        <div class="grow"><div class="t ell">${esc(x.name)}</div>
        <div class="s">${fmtDate(x.birthday)} · ${esc(x.sub)}${x.kind === 'staff' ? ' · nhân viên' : ''}</div></div>
        <span class="chip ${x.d<=7?'warn':''}">${x.d===0?'hôm nay 🎂':'còn '+x.d+' ngày'}</span></div>`).join('');
  }
  /* gợi ý chạm nhẹ — chống vô tâm */
  const touch = staleP().slice().sort((a,b) =>
      (TIER_KEYS.indexOf(a.p.tier) - TIER_KEYS.indexOf(b.p.tier)) || (b.over - a.over)).slice(0,5);
  if (touch.length){
    h += secHd('Nên hỏi thăm ai');
    h += `<div class="card" style="padding:12px">
      <div class="dim" style="margin-bottom:10px">Những người đang cách chu kỳ chăm sóc xa nhất. Một tin nhắn là đủ.</div>
      ${touch.map(x => `<div class="row" style="padding:7px 0">
        ${avatar(x.p,'sm')}
        <div class="grow"><div class="ell" style="font-weight:600;font-size:14px">${esc(x.p.name)}</div>
        <div class="dim">${x.p.lastContact ? agoText(x.p.lastContact) : 'chưa ghi nhận lần nào'} · trễ ${x.over} ngày so với nhóm ${x.p.tier}</div></div>
        <button class="btn sm" data-act="quickLog" data-id="${x.p.id}">Ghi nhật ký</button>
      </div>`).join('')}
    </div>`;
  }
  const debts = people().map(p => ({p, b:balance(p.id)})).filter(x => x.b.diff > 0)
                  .sort((a,b) => b.b.diff - a.b.diff);
  if (debts.length){
    h += secHd('Ân tình chưa trả lại');
    h += debts.slice(0,6).map(x => `<div class="item" data-act="person" data-id="${x.p.id}">
        ${avatar(x.p)}<div class="grow"><div class="t ell">${esc(x.p.name)}</div>
        <div class="s">${x.b.open} món chưa cân lại</div></div>
        <span class="chip bad">${moneyShort(x.b.diff)}</span></div>`).join('');
  }
  return h || `<div class="empty" style="padding:34px 22px"><b>Chưa có dịp nào sắp tới</b>
    Thêm ngày sinh cho người quen, hoặc tạo một dịp trong mục Dịp & Lễ.</div>`;
}

function vDash(){
  const A = S.area;
  const due   = byArea(dueTasks(), A);
  const doing = byArea(cards().filter(c => c.col === 'doing' || c.col === 'assigned'), A);
  const totalDebt = people().map(p => balance(p.id).diff).filter(d => d > 0)
                      .reduce((a,b) => a + b, 0);

  if (!people().length && !tasks().length && !cards().length){
    return `<div class="empty" style="padding-top:60px">
        <b style="font-size:19px">Chào bạn 👋</b>
        Chưa có dữ liệu nào. Bắt đầu từ đâu cũng được.
        <div class="btns" style="justify-content:center;margin-top:18px">
          <button class="btn pri" data-act="addPerson">+ Thêm người</button>
          <button class="btn" data-act="addTask">+ Thêm việc</button>
          <button class="btn" data-act="seed">Dùng dữ liệu mẫu</button>
        </div></div>`;
  }

  let h = `<div class="stats">
    <div class="stat"><div class="v">${people().length}</div><div class="l">Quan hệ</div></div>
    <div class="stat"><div class="v" style="${due.length?'color:var(--warn)':''}">${due.length}</div><div class="l">Đến hạn</div></div>
    <div class="stat"><div class="v">${doing.length}</div><div class="l">Đang giao</div></div>
    <div class="stat"><div class="v" style="${totalDebt?'color:var(--bad)':''}">${moneyShort(totalDebt)}</div><div class="l">Nợ ân tình</div></div>
  </div>`;

  const n = {today: byArea(todayItems(A), A).filter(x => !x.done && x.kind !== 'feed').length
                  + todayUnscheduled(A).filter(t => !taskDoneToday(t)).length,
             inbox: inboxOpen().length,
             occ:   dashSoonCount()};
  h += `<div class="tabs" style="margin-top:14px">` + DASH_TABS.map(([id, lb]) =>
    `<button class="tab ${S.dashtab === id ? 'on' : ''}" data-act="dashtab" data-id="${id}">${lb}${
      n[id] ? `<span class="n">${n[id]}</span>` : ''}</button>`).join('') + `</div>`;

  return h + (S.dashtab === 'inbox' ? dashInbox()
            : S.dashtab === 'occ'   ? dashOcc(A)
            : dashToday(A));
}

/* ---------------- QUAN HỆ ---------------- */
function personCard(p){
  const b = balance(p.id);
  const sc = careScore(p);
  const bd = nextBirthday(p.birthday);
  return `<div class="pcard" data-act="person" data-id="${p.id}">
    <div class="bandtop" style="background:${TIERS[p.tier].color}"></div>
    <div class="row" style="justify-content:space-between;align-items:flex-start">
      ${avatar(p)}${ring(sc)}
    </div>
    <div class="nm ell">${esc(p.name)}</div>
    <div class="sub ell">${p.lastContact ? 'gặp ' + agoText(p.lastContact) : 'chưa ghi nhận'}</div>
    <div class="foot">
      ${bd !== null && bd <= 30 ? `<span class="chip ${bd<=7?'warn':''}">🎂 ${bd===0?'hôm nay':bd+'n'}</span>` : ''}
      ${b.diff > 0 ? `<span class="chip bad">nợ ${moneyShort(b.diff)}</span>` : ''}
      ${b.diff < 0 ? `<span class="chip ok">+${moneyShort(-b.diff)}</span>` : ''}
      ${p.areaId ? areaChip(p.areaId) : ''}
    </div>
  </div>`;
}
function vPeople(){
  return `<input class="search" id="q" placeholder="Tìm tên, ghi chú, nhãn…" value="${esc(S.q)}">
    <div id="plist">${peopleRows()}</div>`;
}
/* Tách khỏi ô tìm: gõ tới đâu chỉ thay phần này. Dựng lại cả ô đang gõ thì bộ
   gõ tiếng Việt đứt giữa chừng — "đ" thành "dd", tìm "Đạt" không ra ai. */
function peopleRows(){
  let list = people(), h = '';
  if (S.q){ const q = norm(S.q);
    list = list.filter(p => norm(p.name+' '+(p.note||'')+' '+(p.tags||'')+' '+((areaOf(p.areaId)||{}).name||'')).includes(q)); }

  const totals = TIER_KEYS.map(k => list.filter(p => p.tier === k).length);
  if (!list.length)
    return `<div class="empty"><b>Không tìm thấy ai</b>Bấm nút + để thêm người mới.</div>`;

  TIER_KEYS.forEach((k, idx) => {
    const grp = list.filter(p => p.tier === k)
                    .sort((a,b) => careScore(a) - careScore(b) || a.name.localeCompare(b.name,'vi'));
    const t = TIERS[k];
    h += `<div class="tierhd">
        <div class="bdg" style="background:${t.color}">${k}</div>
        <div><div class="tt">${esc(t.name)}</div><div class="dd">${esc(t.desc)} · nhắc mỗi ${t.ping} ngày</div></div>
        <span class="ln"></span>
        <span class="chip">${totals[idx]}</span>
      </div>`;
    h += grp.length
      ? `<div class="pgrid">${grp.map(personCard).join('')}</div>`
      : `<div class="dim" style="padding:4px 2px 6px">Chưa có ai trong nhóm này.</div>`;
  });
  return h;
}

function vPerson(){
  const p = people().find(x => x.id === S.personId);
  if (!p){ S.view = 'people'; return vPeople(); }
  const b  = balance(p.id);
  const gs = giftsOf(p.id).sort((x,y) => (y.date||'').localeCompare(x.date||''));
  const bd = nextBirthday(p.birthday);
  const sc = careScore(p);
  const logs = (p.logs||[]).slice().sort((a,b) => (b.date||'').localeCompare(a.date||''));

  let h = `<div class="card">
    <div class="row" style="align-items:flex-start">
      ${avatar(p,'lg')}
      <div class="grow" style="padding-top:2px">
        <div style="font-size:19px;font-weight:700;letter-spacing:-.3px">${esc(p.name)}</div>
        <div class="row" style="gap:6px;margin-top:7px;flex-wrap:wrap">
          <span class="chip" style="background:${TIERS[p.tier].color};color:#12151b">${p.tier} · ${TIERS[p.tier].name}</span>
          ${p.birthday ? `<span class="chip">🎂 ${fmtDate(p.birthday)}${bd!==null&&bd<=45?` · còn ${bd}n`:''}</span>` : ''}
          ${p.tags ? `<span class="chip">${esc(p.tags)}</span>` : ''}
          ${areaChip(p.areaId)}
        </div>
      </div>
      ${ring(sc)}
    </div>
    ${p.note ? `<div class="muted" style="margin-top:12px;font-size:13.5px">${nl(p.note)}</div>` : ''}
    <div class="btns" style="margin-top:14px">
      <button class="btn sm pri" data-act="quickLog" data-id="${p.id}">✎ Ghi nhật ký</button>
      ${p.phone ? `<a class="btn sm" href="tel:${esc(p.phone)}">📞 Gọi</a>` : ''}
      <button class="btn sm" data-act="editPerson" data-id="${p.id}">Sửa</button>
      <button class="btn sm" data-act="chTier" data-id="${p.id}">Đổi nhóm</button>
      <button class="btn sm dngr" data-act="delPerson" data-id="${p.id}">Xoá</button>
    </div>
    <div class="dim" style="margin-top:11px">
      Chăm sóc ${sc}/100 · liên lạc gần nhất ${p.lastContact ? agoText(p.lastContact)+' ('+fmtDate(p.lastContact)+')' : 'chưa ghi nhận'}
    </div>
  </div>`;

  /* cân bằng trao đổi */
  h += secHd('Cân bằng trao đổi');
  h += `<div class="card">
    <div class="row">
      <div style="flex:1;text-align:center"><div style="font-size:15.5px;font-weight:700">${money(b.in)}</div><div class="dim">Họ trao mình</div></div>
      <div style="flex:1;text-align:center"><div style="font-size:15.5px;font-weight:700">${money(b.out)}</div><div class="dim">Mình trao lại</div></div>
      <div style="flex:1;text-align:center">
        <div style="font-size:15.5px;font-weight:700;color:${b.diff>0?'var(--bad)':b.diff<0?'var(--ok)':'var(--tx2)'}">${moneyShort(Math.abs(b.diff))}</div>
        <div class="dim">${b.diff>0?'mình còn nợ':b.diff<0?'mình trao dư':'cân bằng'}</div>
      </div>
    </div>
    <div class="btns" style="margin-top:14px">
      <button class="btn sm pri grow" data-act="addGift" data-id="${p.id}" data-dir="in">← Họ tặng mình</button>
      <button class="btn sm grow" data-act="addGift" data-id="${p.id}" data-dir="out">Mình tặng họ →</button>
    </div>
  </div>`;

  if (gs.length){
    h += secHd('Nhật ký trao đổi (' + gs.length + ')');
    h += gs.map(g => {
      const isIn = g.dir === 'in', done = isIn && g.repay;
      return `<div class="card" style="padding:12px;margin-bottom:8px">
        <div class="row" style="align-items:flex-start">
          <div class="cb ${done?'on':''}" ${isIn?`data-act="repay" data-id="${g.id}"`:''} style="margin-top:2px">✓</div>
          <div class="grow">
            <div style="font-weight:600;font-size:14.5px">${isIn?'←':'→'} ${esc(g.title)}</div>
            <div class="dim" style="margin-top:2px">${money(g.value)} · ${fmtDate(g.date)}${g.occasion?' · '+esc(g.occasion):''}</div>
            ${g.note ? `<div class="dim" style="margin-top:4px">${nl(g.note)}</div>` : ''}
            ${done ? `<div class="chip ok" style="margin-top:7px">đã trả: ${esc(g.repay.title)} · ${money(g.repay.value)} · ${fmtDate(g.repay.date)}</div>`
                   : isIn ? `<div class="chip warn" style="margin-top:7px">chưa trả lại</div>` : ''}
          </div>
          <button class="iconbtn" data-act="giftMenu" data-id="${g.id}">⋯</button>
        </div></div>`;
    }).join('');
  }

  /* Nửa quan hệ và nửa nhật ký bài học vốn chạy song song. Chỗ này nối chúng
     lại: mở trang một người là thấy luôn những chuyện mình đã ghi có dính tới
     họ — thứ mà lúc chuẩn bị gặp lại rất cần nhớ. */
  const jn = journeyOfPerson(p.id);
  if (jn.length){
    h += secHd('Hành trình liên quan (' + jn.length + ')',
      `<button data-act="nav" data-id="journey">Mở hành trình</button>`);
    h += jn.slice(0, 5).map(o => `<div class="item" data-act="viewJourney" data-id="${o.id}">
      <div class="grow" style="min-width:0">
        <div class="t ell">${JOURNEY_ICON[o.kind]} ${esc(o.title || '(chưa đặt tên)')}</div>
        <div class="s ell">${esc(fmtDate(o.date))}${o.lesson ? ' · ' + esc(o.lesson) : ''}</div>
      </div>
      ${causesOf(o).slice(0, 2).map(c => `<span class="chip warn">⟲ ${esc(c)}</span>`).join('')}${
        causesOf(o).length > 2 ? `<span class="chip">+${causesOf(o).length - 2}</span>` : ''}</div>`).join('');
    if (jn.length > 5) h += `<div class="dim" style="margin-top:6px">+${jn.length - 5} mục nữa</div>`;
  }

  /* nhật ký gặp gỡ */
  h += secHd('Nhật ký gặp gỡ (' + logs.length + ')',
             `<button data-act="quickLog" data-id="${p.id}">+ Ghi</button>`);
  h += logs.length ? `<div class="card"><div class="tl">${logs.map(l => `
      <div class="e">
        <div class="d">${fmtDate(l.date)} · ${esc((LOG_KINDS[l.kind]||'').replace(/^\S+\s/,''))}</div>
        <div class="x">${nl(l.text || LOG_KINDS[l.kind] || '')}</div>
        <button class="dim" data-act="delLog" data-id="${p.id}" data-lid="${l.id}" style="font-size:11px">xoá</button>
      </div>`).join('')}</div></div>`
    : `<div class="empty" style="padding:20px">Chưa có ghi chép nào. Mỗi lần cà phê, gọi điện, giúp đỡ… ghi một dòng là sau này nhớ hết.</div>`;

  if (p.history && p.history.length){
    h += secHd('Lịch sử đổi nhóm');
    h += `<div class="card">` + p.history.slice().reverse().map(x =>
      `<div class="row dim" style="padding:3px 0"><span class="grow">${fmtDate(x.date)}</span>
       <span>${x.from ? x.from + ' → ' : 'khởi tạo '}<b style="color:${TIERS[x.to]?TIERS[x.to].color:''}">${x.to}</b></span></div>`).join('') + `</div>`;
  }
  return h;
}

/* ---------------- CÔNG VIỆC ---------------- */
/* ---- ba dấu, vẽ ở mọi chỗ có tên đầu việc ----
   Luật ở state.js — taskFlags(). Đây chỉ là bảng hình.

   Toàn ký tự chữ, không dùng emoji: emoji tự mang màu của nó, CSS đổi không
   được, mà cả hệ này sống bằng mã màu. (Đã dựng canvas vẽ thử từng ký tự
   với hai màu khác nhau để chắc — ⏳ và 🚩 rớt vì lý do đó.)

   Đứng ngay TRƯỚC tên chứ không nằm trong đám chip ở dòng dưới: dòng dưới là
   chỗ đọc khi đã dừng lại ở một hàng, còn mấy dấu này là để không phải dừng. */
const MARKS = {
  hot:   {ch:'▲', tip:'Ưu tiên cao'},
  late:  {ch:'‼', tip:'Trễ hạn'},
  stuck: {ch:'⚑', tip:'Tồn đọng — trễ nhiều ngày hoặc đã dời nhiều lần'}
};
const markHtml = ks => (ks || []).map(k => MARKS[k]
  ? `<b class="mk ${k}" title="${esc(MARKS[k].tip)}">${MARKS[k].ch}</b>` : '').join('');
/* Chuỗi dấu của một đầu việc, kèm dấu cách cuối — dán thẳng trước tên. */
const taskMarks = t => { const h = markHtml(taskFlags(t)); return h ? h + ' ' : ''; };
function taskItem(t){
  /* Ngày HIỂN THỊ, không phải t.due: kỳ này có thể đã dời riêng hoặc bỏ qua.
     Lấy thẳng t.due thì thẻ ghi "quá hạn" cho một ngày mình đã dời đi rồi. */
  const day = taskSortDay(t);
  const d = day ? dayDiff(day) : null;
  const cls = t.done ? '' : d === null ? '' : d < 0 ? 'bad' : d === 0 ? 'warn' : '';
  const marks = taskMarks(t), hot = isHot(t) && !t.done;
  const meta = [
    t.repeat ? `<span class="chip">↻ ${esc(repeatText(t))}</span>` : '',
    t.remindAt && !t.done && !snoozeOn(t) ? `<span class="chip">🔔 ${esc(t.remindAt)}</span>` : '',
    !t.done && snoozeOn(t) ? `<span class="chip warn">⏰ ${esc(snoozeText(t.snoozeUntil))}</span>` : '',
    t.streak > 1 ? `<span class="chip"><span class="streak">🔥 ${t.streak}</span></span>` : '',
    t.note ? `<span class="chip">${esc(t.note.slice(0,28))}</span>` : ''
  ].filter(Boolean).join('');
  return `<div class="item ${hot ? 'hot' : ''}">
    <div class="cb ${t.done?'on':''}" data-act="toggleTask" data-id="${t.id}">✓</div>
    <div class="grow" data-act="editTask" data-id="${t.id}">
      <div class="t ell" style="${t.done?'text-decoration:line-through;opacity:.5':''}">${areaDot(t.areaId)} ${
        marks}${esc(t.title)}</div>
      ${meta ? `<div class="meta">${meta}</div>` : ''}
    </div>
    ${day && !t.done ? `<span class="chip ${cls}">${dueText(day)}</span>` : ''}
    ${t.done ? '' : `<button class="iconbtn" data-act="snooze" data-k="tasks" data-id="${t.id}"
       title="Dời nhắc lại">⏰</button>`}
  </div>`;
}
function vWork(){
  const A = S.area;
  const all  = byArea(tasks(), A);
  const open = all.filter(t => !t.done);
  const done = all.filter(t => t.done).sort((a,b) => (b.doneAt||'').localeCompare(a.doneAt||''));
  /* Dựng trước phần "đã giao đi", vì nó phải sống sót qua cái màn hình rỗng
     bên dưới: hôm nào mình giao hết việc đi thì danh sách việc của mình rỗng
     thật, nhưng đó đúng là hôm mình cần nhìn thấy mình đang chờ ai cái gì
     nhất. Trả về "Chưa có việc nào" lúc đó là giấu mất đúng thứ cần xem. */
  const given = givenBlock(A);
  if (!all.length) return given
    ? given + `<div class="empty" style="margin-top:14px"><b>Việc của riêng mình thì đang trống</b>
        Mấy việc trên đang ở tay người khác. Bấm + để thêm việc cho mình.</div>`
    : `<div class="empty"><b>Chưa có việc nào</b>Bấm + để thêm. Việc lặp lại (tập gym, đóng tiền nhà…) chỉ cần tạo một lần.</div>`;
  const g = {late:[], today:[], soon:[], none:[]};
  for (const t of open){
    const day = taskSortDay(t);
    const d = day ? dayDiff(day) : null;
    if (d === null) g.none.push(t); else if (d < 0) g.late.push(t); else if (d === 0) g.today.push(t); else g.soon.push(t);
  }
  const byPrio = a => a.sort((x,y) => ['high','mid','low'].indexOf(x.prio||'mid') - ['high','mid','low'].indexOf(y.prio||'mid'));
  const sec = (t, arr) => arr.length ? secHd(t + ' (' + arr.length + ')') + arr.map(taskItem).join('') : '';
  let h = '';

  /* ---- tồn đọng ----
     Nằm trên cùng vì đây là thứ duy nhất trong màn này cần một quyết định,
     chứ không phải cần thêm một ngày nữa. Tách hẳn khỏi bốn mục bên dưới:
     kể ở hai chỗ thì đếm hai lần, mà đếm hai lần thì con số nào cũng vô nghĩa. */
  const stuck = stuckTasks(A);
  const stuckIds = new Set(stuck.map(t => t.id));
  if (stuck.length){
    const cap = S.showStuck ? stuck.length : 6;
    h += secHd('Tồn đọng — ' + stuck.length + ' việc', stuck.length > 6
      ? `<button data-act="showStuck">${S.showStuck ? '▲ Thu gọn' : '▼ Xem hết ' + stuck.length}</button>` : '');
    h += `<div class="dim" style="margin:-4px 0 10px;line-height:1.6">
      Trễ từ ${STUCK_DAYS} ngày, hoặc đã bấm dời từ ${PUSH_LIMIT} lần.
      Trễ một hôm là bận; tới mức này thì việc đang mắc ở đâu đó và cần một
      quyết định, chứ không phải thêm một lần cố nữa.
      Mấy việc này đã <b>tách khỏi các mục bên dưới</b> để không đếm hai lần.</div>`;
    h += stuck.slice(0, cap).map(stuckCard).join('');
    if (stuck.length > cap)
      h += `<div class="dim" style="margin-top:4px">+${stuck.length - cap} việc nữa cùng cảnh</div>`;
  }
  for (const k in g) g[k] = g[k].filter(t => !stuckIds.has(t.id));

  /* ---- đã giao đi ----
     Ngay dưới Tồn đọng, trên phần việc của mình. Thứ tự đó có lý: hai mục
     trên cùng đều là việc ĐANG CHỜ MỘT QUYẾT ĐỊNH của mình — quyết định bỏ
     hay chia nhỏ, và quyết định duyệt hay trả lại. Bốn mục dưới mới là việc
     phải xắn tay ra làm. */
  h += given;

  h += sec('Quá hạn', g.late.sort((a,b) => taskSortDay(a).localeCompare(taskSortDay(b))));
  h += sec('Hôm nay', byPrio(g.today));
  h += sec('Sắp tới', g.soon.sort((a,b) => taskSortDay(a).localeCompare(taskSortDay(b))));
  h += sec('Không hạn', byPrio(g.none));
  /* Mặc định thu gọn. Việc đã xong không cần đọc lại mỗi lần mở màn hình,
     mà để nguyên thì nó dài hơn cả phần việc còn phải làm — thứ duy nhất
     mình vào đây để xem. Con số vẫn ở tiêu đề nên không mất dấu. */
  if (done.length){
    h += secHd('Đã xong (' + done.length + ')',
      `<button data-act="showDone">${S.showDone ? '▲ Thu gọn' : '▼ Hiện'}</button>`);
    if (S.showDone) h += done.slice(0, 30).map(taskItem).join('');
  }
  return h;
}

/* ---------------- Ý TƯỞNG ---------------- */
/* Chỉ còn hai tầng: mục lớn do mình đặt trước, và ý tưởng nằm trong mục.
   Không trạng thái, không hẹn xem lại — ghi xong thì kéo nắm ⠿ vào đúng mục.
   Nắm kéo tách khỏi phần chữ: chạm vào chữ là mở ra sửa, kéo nắm là chuyển
   chỗ, và trên điện thoại vuốt chỗ khác vẫn cuộn trang bình thường. */
const IDEA_GROUP_HINT = ['💰 Đầu tư', '🏪 Kinh doanh', '💪 Sức khoẻ', '📚 Học hỏi', '🏠 Gia đình'];
function ideaRow(i){
  /* xem trước hai dòng: các dòng nối bằng chấm giữa cho khỏi phí chỗ */
  let t = ideaText(i).replace(/\s*\n+\s*/g, ' · ');
  const done = ideaDone(i);
  /* ở ô Hoàn thành thì nói nó từ mục nào ra và xong hôm nào */
  if (done){ const g = ideaGroupOf(i);
    t = [g ? g.name : '', i.doneAt ? 'xong ' + fmtDate(String(i.doneAt).slice(0,10)) : ''].filter(Boolean).join(' · '); }
  /* Ngôi sao = ý tưởng triển vọng, đáng dồn sức: nền sáng lên và ghim lên
     đầu mục (xếp ở ideasIn). */
  return `<div class="idr ${done ? 'done' : ''} ${i.star ? 'star' : ''}" data-iid="${i.id}">
    <span class="idh" data-idrag="${i.id}" title="Kéo để chuyển mục hoặc đổi thứ tự">⠿</span>
    <div class="idb" data-act="editIdea" data-id="${i.id}">
      <div class="idt">${esc(i.title)}</div>
      ${t ? `<div class="idd">${esc(t)}</div>` : ''}
    </div>
    <button class="idstar" data-act="ideaStar" data-id="${i.id}"
      title="${i.star ? 'Bỏ đánh dấu sao' : 'Đánh dấu sao — ý tưởng triển vọng'}">${i.star ? '★' : '☆'}</button>
  </div>`;
}
function ideaBlock(gid, name, list){
  const key = gid || '_', fold = !!S.ideaFold[key], dn = gid === IDEA_DONE;
  return `<div class="idg ${!gid ? 'un' : dn ? 'dn' : ''} ${fold ? 'fold' : ''}" data-gid="${esc(gid)}">
    <div class="idgh">
      <div class="grow ell" data-act="ideaFold" data-id="${esc(key)}">
        <span class="idc">${fold ? '▸' : '▾'}</span><b>${esc(name)}</b><span class="n">${list.length}</span>${
        list.some(i => i.star) && !dn ? `<span class="idsn" title="ý tưởng có sao">★ ${list.filter(i => i.star).length}</span>` : ''}</div>
      ${gid && !dn ? `<button class="iconbtn sm" data-act="ideaGroupEdit" data-id="${gid}" title="Sửa mục">✎</button>` : ''}
    </div>
    ${fold ? '' : `<div class="idl">${list.map(ideaRow).join('')
      || `<div class="idempty dim">${dn ? 'Kéo ý tưởng đã làm xong vào đây' : 'Kéo ý tưởng vào đây'}</div>`}</div>`}
  </div>`;
}
function vIdeas(){
  const gs = ideaGroups(), un = ideasIn(''), all = ideas();
  let h = `<div class="row" style="gap:8px;margin-bottom:12px">
    <div class="grow dim" style="line-height:1.5">${all.length ? 'Giữ <b>⠿</b> rồi kéo ý tưởng vào mục' : ''}</div>
    <button class="btn sm" data-act="ideaGroupAdd">+ Mục lớn</button></div>`;
  if (!gs.length) h += `<div class="card" style="margin-bottom:12px">
    <div class="dim" style="line-height:1.6;margin-bottom:10px">Đặt trước vài mục lớn để xếp ý tưởng vào. Chạm để tạo nhanh:</div>
    <div class="row" style="gap:6px;flex-wrap:wrap">${IDEA_GROUP_HINT.map(n =>
      `<button class="chip" data-act="ideaGroupQuick" data-id="${esc(n)}" style="cursor:pointer">+ ${esc(n)}</button>`).join('')}</div>
  </div>`;
  if (!all.length && gs.length) h += `<div class="empty" style="padding:20px"><b>Chưa có ý tưởng nào</b>
    Bấm nút + để ghi. Ghi xong kéo vào mục, hoặc chọn mục ngay lúc ghi.</div>`;
  /* "Chưa xếp" chỉ hiện khi có gì để xếp — xếp hết rồi thì nó biến đi */
  if (un.length) h += ideaBlock('', 'Chưa xếp mục', un);
  h += gs.map(g => ideaBlock(g.id, g.name, ideasIn(g.id))).join('');
  /* luôn có mặt (khi đã có ý tưởng) để có chỗ mà thả vào; mặc định thu gọn */
  if (all.length) h += ideaBlock(IDEA_DONE, '✅ Đã hoàn thành', ideasDone());
  return h + `<div style="height:64px"></div>`;   /* nút tròn khỏi đè lên hàng cuối */
}

/* ---------------- GIAO VIỆC ---------------- */
function vBoard(){
  const isStaff = db.settings.role === 'staff';
  let list = byArea(cards(), S.area);
  if (isStaff) list = list.filter(c => cardWho(c) === db.settings.staffName);

  const names = assigneeNames();
  let h = '';
  if (!isStaff){
    h += `<div class="tabs">
      <button class="tab ${S.assignee==='all'?'on':''}" data-act="asg" data-id="all">Tất cả <span class="n">${list.length}</span></button>` +
      names.map(n => `<button class="tab ${S.assignee===n?'on':''}" data-act="asg" data-id="${esc(n)}">${esc(n)}
        <span class="n">${list.filter(c=>cardWho(c)===n).length}</span></button>`).join('') +
      `<button class="tab" data-act="staffBox">＋ Nhân sự</button></div>`;
  }
  if (S.assignee !== 'all') list = list.filter(c => cardWho(c) === S.assignee);

  if (!cards().length)
    h += `<div class="empty"><b>Bảng còn trống</b>Tạo thẻ việc rồi chuyển dần qua các cột.
      <div class="btns" style="justify-content:center;margin-top:14px">
      <button class="btn pri" data-act="addCard" data-id="idea">+ Thẻ đầu tiên</button></div></div>`;

  h += `<div class="board">` + COLS.map((col, ci) => {
    const cs = list.filter(c => c.col === col.id);
    /* Cột Hoàn thành chỉ để yên tâm là việc đã xong, không phải để đọc —
       thu gọn sẵn, bấm mới mở. */
    const fold = col.id === 'done' && cs.length && !S.showDone;
    return `<div class="col">
      <h3>${esc(col.label)}<span class="n">${cs.length}</span>${
        col.id === 'done' && cs.length ? `<button class="fold" data-act="showDone"
          title="${S.showDone ? 'Thu gọn' : 'Hiện các thẻ đã xong'}">${S.showDone ? '▲' : '▼'}</button>` : ''}</h3>
      ${fold ? `<button class="btn sm full" style="background:transparent;color:var(--tx3)"
          data-act="showDone">▼ Hiện ${cs.length} thẻ đã xong</button>` : cs.map(c => {
        const late = c.due && c.col !== 'done' && dayDiff(c.due) < 0;
        return `<div class="kc">
          <div data-act="card" data-id="${c.id}">
            <div class="t">${areaDot(c.areaId)} ${esc(c.title)}</div>
            ${c.desc ? `<div class="dim ell" style="margin-top:4px">${esc(c.desc)}</div>` : ''}
            <div class="meta">
              <span class="chip">${esc(cardWho(c) || 'chưa giao')}</span>
              ${c.due ? `<span class="chip ${late?'bad':''}">${dueText(c.due)}</span>` : ''}
              ${c.prio === 'high' ? `<span class="chip bad">gấp</span>` : ''}
              ${c.remindAt && c.col !== 'done' && !snoozeOn(c) ? `<span class="chip">🔔 ${esc(c.remindAt)}</span>` : ''}
              ${c.col !== 'done' && snoozeOn(c) ? `<span class="chip warn">⏰ ${esc(snoozeText(c.snoozeUntil))}</span>` : ''}
              ${c.extra ? `<span class="chip ${c.extraPaidDate?'ok':'warn'}">⌁ ngoài luồng${
                c.extraPay ? ' · ' + moneyShort(c.extraPay) : ''}${c.extraPaidDate ? ' ✓' : ''}</span>` : ''}
            </div>
            ${c.progress ? `<div class="pg"><i style="width:${Math.min(100,c.progress)}%"></i></div>` : ''}
          </div>
          <div class="mv">
            ${ci > 0 ? `<button data-act="mv" data-id="${c.id}" data-d="-1">‹</button>` : ''}
            ${ci < COLS.length-1 ? `<button data-act="mv" data-id="${c.id}" data-d="1">${esc(COLS[ci+1].label)} ›</button>` : ''}
            ${c.col !== 'done' ? `<button data-act="snooze" data-k="cards" data-id="${c.id}" title="Dời nhắc lại">⏰</button>` : ''}
          </div>
        </div>`;
      }).join('')}
      <button class="btn sm full" style="background:transparent;color:var(--tx3)" data-act="addCard" data-id="${col.id}">+ Thêm thẻ</button>
    </div>`;
  }).join('') + `</div>`;

  /* ---- việc ngoài luồng: tiền công cần chi thêm ---- */
  if (!isStaff && extraCards().length){
    const tot = extraTotals();
    h += secHd('Việc ngoài luồng · tiền cần chi thêm');
    h += `<div class="card" style="margin-bottom:10px">
      <div class="row">
        <div style="flex:1;text-align:center">
          <div style="font-size:17px;font-weight:700;color:${tot.owed?'var(--warn)':'var(--tx2)'}">${money(tot.owed)}</div>
          <div class="dim">chưa trả (${tot.unpaid} việc)</div></div>
        <div style="flex:1;text-align:center">
          <div style="font-size:17px;font-weight:700;color:var(--ok)">${money(tot.paid)}</div>
          <div class="dim">đã trả</div></div>
      </div>
      <div class="dim" style="margin-top:10px">Việc giao thêm ngoài nhiệm vụ thường ngày.
        Tick ô vuông khi đã chi tiền hoặc thưởng cho người làm.</div>
    </div>`;

    h += extraByStaff().map(g => `
      <div class="card" style="margin-bottom:10px;padding:12px">
        <div class="row" style="margin-bottom:6px">
          <div class="av sm" style="background:var(--acc);color:#fff">${esc(initials(g.who))}</div>
          <div class="grow" ${staffByName(g.who) ? `data-act="staffPage" data-id="${staffByName(g.who).id}"` : ''}>
            <div style="font-weight:650;font-size:14.5px">${esc(g.who)}${staffByName(g.who) ? ' ›' : ''}</div>
            <div class="dim">${g.unpaid} việc chưa trả · ${g.count - g.unpaid} đã trả</div></div>
          ${g.owed ? `<span class="chip warn">còn ${moneyShort(g.owed)}</span>
            <button class="btn sm" data-act="payAllExtra" data-who="${esc(g.who)}">Trả hết</button>`
            : `<span class="chip ok">đã thanh toán đủ</span>`}
        </div>
        ${g.items.sort((a,b) => (a.extraPaidDate?1:0) - (b.extraPaidDate?1:0)).map(c => `
          <div class="row" style="padding:7px 0;border-top:1px solid var(--line)">
            <div class="cb ${c.extraPaidDate?'on':''}" data-act="payExtra" data-id="${c.id}">✓</div>
            <div class="grow" data-act="card" data-id="${c.id}">
              <div class="ell" style="font-size:14px;font-weight:600;${c.extraPaidDate?'opacity:.6':''}">${esc(c.title)}</div>
              <div class="dim">${(COLS.find(x => x.id === c.col)||{}).label}${
                c.extraPaidDate ? ' · đã trả ' + fmtDate(c.extraPaidDate) : c.due ? ' · ' + dueText(c.due) : ''}</div>
            </div>
            <span class="chip ${c.extraPaidDate?'ok':'warn'}">${c.extraPay ? moneyShort(c.extraPay) : 'chưa định giá'}</span>
          </div>`).join('')}
      </div>`).join('');
  }

  if (!isStaff && names.length){
    h += secHd('Tiến độ theo người');
    h += names.map(n => {
      const mine = byArea(cards(), S.area).filter(c => cardWho(c) === n);
      const dn = mine.filter(c => c.col === 'done').length;
      const late = mine.filter(c => c.col !== 'done' && c.due && dayDiff(c.due) < 0).length;
      const pct = mine.length ? Math.round(dn / mine.length * 100) : 0;
      const rec = staffByName(n);
      const owed = extraTotals(mine.filter(c => c.extra)).owed;
      return `<div class="card" style="padding:12px;margin-bottom:8px">
        <div class="row">
          <div class="av sm" style="background:var(--acc);color:#fff">${esc(initials(n))}</div>
          <div class="grow" ${rec ? `data-act="staffPage" data-id="${rec.id}"` : `data-act="asg" data-id="${esc(n)}"`}>
            <div style="font-weight:600;font-size:14px">${esc(n)}${rec ? ' ›' : ''}</div>
            <div class="dim">${dn}/${mine.length} xong${late?` · ${late} trễ`:''}${
              owed ? ` · nợ công ${moneyShort(owed)}` : ''}</div></div>
          <button class="btn sm" data-act="asg" data-id="${esc(n)}">Lọc</button>
          <span class="chip ${pct===100&&mine.length?'ok':late?'bad':''}">${pct}%</span></div>
        <div class="pg"><i style="width:${pct}%"></i></div></div>`;
    }).join('');
  }
  return h;
}

/* ---------------- DỊP & LỄ ---------------- */
const MONTHS = ['','Th1','Th2','Th3','Th4','Th5','Th6','Th7','Th8','Th9','Th10','Th11','Th12'];

function occasionCard(x){
  const {o, iso, d} = x;
  const dd = iso.slice(8,10), mo = +iso.slice(5,7);
  const soon = d <= (o.remind ?? 7);
  const ppl = (o.personIds||[]).map(id => people().find(p => p.id === id)).filter(Boolean);
  return `<div class="occ">
    <div class="hd">
      <div class="cal"><div class="dd">${dd}</div><div class="mo">${MONTHS[mo]}</div></div>
      <div class="grow" data-act="editOcc" data-id="${o.id}">
        <div style="font-weight:650;font-size:15px">${esc(o.title)}</div>
        <div class="dim" style="margin-top:3px">
          ${fmtDate(iso)}${o.cal === 'lunar' ? ` · ${o.day}/${o.month} âm lịch` : ''}
          ${o.note ? ' · ' + esc(o.note) : ''}
        </div>
      </div>
      <span class="chip ${d===0?'bad':soon?'warn':''}">${d===0?'hôm nay':'còn '+d+' ngày'}</span>
    </div>
    ${ppl.length ? `<div class="who">${ppl.map(p => {
      const s = suggestGift(p.id, o.title);
      return `<div class="r" data-act="person" data-id="${p.id}">
        ${avatar(p,'sm')}
        <div class="grow"><div class="ell" style="font-weight:600;font-size:13.5px">${esc(p.name)}</div>
          <div class="dim">${s ? esc(s.why) : ''}</div></div>
        ${s && s.amount ? `<span class="chip acc">≈ ${moneyShort(s.amount)}</span>` : ''}
      </div>`;
    }).join('')}</div>` : ''}
  </div>`;
}

function vOccasions(){
  const list = upcomingOccasions(400);
  let h = `<div class="card" style="margin-bottom:12px">
    <div class="row">
      <div class="grow">
        <div style="font-weight:650">Hôm nay: ${fmtDate(today())} · ${lunarLabelOf(today())}</div>
        <div class="dim" style="margin-top:3px">Giỗ và Tết tính theo âm lịch, app tự quy ra ngày dương mỗi năm.</div>
      </div>
    </div>
    <div class="btns" style="margin-top:12px">
      <button class="btn sm pri" data-act="addOcc">+ Thêm dịp</button>
      <button class="btn sm" data-act="presetOcc">📅 Chọn từ danh sách lễ VN</button>
    </div>
  </div>`;

  if (!list.length)
    return h + `<div class="empty"><b>Chưa có dịp nào</b>
      Thêm giỗ, Tết, kỷ niệm cưới, 20/11… rồi gắn người liên quan.<br>
      App sẽ nhắc trước và gợi ý mức quà dựa trên lịch sử trao đổi.</div>`;

  const due = list.filter(x => x.d <= (x.o.remind ?? 7));
  const rest = list.filter(x => x.d > (x.o.remind ?? 7));
  if (due.length){ h += secHd('Đang tới — cần chuẩn bị'); h += due.map(occasionCard).join(''); }
  if (rest.length){ h += secHd('Còn xa (' + rest.length + ')'); h += rest.map(occasionCard).join(''); }
  return h;
}

/* ---------------- HỘP GHI NHANH ---------------- */
function whenText(isoDT){
  if (!isoDT) return '';
  const d = localDay(isoDT);
  const hm = /T.*Z$/.test(isoDT) ? hhmmOf(new Date(isoDT)) : String(isoDT).slice(11,16);
  const dd = dayDiff(d);
  const day = dd === 0 ? 'hôm nay' : dd === -1 ? 'hôm qua' : agoText(d);
  return hm ? `${day} · ${hm}` : day;
}
function inboxCard(n){
  const first = (n.text || '').split('\n')[0];
  const rest  = (n.text || '').split('\n').slice(1).join('\n').trim();
  if (n.processed){
    return `<div class="item">
      <div class="cb on" data-act="inboxReopen" data-id="${n.id}">✓</div>
      <div class="grow"><div class="t ell" style="text-decoration:line-through;opacity:.55">${esc(first)}</div>
        <div class="s">${whenText(n.createdAt)}${n.processedAs ? ' · đã chuyển thành ' + esc(n.processedAs) : ''}</div></div>
    </div>`;
  }
  return `<div class="card" style="margin-bottom:10px">
    <div style="font-size:15px;font-weight:600;line-height:1.45">${nl(first)}</div>
    ${rest ? `<div class="muted" style="margin-top:6px;font-size:13.5px">${nl(rest)}</div>` : ''}
    <div class="dim" style="margin-top:8px">${whenText(n.createdAt)}</div>
    <div class="btns" style="margin-top:11px">
      <button class="btn sm pri" data-act="inboxTo" data-k="task"  data-id="${n.id}">✓ Việc</button>
      <button class="btn sm"     data-act="inboxTo" data-k="idea"  data-id="${n.id}">💡 Ý tưởng</button>
      <button class="btn sm"     data-act="inboxTo" data-k="card"  data-id="${n.id}">▦ Giao việc</button>
      <button class="btn sm"     data-act="inboxTo" data-k="log"   data-id="${n.id}">◍ Nhật ký</button>
      <button class="btn sm"     data-act="inboxDone" data-id="${n.id}">Xong, khỏi chuyển</button>
      <button class="btn sm dngr" data-act="inboxDel" data-id="${n.id}">Xoá</button>
    </div>
  </div>`;
}
function vInbox(){
  const open = inboxOpen();
  const done = inbox().filter(n => n.processed);

  let h = `<div class="card" style="margin-bottom:14px">
    <div class="row">
      <div class="grow">
        <div style="font-weight:650">Nghĩ gì ghi nấy, phân loại sau</div>
        <div class="dim" style="margin-top:3px">Không phải chọn mảng, hạn hay loại — chỉ gõ (hoặc nói) rồi lưu.
          Lúc rảnh quay lại đẩy từng mẩu về đúng chỗ.</div>
      </div>
    </div>
    <div class="btns" style="margin-top:12px">
      <button class="btn sm pri" data-act="capture">✎ Ghi nhanh</button>
    </div>
  </div>`;

  if (!open.length && !done.length)
    return h + `<div class="empty"><b>Hộp đang trống</b>
      Ý tưởng chợt nghĩ ra lúc lái xe, câu ai đó nhờ, món cần mua…<br>ghi vào đây trước đã, khỏi quên.</div>`;

  if (open.length){ h += secHd('Chờ phân loại (' + open.length + ')'); h += open.map(inboxCard).join(''); }
  else h += `<div class="empty" style="padding:24px"><b>Hộp sạch 🎉</b>Không còn mẩu nào chờ phân loại.</div>`;

  if (done.length){
    h += secHd('Đã xử lý (' + done.length + ')',
      `<button data-act="inboxClear">Dọn hết</button>`);
    h += done.slice(0,20).map(inboxCard).join('');
  }
  return h;
}

/* ---------------- LỊCH THÁNG ---------------- */
const WD = ['T2','T3','T4','T5','T6','T7','CN'];
const EV_ICON = {task:'✓', card:'▦', occasion:'🎊', birthday:'🎂', staffBirthday:'🎂'};

/* ---- lịch định kỳ ----
   Lịch tháng là chỗ mình xếp những việc lặp đi lặp lại, nên thứ đáng nằm to
   nhất ở đây là DANH SÁCH các nhịp đã xếp — để soi ra mình còn thiếu nhịp
   nào. Ô "ngày đã chọn" chỉ trả lời "hôm nay có gì", mà câu đó thì màn Tổng
   quan và Việc hằng ngày đã trả lời kỹ hơn nhiều rồi. */
function planRow(o){
  if (o.r) return `<div class="item">
    <span class="sw" style="width:10px;height:10px;border-radius:3px;flex:none;
      background:${areaOf(o.r.areaId) ? areaOf(o.r.areaId).color : 'var(--acc)'}"></span>
    <div class="grow" data-act="editRem" data-id="${o.r.id}">
      <div class="t ell">${esc(o.r.title || 'Không tên')}</div>
      <div class="s">${esc(daysText(o.r.days))} · ${esc(o.r.time)} · ${fmtDur(remMins(o.r))}</div>
    </div>
    <span class="chip">hằng ngày</span>
  </div>`;
  const t = o.t, day = taskDay(t), tre = stuckLate(t), at = taskAt(t);
  return `<div class="item">
    ${areaDot(t.areaId)}
    <div class="grow" data-act="editTask" data-id="${t.id}">
      <div class="t ell">${taskMarks(t)}${esc(t.title || 'Việc chưa đặt tên')}</div>
      <div class="s">${day ? 'lần tới ' + fmtDate(day) : 'chưa có hạn'}${
        at ? ' · ' + esc(at) : ' · chưa đặt giờ'} · ${fmtDur(taskMins(t))}</div>
    </div>
    ${tre ? `<span class="chip bad">trễ ${tre} ngày</span>` : ''}
    <span class="chip">${esc(repeatText(t))}</span>
  </div>`;
}
function calRepeats(){
  const P = repeatPlan(S.area);
  const n = P.reps.length + P.rems.length;
  if (!n) return secHd('Lịch định kỳ') + `<div class="empty" style="padding:22px">
    <b>Chưa xếp nhịp lặp lại nào</b>
    Bấm + rồi chọn ô <b>Lặp lại</b> — tập gym, đóng tiền nhà, nghiên cứu sản phẩm
    mỗi thứ 7… tạo một lần là xong, khỏi nhớ.</div>`;

  let h = secHd('Lịch định kỳ — ' + n + ' nhịp',
    `<button data-act="showPlan">${S.showPlan ? '▲ Thu gọn' : '▼ Xem hết'}</button>`);

  /* Ba lỗ hổng đáng nói, và luôn hiện dù danh sách đang thu gọn — đây mới là
     lý do mình mở màn này ra. */
  const warn = [];
  if (P.late.length)
    warn.push(`<span style="color:var(--bad)">⚠ ${P.late.length} nhịp đang trễ</span> — kỳ này chưa tick mà hạn đã qua.`);
  if (P.noTime.length)
    warn.push(`<span style="color:var(--warn)">⏰ ${P.noTime.length} nhịp chưa đặt giờ</span> — không có mốc nào để Telegram nhắc.`);
  warn.push(P.gaps.length
    ? `Trong tuần chưa có nhịp nào rơi vào: <b>${P.gaps.map(w => WDAYS.find(x => x[0] === w)[1]).join(', ')}</b>.`
    : `Mọi ngày làm việc trong tuần đều đã có nhịp riêng.`);
  h += `<div class="card" style="margin-bottom:12px;line-height:1.75">${warn.join('<br>')}</div>`;
  if (!S.showPlan) return h;

  P.groups.forEach(gr => {
    if (!gr.items.length) return;
    h += `<div class="sec"><span>${esc(gr.label)} (${gr.items.length})</span><span class="ln"></span></div>`;
    h += gr.items.map(t => planRow({t})).join('');
  });
  if (P.rems.length){
    h += `<div class="sec"><span>Việc hằng ngày (${P.rems.length})</span><span class="ln"></span></div>`;
    h += P.rems.slice().sort((a, b) => String(a.time).localeCompare(String(b.time)))
               .map(r => planRow({r})).join('');
  }
  return h;
}

function vCalendar(){
  const [Y, M] = S.calMonth.split('-').map(Number);
  const first = new Date(Y, M - 1, 1);
  const daysIn = new Date(Y, M, 0).getDate();
  const lead = (first.getDay() + 6) % 7;              // tuần bắt đầu từ Thứ 2
  const cells = Math.ceil((lead + daysIn) / 7) * 7;
  const iso = d => `${Y}-${String(M).padStart(2,'0')}-${String(d).padStart(2,'0')}`;

  /* lấy rộng ra hai đầu để các ô đệm cũng có dữ liệu */
  const from = addDays(iso(1), -7), to = addDays(iso(daysIn), 7);
  const map = calendarMap(from, to, S.area);
  const tISO = today();

  let grid = WD.map(w => `<div class="wd">${w}</div>`).join('');
  for (let i = 0; i < cells; i++){
    const dn = i - lead + 1;
    const off = dn < 1 || dn > daysIn;
    const d = off ? addDays(iso(1), dn - 1) : iso(dn);
    const evs = map[d] || [];
    const lu = solar2lunar(+d.slice(8), +d.slice(5,7), +d.slice(0,4));
    const luTxt = lu[0] === 1 ? `${lu[0]}/${lu[1]}` : lu[0];
    grid += `<div class="cell ${off?'off':''} ${d===tISO?'today':''} ${d===S.calDay?'sel':''}"
        data-act="calDay" data-id="${d}">
      <div class="n">${+d.slice(8)}<span class="lu">${luTxt}</span></div>
      ${evs.length ? `<div class="dots">${evs.slice(0,6).map(e =>
          `<i style="background:${e.color};${e.done?'opacity:.35':''}"></i>`).join('')}</div>` : ''}
      ${evs.slice(0,3).map(e => `<div class="ev ${e.done||e.ghost?'dim':''}"
          style="border-left:2px solid ${e.color}${e.done?';text-decoration:line-through':''}"
          >${e.done ? '✔' : (EV_ICON[e.kind]||'')} ${esc(e.title)}</div>`).join('')}
      ${evs.length > 3 ? `<div class="more">+${evs.length - 3} nữa</div>` : ''}
    </div>`;
  }

  const sel = S.calDay || tISO;
  const selEvs = map[sel] || [];
  const selLu = lunarLabelOf(sel);

  return `
  <div class="calhd">
    <button class="iconbtn" data-act="calNav" data-id="-1">‹</button>
    <div class="mth">Tháng ${M}/${Y}</div>
    <button class="iconbtn" data-act="calNav" data-id="1">›</button>
    <button class="btn sm" data-act="calToday">Hôm nay</button>
  </div>
  <div class="calgrid">${grid}</div>

  ${calRepeats()}

  <div class="daylist">
    <div class="sec">
      <span>${sel === tISO ? 'Hôm nay' : 'Ngày đã chọn'} — ${selEvs.length} mục</span>
      <span class="ln"></span>
      <button data-act="calList">${S.calList ? '▲ Thu gọn' : '▼ Hiện'}</button>
    </div>
    ${!S.calList ? `<div class="card" style="margin-bottom:10px" data-act="calList">
      <div class="row">
        <div class="grow"><div class="dayhd">${fmtDate(sel)} · ${
          WD[(new Date(sel+'T00:00:00').getDay()+6)%7]}</div>
          <div class="dim">${selLu}</div></div>
        <span class="chip">${selEvs.length ? selEvs.length + ' mục' : 'trống'}</span>
      </div>
    </div>` : `
    <div class="card" style="margin-bottom:10px">
      <div class="dayhd">${fmtDate(sel)} · ${WD[(new Date(sel+'T00:00:00').getDay()+6)%7]}</div>
      <div class="dim">${selLu}</div>
    </div>
    ${selEvs.length ? selEvs.map(e => {
      const act = e.kind === 'task' ? `data-act="editTask" data-id="${e.id}"`
                : e.kind === 'card' ? `data-act="card" data-id="${e.id}"`
                : e.kind === 'occasion' ? `data-act="editOcc" data-id="${e.id}"`
                : e.kind === 'staffBirthday' ? `data-act="staffPage" data-id="${e.id}"`
                : `data-act="person" data-id="${e.id}"`;
      /* việc và thẻ tick được ngay tại đây; kỳ lặp chưa tới thì không,
         tránh làm hỏng chuỗi và ngày hạn của kỳ đang chờ */
      const lead = e.canTick
        ? `<div class="cb ${e.done?'on':''}" data-act="${e.kind === 'task' ? 'toggleTask' : 'toggleCard'}"
             data-id="${e.id}">✓</div>`
        : `<span class="sw" style="width:10px;height:10px;border-radius:3px;background:${e.color};
             flex:none;${e.done?'opacity:.5':''}"></span>`;
      const note = e.record ? ' · đã làm xong' : e.ghost ? ' · kỳ lặp sắp tới' : '';
      return `<div class="item">
        ${lead}
        <div class="grow" ${act}>
          <div class="t ell" style="${e.done?'text-decoration:line-through;opacity:.55':''}${
            e.prio === 'high' && !e.done ? ';font-weight:800' : ''}">${
            e.kind === 'task' && e.t ? taskMarks(e.t)
              : e.prio === 'high' && !e.done ? markHtml(['hot']) + ' ' : ''}${esc(e.title)}</div>
          <div class="s">${KIND_LABEL[e.kind] || 'Sự kiện'}${note}${
            e.who ? ' · ' + esc(e.who) : ''}${e.cal === 'lunar' ? ' · âm lịch' : ''}</div>
        </div>
      </div>`;
    }).join('') : `<div class="empty" style="padding:22px">Ngày này trống.</div>`}
    <button class="btn sm full" style="margin-top:4px" data-act="addTaskOn" data-id="${sel}">
      + Thêm việc vào ngày ${fmtDate(sel)}</button>`}
  </div>`;
}

/* ---------------- TÌM KIẾM TOÀN CỤC ---------------- */
function searchBox(){
  $('#modals').innerHTML = `
    <div class="ov" data-ovclose>
      <div class="sheet" style="max-height:86vh">
        <div class="srch">
          <input id="sq" placeholder="Tìm người, việc, thẻ, ý tưởng, dịp… (gõ không dấu cũng được)"
                 autocomplete="off" autocorrect="off" spellcheck="false">
        </div>
        <div class="sres" id="sres"></div>
      </div>
    </div>`;
  const inp = $('#sq'), box = $('#sres');

  const paint = () => {
    const q = inp.value.trim();
    if (!q){
      box.innerHTML = `<div class="empty" style="padding:26px">
        Gõ để tìm khắp nơi. Ví dụ: <kbd>tuan</kbd>, <kbd>gym</kbd>, <kbd>tet</kbd>, <kbd>bao gia</kbd>.</div>`;
      return;
    }
    const res = searchAll(q, 40);
    if (!res.length){ box.innerHTML = `<div class="empty" style="padding:26px">Không tìm thấy “${esc(q)}”.</div>`; return; }
    const groups = {};
    res.forEach(r => (groups[r.kind] = groups[r.kind] || []).push(r));
    box.innerHTML = Object.keys(groups).map(k =>
      `<div class="skhd">${KIND_LABEL[k]} (${groups[k].length})</div>` +
      groups[k].map(r => `<div class="sitem" data-act="goto" data-k="${r.kind}" data-id="${r.id}">
        <span class="stripe" style="background:${r.color}"></span>
        <div class="grow"><div class="t ell">${esc(r.title)}</div>
          <div class="s ell">${esc(r.sub || '')}</div></div>
      </div>`).join('')).join('');
  };

  inp.addEventListener('input', paint);
  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter'){
      const f = box.querySelector('.sitem');
      if (f) f.click();
    }
  });
  paint();
  setTimeout(() => inp.focus(), 60);
}

/* ---------------- CÂN BẰNG MẢNG ---------------- */
function balanceBlock(days){
  const st = areaStats(days);
  if (st.rows.length < 2) return '';
  const active = st.rows.filter(r => r.touch || r.open);
  if (!active.length) return '';
  const col = r => r.area.color || 'var(--tx3)';

  return `<div class="card">
    <div class="dim" style="margin-bottom:8px">${st.days} ngày qua bạn dồn sức vào đâu — tính theo việc đã xong,
      thẻ giao việc động tới và nhật ký gặp gỡ.</div>
    <div class="balbar">${st.total
      ? active.filter(r => r.pct).map(r => `<span style="width:${r.pct}%;background:${col(r)}"></span>`).join('')
      : `<span style="width:100%;background:var(--bg4)"></span>`}</div>
    ${active.map(r => `<div class="balrow">
      <span class="sw" style="background:${col(r)}"></span>
      <div class="grow">
        <div class="nm ell">${esc(r.area.name)}</div>
        <div class="dim">${r.touch} lượt chạm · ${r.open} việc đang mở${r.late?` · ${r.late} trễ`:''}</div>
        <div class="mini"><i style="width:${r.pct}%;background:${col(r)}"></i></div>
      </div>
      <div class="pc" style="${r.touch===0&&r.open?'color:var(--bad)':''}">${r.pct}%</div>
    </div>`).join('')}
    ${active.filter(r => r.open && !r.touch).map(r =>
      `<div class="chip bad" style="margin-top:10px">⚠︎ ${esc(r.area.name)}: ${r.open} việc đang mở mà ${st.days} ngày qua chưa đụng tới</div>`
    ).join(' ')}
  </div>`;
}

/* ---------------- SỔ TIỀN ---------------- */
function vMoney(){
  const ym = S.moneyMonth;
  const [Y, M] = ym.split('-').map(Number);
  const f  = monthFlow(ym);
  const pv = monthFlow(prevMonth(ym));
  const ly = monthFlow(shiftMonth(ym, -12));      // cùng kỳ năm ngoái

  /* 12 tháng gần nhất để vẽ cột */
  const bars = [];
  for (let i = 11; i >= 0; i--){
    const m = shiftMonth(ym, -i);
    const t = monthFlow(m);
    bars.push({m, out:t.totalOut, rel:t.outRelation, staff:t.outStaff});
  }
  const peak = Math.max(1, ...bars.map(b => b.out));
  const delta = pv.totalOut ? Math.round((f.totalOut - pv.totalOut) / pv.totalOut * 100) : null;

  let h = `<div class="calhd">
    <button class="iconbtn" data-act="moneyNav" data-id="-1">‹</button>
    <div class="mth">Tháng ${M}/${Y}</div>
    <button class="iconbtn" data-act="moneyNav" data-id="1">›</button>
    <button class="btn sm" data-act="moneyNow">Tháng này</button>
  </div>`;

  h += `<div class="stats">
    <div class="stat"><div class="v" style="${f.totalOut?'color:var(--bad)':''}">${moneyShort(f.totalOut)}</div>
      <div class="l">Tổng chi</div></div>
    <div class="stat"><div class="v">${moneyShort(f.outRelation)}</div><div class="l">Quan hệ</div></div>
    <div class="stat"><div class="v">${moneyShort(f.outStaff)}</div><div class="l">Nhân viên</div></div>
    <div class="stat"><div class="v" style="${delta===null?'':delta>0?'color:var(--bad)':'color:var(--ok)'}">${
      delta === null ? '—' : (delta > 0 ? '+' : '') + delta + '%'}</div>
      <div class="l">So tháng trước</div></div>
  </div>`;

  /* biểu đồ 12 tháng */
  h += secHd('12 tháng gần nhất');
  h += `<div class="card">
    <div class="mchart">${bars.map(b => {
      const hh = Math.round(b.out / peak * 100);
      const relH = b.out ? Math.round(b.rel / b.out * hh) : 0;
      return `<div class="mcol ${b.m === ym ? 'on' : ''}" data-act="moneyGo" data-id="${b.m}"
          title="${fmtDate(b.m + '-01').slice(3)} · ${money(b.out)}">
        <div class="mval">${b.out ? moneyShort(b.out) : ''}</div>
        <div class="mbar" style="height:${Math.max(b.out?4:1, hh)}%">
          <i style="height:${relH}%"></i>
        </div>
        <div class="mlbl">${+b.m.slice(5)}</div>
      </div>`;
    }).join('')}</div>
    <div class="row" style="gap:14px;margin-top:10px;justify-content:center">
      <span class="chip"><span class="sw" style="background:var(--acc2)"></span>Quan hệ</span>
      <span class="chip"><span class="sw" style="background:var(--acc)"></span>Nhân viên</span>
    </div>
  </div>`;

  /* so cùng kỳ năm ngoái — hữu ích nhất trước Tết */
  if (ly.totalOut){
    const d = Math.round((f.totalOut - ly.totalOut) / ly.totalOut * 100);
    h += `<div class="card" style="margin-top:10px">
      <div class="row"><div class="grow">
        <div style="font-weight:650">Cùng kỳ năm ngoái: ${money(ly.totalOut)}</div>
        <div class="dim">Tháng ${M}/${Y - 1} · quan hệ ${moneyShort(ly.outRelation)} · nhân viên ${moneyShort(ly.outStaff)}</div>
      </div><span class="chip ${d > 0 ? 'bad' : 'ok'}">${d > 0 ? '+' : ''}${d}%</span></div></div>`;
  }

  /* chi tiết */
  if (!f.out.length && !f.inc.length)
    return h + `<div class="empty" style="margin-top:20px">Tháng này chưa ghi khoản nào.</div>`;

  if (f.out.length){
    h += secHd('Đã chi (' + f.out.length + ' khoản)');
    h += f.out.map(x => `<div class="item" ${x.personId ? `data-act="person" data-id="${x.personId}"`
        : x.cardId ? `data-act="card" data-id="${x.cardId}"` : ''}>
      <span class="sw" style="width:10px;height:10px;border-radius:3px;flex:none;
        background:${x.group === 'quan hệ' ? 'var(--acc2)' : 'var(--acc)'}"></span>
      <div class="grow"><div class="t ell">${esc(x.title)}</div>
        <div class="s">${esc(x.who)} · ${fmtDate(x.date)}${x.occasion ? ' · ' + esc(x.occasion) : ''}</div></div>
      <span class="chip">${moneyShort(x.amount)}</span></div>`).join('');
  }

  /* gom theo dịp trong cả năm — để đặt ngân sách cho lần sau */
  const yFrom = Y + '-01-01', yTo = Y + '-12-31';
  const yFlow = cashFlow(yFrom, yTo);
  const byOcc = {};
  yFlow.out.forEach(x => { if (x.occasion) (byOcc[x.occasion] = byOcc[x.occasion] || []).push(x); });
  const occKeys = Object.keys(byOcc).sort((a,b) =>
    byOcc[b].reduce((s,x) => s + x.amount, 0) - byOcc[a].reduce((s,x) => s + x.amount, 0));
  if (occKeys.length){
    h += secHd('Chi theo dịp trong năm ' + Y);
    h += `<div class="card">${occKeys.map(k => {
      const list = byOcc[k], tot = list.reduce((s,x) => s + x.amount, 0);
      return `<div class="row" style="padding:8px 0;border-top:1px solid var(--line)">
        <div class="grow"><div style="font-weight:600;font-size:14px">${esc(k)}</div>
          <div class="dim">${list.length} người · trung bình ${moneyShort(Math.round(tot/list.length))}</div></div>
        <span class="chip">${moneyShort(tot)}</span></div>`;
    }).join('')}
    <div class="dim" style="margin-top:10px">Dùng con số này để đặt ngân sách cho dịp tương tự năm sau.</div></div>`;
  }

  if (f.inc.length){
    h += secHd('Đã nhận (' + f.inc.length + ' khoản)');
    h += `<div class="dim" style="margin:-4px 2px 10px">Quà và ân tình người khác trao mình — không phải tiền mặt,
      chỉ để đối chiếu xem mình đang nợ hay dư.</div>`;
    h += f.inc.map(x => `<div class="item" data-act="person" data-id="${x.personId}">
      <span class="sw" style="width:10px;height:10px;border-radius:3px;flex:none;background:var(--ok)"></span>
      <div class="grow"><div class="t ell">${esc(x.title)}</div>
        <div class="s">${esc(x.who)} · ${fmtDate(x.date)}${x.occasion ? ' · ' + esc(x.occasion) : ''}</div></div>
      <span class="chip ok">${moneyShort(x.amount)}</span></div>`).join('');
  }
  return h;
}

/* ---------------- HỒ SƠ NHÂN VIÊN ---------------- */
/* ---- lịch trong ngày của một nhân viên ----
   Dùng lại nguyên bộ máy trục của mình: cùng hàm dựng ngày, cùng thanh trục,
   cùng khối Cửa sổ / Kín / Trống, cùng cách bắt chồng giờ. Viết một bản riêng
   cho thợ thì đúng lúc cần so lịch mình với lịch thợ mới lòi ra hai bên đếm
   khác nhau — mà lúc đó thì tin bên nào?

   Hai loại việc vào đây: NHỊP LẶP giao cho người đó (mở cửa, lau sàn, chốt
   ca) và THẺ VIỆC một lần đã có giờ hẹn. Đúng hai thứ bạn giao. */
function staffDay(s){
  const wd = S.dailyDay, dstr = wdDate(wd), t0 = today();
  const A = S.area;
  const wk = WDAYS.map(([d]) => { const it = dayAll(d, A, s.id);
                                  return {wd:d, items:it, load:dayLoad(it)}; });
  const busiest = Math.max(1, ...wk.map(d => d.load.mins));
  const items = dayAll(wd, A, s.id), un = dayUnsched(wd, A, s.id);
  const clash = dayClash(items);
  const nowD = new Date(), nowMin = nowD.getHours() * 60 + nowD.getMinutes();

  let h = secHd('Lịch trong tuần', `<button data-act="addRemFor" data-id="${s.id}">+ Việc lặp</button>`);
  h += `<div class="dim" style="margin:-4px 0 10px;line-height:1.6">
    Việc <b>lặp đi lặp lại</b> của ${esc(s.name)} (mở cửa, lau sàn, chốt ca) và
    <b>thẻ việc một lần</b> đã có giờ hẹn — cùng nằm trên một trục, nên nhìn ra ngay
    hôm nào dồn và hôm nào còn chỗ.</div>`;
  h += `<div class="tlweek">` + wk.map(d => `<button class="tlday ${d.wd === wd ? 'on' : ''} ${
      wdDate(d.wd) < t0 ? 'past' : ''}" data-act="dailyDay" data-id="${d.wd}"
      title="${esc(fmtDate(wdDate(d.wd)))}">
      <span class="d">${WDAYS.find(x => x[0] === d.wd)[1]}</span>
      <span class="cbar"><i style="height:${Math.round((d.load.mins / busiest) * 100)}%"></i></span>
      <span class="t">${d.load.mins ? fmtDur(d.load.mins) : '—'}</span>
      <span class="c">${d.load.count} việc</span>
      ${d.load.clash ? `<span class="cl">⚠ ${d.load.clash}</span>` : ''}
    </button>`).join('') + `</div>`;

  h += secHd(WDAY_NAME[wd] + ' ' + fmtDate(dstr) + ' — ' + items.length + ' việc');
  if (!items.length && !un.length)
    return h + `<div class="empty" style="padding:22px"><b>Ngày này ${esc(s.name)} chưa có việc nào</b>
      Bấm <b>+ Việc lặp</b> cho việc hằng tuần, hoặc <b>+ Giao việc</b> ở trên cho việc một lần.</div>`;

  if (items.length){
    h += tlBar(items, clash, wd);
    h += gapBlock(items, clash, '', wd);
    h += items.map(x => dailyRow(x, clash, dstr === t0 ? nowMin : 0, dstr === t0)).join('');
  }
  if (un.length){
    h += secHd('Chưa hẹn giờ — ' + un.length + ' việc');
    h += `<div class="dim" style="margin:-4px 0 10px">Có hạn ${dstr === t0 ? 'hôm nay' : 'ngày này'} nhưng chưa đặt giờ,
      nên chưa lên được trục. Mở thẻ điền giờ là nó vào đúng chỗ.</div>`;
    h += un.map(c => `<div class="item">
      <div class="cb ${c.col === 'done' ? 'on' : ''}" data-act="toggleCard" data-id="${c.id}">✓</div>
      <div class="grow" data-act="card" data-id="${c.id}">
        <div class="t ell">${areaDot(c.areaId)} ${
          c.prio === 'high' && c.col !== 'done' ? markHtml(['hot']) + ' ' : ''}${esc(c.title)}</div>
        <div class="s">${cardEst(c) ? '' : '~'}${fmtDur(cardMins(c))}${
          cardEst(c) ? '' : ' · chưa ước tính'}</div>
      </div>
    </div>`).join('');
  }
  return h;
}

/* Màn của chính nhân viên, mở từ link riêng. Cùng khối lịch với trang hồ sơ
   mà chủ nhìn thấy — hai bên nhìn cùng một thứ thì không có chuyện "em tưởng
   hôm nay không có ca". */
function vMyDay(){
  const me = staffByName(db.settings.staffName);
  if (!me) return `<div class="empty"><b>Chưa nhận ra bạn là ai</b>
    Vào Cài đặt điền đúng tên như trên thẻ việc, hoặc mở lại link chủ gửi.</div>`;
  let h = `<div class="card" style="margin-bottom:12px">
    <div class="row">
      <div class="av" style="background:var(--acc);color:#fff">${esc(initials(me.name))}</div>
      <div class="grow">
        <div style="font-size:17px;font-weight:700">${esc(me.name)}</div>
        <div class="dim">${esc(me.role || 'chưa ghi vai trò')}</div>
      </div>
      <button class="btn sm" data-act="nav" data-id="board">Xem bảng việc</button>
    </div>
  </div>`;
  return h + staffDay(me);
}

function vStaff(){
  const s = staff().find(x => x.id === S.staffId);
  if (!s){ S.view = 'board'; return vBoard(); }
  const st = staffStats(s);
  const areaNames = (s.areaIds || []).map(i => areaOf(i)).filter(Boolean);

  const stat = (v, l, color) => `<div class="stat"><div class="v" style="${color?'color:'+color:''}">${v}</div>
    <div class="l">${l}</div></div>`;

  let h = `<div class="card">
    <div class="row" style="align-items:flex-start">
      <div class="av lg" style="background:var(--acc);color:#fff">${esc(initials(s.name))}</div>
      <div class="grow" style="padding-top:2px">
        <div style="font-size:19px;font-weight:700;letter-spacing:-.3px">${esc(s.name)}</div>
        <div class="row" style="gap:6px;margin-top:7px;flex-wrap:wrap">
          <span class="chip acc">${esc(s.role || 'chưa ghi vai trò')}</span>
          ${areaNames.map(a => `<span class="chip"><span class="sw" style="background:${esc(a.color)}"></span>${esc(a.name)}</span>`).join('')}
          ${s.birthday ? (() => { const bd = nextBirthday(s.birthday);
            return `<span class="chip ${bd !== null && bd <= 14 ? 'warn' : ''}">🎂 ${fmtDate(s.birthday)}${
              bd === 0 ? ' · hôm nay!' : bd !== null && bd <= 45 ? ` · còn ${bd}n` : ''}</span>`; })() : ''}
          ${s.startDate ? `<span class="chip">vào làm ${fmtDate(s.startDate)}</span>` : ''}
        </div>
      </div>
    </div>
    ${s.note ? `<div class="muted" style="margin-top:12px;font-size:13.5px">${nl(s.note)}</div>` : ''}
    <div class="btns" style="margin-top:14px">
      ${s.phone ? `<a class="btn sm" href="tel:${esc(s.phone)}">📞 Gọi</a>` : ''}
      <button class="btn sm" data-act="editStaff" data-id="${s.id}">Sửa hồ sơ</button>
      <button class="btn sm" data-act="asg" data-id="${esc(s.name)}">Xem trên bảng</button>
      <button class="btn sm" data-act="addCardFor" data-id="${esc(s.name)}">+ Giao việc</button>
      ${Sync.mode() === 'supabase' ? `<button class="btn sm" data-act="staffLink" data-id="${s.id}">🔗 Link</button>` : ''}
    </div>
  </div>`;

  h += `<div class="stats" style="margin-top:12px">
    ${stat(st.total, 'Tổng việc')}
    ${stat(st.activeN, 'Đang làm')}
    ${stat(st.doneN, 'Đã xong', 'var(--ok)')}
    ${stat(st.lateN, 'Đang trễ', st.lateN ? 'var(--bad)' : '')}
  </div>`;

  /* Lịch đặt ngay sau mấy con số, trước phần tiền và danh sách thẻ: mở trang
     một người ra là để biết hôm nay họ làm gì, chứ không phải để đọc thống kê. */
  h += staffDay(s);

  h += `<div class="card" style="margin-top:10px">
    <div class="row"><div class="grow">
      <div style="font-weight:650">Tỉ lệ hoàn thành ${st.pct}%</div>
      <div class="dim">${st.onTimePct !== null
        ? `${st.onTimePct}% xong đúng hạn (tính trên ${st.judgedN} việc có ghi hạn)`
        : 'Chưa đủ dữ liệu để chấm đúng hạn — cần thẻ có hạn chót và được đánh dấu hoàn thành trong app'}</div>
    </div><span class="chip ${st.pct===100&&st.total?'ok':st.lateN?'bad':''}">${st.pct}%</span></div>
    <div class="pg"><i style="width:${st.pct}%"></i></div>
  </div>`;

  /* tiền ngoài luồng */
  if (st.exCount){
    h += secHd('Tiền ngoài luồng');
    h += `<div class="card" style="margin-bottom:10px">
      <div class="row">
        <div style="flex:1;text-align:center">
          <div style="font-size:17px;font-weight:700;color:${st.owed?'var(--warn)':'var(--tx2)'}">${money(st.owed)}</div>
          <div class="dim">chưa trả</div></div>
        <div style="flex:1;text-align:center">
          <div style="font-size:17px;font-weight:700;color:var(--ok)">${money(st.paid)}</div>
          <div class="dim">đã trả</div></div>
      </div>
      ${st.owed ? `<button class="btn sm full" style="margin-top:12px" data-act="payAllExtra" data-who="${esc(s.name)}">Đánh dấu đã trả hết</button>` : ''}
    </div>`;
    h += st.ex.sort((a,b) => (a.extraPaidDate?1:0) - (b.extraPaidDate?1:0)).map(c => `
      <div class="item">
        <div class="cb ${c.extraPaidDate?'on':''}" data-act="payExtra" data-id="${c.id}">✓</div>
        <div class="grow" data-act="card" data-id="${c.id}">
          <div class="t ell" style="${c.extraPaidDate?'opacity:.6':''}">${esc(c.title)}</div>
          <div class="s">${c.extraPaidDate ? 'đã trả ' + fmtDate(c.extraPaidDate) : 'chưa trả'}</div>
        </div>
        <span class="chip ${c.extraPaidDate?'ok':'warn'}">${moneyShort(c.extraPay)}</span>
      </div>`).join('');
  }

  /* việc theo cột */
  const groups = COLS.map(col => ({col, list:st.cards.filter(c => c.col === col.id)})).filter(g => g.list.length);
  if (groups.length){
    h += secHd('Việc đang phụ trách');
    h += groups.map(g => `
      <div class="card" style="margin-bottom:10px;padding:12px">
        <div class="row" style="margin-bottom:4px">
          <div class="grow" style="font-weight:650;font-size:14px">${esc(g.col.label)}</div>
          <span class="chip">${g.list.length}</span>
        </div>
        ${g.list.map(c => {
          const late = c.col !== 'done' && c.due && dayDiff(c.due) < 0;
          return `<div class="row" style="padding:7px 0;border-top:1px solid var(--line)"
              data-act="card" data-id="${c.id}">
            ${areaDot(c.areaId)}
            <div class="grow"><div class="ell" style="font-size:14px;font-weight:600">${esc(c.title)}</div>
              <div class="dim">${c.col === 'done'
                ? (c.doneAt ? 'xong ' + fmtDate(c.doneAt) + (c.due && c.doneAt > c.due ? ' · trễ hạn' : '') : 'đã xong')
                : c.due ? dueText(c.due) : 'không hạn'}${c.extra ? ' · ngoài luồng' : ''}</div></div>
            ${late ? `<span class="chip bad">trễ</span>` : ''}
            ${c.progress ? `<span class="chip">${c.progress}%</span>` : ''}
          </div>`;
        }).join('')}
      </div>`).join('');
  } else {
    h += `<div class="empty">Chưa có thẻ việc nào giao cho ${esc(s.name)}.</div>`;
  }
  return h;
}

/* ---------------- ÔN LẠI TUẦN ---------------- */
function vReview(){
  const from = addDays(today(), -7);
  /* việc lặp lại không bao giờ ở trạng thái "done", nên đếm theo lịch sử hoàn thành */
  const doneW = [];
  tasks().forEach(t => {
    if (t.repeat) (t.doneLog||[]).forEach(d => { if (d >= from) doneW.push({title:t.title, doneAt:d}); });
    else if (t.done && t.doneAt && t.doneAt >= from) doneW.push({title:t.title, doneAt:t.doneAt});
  });
  doneW.sort((a,b) => b.doneAt.localeCompare(a.doneAt));
  const lateW  = tasks().filter(t => !t.done && t.due && !taskSkipped(t) && dayDiff(taskDay(t)) < 0);
  /* Chấm theo mốc hoàn thành, không theo updatedAt — sửa lại một thẻ cũ
     không có nghĩa là tuần này mới làm xong nó. */
  const cardsW = cards().filter(c => c.col === 'done' && (c.doneAt || '') >= from);
  const touched = people().filter(p => p.lastContact && p.lastContact >= from);
  const forgotten = staleP().slice(0,8);
  const debts = people().map(p => ({p, b:balance(p.id)})).filter(x => x.b.open > 0);

  let h = `<div class="card" style="margin-bottom:12px">
    <div style="font-weight:700;font-size:16px;margin-bottom:4px">Tuần ${fmtDate(from)} → ${fmtDate(today())}</div>
    <div class="dim">Mười phút mỗi Chủ nhật. Nhìn lại rồi chốt việc cho tuần tới.</div>
  </div>
  <div class="stats" style="grid-template-columns:repeat(4,1fr)">
    <div class="stat"><div class="v" style="color:var(--ok)">${doneW.length}</div><div class="l">Việc xong</div></div>
    <div class="stat"><div class="v" style="color:var(--acc)">${cardsW.length}</div><div class="l">Thẻ giao xong</div></div>
    <div class="stat"><div class="v" style="color:${lateW.length?'var(--bad)':'var(--tx)'}">${lateW.length}</div><div class="l">Việc trễ</div></div>
    <div class="stat"><div class="v">${touched.length}</div><div class="l">Người đã hỏi thăm</div></div>
  </div>`;

  const xt = extraTotals();
  if (xt.owed){
    h += secHd('Tiền công ngoài luồng chưa trả');
    h += `<div class="card" style="padding:12px" data-act="nav" data-id="board">
      <div class="row"><div class="grow">
        <div style="font-weight:650;font-size:15px;color:var(--warn)">${money(xt.owed)}</div>
        <div class="dim">${xt.unpaid} việc ngoài luồng đã giao mà chưa chi trả</div>
      </div><span class="chip">Mở bảng giao việc</span></div></div>`;
  }

  const bal = balanceBlock(7);
  if (bal){ h += secHd('Cân bằng giữa các mảng'); h += bal; }

  if (doneW.length){
    h += secHd('Đã hoàn thành');
    h += `<div class="card">${doneW.slice(0,20).map(t =>
      `<div class="row dim" style="padding:4px 0"><span style="color:var(--ok)">✓</span>
       <span class="grow ell" style="color:var(--tx2)">${esc(t.title)}</span><span>${fmtDate(t.doneAt)}</span></div>`).join('')}</div>`;
  }
  if (lateW.length){
    h += secHd('Đang trễ — dời hay bỏ?');
    h += lateW.slice(0,10).map(taskItem).join('');
  }
  if (forgotten.length){
    h += secHd('Đang bị bỏ quên');
    h += `<div class="pgrid">${forgotten.map(x => personCard(x.p)).join('')}</div>`;
  }
  if (debts.length){
    h += secHd('Còn nợ ân tình');
    h += debts.map(x => `<div class="item" data-act="person" data-id="${x.p.id}">
      ${avatar(x.p)}<div class="grow"><div class="t ell">${esc(x.p.name)}</div>
      <div class="s">${x.b.open} món chưa trả lại</div></div>
      <span class="chip bad">${moneyShort(x.b.diff)}</span></div>`).join('');
  }
  h += secHd('Ba câu tự vấn');
  h += `<div class="card muted" style="font-size:14px;line-height:1.9">
    1. Việc nào tuần này tạo ra kết quả thật, việc nào chỉ làm cho bận?<br>
    2. Ai đã giúp mình mà mình chưa cảm ơn tử tế?<br>
    3. Tuần tới, ba việc nào nếu xong thì coi như tuần đó thành công?
  </div>`;
  return h;
}

/* ---------------- THÔNG BÁO TELEGRAM + NHẮC LẶP LẠI ---------------- */
/* Bảy ngày gần nhất, cũ → mới. Bấm "Xong" trên Telegram mà không thấy gì
   đổi trong app thì chẳng ai tin là nó có ghi lại — dải này là bằng chứng. */
function remDots(r){
  const days = (r.days || []).map(Number);
  const log = new Set((r.doneLog || []).map(String));
  const t0 = today();
  let out = '';
  for (let i = 6; i >= 0; i--){
    const d = new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate() - i);
    const iso = ymd(d);
    if (!days.includes(d.getDay()))  out += `<span style="opacity:.25">·</span>`;
    else if (log.has(iso))           out += `<span style="color:var(--ok)">●</span>`;
    else if (iso === t0)             out += `<span style="opacity:.55">◌</span>`;
    else                             out += `<span style="color:var(--bad);opacity:.7">○</span>`;
  }
  return `<span title="7 ngày gần nhất" style="letter-spacing:2px">${out}</span>`;
}

function remItem(r){
  const next = reminderNextText(r);
  const xong = remDoneToday(r);
  const chuoi = remStreak(r);
  return `<div class="rem ${r.enabled ? '' : 'off'}">
    <div class="cb ${r.enabled?'on':''}" data-act="toggleRem" data-id="${r.id}">✓</div>
    <div class="tm">${esc(r.time)}</div>
    <div class="grow" data-act="editRem" data-id="${r.id}">
      <div class="nm ell">${areaDot(r.areaId)} ${esc(r.title)}</div>
      <div class="dim">${esc(daysText(r.days))} · ${fmtDur(remMins(r))}${
        r.topic ? ' · nhánh ' + esc(r.topic) : ''} · ${esc(next)}${
        chuoi > 1 ? ` · <span class="streak">🔥 ${chuoi}</span>` : ''}</div>
      <div class="dim" style="margin-top:2px">${remDots(r)}</div>
    </div>
    <button class="iconbtn" data-act="remDone" data-id="${r.id}" title="${xong?'Bỏ đánh dấu hôm nay':'Xong hôm nay'}"
      style="${xong?'color:var(--ok)':''}">✓</button>
    <button class="iconbtn" data-act="remNow" data-id="${r.id}" title="Gửi thử ngay">➤</button>
  </div>`;
}

/* ---------------- VIỆC HẰNG NGÀY ---------------- */
/* Cùng một bản ghi với lời nhắc lặp lại — chỉ là nhìn nó như việc trong ngày
   chứ không như một dòng cấu hình thông báo. */
const DAILY_TABS = [['today','Hôm nay'], ['week','Cả tuần'], ['all','Tất cả']];

/* Trục luôn dừng ở mốc giờ tròn để nhãn giờ đọc được, và không bao giờ hẹp
   hơn 4 tiếng — một ngày chỉ có mỗi việc 15 phút mà kéo giãn ra cả màn hình
   thì nhìn như cả ngày chỉ làm mỗi việc đó. */
function tlRange(items, wd){
  /* Trục phủ trọn cửa sổ làm việc, làm tròn ra mốc giờ để nhãn đọc được.
     Việc rơi ngoài cửa sổ vẫn phải thấy, nên trục nới ra ôm luôn cả nó. */
  const w = workWindow(wd);
  let from = w.off ? 24*60 : Math.floor(w.from / 60) * 60;
  let to   = w.off ? 0     : Math.ceil(w.to / 60) * 60;
  if (items.length){
    from = Math.min(from, Math.floor(Math.min(...items.map(x => x.start)) / 60) * 60);
    to   = Math.max(to,   Math.ceil(Math.max(...items.map(x => x.start + x.mins)) / 60) * 60);
  }
  if (to <= from){ from = 8*60; to = 8*60 + TL_MIN_SPAN; }   /* ngày nghỉ mà cũng không có việc nào */
  while (to - from < TL_MIN_SPAN){ if (to < 24*60) to += 60; else from -= 60; }
  return {from, to};
}
function tlColor(x){
  if (!x.on) return 'var(--line)';
  if (x.kind === 'feed') return x.color || 'var(--warn)';
  const a = areaOf(x.areaId);
  return a ? a.color : 'var(--acc)';
}
const tlLabel = x => min2hhmm(x.start) + ' · ' + x.title + ' · ' + fmtDur(x.mins);
/* Nhãn của một mốc con trong khối gộp */
const tlPart = pt => min2hhmm(pt.start) + ' · ' + pt.title + ' · ' + fmtDur(pt.mins);
/* Chú thích khi rê chuột lên khối: khối gộp phải kể ra bên trong có gì */
const tlTip = x => tlLabel(x) +
  (x.n > 1 ? '\n· ' + (x.parts || []).map(tlPart).join('\n· ') : '');

/* ---- vạch "bây giờ" ----
   Trục không có mốc hiện tại thì nhìn vào chỉ biết ngày có những gì, chứ
   không biết mình đang đứng ở đâu trong ngày. Vạch này cắt trục làm hai:
   bên trái là việc đáng lẽ xong rồi, bên phải là việc còn nguyên giờ.
   Chỉ vẽ ở cột HÔM NAY — vạch "bây giờ" đặt trên cột thứ tư trong khi hôm
   nay là thứ 7 thì nó nói dối, mà nói dối rất thuyết phục. */
function tlNowAt(wd){
  if (wdDate(wd) !== today()) return null;
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}
/* `reserve` = chỗ chừa bên phải cho nhãn. Vạch phải nằm trong một lớp rộng
   đúng bằng bề ngang của HÀNG, không phải của cả khung: khung còn ôm thêm
   phần chừa nhãn, tính % theo nó là vạch lệch sang phải cả trăm pixel. */
function tlNowMark(wd, from, to, reserve){
  const n = tlNowAt(wd);
  if (n === null || n <= from || n >= to) return '';
  const p = (((n - from) / (to - from)) * 100).toFixed(3);
  return `<div class="tlnowlay" style="right:${Math.round(reserve || 0)}px">
    <div class="tlnow" data-tlnow data-from="${from}" data-span="${to - from}"
      style="left:${p}%">${reserve ? `<b>${min2hhmm(n)}</b>` : ''}</div>
  </div>`;
}
/* Luật quá giờ nằm ở state.js — slipState() — vì nút xếp lại cũng phải hỏi
   đúng câu đó. Ở đây chỉ đặt lại tên cho hợp ngữ cảnh vẽ.
   Trả về '' | 'qua' (còn kịp) | 'lo' (đã lỡ), dùng thẳng làm tên lớp CSS. */
const tlSlip = slipState;
const SLIP_TIP  = {qua:'\n⚠ quá giờ mà chưa tích — còn kịp làm',
                   lo: '\n◦ đã lỡ hôm nay — xếp lại hoặc để mai'};
const SLIP_MARK = {qua:'⚠ ', lo:''};
/* Phút hiện tại, nhưng chỉ khi ngày đang xem là hôm nay. */
const liveNow = live => live ? minNow() : null;

/* Thanh gọn cho tab Hôm nay: mọi việc nằm chung một hàng, không nhãn, không
   kéo — vừa đúng bề ngang điện thoại, liếc một cái là thấy ngày dồn vào đâu. */
function tlBar(items, clash, wd){
  const {from, to} = tlRange(items, wd), span = to - from;
  const pct = m => ((m - from) / span) * 100;
  const now = tlNowAt(wd);
  return `<div class="tlbar-wrap">
    <div class="tlbar">${items.map(x => {
      const c = tlColor(x), hot = x.hot && !x.done;
      return `<i class="${clash.has(x.id) ? 'cl' : ''} ${x.kind === 'task' ? 'tsk' : ''} ${
        x.kind === 'feed' ? 'fd' : ''} ${x.done ? 'dn' : ''} ${tlSlip(x, now)} ${
        hot ? 'hot' : ''}"
        title="${esc(tlTip(x))}${(x.kind === 'task' ? taskFlags(x.t) : [])
          .map(k => '\n' + MARKS[k].ch + ' ' + MARKS[k].tip).join('')}${SLIP_TIP[tlSlip(x, now)] || ''}"
        style="left:${pct(x.start).toFixed(3)}%;width:${Math.max((x.mins/span)*100, 1.2).toFixed(3)}%;
               background:color-mix(in srgb, ${c} 55%, transparent);border-color:${c}"></i>`;
    }).join('')}${tlNowMark(wd, from, to, 0)}</div>
    <div class="row dim" style="margin-top:4px">
      <span>${winText(from)}</span>
      <span class="grow" style="text-align:center">${
        now === null ? '' : `<b style="color:var(--bad)">▲ bây giờ ${min2hhmm(now)}</b>`}</span>
      <span>${winText(to)}</span></div>
  </div>`;
}

/* Trục đầy đủ: mỗi việc một hàng riêng, nhãn nằm ngoài khối, kéo ngang được.
   Nhãn để ngoài vì một việc 15 phút thì khối chỉ rộng vài pixel, nhét chữ
   vào trong là mất hút. Chừa chỗ bên phải vừa đúng nhãn dài nhất, chứ chừa
   cứng 300px thì trên điện thoại phải cuộn thêm một đoạn trắng vô ích. */
function tlTrack(items, clash, wd){
  const {from, to} = tlRange(items, wd), span = to - from, day = wdDate(wd);
  const now = tlNowAt(wd);
  const pct = m => ((m - from) / span) * 100;
  const hours = []; for (let m = from; m <= to; m += 60) hours.push(m);
  const labels = items.map(tlLabel)
    .concat(...items.map(x => (x.n > 1 ? (x.parts || []).map(tlPart) : [])));
  const reserve = Math.min(250, Math.max(...labels.map(t => t.length)) * 6.7 + 26);
  const wide = Math.max(500, hours.length * 54);

  let h = `<div class="tlwrap"><div class="tlk" style="min-width:${Math.round(wide + reserve)}px;
    padding-right:${Math.round(reserve)}px">`;
  h += tlNowMark(wd, from, to, reserve);
  h += `<div class="tlhrs">` + hours.map((m, i) =>
    `<span class="tlhr" style="left:${pct(m).toFixed(3)}%${
      i === 0 ? ';transform:none' : i === hours.length - 1 ? ';transform:translateX(-100%)' : ''
    }">${min2hhmm(m)}</span>`).join('') + `</div>`;
  const grid = `<div class="tlgrid">${
    hours.map(m => `<i style="left:${pct(m).toFixed(3)}%"></i>`).join('')}</div>`;
  h += items.map(x => {
    const c = tlColor(x);
    /* Lịch nhập từ app khác không kéo được: bên kia mới là chủ của nó, kéo
       ở đây thì lần nhập sau là mất sạch. Bỏ luôn data-tlblk cho chắc. */
    const fixed = x.kind === 'feed', slip = tlSlip(x, now), hot = x.hot && !x.done;
    /* Trên trục chỉ có việc lẻ mới mang được dấu — lời nhắc hằng ngày không
       có ưu tiên lẫn hạn, còn lịch app khác thì mình không quản. */
    const mks = x.kind === 'task' ? markHtml(taskFlags(x.t)) : '';
    let row = `<div class="tlrow ${x.on ? '' : 'off'} ${x.done ? 'dn' : ''}">
      ${grid}
      <div class="tlblk ${clash.has(x.id) ? 'cl' : ''} ${fixed ? 'fd' : ''} ${x.done ? 'dn' : ''} ${
        slip} ${hot ? 'hot' : ''}"
        title="${esc(tlTip(x))}${taskFlags(x.t).map(k => '\n' + MARKS[k].ch + ' ' + MARKS[k].tip).join('')}${
          SLIP_TIP[slip] || ''}"
        ${fixed ? '' : `data-tlblk="${x.id}" data-day="${day}"`}
        data-start="${x.start}" data-span="${span}" data-from="${from}"
        style="left:${pct(x.start).toFixed(3)}%;width:${Math.max((x.mins/span)*100, 1.2).toFixed(3)}%;
               background:color-mix(in srgb, ${c} 26%, transparent);border-color:${c}">
        <span class="gr">${fixed ? '🔒' : '⠿'}</span>
        <span class="tllbl">${mks}${mks ? ' ' : ''}${SLIP_MARK[slip] || ''}${esc(tlLabel(x))}</span>
      </div>
    </div>`;
    /* Khối gộp: trải ba mốc con thành ba hàng mảnh ngay bên dưới, mỗi hàng
       đúng giờ và đúng độ dài của nó. Một khối duy nhất ghi "3 việc" thì
       nhìn vào trục không biết cái nào 30 phút, cái nào 5 phút. */
    if (x.n > 1) row += (x.parts || []).map(pt => `<div class="tlrow sub">
      ${grid}
      <div class="tlblk fd mini" title="${esc(tlPart(pt))}"
        style="left:${pct(pt.start).toFixed(3)}%;width:${Math.max((pt.mins/span)*100, 1).toFixed(3)}%;
               background:color-mix(in srgb, ${c} 16%, transparent);border-color:${c}">
        <span class="tllbl">${esc(tlPart(pt))}</span>
      </div>
    </div>`).join('');
    return row;
  }).join('');
  return h + `</div></div>`;
}

/* ---- danh sách việc hôm nay ----
   Ô tích nằm bên trái để bấm được bằng ngón cái, xong thì gạch ngang và mờ
   đi. Cột phải cho biết đang ở đâu so với bây giờ: xong lúc mấy giờ, tới
   giờ chưa, hay đã quá giờ — nhìn lướt là biết còn gì phải làm. */
function chkState(x, nowMin){
  if (x.done) return {t:'xong' + (x.doneTime ? ' ' + x.doneTime : ''), c:'ok'};
  const dur = (x.est === false ? '~' : '') + fmtDur(x.mins);
  if (x.start === null || x.start === undefined) return {t:dur, c:''};
  /* >= chứ không > : đúng phút kết thúc là việc đã hết giờ. Trục thời gian và
     dòng cảnh báo dưới ô Cửa sổ vốn đã tính vậy — lệch một phút giữa ba chỗ
     là lúc nhìn thấy viền đỏ mà cột phải vẫn ghi "tới giờ". */
  /* Cột phải phải nói cùng một chuyện với cái viền, nếu không hàng mờ đi mà
     chữ vẫn hô "quá giờ" thì người đọc không biết tin cái nào. */
  if (nowMin >= x.start + x.mins)
    return nowMin - (x.start + x.mins) > SLIP_HOT ? {t:'đã lỡ', c:'miss'} : {t:'quá giờ', c:'late'};
  if (nowMin >= x.start)         return {t:'tới giờ', c:'now'};
  return {t:dur, c:''};
}
function chkRow(o){
  const st = o.state;
  /* Hàng không tick được (lịch nhập từ app khác) thì thay nút bằng một dấu
     màu — ô vuông trống trông y hệt ô chưa tích, bấm mãi không ăn. */
  const box = o.tick
    ? `<button class="cb ${o.done ? 'on' : ''}" data-act="${o.tick}" data-id="${o.id}"
        title="${o.done ? 'Bỏ đánh dấu' : 'Đánh dấu xong'}">✓</button>`
    : (o.box || `<span class="cb ro"><i></i></span>`);
  /* Đã qua giờ mà chưa tích thì đóng viền cả hàng: cột phải chữ nhỏ, lướt
     một danh sách mười việc rất dễ trượt qua. Cờ truyền vào chứ không suy
     từ màu chữ cột phải — hàng lịch nhập từ app khác vẫn ghi "quá giờ"
     nhưng không được đóng viền, y như nó không được tô trên trục. */
  return `<div class="chk ${o.done ? 'off' : ''} ${o.dash ? 'tsk' : ''} ${
    o.tick ? '' : 'ro'} ${o.slip || ''} ${o.hot ? 'hot' : ''}">
    ${box}
    <div class="grow" ${o.open ? `data-act="${o.open}" data-id="${o.id}"` : ''}>
      <div class="row">
        <span class="tm">${esc(o.time)}</span>
        ${o.dot}
        <span class="ti ell grow">${o.marks || ''}${esc(o.title)}</span>
        <span class="st ${st.c}">${esc(st.t)}</span>
      </div>
      <div class="dim sb">${o.sub}</div>
      ${o.foot || ''}
    </div>
  </div>`;
}
function chkHead(done, total){
  return `<div class="chkhd">
    <span class="n">${done}/${total} việc</span>
    <span class="pbar"><i style="width:${total ? Math.round(done / total * 100) : 0}%"></i></span>
  </div>`;
}

/* Mốc dời riêng phải nhìn thấy được, không thì ba hôm sau mở ra lại tưởng
   app tự đổi giờ. Bấm vào chip là trả lần đó về lịch gốc. */
function excChip(x, kind, day){
  if (!x.exc) return '';
  const id = kind === 'rem' ? x.r.id : x.t.id;
  return ` · <span class="chip mv" data-act="excDrop" data-k="${kind}" data-id="${esc(id)}"
    data-day="${esc(day)}" title="Bấm để trả về lịch gốc">↪ ${esc(x.exc)}</span>`;
}

/* Hàng của lịch nhập từ app khác: chỉ đọc, mang màu của nguồn. */
function feedRow(x, cl, nowMin){
  /* Khối gộp phải mở ra thành từng dòng con, mỗi dòng đủ giờ, tên và số phút.
     Dồn cả ba vào một dòng "3 việc cùng lúc" là gộp kiểu giấu bớt: nhìn vào
     không biết việc nào, lại phải mở app kia ra xem. */
  const parts = x.n > 1 ? (x.parts || []) : [];
  return chkRow({
    id:x.id, tick:'', open:'', done:false, time:min2hhmm(x.start),
    box:`<span class="cb ro" title="Lịch của app khác — tick bên đó"><i
      style="background:${esc(x.color)}"></i></span>`,
    dot:'', title:x.title, state:chkState(x, nowMin),
    sub:`${fmtDur(x.mins)} → ${esc(min2hhmm(x.start + x.mins))} · từ <b>${esc(x.src)}</b>${
      cl ? ` · <span style="color:var(--bad)">⚠ trùng giờ</span>` : ''}`,
    foot: parts.length ? `<div class="subs">` + parts.map(pt =>
      `<div class="sub1">
        <span class="sw" style="background:${esc(x.color)}"></span>
        <span class="hh">${esc(min2hhmm(pt.start))}</span>
        <span class="grow ell">${esc(pt.title)}</span>
        <span class="dim">${fmtDur(pt.mins)}</span>
      </div>`).join('') + `</div>` : ''
  });
}
/* Hàng của một thẻ việc đã giao, trên lịch của người nhận. Nét đứt như việc
   lẻ — nó cũng là việc một lần, chỉ khác là của người khác. */
/* thẻ nằm ở cột nào thì hạn là ngày đó, không phải lúc nào cũng "hôm nay" */
const cardDue = c => dayDiff(c.due) === 0 ? 'hạn hôm nay' : 'hạn ' + fmtDate(c.due).slice(0, 5);
function cardDayRow(x, cl, nowMin){
  const c = x.c, tre = x.late ? -dayDiff(c.due) : 0;
  return chkRow({
    id:c.id, tick:'toggleCard', open:'card', done:x.done, dash:true,
    time:min2hhmm(x.start), dot:areaDot(c.areaId), title:x.title,
    state:chkState(x, nowMin), slip:tlSlip(x, nowMin),
    marks:c.prio === 'high' && !x.done ? markHtml(['hot']) + ' ' : '',
    sub:`${x.est ? '' : '~'}${fmtDur(x.mins)} → ${esc(min2hhmm(x.start + x.mins))} · ${
      tre ? `<span style="color:var(--bad)">trễ ${tre} ngày</span>` : cardDue(c)}${
      x.est ? '' : ' · chưa ước tính'}${
      c.col === 'done' && !c.okAt ? ` · <span style="color:var(--warn)">chờ chủ duyệt</span>` : ''}${
      cl ? ` · <span style="color:var(--bad)">⚠ trùng giờ</span>` : ''}`
  });
}
/* live = false: đang xem ngày khác. "Xong" của việc lặp là chuyện của một ngày
   cụ thể, bấm ở đây sẽ ghi vào HÔM NAY — nên ô tích chỉ để xem. */
function dailyRow(x, clash, nowMin, live = true){
  const cl = clash.has(x.id);
  if (x.kind === 'feed') return feedRow(x, cl, nowMin);
  if (x.kind === 'card') return cardDayRow(x, cl, nowMin);
  if (x.kind === 'task') return taskDayRow(x, cl, nowMin);
  const r = x.r, chuoi = remStreak(r);
  return chkRow({
    id:r.id, tick:live ? 'remDone' : '', box:live ? '' : weekCb(false, x.done),
    open:'editRem', done:x.done, time:min2hhmm(x.start),
    dot:areaDot(r.areaId), title:x.title, state:chkState(x, nowMin), slip:tlSlip(x, nowMin),
    sub:`${fmtDur(x.mins)} → ${esc(min2hhmm(x.start + x.mins))}${
      chuoi > 1 ? ` · <span class="streak">🔥 ${chuoi}</span>` : ''}${
      cl ? ` · <span style="color:var(--bad)">⚠ trùng giờ</span>` : ''}${
      r.enabled ? '' : ' · đang tắt'}${excChip(x, 'rem', x.day || today())}`
  });
}
/* Ô tích ngay trong tab Cả tuần, để tick cho nhanh mà không phải nhảy tab.
   Chỉ cột hôm nay mới bấm được: "xong" là chuyện của một ngày cụ thể, tick
   hộ ngày mai thì chẳng biết ghi vào đâu. Ngày khác vẫn hiện đúng trạng
   thái của ngày đó, chỉ là không bấm được. */
function weekCb(live, done, act, id){
  return live
    ? `<button class="cb ${done ? 'on' : ''}" data-act="${act}" data-id="${id}"
        title="${done ? 'Bỏ đánh dấu' : 'Đánh dấu xong'}">✓</button>`
    : `<span class="cb mute ${done ? 'on' : ''}" title="Chỉ tick được ở ngày hôm nay">✓</span>`;
}

/* Hàng trong tab Cả tuần: sửa thẳng giờ và số phút. Kéo khối cho nhanh, gõ
   ô này khi cần đúng phút — trên điện thoại kéo trúng 5 phút là chuyện khó.
   Xếp hai dòng chứ không một: tên việc, ô giờ và ô phút nhét chung một hàng
   là tên bị cắt cụt còn chữ "phút" chui xuống dưới nút tròn ở khổ 375px. */
function dailyEditRow(x, clash, live){
  const r = x.r, cl = clash.has(x.id);
  return `<div class="rem two ${r.enabled ? '' : 'off'} ${x.done ? 'done' : ''} ${
    tlSlip(x, liveNow(live))}">
    <div class="row">
      ${weekCb(live, x.done, 'remDone', r.id)}
      <div class="nm ell grow" data-act="editRem" data-id="${r.id}">${areaDot(r.areaId)} ${esc(x.title)}</div>
      ${cl ? `<span class="chip bad">⚠ trùng giờ</span>` : ''}
      ${x.done ? `<span class="chip ok">xong${x.doneTime ? ' ' + esc(x.doneTime) : ''}</span>` : ''}
      ${r.enabled ? '' : `<span class="chip">đang tắt</span>`}
      ${x.exc ? `<span class="chip mv" data-act="excDrop" data-k="rem" data-id="${r.id}"
        data-day="${esc(x.day || '')}" title="Bấm để trả về lịch gốc">↪ dời riêng</span>` : ''}
    </div>
    <div class="row" style="margin-top:9px;gap:8px">
      <input class="tlin" type="time" value="${esc(min2hhmm(x.start))}" data-tlt="${r.id}"
        data-day="${esc(x.day || '')}"
        title="Đổi giờ — app sẽ hỏi dời riêng hôm đó hay dời cả lịch">
      <span class="tlmin"><input type="number" min="1" max="720" value="${remMins(r)}"
        data-tlm="${r.id}" title="Mất bao lâu"><i>phút → ${esc(min2hhmm(x.start + x.mins))}</i></span>
      <span class="grow dim ell" style="text-align:right"
        title="Giờ này dùng chung cho những thứ đó">${esc(daysText(r.days))}</span>
    </div>
  </div>`;
}

/* Ngày kín quá thì đẩy việc sang mai. Nhưng đẩy mãi thì phải nói ra: một
   việc dời tới lần thứ ba không còn là việc bận, nó là việc mình đang né. */
function pushInfo(t){
  const n = t.pushes || 0;
  return n ? `<span style="color:var(--${n >= 3 ? 'bad' : 'warn'})">đã dời ${n} lần</span>` : '';
}
function pushBtn(t){
  const n = t.pushes || 0;
  return `<button class="btn sm" data-act="pushTask" data-id="${t.id}"
    title="Dời hạn sang ngày mai${n ? ' — đã dời ' + n + ' lần rồi' : ''}">→ Mai${n >= 3 ? ' ⚠' : ''}</button>`;
}

/* Việc lẻ trên trục hôm nay. Nét đứt và dấu ~ để phân biệt với việc hằng
   ngày: giờ của nó là giờ nhắc, còn thời lượng có thể chỉ là con số tạm. */
function taskDayRow(x, cl, nowMin){
  const t = x.t, tre = x.late ? -dayDiff(taskDay(t)) : 0, doi = pushInfo(t);
  return chkRow({
    id:t.id, tick:'toggleTask', open:'editTask', done:x.done, dash:true,
    time:min2hhmm(x.start), dot:areaDot(t.areaId), title:x.title, state:chkState(x, nowMin),
    slip:tlSlip(x, nowMin), hot:isHot(t) && !x.done, marks:taskMarks(t),
    sub:`${x.est ? '' : '~'}${fmtDur(x.mins)} → ${esc(min2hhmm(x.start + x.mins))} · ${
      tre ? `<span style="color:var(--bad)">việc lẻ, trễ ${tre} ngày</span>` : 'việc lẻ, hạn hôm nay'}${
      x.est ? '' : ' · chưa ước tính'}${doi ? ' · ' + doi : ''}${
      cl ? ` · <span style="color:var(--bad)">⚠ trùng giờ</span>` : ''}${
      excChip(x, 'task', String(t.due || '').slice(0,10))}`,
    foot: x.done ? '' : `<div class="btns" style="margin-top:9px">${pushBtn(t)}</div>`
  });
}
/* App đã biết mình trống 10:15–14:00 và biết việc này cần 45 phút — vậy thì
   một cú bấm là xong, không phải mở biểu mẫu gõ giờ. */
function slotBtn(t, at, need){
  return at === null
    ? `<span class="dim" style="align-self:center">Không còn chỗ trống nào đủ ${
        taskEst(t) ? '' : '~'}${fmtDur(need)}</span>`
    : `<button class="btn sm pri" data-act="slotTask" data-id="${t.id}"
         data-at="${min2hhmm(at)}">→ Xếp vào ${min2hhmm(at)}</button>`;
}
/* dstr = ngày đang xem, để dòng hạn nói đúng "hạn hôm nay" hay "trễ 2 ngày".
   live = false thì ô tích chỉ để xem, giống hàng bên trên. */
function unschedRow(t, slot, dstr, live){
  const d0 = dstr === undefined ? today() : dstr;
  const tre = -dayDiff(taskDay(t)), est = taskEst(t), xong = taskDoneOn(t, d0), doi = pushInfo(t);
  const ro = live === false;
  return chkRow({
    id:t.id, tick:ro ? '' : 'toggleTask', open:'editTask', done:xong, dash:true,
    box:ro ? `<span class="cb mute ${xong ? 'on' : ''}" title="Chỉ tick được ở ngày hôm nay">✓</span>` : '',
    time:'--:--', dot:areaDot(t.areaId), title:t.title, hot:isHot(t) && !xong, marks:taskMarks(t),
    state:chkState({done:xong, doneTime:doneHhmm(t.doneTime, d0), mins:taskMins(t),
                    est, start:null}, 0),
    sub:`${est ? '' : '~'}${fmtDur(taskMins(t))}${est ? '' : ' · chưa ước tính'} · ${
      tre > 0 && d0 === today() ? `<span style="color:var(--bad)">trễ ${tre} ngày</span>`
      : d0 === today() ? 'hạn hôm nay' : 'hạn ' + fmtDate(d0)}${doi ? ' · ' + doi : ''}`,
    foot: xong ? '' : `<div class="btns" style="margin-top:9px">${slot}${pushBtn(t)}</div>`
  });
}
/* Dấu ngăn giữa các việc kể trong một dòng cảnh báo. Dấu chấm giữa dòng quá
   nhỏ: "12:30 Nghiên cứu · 14:00 Gọi khách" đọc lướt ra một cụm dài, không ra
   hai việc. Gạch đứng có nét dọc nên mắt tách được ngay, và nới rộng hai bên. */
const SEP = '<span class="sep">|</span>';

/* Kín bao nhiêu, trống bao nhiêu, và trống vào những khúc nào.
   "Kín" đếm theo đồng hồ nên hai việc chồng nhau chỉ tính một lần — khác
   với tổng số phút ở dòng tiêu đề, và chênh lệch giữa hai con số đó chính
   là chỗ mình đang nhét hai việc vào cùng một khoảng. */
function gapBlock(items, clash, prog, wd){
  const w = workWindow(wd), busy = busyMins(items, wd), free = freeMins(items, wd);
  const gaps = dayGaps(items, wd), out = outsideWin(items, wd);
  const head = w.off
    ? `<span data-act="nav" data-id="settings" style="cursor:pointer;color:var(--warn)">😴 <b>Ngày nghỉ</b></span>
       ${items.length ? `<span>vẫn còn ${items.length} việc xếp trong ngày</span>` : ''}`
    : `<span data-act="nav" data-id="settings" title="Đổi trong Cài đặt → Cửa sổ làm việc"
         style="cursor:pointer">Cửa sổ <b style="color:var(--tx)">${winText(w.from)}–${winText(w.to)}</b></span>
       <span title="Đếm theo đồng hồ trong cửa sổ — hai việc chồng nhau chỉ tính một lần, nên khi nó nhỏ hơn tổng ở trên là mình đang nhét hai việc vào cùng một khoảng">Kín <b style="color:var(--tx)">${fmtDur(busy)}</b></span>
       <span>Trống <b style="color:var(--ok)">${fmtDur(free)}</b></span>`;
  /* Đang xem đúng hôm nay thì hai con số nữa mới thật sự dùng được: chỗ còn
     lại tính TỪ BÂY GIỜ (chỗ trống hồi 9 giờ sáng đâu nhét được gì nữa), và
     những việc đã qua giờ mà chưa tích. Ngày khác thì cả hai đều vô nghĩa. */
  const live = wdDate(wd === undefined ? new Date().getDay() : wd) === today();
  const slip = live ? slipToday(items) : [];
  /* Gộp "còn kịp" với "đã lỡ" vào một câu thì cuối ngày ra "7 việc đã quá
     giờ" — đúng nhưng vô dụng, vì trong bảy cái đó chỉ hai cái còn làm
     được. Tách ra thì câu đầu là việc-làm-ngay, câu sau là việc-quyết-định. */
  const sp = live ? slipSplit(items) : {qua:[], lo:[], all:[]};
  /* Xếp lại được mấy việc — tính luôn ở đây để cái nút biết mình có việc gì
     để làm không. Ngày nghỉ thì không có cửa sổ nào để xếp vào. */
  const rf = slip.length && !w.off ? reflowPlan(S.area) : null;
  return `<div class="card" style="margin-bottom:12px">
    <div class="row dim" style="gap:12px;flex-wrap:wrap">
      ${head}
      ${clash.size ? `<span style="color:var(--bad)">⚠ ${clash.size} việc chồng giờ</span>` : ''}
    </div>
    ${live && !w.off ? `<div class="dim" style="margin-top:7px">
      Từ bây giờ tới ${winText(w.to)} còn trống <b style="color:var(--ok)">${
        fmtDur(freeAhead(items))}</b> — đó mới là chỗ thật sự còn nhét được.</div>` : ''}
    ${sp.qua.length ? `<div class="dim" style="margin-top:7px;color:var(--warn)">
      ${sp.qua.length} việc quá giờ mà còn kịp làm: ${
        sp.qua.slice(0, 3).map(x => `<b style="font-weight:650">${
          esc(min2hhmm(x.start))}</b> ${esc(x.title)}`).join(SEP)}${
        sp.qua.length > 3 ? ' …' : ''}</div>` : ''}
    ${sp.lo.length ? `<div class="dim" style="margin-top:5px">
      ${sp.lo.length} việc đã lỡ hôm nay — xếp lại vào chỗ trống, hoặc để mai.</div>` : ''}
    ${rf && rf.move.length ? `<div class="btns" style="margin-top:10px">
      <button class="btn sm pri" data-act="reflowBox">↻ Xếp lại ${rf.move.length} việc quá giờ${
        rf.stuck.length ? ' (còn ' + rf.stuck.length + ' không đủ chỗ)' : ''}</button></div>` : ''}
    ${w.off ? '' : gaps.length ? `<div class="gaps">` + gaps.map(g =>
      `<span class="gap">${winText(g.from)} → ${winText(g.to)} <b>${fmtDur(g.mins)}</b></span>`).join('')
      + `</div>` : `<div class="dim" style="margin-top:9px">Không còn khoảng trống nào từ 30 phút trở lên.</div>`}
    ${out.length && !w.off ? `<div class="dim" style="margin-top:9px;color:var(--warn)">
      ${out.length} việc nằm ngoài cửa sổ: ${out.map(x => `<b style="font-weight:650">${
        esc(min2hhmm(x.start))}</b> ${esc(x.title)}`).join(SEP)}</div>` : ''}
    ${prog ? `<div class="hr"></div>` + prog : ''}
  </div>`;
}

function dailyToday(A){
  const wd = new Date().getDay();
  const items = todayItems(A), un = todayUnscheduled(A);
  if (!items.length && !un.length) return `<div class="empty"><b>${WDAY_NAME[wd]} chưa có việc nào</b>
    Mở tab <b>Tất cả</b> để chọn thứ cho việc hằng ngày, hoặc thêm việc mới.</div>`;

  const load = dayLoad(items), clash = dayClash(items);
  const nowD = new Date(), nowMin = nowD.getHours() * 60 + nowD.getMinutes();
  /* Lịch nhập từ app khác không tick được ở đây, nên không đưa vào tử số
     lẫn mẫu số — không thì thanh tiến độ chẳng bao giờ đầy. */
  const mine  = items.filter(x => x.kind !== 'feed');
  const total = mine.length + un.length;
  const done  = mine.filter(x => x.done).length + un.filter(taskDoneToday).length;

  let h = secHd('☑ ' + WDAY_NAME[wd] + ' — ' + load.count + ' việc · ' + fmtDur(load.mins));
  h += `<div class="dim" style="margin:-4px 0 12px;line-height:1.6">
    Làm xong việc nào thì tích vào đây — việc đó sẽ không bắn tin Telegram nữa.
    Danh sách tự làm mới mỗi ngày.</div>`;
  if (items.length){
    h += tlBar(items, clash, wd);
    h += gapBlock(items, clash, chkHead(done, total), wd);
    h += items.map(x => dailyRow(x, clash, nowMin)).join('');
  } else h += chkHead(done, total);
  if (un.length){
    const tot = un.reduce((n, t) => n + taskMins(t), 0);
    h += secHd('Chưa xếp giờ — ' + un.length + ' việc · ~' + fmtDur(tot));
    h += `<div class="dim" style="margin:-4px 0 10px;line-height:1.6">
      Việc đến hạn nhưng chưa đặt giờ nên chưa lên được trục. Mở ra điền
      <b>Nhắn Telegram lúc</b> là nó vào đúng chỗ trong ngày.</div>`;
      /* Gợi ý xếp nối tiếp nhau: mỗi việc vừa đề xuất xong thì coi như đã nằm
       trong ngày, để việc kế tiếp không nhận đúng cái giờ đó lần nữa. Hai
       dòng cùng đề nghị "10:05" thì nhìn là biết ngay có gì đó sai. */
    const plan = items.slice();
    h += un.map(t => {
      if (taskDoneToday(t)) return unschedRow(t, '');
      const need = taskMins(t), at = nextFreeSlot(plan, need);
      if (at !== null) plan.push({id:'plan_' + t.id, start:at, mins:need, on:true});
      return unschedRow(t, slotBtn(t, at, need));
    }).join('');
  }
  return h;
}

/* Việc lẻ trong tab Cả tuần. Giống hàng việc hằng ngày ở chỗ sửa thẳng giờ
   và số phút, khác ở chỗ giờ này là của riêng nó — sửa không đụng ngày khác.
   Nét đứt và chữ "việc lẻ" để phân biệt ngay khi liếc. */
/* Hàng sửa giờ của thẻ việc, trên lịch tuần của người nhận. Cùng khuôn với
   việc lẻ: ô giờ, ô phút, kéo được trên trục. Không lặp nên không có chip
   "dời riêng" và không hỏi "kỳ này hay mọi kỳ". */
function cardWeekRow(x, clash, past, live){
  const c = x.c, cl = clash.has(x.id), tre = x.late ? -dayDiff(c.due) : 0;
  const cho = c.col === 'done' && !c.okAt;
  return `<div class="rem two tsk ${x.done ? 'done' : ''} ${
    tlSlip(x, liveNow(live))} ${c.prio === 'high' && !x.done ? 'hot' : ''}">
    <div class="row">
      ${weekCb(live, x.done, 'toggleCard', c.id)}
      <div class="nm ell grow" data-act="card" data-id="${c.id}">${areaDot(c.areaId)} ${
        c.prio === 'high' && !x.done ? markHtml(['hot']) + ' ' : ''}${esc(x.title)}</div>
      ${cl ? `<span class="chip bad">⚠ trùng giờ</span>` : ''}
      ${cho ? `<span class="chip warn">chờ chủ duyệt</span>`
            : x.done ? `<span class="chip ok">xong</span>` : `<span class="chip">được giao</span>`}
    </div>
    <div class="row" style="margin-top:9px;gap:8px">
      <input class="tlin" type="time" value="${esc(min2hhmm(x.start))}" data-tlt="c_${c.id}"
        data-day="${esc(x.day || '')}" title="Giờ hẹn làm việc này">
      <span class="tlmin"><input type="number" min="1" max="720" value="${cardMins(c)}"
        data-tlm="c_${c.id}" title="Ước tính làm mất bao lâu"><i>phút → ${
        esc(min2hhmm(x.start + x.mins))}</i></span>
      <span class="grow dim ell" style="text-align:right">${
        tre ? `<span style="color:var(--bad)">trễ ${tre} ngày</span>` : cardDue(c)}</span>
    </div>
  </div>`;
}
function taskWeekRow(x, clash, past, live){
  const t = x.t, cl = clash.has(x.id), tre = x.late ? -dayDiff(taskDay(t)) : 0, doi = pushInfo(t);
  const key = String(t.due || '').slice(0,10);
  const hot = isHot(t) && !x.done;
  return `<div class="rem two tsk ${x.done ? 'done' : ''} ${
    tlSlip(x, liveNow(live))} ${hot ? 'hot' : ''}">
    <div class="row">
      ${weekCb(live, x.done, 'toggleTask', t.id)}
      <div class="nm ell grow" data-act="editTask" data-id="${t.id}">${areaDot(t.areaId)} ${
        taskMarks(t)}${esc(x.title)}</div>
      ${cl ? `<span class="chip bad">⚠ trùng giờ</span>` : ''}
      ${x.done ? `<span class="chip ok">xong${x.doneTime ? ' ' + esc(x.doneTime) : ''}</span>`
               : `<span class="chip">việc lẻ</span>`}
      ${x.exc ? `<span class="chip mv" data-act="excDrop" data-k="task" data-id="${t.id}"
        data-day="${esc(key)}" title="Bấm để trả về lịch gốc">↪ dời riêng</span>` : ''}
    </div>
    <div class="row" style="margin-top:9px;gap:8px">
      <input class="tlin" type="time" value="${esc(min2hhmm(x.start))}" data-tlt="t_${t.id}"
        data-day="${esc(x.day || '')}"
        title="${t.repeat ? 'Việc lặp — app sẽ hỏi dời riêng hôm đó hay đổi hẳn lịch'
                          : 'Giờ nhắc của riêng việc này'}">
      <span class="tlmin"><input type="number" min="1" max="720" value="${taskMins(t)}"
        data-tlm="t_${t.id}" title="Ước tính làm mất bao lâu"><i>phút → ${
        esc(min2hhmm(x.start + x.mins))}</i></span>
      <span class="grow" style="text-align:right">${x.done || past ? '' : pushBtn(t)}</span>
    </div>
    ${tre || doi ? `<div class="dim" style="margin-top:8px">${
      tre ? `<span style="color:var(--bad)">trễ ${tre} ngày</span>` : ''}${
      tre && doi ? ' · ' : ''}${doi}</div>` : ''}
  </div>`;
}

function dailyWeek(A, embed){
  /* embed = đang nằm giữa Tổng quan, còn khối khác ở dưới nên không cần
     chừa chỗ cho nút tròn. */
  const wk = weekLoad(A);
  const busiest = Math.max(1, ...wk.map(d => d.load.mins));
  const totalClash = wk.reduce((n, d) => n + d.load.clash, 0);
  const sel = wk.find(d => d.wd === S.dailyDay) || wk[0];
  const clash = dayClash(sel.items);
  const t0 = today(), dstr = wdDate(sel.wd), past = dstr < t0;
  const leSel = sel.items.filter(x => x.kind === 'task').length + sel.un.length;

  /* Cột chia hai màu: phần dưới là việc lẻ đến hạn đúng ngày đó. Nhìn cột
     cao mà không biết vì sao cao thì con số chẳng giúp được gì. */
  let h = `<div class="tlweek">` + wk.map(d => {
    const le = d.items.filter(x => x.kind === 'task' && x.on).reduce((n, x) => n + x.mins, 0);
    return `<button class="tlday ${d.wd === sel.wd ? 'on' : ''} ${wdDate(d.wd) < t0 ? 'past' : ''}"
      data-act="dailyDay" data-id="${d.wd}" title="${esc(fmtDate(wdDate(d.wd)))}">
      <span class="d">${d.lbl}</span>
      <span class="cbar"><i style="height:${Math.round((d.load.mins / busiest) * 100)}%">${
        le ? `<b style="height:${Math.round((le / Math.max(1, d.load.mins)) * 100)}%"></b>` : ''}</i></span>
      <span class="t">${d.load.mins ? fmtDur(d.load.mins) : '—'}</span>
      <span class="c">${d.load.count} việc</span>
      ${d.un.length ? `<span class="u" title="${d.un.length} việc lẻ chưa xếp giờ">+${d.un.length}</span>` : ''}
      ${d.load.clash ? `<span class="cl">⚠ ${d.load.clash}</span>` : ''}
    </button>`;
  }).join('') + `</div>`;

  h += totalClash
    ? `<div class="dim" style="color:var(--bad);margin:0 0 14px;line-height:1.6">Có ${totalClash
       } lượt việc chồng giờ trong tuần — cột có ⚠ là ngày dính. Kéo khối bên dưới để giãn ra.</div>`
    : `<div class="dim" style="color:var(--ok);margin:0 0 14px">Không có việc nào chồng giờ nhau trong tuần.</div>`;

  h += secHd(WDAY_NAME[sel.wd] + ' ' + fmtDate(dstr) + ' — ' + sel.load.count + ' việc · ' + fmtDur(sel.load.mins),
             leSel ? `<span class="dim">${leSel} việc lẻ</span>` : '');
  if (!sel.items.length && !sel.un.length)
    return h + `<div class="empty" style="padding:22px">Ngày này trống.</div>`;

  if (sel.items.length){
    h += `<div class="dim" style="margin-bottom:10px;line-height:1.65">
      Kéo ngang một khối để dời giờ (nhích từng 5 phút), hoặc sửa thẳng ô giờ bên dưới.
      Việc lặp lại chỉ giữ <b>một</b> giờ dùng chung cho mọi kỳ, nên app sẽ hỏi:
      dời riêng đúng hôm đó, hay đổi hẳn lịch. Chọn nhầm thì bấm chip
      <b>↪ dời riêng</b> để trả về giờ gốc.</div>`;
    h += gapBlock(sel.items, clash, '', sel.wd);
    h += tlTrack(sel.items, clash, sel.wd);
    const live = dstr === t0;
    h += sel.items.map(x => x.kind === 'feed' ? feedRow(x, clash.has(x.id), 0)
                          : x.kind === 'card' ? cardWeekRow(x, clash, past, live)
                          : x.kind === 'task' ? taskWeekRow(x, clash, past, live)
                          : dailyEditRow(x, clash, live)).join('');
  } else {
    h += gapBlock(sel.items, clash, '', sel.wd);
  }

  if (sel.un.length){
    const tot = sel.un.reduce((n, t) => n + taskMins(t), 0);
    h += secHd('Chưa xếp giờ — ' + sel.un.length + ' việc · ~' + fmtDur(tot));
    /* Gợi ý nối tiếp nhau: việc vừa đề xuất coi như đã nằm trong ngày, để
       việc kế tiếp không nhận đúng cái giờ đó lần nữa. */
    const plan = sel.items.slice();
    h += sel.un.map(t => {
      const live = dstr === t0;
      if (past || taskDoneOn(t, dstr)) return unschedRow(t, '', dstr, live);
      const need = taskMins(t), at = nextFreeSlot(plan, need, sel.wd);
      if (at !== null) plan.push({id:'plan_' + t.id, start:at, mins:need, on:true});
      return unschedRow(t, slotBtn(t, at, need), dstr, live);
    }).join('');
  }
  return h + (embed ? '' : `<div style="height:56px"></div>`);   /* nút tròn khỏi đè lên hàng cuối */
}

/* Nguồn lâu chưa nhập lại thì nói ra. Con số "trống 3h" dựng trên lịch của
   mười ngày trước còn tệ hơn là không có con số nào. */
function feedNote(){
  const st = feedStale();
  if (!st.length) return '';
  return `<div class="dim" data-act="nav" data-id="settings"
    style="margin:0 0 12px;line-height:1.6;color:var(--warn);cursor:pointer">
    ${st.map(x => esc(x.name) + ' nhập lần cuối ' + esc(fmtDate(String(x.at).slice(0,10)))).join(' · ')}
    — bên đó đổi lịch thì mấy con số dưới đây đã sai. Nhập lại trong Cài đặt.</div>`;
}

function vDaily(){
  const A = S.area;
  const all = byArea(myRems(), A);       /* màn này là nhịp của MÌNH */
  const ti = todayItems(A), un = todayUnscheduled(A);
  if (!all.length && !ti.length && !un.length) return `<div class="empty"><b>Chưa có việc hằng ngày nào</b>
    Những việc lặp đi lặp lại: tập gym, trả lời tin khách, chốt sổ cuối ngày.
    Ghi giờ và số phút để thấy chúng nằm ở đâu trong ngày.</div>`;

  /* Số trên tab Hôm nay đếm đúng thứ đang hiện: những việc chưa tick, cả
     hằng ngày lẫn việc lẻ. Tick xong mà con số không giảm thì nó chỉ là
     con số trang trí. */
  const left = ti.filter(x => !x.done && x.kind !== 'feed').length
             + un.filter(t => !taskDoneToday(t)).length;
  let h = `<div class="tabs">` + DAILY_TABS.map(([id, label]) =>
    `<button class="tab ${S.dailytab === id ? 'on' : ''}" data-act="dailytab" data-id="${id}">${label}${
      id === 'today' ? `<span class="n">${left}</span>`
    : id === 'all'   ? `<span class="n">${all.length}</span>` : ''}</button>`).join('') + `</div>`;

  h += feedNote();
  if (S.dailytab === 'week') return h + dailyWeek(A);
  if (S.dailytab === 'all'){
    const list = all.slice().sort((a, b) =>
      (b.enabled ? 1 : 0) - (a.enabled ? 1 : 0) || (a.time || '').localeCompare(b.time || ''));
    return h + secHd('Tất cả (' + list.length + ')', `<button data-act="addRem">+ Thêm</button>`)
             + list.map(remItem).join('');
  }
  return h + dailyToday(A);
}

/* Nhập lịch từ app khác. Một chiều và bằng file: app bên kia xuất ra, mình
   nhập vào. Không gọi thẳng máy chủ bên đó — làm vậy là phải mang khoá của
   nó sang máy chủ này, và phải viết lại luật suy ra mốc việc lần thứ hai. */
const FEED_SAMPLE = `{
  "feed": "nkgd",
  "name": "Nhật ký giao dịch",
  "color": "#d4a24e",
  "items": [
    { "title": "Kiểm tra setup", "time": "09:00", "mins": 30, "days": [1,2,3,4,5] },
    { "title": "Dời SL",         "time": "21:00", "mins": 5,  "days": [1,2,3,4,5] },
    { "title": "Tổng kết tuần",  "time": "20:00", "mins": 45, "date": "2026-08-22" }
  ]
}`;
function feedBlock(){
  const src = feedSources();
  return `
  ${secHd('Lịch từ app khác')}
  <div class="card">
    <div class="dim" style="margin-bottom:14px;line-height:1.65">
      Nhập một file JSON do app khác xuất ra — ví dụ lịch kiểm tra setup bên
      nhật ký giao dịch. Những mốc đó sẽ nằm trên trục cùng việc của mình và
      <b>tính vào Kín / Trống</b>, nên nhìn một chỗ là biết cả ngày.
      Chỉ đọc: muốn sửa thì sửa bên kia rồi nhập lại.
      <b>Nhập lại là thay hẳn</b> bản cũ của cùng nguồn.
    </div>
    ${src.length ? src.map(x => {
      const d = dayDiff(String(x.at || '').slice(0,10));
      const cu = d !== null && d <= -FEED_STALE_DAYS;
      /* Xếp hai dòng chứ không một: tên nguồn, số mốc và ngày nhập nhét chung
         một hàng là tên bị cắt cụt ở khổ 375px. */
      return `<div class="feedrow">
        <span class="sw" style="background:${esc(x.color || 'var(--warn)')}"></span>
        <div class="grow" style="min-width:0">
          <div class="ell"><b>${esc(x.name)}</b></div>
          <div class="dim" style="margin-top:2px">${x.n} mốc · <span style="${
            cu ? 'color:var(--warn)' : ''}">${
            x.at ? esc(String(x.at).slice(0,10) === today() ? 'nhập hôm nay'
                   : 'nhập ' + fmtDate(String(x.at).slice(0,10))) : 'không rõ ngày nhập'}</span></div>
        </div>
        <button class="btn sm" data-act="feedSwap" data-id="${esc(x.src)}"
          title="Chọn file mới — lịch cũ của nguồn này bị bỏ hẳn">⟳ Thay</button>
        <button class="iconbtn sm" data-act="feedSwapPaste" data-id="${esc(x.src)}"
          title="Thay bằng nội dung dán tay">⌨</button>
        <button class="iconbtn sm" data-act="dropFeed" data-id="${esc(x.src)}" title="Bỏ lịch này">✕</button>
      </div>`; }).join('')
      : `<div class="dim">Chưa nhập lịch nào.</div>`}
    <input type="file" id="feedfile" accept=".json,application/json" style="display:none">
    <div class="btns" style="margin-top:12px">
      <button class="btn sm grow pri" data-act="feedPick">${src.length ? '+ Thêm lịch' : 'Chọn file JSON'}</button>
      <button class="btn sm grow" data-act="feedPaste">Dán nội dung</button>
      <button class="btn sm" data-act="feedSpec" title="Gửi mẫu này cho app bên kia">Mẫu file</button>
      ${src.length > 1 ? `<button class="btn sm dngr" data-act="dropAllFeeds">Xoá hết</button>` : ''}
    </div>
    ${src.length ? `<div class="dim" style="margin-top:12px;line-height:1.65">
      Lịch bên kia đổi thì bấm <b>⟳ Thay</b> ở đúng dòng đó rồi chọn file mới —
      mốc cũ bị bỏ hết, kể cả khi file mới mang tên nguồn khác. Không phải xoá
      trước rồi nhập lại.</div>` : ''}
  </div>`;
}

/* ---------------- HÀNH TRÌNH PHÁT TRIỂN ---------------- */
/* Bài học lên trên cùng, chuyện đã xảy ra ở dưới. Sáu tháng sau mở lại,
   thứ mình cần là câu kết luận chứ không phải diễn biến — để diễn biến lên
   đầu thì mỗi lần ôn lại phải đọc hết mới tới chỗ đáng đọc. */
function jRow(label, v){
  return v ? `<div class="jr"><span class="k">${esc(label)}</span><span class="v">${nl(v)}</span></div>` : '';
}
const J_DETAIL = [['story','Sự việc'], ['who','Ảnh hưởng tới'],
                  ['root','Vấn đề cốt lõi'], ['fix','Cách khắc phục']];
const jDetailN = o => J_DETAIL.filter(([k]) => o[k]).length;

/* Một nhãn cho mỗi gốc, và mỗi nhãn mang số lần của RIÊNG nó: cùng một
   chuyện có thể là lần thứ 3 của "cầu toàn" mà mới là lần đầu của "nóng
   vội". Con số đó mới là thứ đáng nhìn — một chuyện là chuyện, ba chuyện
   cùng gốc là tính cách. */
function causeChips(o, clickable){
  const stats = causeStats('all');
  return causesOf(o).map(c => {
    const nth = causeNth(o, c), n = stats.find(x => x.cause === c);
    const many = n && n.n >= 3;
    return `<span class="chip ${many ? 'bad' : 'warn'}"${
      clickable ? ` data-act="journeyCause" data-id="${esc(c)}" style="cursor:pointer"` : ''
    } title="Gốc vấn đề${n && n.n > 1 ? ` — đã gặp ${n.n} lần` : ''}">⟲ ${esc(c)}${
      nth > 1 ? ` · lần ${nth}` : ''}</span>`;
  }).join('');
}
/* Người trong danh bạ — bấm là sang thẳng trang của họ */
function whoChips(o){
  return (o.whoIds || []).map(id => {
    const p = people().find(x => x.id === id);
    return p ? `<span class="chip" data-act="person" data-id="${p.id}" style="cursor:pointer"
      title="Mở trang của ${esc(p.name)}">${esc(p.name)}</span>` : '';
  }).join('');
}

/* Thẻ trong danh sách chỉ giữ hai thứ đọc lướt được: tên chuyện, và câu kết
   luận rút ra. Diễn biến đầy đủ nằm sau một lần chạm — mười lăm mục mà mục
   nào cũng trải hết bốn đoạn thì cuộn cả buổi không hết, mà chín trên mười
   lần mở mục này ra là để ôn lại bài học chứ không phải đọc lại diễn biến. */
function journeyCard(o){
  const a = areaOf(o.areaId), n = jDetailN(o);
  return `<div class="card jcard ${o.kind}" style="margin-bottom:10px">
    <div class="row" style="gap:8px;margin-bottom:9px">
      <span class="chip ${o.kind === 'loi' ? 'bad' : 'ok'}">${JOURNEY_ICON[o.kind]} ${
        esc(JOURNEY_KIND[o.kind])}</span>
      <span class="dim">${esc(fmtDate(o.date))}</span>
      ${a ? `<span class="chip"><span class="sw" style="background:${esc(a.color)}"></span>${esc(a.name)}</span>` : ''}
      <span class="grow"></span>
      <button class="iconbtn sm" data-act="editJourney" data-id="${o.id}" title="Sửa">✎</button>
    </div>
    <div class="jt" data-act="viewJourney" data-id="${o.id}">${esc(o.title || '(chưa đặt tên)')}</div>
    ${causesOf(o).length || (o.whoIds || []).length ? `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">
      ${causeChips(o, true)}${whoChips(o)}</div>` : ''}
    ${o.lesson ? `<div class="jless" data-act="viewJourney" data-id="${o.id}"><span class="lb">Bài học</span>${
      nl(o.lesson)}</div>` : ''}
    ${n ? `<div class="row jmore" data-act="viewJourney" data-id="${o.id}">
      <span class="dim">Xem đầy đủ · ${n} phần</span>
      <span class="grow"></span><span class="dim">›</span>
    </div>` : ''}
  </div>`;
}

/* Xem nhanh: chỉ đọc, không có ô nhập nào để lỡ tay sửa mất. */
function journeyView(o){
  const a = areaOf(o.areaId);
  const detail = J_DETAIL.map(([k, lb]) => jRow(lb, o[k])).join('');
  return `<div class="ov" data-ovclose><div class="sheet">
    <div class="row" style="gap:8px;margin-bottom:12px">
      <span class="chip ${o.kind === 'loi' ? 'bad' : 'ok'}">${JOURNEY_ICON[o.kind]} ${
        esc(JOURNEY_KIND[o.kind])}</span>
      <span class="dim">${esc(fmtDate(o.date))}</span>
      ${a ? `<span class="chip"><span class="sw" style="background:${esc(a.color)}"></span>${esc(a.name)}</span>` : ''}
    </div>
    <h2 style="margin-bottom:12px">${esc(o.title || '(chưa đặt tên)')}</h2>
    ${causesOf(o).length || (o.whoIds || []).length ? `<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:12px">
      ${causeChips(o, false)}${whoChips(o)}</div>` : ''}
    ${o.lesson ? `<div class="jless"><span class="lb">Bài học</span>${nl(o.lesson)}</div>` : ''}
    ${detail ? `<div class="jdet">${detail}</div>`
             : `<div class="dim" style="margin-top:12px">Chưa ghi diễn biến, chỉ có bài học.</div>`}
    ${journeyToInsight(o)}
    <div class="btns" style="margin-top:16px">
      <button class="btn grow" data-close>Đóng</button>
      <button class="btn pri" data-act="editJourney" data-id="${o.id}">✎ Sửa</button>
    </div>
  </div></div>`;
}
/* ---- nhìn lại tháng ----
   Đặt ở đầu mục Hành trình vì đây đúng là chỗ để ôn lại, và vì nó trộn hai
   nửa của app: việc làm được bao nhiêu, và mình học được gì trong lúc làm. */
function monthBlock(){
  const list = reviewMonths();
  const ym = list.includes(S.reviewMonth) ? S.reviewMonth : (list[0] || today().slice(0,7));
  const i  = list.indexOf(ym);
  const R  = monthReview(ym);
  const nav = `${i < list.length - 1
      ? `<button data-act="reviewMonth" data-id="${list[i+1]}">‹ ${monthName(list[i+1] + '-01')}</button>` : ''}
    ${i > 0 ? `<button data-act="reviewMonth" data-id="${list[i-1]}">${monthName(list[i-1] + '-01')} ›</button>` : ''}`;

  const st = (v, l, cls) => `<div class="stat"><div class="v"${cls ? ` style="color:var(--${cls})"` : ''
    }>${v}</div><div class="l">${l}</div></div>`;

  let h = secHd('Nhìn lại ' + monthName(ym + '-01'), nav);
  h += `<div class="card" style="margin-bottom:14px">
    <div class="stats" style="grid-template-columns:repeat(4,1fr)">
      ${st(R.done, 'việc xong')}
      ${st(R.cardsDone, 'thẻ giao xong')}
      ${st(R.pushed, 'việc bị dời', R.pushed ? 'warn' : '')}
      ${st(R.touched + '/' + R.people, 'người đã hỏi thăm')}
    </div>
    <div class="dim" style="margin-top:10px;line-height:1.7">
      ${R.running ? '<b style="color:var(--warn)">Tháng đang chạy</b> — mấy con số này còn đổi tới cuối tháng.<br>' : ''}
      ${R.pushedMost ? `Bị dời nhiều nhất: <b>${esc(R.pushedMost.title || '')}</b> — ${
        R.pushedMost.pushes} lần.<br>` : ''}
      ${R.ducked ? `<span style="color:var(--bad)">Còn ${R.ducked} việc đang bị né</span> — chia nhỏ, giao đi, hay bỏ hẳn.<br>` : ''}
      ${R.forgotten ? `${R.forgotten} người đã quá chu kỳ hỏi thăm.` : 'Không ai bị bỏ quên quá chu kỳ.'}
      ${R.debt ? ` · còn <b>${moneyShort(R.debt)}</b> ân tình chưa cân lại.` : ''}
    </div>
    ${R.jLoi + R.jHoc ? `<div class="hr"></div>
      <div class="dim" style="line-height:1.7">Ghi được <b>${R.jLoi}</b> lỗi lầm và
        <b>${R.jHoc}</b> bài học trong tháng.</div>
      ${R.causes.length ? `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:9px">
        ${R.causes.map(c => `<span class="chip ${c.all >= 3 ? 'bad' : 'warn'}"
          data-act="journeyCause" data-id="${esc(c.cause)}" style="cursor:pointer"
          title="${c.n} lần trong tháng này · ${c.all} lần từ trước tới nay"
          >⟲ ${esc(c.cause)} · ${c.n}${c.all > c.n ? ' <span style="opacity:.7">/' + c.all + '</span>' : ''}</span>`).join('')}
      </div>
      <div class="dim" style="margin-top:8px">Số sau vạch là tổng từ trước tới nay — gốc nào
        tháng nào cũng có mặt thì chữa từng chuyện không xuể, phải chặn từ gốc.</div>` : ''}
      ${R.lessons.length ? `<div class="hr"></div>
        <div class="dim" style="margin-bottom:7px;font-weight:700">Câu đáng nhớ lại</div>
        ${R.lessons.map(o => `<div class="row" style="padding:5px 0;gap:8px;cursor:pointer"
          data-act="viewJourney" data-id="${o.id}">
          <span style="flex:none">${JOURNEY_ICON[o.kind]}</span>
          <div class="grow ell">${esc(o.lesson)}</div></div>`).join('')}` : ''}
    ` : `<div class="hr"></div><div class="dim">Tháng này chưa ghi lỗi lầm hay bài học nào.</div>`}
  </div>`;
  return h;
}

function vJourney(){
  const A = S.area;
  const all = journeyList(A, 'all');
  if (!all.length) return monthBlock() + `<div class="empty"><b>Chưa ghi gì trong hành trình</b>
    Hôm nay hỏng chuyện gì, hay học được điều gì? Ghi lại lúc còn nóng —
    ba hôm sau chỉ còn nhớ là "có chuyện gì đó".
    <div class="btns" style="justify-content:center;margin-top:14px">
      <button class="btn pri" data-act="addJourney" data-id="loi">⚠ Ghi lỗi lầm</button>
      <button class="btn" data-act="addJourney" data-id="hoc">💡 Ghi bài học</button>
    </div></div>`;

  const list = journeyList(A, S.journeytab, S.journeyCause);
  const n = k => all.filter(o => k === 'all' || o.kind === k).length;
  let h = monthBlock();
  h += `<div class="tabs">` + [['all','Tất cả'],['loi','Lỗi lầm'],['hoc','Bài học']].map(([id, lb]) =>
    `<button class="tab ${S.journeytab === id ? 'on' : ''}" data-act="journeytab" data-id="${id}">${
      lb}<span class="n">${n(id)}</span></button>`).join('') + `</div>`;

  h += `<div class="btns" style="margin-bottom:14px">
    <button class="btn sm grow" data-act="addJourney" data-id="loi">⚠ Ghi lỗi lầm</button>
    <button class="btn sm grow" data-act="addJourney" data-id="hoc">💡 Ghi bài học</button>
  </div>`;

  /* Gốc lặp lại. Đây là lý do cuốn nhật ký đáng ghi: từng mục riêng lẻ thì
     mục nào cũng có vẻ là chuyện riêng của hôm đó, gom lại theo gốc mới thấy
     cùng một chuyện đang quay lại lần thứ ba. Chỉ hiện gốc đã gặp từ 2 lần —
     danh sách mà gốc nào cũng đúng một lần thì chẳng nói lên điều gì. */
  const rep2 = causeStats(A).filter(x => x.n >= 2);
  if (rep2.length || S.journeyCause){
    h += secHd('Gốc lặp lại', S.journeyCause
      ? `<button data-act="journeyCause" data-id="${esc(S.journeyCause)}">Bỏ lọc ✕</button>` : '');
    h += `<div class="card" style="margin-bottom:14px">
      <div class="dim" style="margin-bottom:10px;line-height:1.6">
        Một chuyện là chuyện. Ba chuyện cùng một gốc là tính cách — mà tính cách
        thì phải chặn từ gốc, chữa từng chuyện không xuể.</div>
      <div class="row" style="gap:7px;flex-wrap:wrap">
        ${rep2.length ? rep2.map(x => `<span class="chip ${x.n >= 3 ? 'bad' : 'warn'}${
          S.journeyCause === x.cause ? ' on' : ''}"
          data-act="journeyCause" data-id="${esc(x.cause)}" style="cursor:pointer"
          >⟲ ${esc(x.cause)} · ${x.n}</span>`).join('')
          : `<span class="dim">Chưa gốc nào lặp lại.</span>`}
      </div>
    </div>`;
  }

  if (!list.length) return h + `<div class="empty" style="padding:22px">${
    S.journeyCause ? 'Không có mục nào thuộc gốc "' + esc(S.journeyCause) + '" trong tab này.'
                   : 'Chưa có mục nào loại này.'}</div>`;
  journeyMonths(list).forEach(g => {
    h += secHd(monthName(g.m) + ' — ' + g.items.length + ' mục');
    h += g.items.map(journeyCard).join('');
  });
  return h + `<div style="height:56px"></div>`;
}

/* ---------------- SỔ BÀI HỌC ---------------- */
/* Bài học nằm trong hành trình thì gắn với MỘT chuyện, lướt qua theo tháng
   rồi trôi đi. Đưa sang sổ là cho nó một chỗ đứng riêng, xếp theo mức
   quan trọng. */
function journeyToInsight(o){
  if (!(o.lesson || '').trim()) return '';
  const ins = insightOfJourney(o.id);
  return ins
    ? `<div class="dim" style="margin-top:12px;cursor:pointer" data-act="openInsight" data-id="${ins.id}">
        🧭 Đã có trong Sổ bài học · Module ${ins.lv} ›</div>`
    : `<button class="btn sm full" style="margin-top:12px" data-act="insightFromJourney" data-id="${o.id}">
        🧭 Đưa câu này vào Sổ bài học</button>`;
}

/* Một dòng cho một câu. Bấm vào dòng là thả "Vì sao" xuống — đọc lại sổ là
   để đọc câu kết luận, lý do chỉ cần khi muốn nhớ vì đâu mà ra câu đó. Câu
   không ghi lý do thì bấm vào là mở luôn form sửa, không có gì để thả ra.
   Mở/đóng chỉ là chuyện của màn hình đang xem, không lưu, không đồng bộ. */
/* Chế độ sắp xếp: mỗi dòng có ↑ ↓, và dòng không thả "Vì sao" nữa — bấm
   nhầm vào chữ lúc đang xếp thì chẳng có gì bung ra làm xô lệch cả danh sách.
   Mũi tên chỉ tắt ở hai đầu mút của cả sổ: đầu Module 1 và đáy Module 3. */
function insightSortRow(o, i, list){
  const top = i === 0 && o.lv === 1, bot = i === list.length - 1 && o.lv === 3;
  const nxt = (d, off) => off ? '' : (d < 0 && i === 0) ? ' title="Lên cuối Module ' + (o.lv - 1) + '"'
                         : (d > 0 && i === list.length - 1) ? ' title="Xuống đầu Module ' + (o.lv + 1) + '"' : '';
  return `<div class="irow sorting${S.movedInsight === o.id ? ' moved' : ''}">
    <div class="ihd">
      <span class="in">${i + 1}</span>
      <span class="it grow">${nl(o.text)}</span>
      <button class="imv" data-act="moveInsight" data-id="${o.id}" data-d="-1"${top ? ' disabled' : nxt(-1)}
        aria-label="Đưa lên">↑</button>
      <button class="imv" data-act="moveInsight" data-id="${o.id}" data-d="1"${bot ? ' disabled' : nxt(1)}
        aria-label="Đưa xuống">↓</button>
    </div>
  </div>`;
}
function insightRow(o, i, list){
  if (S.sortInsight && !o.off) return insightSortRow(o, i, list);
  const open = !!S.openWhy[o.id], has = !!(o.why || o.off);
  return `<div class="irow${open ? ' open' : ''}${o.off ? ' off' : ''}">
    <div class="ihd" data-act="${has ? 'insightWhy' : 'editInsight'}" data-id="${o.id}"${
      has ? ` aria-expanded="${open}"` : ''}>
      <span class="in">${i + 1}</span>
      <span class="it grow">${nl(o.text)}</span>
      ${areaDot(o.areaId)}
      ${has ? `<span class="ich">${open ? '▴' : '▾'}</span>` : ''}
    </div>
    ${open ? `<div class="iwhy">
      ${o.why ? `<div><b>Vì sao:</b> ${nl(o.why)}</div>` : ''}
      ${o.off ? `<div style="color:var(--bad)">✕ Không còn đúng${o.offWhy ? ': ' + esc(o.offWhy) : ''}</div>` : ''}
      <button class="iedit" data-act="editInsight" data-id="${o.id}">✎ Sửa</button>
    </div>` : ''}
  </div>`;
}
const insightBlock = list => `<div class="card ilist">${list.map(insightRow).join('')}</div>`;
function vInsights(){
  const A = S.area;
  const live = insightList(A), off = insightList(A, true);
  const addBtn = `<button class="btn pri" data-act="addInsight">🧭 Ghi một bài học</button>`;
  if (!live.length && !off.length && insights().length) return `<div class="empty"><b>Mảng này chưa có bài học riêng</b>
    Các mảng khác có ${insights().length} câu trong sổ.
    <div class="btns" style="justify-content:center;margin-top:14px">
      <button class="btn" data-act="area" data-id="all">Xem tất cả</button>${addBtn}</div></div>`;
  if (!live.length && !off.length) return `<div class="empty"><b>Sổ bài học còn trống</b>
    Ghi những điều đã nhận ra, viết thành một câu dùng được cho lần sau.<br>
    Ví dụ: <i>“Giao việc lớn trong 3 ngày sau khi nhận lương — lúc đó nhân viên làm hăng nhất.”</i>
    <div class="btns" style="justify-content:center;margin-top:14px">${addBtn}</div></div>`;

  const sortBtn = live.length > 1 ? `<button class="btn${S.sortInsight ? ' pri' : ''}" data-act="sortInsight">${
    S.sortInsight ? '✓ Xong' : '⇅ Sắp xếp'}</button>` : '';
  let h = S.sortInsight
    ? `<div class="btns" style="margin-bottom:4px"><div class="dim grow" style="align-self:center;line-height:1.5">
        Bấm ↑ ↓ để đổi thứ tự. Lên khỏi đầu module là sang module trên.</div>${sortBtn}</div>`
    : `<div class="btns" style="margin-bottom:4px">${addBtn.replace('btn pri', 'btn pri grow')}${sortBtn}</div>`;
  [1, 2, 3].forEach(lv => {
    const list = live.filter(o => o.lv === lv);
    if (!list.length) return;
    h += secHd('Module ' + lv + ' · ' + INSIGHT_LV[lv] + ' — ' + list.length);
    h += insightBlock(list).replace('card ilist', 'card ilist lv' + lv);
  });
  if (!live.length) h += `<div class="empty" style="padding:22px">Mọi câu trong mảng này đều đã cất đi.</div>`;
  if (off.length && !S.sortInsight){
    h += secHd('Không còn đúng — ' + off.length,
      `<button data-act="showOffInsight">${S.showOffInsight ? 'Thu gọn ▲' : 'Xem ▼'}</button>`);
    if (S.showOffInsight) h += insightBlock(off);
  }
  return h + `<div style="height:56px"></div>`;
}

/* ---------------- SỔ CAM KẾT ----------------
   Mỗi cam kết một thẻ, đọc từ trên xuống là: đã hứa gì, đang giữ được bao
   nhiêu ngày, đã dính mấy lần. Con số ngày to nhất vì nó là thứ mở ra để xem.
   Chuyện cũ (vì sao có cam kết này, mấy lần tái phạm xa xưa) thu gọn sẵn. */
const PLEDGE_BY = {vo:'Vợ', minh:'Mình', ca2:'Cả hai'};
const SLIP_SHOW = 3;
function pledgeSlipRow(o, x, n){
  return `<div class="plsl${n ? '' : ' out'}" data-act="editSlip" data-id="${o.id}" data-k="${esc(x.id)}">
    <span class="pln">${n ? 'Lần ' + n : 'Không tính'}</span>
    <span class="grow"><b>${fmtDate(x.date)}</b>${x.by ? ' · ' + esc(PLEDGE_BY[x.by]) : ''}${
      n ? '' : x.date < o.date ? ' · trước ngày cam kết' : ' · ngoài thời gian đếm'}${
      x.note ? `<span class="plnote">${nl(x.note)}</span>` : ''}</span>
    <span class="plpen">✎</span>
  </div>`;
}
function pledgeCard(o){
  const st = pledgeStats(o), a = areaOf(o.areaId), hot = st.last === today();
  /* đánh số theo thứ tự thời gian, hiện thì mới nhất lên đầu */
  let n = 0;
  const rows = pledgeSlips(o).map(x => [x, x.date >= o.date && x.date <= today() ? ++n : 0]).reverse();
  const full = !!S.allSlips[o.id], open = !!S.openPledge[o.id];
  const cap = st.wait ? 'ngày nữa bắt đầu' : hot ? 'vừa tái phạm hôm nay'
            : st.now === 0 ? 'hứa hôm nay' : 'ngày giữ lời';
  /* cam kết chung thì phải biết ai là người dính. Lần cả hai cùng dính để
     riêng một mục, để mấy con số cộng lại đúng bằng tổng số lần. */
  const by = Object.keys(PLEDGE_BY).filter(k => st.by[k]).map(k => PLEDGE_BY[k] + ' ' + st.by[k]).join(', ');
  const facts = st.wait ? [`Bắt đầu đếm từ <b>${fmtDate(o.date)}</b>`]
    : !st.slips ? [`<b style="color:var(--ok)">Chưa tái phạm lần nào</b>`]
    : [`<b style="color:var(--bad)">Tái phạm ${st.slips} lần</b>${
         o.who === 'ca2' && by ? ' · ' + by : ''}`,
       `Gần nhất ${hot ? 'hôm nay' : fmtDate(st.last)}`,
       st.best > st.now ? `Lâu nhất giữ được ${st.best} ngày` : ''];
  return `<div class="card pl${o.strict ? ' strict' : ''}${hot ? ' hot' : ''}">
    <div class="plhd" data-act="editPledge" data-id="${o.id}">
      <div class="plt grow">${nl(o.text)}</div>
      <button class="plpen" data-act="editPledge" data-id="${o.id}" title="Sửa cam kết" aria-label="Sửa cam kết">✎</button>
    </div>
    <div class="plmeta">${esc(PLEDGE_WHO[o.who])} · từ ${fmtDate(o.date)}${a ? ' · ' + esc(a.name) : ''}${
      o.strict ? ' <span class="chip bad">🔒 Không ngoại lệ</span>' : ''}</div>
    <div class="plmain">
      <div class="plnum${hot ? ' bad' : ''}"><b>${st.wait || st.now}</b><span>${cap}</span></div>
      <div class="plfacts">${facts.filter(Boolean).map(x => `<div>${x}</div>`).join('')}</div>
    </div>
    ${o.consequence ? `<div class="plline"><b>Nếu tái phạm:</b> ${nl(o.consequence)}</div>` : ''}
    ${st.wait ? '' : `<button class="btn full plbtn" data-act="pledgeSlip" data-id="${o.id}">✕ Ghi một lần tái phạm</button>`}
    ${rows.length ? `<div class="plslips">${
      (full ? rows : rows.slice(0, SLIP_SHOW)).map(([x, k]) => pledgeSlipRow(o, x, k)).join('')}</div>` : ''}
    ${rows.length > SLIP_SHOW ? `<button class="plmore" data-act="allSlips" data-id="${o.id}">${
      full ? 'Thu gọn ▴' : 'Xem cả ' + rows.length + ' lần ▾'}</button>` : ''}
    ${o.story || o.before ? `<button class="plmore" data-act="pledgeWhy" data-id="${o.id}" aria-expanded="${open}">${
      open ? 'Thu gọn ▴' : 'Vì sao có cam kết này ▾'}</button>
      ${open ? `<div class="plline dim" style="margin-top:4px">${
        o.before ? `Trước khi cam kết đã dính ${o.before} lần. ` : ''}${o.story ? nl(o.story) : ''}</div>` : ''}` : ''}
  </div>`;
}
/* đã cất: chỉ còn một dòng tổng kết, muốn đếm tiếp thì lấy lại */
function pledgeOffCard(o){
  const st = pledgeStats(o);
  return `<div class="card pl off">
    <div class="plhd" data-act="editPledge" data-id="${o.id}"><div class="plt grow">${nl(o.text)}</div></div>
    <div class="plmeta">${esc(PLEDGE_WHO[o.who])} · ${fmtDate(o.date)} → ${fmtDate(o.offAt)} · ${
      st.slips ? 'tái phạm ' + st.slips + ' lần' : 'không tái phạm lần nào'}${
      st.now ? ' · đang giữ được ' + st.now + ' ngày thì cất' : ''}</div>
    <button class="btn sm" style="margin-top:10px" data-act="pledgeOff" data-id="${o.id}">↩ Lấy lại, đếm tiếp</button>
  </div>`;
}
function vPledges(){
  const live = pledgeList(S.area), off = pledgeList(S.area, true);
  const addBtn = `<button class="btn pri" data-act="addPledge">🤝 Ghi một cam kết</button>`;
  if (!live.length && !off.length && pledges().length) return `<div class="empty"><b>Mảng này chưa có cam kết riêng</b>
    Các mảng khác có ${pledges().length} cam kết.
    <div class="btns" style="justify-content:center;margin-top:14px">
      <button class="btn" data-act="area" data-id="all">Xem tất cả</button>${addBtn}</div></div>`;
  if (!live.length && !off.length) return `<div class="empty"><b>Sổ cam kết còn trống</b>
    Ghi những điều hai vợ chồng đã thống nhất sẽ không tái phạm nữa.<br>
    Ví dụ: <i>“Không chat trên nhóm khi đang vận hành gym.”</i><br>
    Đã hứa là giữ — tái phạm vì bất kỳ lý do gì cũng là sai.
    <div class="btns" style="justify-content:center;margin-top:14px">${addBtn}</div></div>`;
  let h = `<div class="btns" style="margin-bottom:12px">${addBtn.replace('btn pri', 'btn pri grow')}</div>`
    + live.map(pledgeCard).join('');
  if (!live.length) h += `<div class="empty" style="padding:22px">Mọi cam kết ở đây đều đã cất đi.</div>`;
  if (off.length){
    h += secHd('Đã cất — ' + off.length,
      `<button data-act="showOffPledge">${S.showOffPledge ? 'Thu gọn ▲' : 'Xem ▼'}</button>`);
    if (S.showOffPledge) h += off.map(pledgeOffCard).join('');
  }
  return h + `<div style="height:56px"></div>`;
}

/* ---------------- CÂN NẶNG ---------------- */
const W_RANGES = [['30','30 ngày'], ['90','3 tháng'], ['365','1 năm'], ['all','Tất cả']];
/* Bước lưới dễ đọc: 0,2 · 0,5 · 1 · 2 · 5 kg — chọn sao cho ra khoảng 4 vạch */
function wStep(span){
  return [0.2, 0.5, 1, 2, 5, 10].find(x => span / x <= 5) || 10;
}
/* Biểu đồ vẽ tay bằng SVG: app chạy không cần mạng, kéo thêm thư viện vẽ
   biểu đồ về chỉ để vẽ hai đường là thừa. Rộng theo đúng khung đang hiển
   thị, nên chữ trên trục không bị co giãn méo đi. */
function wChart(series, goal){
  const days = S.wrange === 'all' ? series.length : +S.wrange;
  const pts = series.slice(-days);
  const have = pts.filter(p => p.kg !== null);
  if (have.length < 2){ window._wchart = null;
    return `<div class="empty" style="padding:26px 12px">Cân thêm vài hôm nữa là có biểu đồ.</div>`; }
  /* đúng bề ngang lòng thẻ: khung xem trừ lề hai bên, trừ viền + lề của thẻ */
  const vw = $('#view'), padX = vw ? parseFloat(getComputedStyle(vw).paddingLeft) * 2 : 28;
  const W = Math.max(280, Math.min(820, Math.floor((vw && vw.clientWidth ? vw.clientWidth : 380) - padX - 22))), H = 210;
  const L = 38, R = 10, T = 12, B = 24;
  let lo = Math.min(...have.map(p => p.kg), ...pts.map(p => p.trend));
  let hi = Math.max(...have.map(p => p.kg), ...pts.map(p => p.trend));
  /* Mục tiêu ở quá xa thì không kéo trục theo — kéo theo là cả biểu đồ dẹt
     lại thành một vạch, không thấy nổi tuần này lên hay xuống. */
  const showGoal = goal && goal.target >= lo - 2 && goal.target <= hi + 2;
  if (showGoal){ lo = Math.min(lo, goal.target); hi = Math.max(hi, goal.target); }
  const st = wStep(Math.max(hi - lo, 0.6));
  lo = Math.floor((lo - 0.2) / st) * st; hi = Math.ceil((hi + 0.2) / st) * st;
  const n = pts.length, xs = i => L + (n === 1 ? 0 : i * (W - L - R) / (n - 1));
  const ys = v => T + (hi - v) * (H - T - B) / (hi - lo);
  let g = '';
  for (let v = lo; v <= hi + 1e-9; v += st)
    g += `<line x1="${L}" x2="${W - R}" y1="${ys(v)}" y2="${ys(v)}" class="wg"/>
      <text x="${L - 6}" y="${ys(v) + 4}" text-anchor="end" class="wt">${fmtKg(v).replace(',0', '')}</text>`;
  [0, Math.floor((n - 1) / 2), n - 1].filter((v, i, a) => a.indexOf(v) === i).forEach((i, k, a) => {
    const d = pts[i].date;
    g += `<text x="${xs(i)}" y="${H - 6}" text-anchor="${k === 0 ? 'start' : k === a.length - 1 ? 'end' : 'middle'}"
      class="wt">${d.slice(8, 10)}/${d.slice(5, 7)}</text>`;
  });
  if (showGoal) g += `<line x1="${L}" x2="${W - R}" y1="${ys(goal.target)}" y2="${ys(goal.target)}" class="wgoal"/>
    <text x="${W - R - 2}" y="${ys(goal.target) - 5}" text-anchor="end" class="wt wgl">🎯 ${fmtKg(goal.target)}</text>`;
  const raw = pts.map((p, i) => p.kg === null ? null : `${xs(i).toFixed(1)},${ys(p.kg).toFixed(1)}`).filter(Boolean);
  const tr = pts.map((p, i) => `${xs(i).toFixed(1)},${ys(p.trend).toFixed(1)}`);
  g += `<polyline points="${raw.join(' ')}" class="wraw"/>`;
  /* ngày có ghi chú thì chấm to hơn, có màu — liếc là thấy ngày nào có chuyện */
  g += pts.map((p, i) => p.kg === null ? '' : `<circle cx="${xs(i).toFixed(1)}" cy="${ys(p.kg).toFixed(1)}" r="${
    p.note ? (n > 120 ? 2.6 : 3.6) : (n > 120 ? 1.6 : 2.6)}" class="wdot${p.note ? ' wn' : ''}"/>`).join('');
  g += `<polyline points="${tr.join(' ')}" class="wtrend"/>`;
  /* chỗ để app.js vẽ chú thích khi chạm/rê chuột */
  window._wchart = {pts, L, R, W, xs, ys, showGoal, below: goal && goal.target < lo};
  return `<svg id="wchart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img"
      aria-label="Biểu đồ cân nặng ${esc(W_RANGES.find(r => r[0] === S.wrange)[1])}">${g}
    <g id="wtip" style="display:none"><line class="wtipl" y1="${T}" y2="${H - B}"/><circle r="4.5" class="wtipc"/>
      <rect rx="7" class="wtipb" height="36"/><text class="wtipt"></text><text class="wtipt2"></text><text class="wtipt3"></text></g>
    <rect x="0" y="0" width="${W}" height="${H}" fill="transparent" id="whit"/></svg>`;
}
function wEtaLine(label, rate, now, goal){
  const perWk = rate === null ? null : rate * 7;
  if (perWk === null) return `<div class="weta"><div class="dim">${label}</div><div class="dim">Chưa đủ số liệu — cần ít nhất 4 lần cân trải trên một tuần</div></div>`;
  const d = weightEta(now, goal.target, rate);
  return `<div class="weta"><div class="dim">${label} · ${fmtDelta(perWk)} kg/tuần</div><div>${
    d === null ? `<span style="color:var(--bad)">${Math.abs(perWk) < 0.05 ? 'Đang đứng yên' : 'Đang đi ngược hướng'}</span>`
    : d === 0 ? `<span style="color:var(--ok)">Đã tới đích</span>`
    : d > 1100 ? `Hơn 3 năm nữa`
    : `<b>khoảng ${fmtDate(addDays(today(), d))}</b> <span class="dim">· còn ${d} ngày</span>`}</div></div>`;
}
function vWeight(){
  const list = weights(), series = weightTrend(), goal = weightGoal();
  const todayW = list.find(w => w.date === today());
  const last = list[list.length - 1];
  /* ô nhập đặt trên cùng: mở tab này ra phần lớn là để gõ đúng một con số */
  /* Một hàng: ô số + nút Lưu. Ngày mặc định là hôm nay; cân bù cho hôm
     khác thì đổi ngày ở dòng nhỏ bên dưới — chín trên mười lần không đụng tới. */
  let h = `<form class="card wform" id="wform" autocomplete="off">
    <div class="dim" style="margin-bottom:8px">${todayW ? 'Hôm nay đã cân <b>' + fmtKg(todayW.kg) + ' kg</b> — gõ lại để sửa'
      : 'Sáng nay cân được bao nhiêu?'}</div>
    <div class="row" style="gap:8px">
      <div class="wkg grow"><input id="w_kg" inputmode="decimal" placeholder="${last ? fmtKg(last.kg) : '70,0'}"
        aria-label="Số ký"><span>kg</span></div>
      <button type="submit" class="btn pri" style="height:50px;padding:0 22px">Lưu</button>
    </div>
    <input id="w_note" class="wnote" maxlength="300" autocomplete="off" data-cap autocapitalize="sentences"
      placeholder="${todayW && todayW.note ? esc('📝 ' + todayW.note) : 'Ghi chú (tuỳ chọn) — vd: hôm qua đi ăn cùng vợ'}">
    <label class="wday dim">Ngày cân <input id="w_date" type="date" value="${today()}" max="${today()}"></label>
  </form>`;

  if (!list.length) return h + `<div class="empty"><b>Chưa có lần cân nào</b>
    Mỗi sáng cân một lần — tốt nhất là ngay sau khi thức dậy, trước khi ăn uống,
    để các lần cân so được với nhau. Cân vài hôm là có biểu đồ.</div>`;

  const now = series[series.length - 1].trend;
  const ago = k => series.length > k ? series[series.length - 1 - k].trend : null;
  const d7 = ago(7), d30 = ago(30);
  const st = (v, l, cls) => `<div class="stat"><div class="v"${cls ? ` style="color:var(--${cls})"` : ''}>${v}</div><div class="l">${l}</div></div>`;
  /* Màu theo hướng của mục tiêu: đang giảm cân thì giảm là xanh, đang tăng
     cân thì ngược lại. Chưa đặt mục tiêu thì không tô — app không tự đoán
     là mình muốn lên hay xuống. */
  const dir = goal ? Math.sign(goal.target - (goal.startKg || now)) : 0;
  const tone = v => !dir || v === null || Math.abs(v) < 0.05 ? '' : Math.sign(v) === dir ? 'ok' : 'warn';
  h += `<div class="stats" style="margin-top:12px">
    ${st(fmtKg(now), 'xu hướng')}
    ${st(d7 === null ? '—' : fmtDelta(now - d7), '7 ngày', d7 === null ? '' : tone(now - d7))}
    ${st(d30 === null ? '—' : fmtDelta(now - d30), '30 ngày', d30 === null ? '' : tone(now - d30))}
    ${st(goal ? fmtKg(goal.target) : '—', 'mục tiêu')}
  </div>`;

  /* ---- mục tiêu ---- */
  const motto = mottoLines(weightMotto());
  h += secHd('Mục tiêu', (motto.length ? '' : `<button data-act="wMotto">+ Câu tự nhắc</button>`)
                       + (goal ? `<button data-act="wGoal">Đổi</button>` : ''));
  /* câu tự nhắc đứng ngay trên con số — chạm để sửa */
  if (motto.length) h += `<div class="wmotto" data-act="wMotto" title="Chạm để sửa">${
    motto.map(x => `<div>${esc(x)}</div>`).join('')}</div>`;
  if (!goal) h += `<div class="card"><div class="row"><div class="grow dim" style="line-height:1.6">
      Đặt một con số để cố gắng — app tính giúp còn bao xa, và với tốc độ hiện tại thì khoảng ngày nào tới.</div>
      <button class="btn pri" data-act="wGoal">🎯 Đặt mục tiêu</button></div></div>`;
  else {
    const total = goal.target - goal.startKg, done = now - goal.startKg;
    const pct = Math.abs(total) < 0.05 ? 100 : Math.max(0, Math.min(100, Math.round(done / total * 100)));
    const left = goal.target - now;
    const sinceDays = Math.max(1, -dayDiff(goal.startDate));
    /* "trung bình" = từ lúc đặt mục tiêu tới giờ, tính trên đường xu hướng —
       dài hơi hơn 4 tuần gần đây, ít bị một tuần ăn tiệc làm lệch */
    const avgRate = goal.startDate && sinceDays >= 7 ? (now - goal.startKg) / sinceDays : null;
    const r28 = weightRate(28);
    const fast = r28 !== null && Math.abs(r28 * 7) > now * 0.01;
    h += `<div class="card">
      <div class="row" style="align-items:baseline">
        <div class="grow"><b style="font-size:17px">${fmtKg(goal.startKg)} → ${fmtKg(goal.target)} kg</b></div>
        <span class="dim">từ ${fmtDate(goal.startDate)}</span>
      </div>
      <div class="pg" style="margin:10px 0 6px"><i style="width:${pct}%"></i></div>
      <div class="dim">${Math.abs(left) < 0.05 ? '<b style="color:var(--ok)">Đã tới mục tiêu 🎉</b>'
        : `Đi được <b>${fmtKg(Math.abs(done))} kg</b> (${pct}%) · còn <b>${fmtKg(Math.abs(left))} kg</b>`}</div>
      <div class="hr"></div>
      <div class="dim" style="margin-bottom:6px;font-weight:700">Dự kiến tới đích</div>
      ${wEtaLine('Theo 4 tuần gần đây', r28, now, goal)}
      ${wEtaLine('Theo trung bình từ ' + fmtDate(goal.startDate), avgRate, now, goal)}
      ${fast ? `<div class="dim" style="margin-top:8px;color:var(--warn);line-height:1.6">Đang đi nhanh hơn 1% cân nặng
        mỗi tuần — mức thường được khuyên là 0,5–1%. Nhanh quá dễ mất cơ và dễ bật lại.</div>` : ''}
    </div>`;
  }

  /* ---- biểu đồ ---- */
  h += secHd('Biểu đồ');
  h += `<div class="tabs" style="padding-bottom:8px">` + W_RANGES.map(([id, lb]) =>
    `<button class="tab ${S.wrange === id ? 'on' : ''}" data-act="wrange" data-id="${id}">${lb}</button>`).join('') + `</div>`;
  h += `<div class="card wcard">${wChart(series, goal)}
    <div class="row dim" style="gap:14px;margin-top:6px;flex-wrap:wrap">
      <span><i class="wkey dot"></i>từng lần cân</span><span><i class="wkey line"></i>xu hướng</span>
      ${window._wchart && window._wchart.pts.some(p => p.note) ? `<span><i class="wkey dot wn"></i>có ghi chú</span>` : ''}
      ${goal ? (window._wchart && window._wchart.showGoal ? `<span><i class="wkey goal"></i>mục tiêu</span>`
        : `<span>🎯 ${fmtKg(goal.target)} kg ở ${window._wchart && window._wchart.below ? 'dưới' : 'trên'} khung</span>`) : ''}</div></div>`;

  /* ---- theo tuần / tháng ---- */
  const kind = S.wper === 'month' ? 'month' : 'week';
  h += secHd('Thay đổi');
  h += `<div class="tabs" style="padding-bottom:8px">
    <button class="tab ${kind === 'week' ? 'on' : ''}" data-act="wper" data-id="week">Theo tuần</button>
    <button class="tab ${kind === 'month' ? 'on' : ''}" data-act="wper" data-id="month">Theo tháng</button></div>`;
  const per = weightPeriods(kind, kind === 'week' ? 10 : 12);
  h += `<div class="card" style="padding:4px 14px">` + per.map(r => {
    const lb = kind === 'month' ? monthName(r.key)
      : fmtDate(r.key).slice(0, 5) + ' – ' + fmtDate(addDays(r.key, 6)).slice(0, 5);
    /* kỳ đang chạy: mới vài lần cân, so với cả kỳ trước thì chưa công bằng — nói ra */
    const running = kind === 'month' ? r.key === today().slice(0, 7) : addDays(r.key, 6) >= today();
    return `<div class="wrow wper"><span>${lb}<span class="dim"> · ${r.n} lần cân${running ? ' · đang chạy' : ''}</span></span>
      <span><b>${fmtKg(r.avg)}</b>${r.delta === null ? '<span class="dim wdl">—</span>'
        : `<span class="wdl" style="color:var(--${tone(r.delta) || 'tx3'})">${fmtDelta(r.delta)}</span>`}</span></div>`;
  }).join('') + `</div>
  <div class="dim" style="margin-top:6px;line-height:1.6">Số là trung bình các lần cân trong ${kind === 'week' ? 'tuần' : 'tháng'},
    chênh lệch so với ${kind === 'week' ? 'tuần' : 'tháng'} trước đó có cân.</div>`;

  /* ---- nhật ký ---- */
  const logs = list.slice().reverse(), shown = S.wall ? logs : logs.slice(0, 7);
  h += secHd('Các lần cân — ' + list.length, list.length > 7
    ? `<button data-act="wall">${S.wall ? 'Thu gọn ▲' : 'Xem hết ▼'}</button>` : '');
  h += `<div class="card" style="padding:4px 14px">` + shown.map(w => {
    const i = list.indexOf(w), prev = i > 0 ? list[i - 1] : null;
    return `<div class="wlog" data-act="wEdit" data-id="${w.id}"><div class="wrow" style="padding:0">
      <span>${WDAY_NAME[new Date(w.date + 'T00:00:00').getDay()]}, ${fmtDate(w.date)}</span>
      <span><b>${fmtKg(w.kg)}</b>${prev ? `<span class="dim wdl">${fmtDelta(w.kg - prev.kg)}</span>` : '<span class="wdl"></span>'}</span></div>${
      w.note ? `<div class="wln">📝 ${esc(w.note)}</div>` : ''}</div>`;
  }).join('') + `</div>`;
  return h + `<div style="height:56px"></div>`;
}

/* Dọn tin trong group. Con số 48 giờ phải nói ngay ở đây chứ không giấu
   trong tài liệu: người dùng sẽ bấm "Dọn sạch" vào cuối tuần, thấy quá nửa
   số tin vẫn nằm nguyên, rồi tưởng nút hỏng. */
const CLEAN_KEEP = [[0,'Tắt'], [12,'cũ hơn 12 giờ'], [24,'cũ hơn 1 ngày'], [36,'cũ hơn 1 ngày rưỡi']];
/* phải khớp với TG_SWEEP_BACK trong api/lib.php — chỉ dùng để ghi nhãn nút */
const TG_SWEEP_BACK = 2000;
function tgCleanRow(t){
  const n = t.msgLogged || 0, keep = t.cleanHours || 0;
  return `<div class="dim" style="margin-top:14px;line-height:1.65">
    <b>🧹 Dọn tin trong group.</b> Bot đang nhớ số hiệu của <b>${n}</b> tin nó đã gửi —
    dọn là xoá đúng những tin đó, tin bạn tự gõ vẫn còn.
    Telegram chỉ cho bot xoá tin trong vòng <b>48 giờ</b>, nên đợi tới cuối tuần
    mới bấm thì tin từ đầu tuần đã quá tuổi, xoá không được nữa. Muốn group
    lúc nào cũng gọn thì bật <b>tự dọn</b> — máy chủ ghé mỗi tiếng một lần và
    dọn trước khi tin hết hạn xoá.
    </div>
    <div class="dim" style="margin-top:10px;line-height:1.65">
      ${n < 20 ? `<b>Group đầy tin mà con số trên nhỏ?</b> Đúng vậy — bot chỉ
        bắt đầu ghi số hiệu <b>từ bản này</b>, mọi tin gửi trước đó nó không
        biết là tin nào để mà xoá. ` : ''}Muốn với tới đống cũ thì bấm
      <b>Quét cả tin cũ</b>: bot dò ngược ${TG_SWEEP_BACK} số hiệu gần nhất
      trong group thay vì tra sổ. Đổi lại, nó xoá mọi thứ trong dải mà
      Telegram cho phép — bot đã làm quản trị viên thì <b>cả tin bạn tự gõ và
      tin ở nhánh khác</b> cũng đi, vì số hiệu đếm chung cả group.
    </div>
    <div class="fgrid" style="margin-top:10px">
      <div class="f half" style="margin-bottom:0"><label>Tự dọn tin</label>
        <select data-tgclean>${CLEAN_KEEP.map(([v,lbl]) =>
          `<option value="${v}"${keep === v ? ' selected' : ''}>${esc(lbl)}</option>`).join('')}</select>
        <div class="hint">${keep ? 'Cần cron chạy đều thì mới tự dọn được.'
                                 : 'Đang tắt — chỉ dọn khi bạn bấm nút.'}</div></div>
    </div>
    <div class="btns" style="margin-top:10px;flex-wrap:wrap">
      <button class="btn sm grow" data-act="tgClean">Dọn tin cũ hơn 12 giờ</button>
      <button class="btn sm grow dngr" data-act="tgWipe">Dọn sạch tất cả</button>
    </div>
    <div class="btns" style="margin-top:8px">
      <button class="btn sm grow dngr" data-act="tgSweep">Quét cả tin cũ (${TG_SWEEP_BACK} tin gần nhất)</button>
    </div>`;
}

function tgBlock(){
  const t = TG || {};
  /* Máy chủ chỉ bắn nhịp lặp của mình vào group — việc của thợ họ xem trong
     lịch riêng của họ, đẩy hết vào một group thì mỗi sáng cả chục tin. */
  const list = myRems().slice().sort((a,b) =>
    (b.enabled?1:0) - (a.enabled?1:0) || (a.time||'').localeCompare(b.time||''));
  const live = t.enabled && t.hasToken && t.chatId;

  let h = secHd('Thông báo Telegram');
  h += `<div class="card">
    <div class="row" style="margin-bottom:10px">
      <span class="dot ${live ? 'ok' : ''}"></span>
      <div class="grow dim">${!t.hasToken ? 'Chưa cài — app chỉ nhắc trong máy'
        : !t.chatId ? 'Có mã bot nhưng chưa chọn group'
        : !t.enabled ? 'Đã cài nhưng đang tắt'
        : 'Đang bật · group ' + esc(String(t.chatId)) + (t.topic ? ' · nhánh ' + esc(String(t.topic)) : '')}</div>
      <button class="btn sm ${live ? '' : 'pri'}" data-act="tgBox">${t.hasToken ? 'Sửa' : 'Cài đặt'}</button>
    </div>
    <div class="dim" style="line-height:1.65">
      Khác với thông báo trong máy: cái này do <b>máy chủ</b> gửi nên vẫn tới kể cả khi
      bạn tắt hẳn app và tắt trình duyệt.
      ${t.digestHour != null && t.digestHour >= 0
        ? `Bản tóm tắt hằng ngày gửi lúc <b>${String(t.digestHour).padStart(2,'0')}:00</b>.`
        : 'Bản tóm tắt hằng ngày đang tắt.'}
      ${t.workHour != null && t.workHour >= 0
        ? ` Bảng công việc gửi lúc <b>${String(t.workHour).padStart(2,'0')}:00</b>.`
        : ' Bảng công việc đang tắt.'}
      ${t.weeklyHour != null && t.weeklyHour >= 0
        ? ` Tóm tắt tuần gửi Chủ nhật lúc <b>${String(t.weeklyHour).padStart(2,'0')}:00</b>.`
        : ' Tóm tắt tuần đang tắt.'}
      ${t.enddayHour != null && t.enddayHour >= 0
        ? ` Nhắc sắp hết ngày lúc <b>${String(t.enddayHour).padStart(2,'0')}:00</b> — chỉ gửi khi còn việc chưa tick${
            t.webhookOn ? ', và tick được ngay trong tin' : ''}.`
        : ' Nhắc sắp hết ngày đang tắt.'}
      ${t.escalate ? ' Báo trễ leo thang đang <b>bật</b> — trễ 3/7/14/30 ngày sẽ có tin riêng.' : ''}
      ${t.staffWeekly ? ' Tổng kết theo nhân sự đang <b>bật</b> — mỗi người một tin, gửi cùng giờ tóm tắt tuần.' : ''}
    </div>
    ${live ? `<div class="dim" style="margin-top:12px;line-height:1.8">
      <b>Nhánh trong group</b> — mỗi loại tin một chỗ, khỏi lẫn:<br>
      ${[['Việc cần làm', t.taskTopic], ['Giao việc', t.cardTopic],
         ['Nhắc lặp lại', t.remTopic], ['Báo cáo', t.reportTopic]]
        .map(([lbl, v]) => `· ${lbl}: ` + (v ? `nhánh <b>${esc(String(v))}</b>`
          : `<span class="dim">nhánh mặc định</span>`)).join('<br>')}
    </div>` : ''}
    ${live ? `<div class="btns" style="margin-top:12px;flex-wrap:wrap">
      <button class="btn sm grow" data-act="workNow">Gửi bảng công việc ngay</button>
      <button class="btn sm grow" data-act="weeklyNow">Gửi tóm tắt tuần ngay</button>
      <button class="btn sm grow" data-act="staffNow">Gửi tổng kết nhân sự ngay</button>
      <button class="btn sm grow" data-act="tgWhy">Vì sao chưa gửi?</button>
    </div>` : ''}
    ${live ? tgCleanRow(t) : ''}
    ${live ? `<div class="dim" style="margin-top:12px;line-height:1.65">
      <b>Nút bấm dưới tin nhắc:</b> "✅ Xong" đánh dấu việc xong, còn
      "⏰ 4 giờ / 12 giờ / 1 ngày / 3 ngày" dời lời nhắc lại — cả hai đều
      hiện ngay trên web sau lượt đồng bộ, không cần mở app để bấm.
      Lời nhắc lặp lại có nút "✅ Xong hôm nay" để giữ chuỗi 🔥.
      Tin <b>sắp hết ngày</b> thì mỗi việc một hàng nút — tick hoặc dời ngay trong
      tin đó, tin tự vẽ lại, việc còn lại vẫn bấm được.
      ${t.webhookOn ? 'Đang <b>bật</b>.' : 'Đang tắt — cần tên miền chạy https.'}
      </div>
      ${t.webhookOn ? `<div class="dim" style="margin-top:10px;line-height:1.65">
        <b>Ghi nhanh từ Telegram:</b> nhắn <span class="mono" style="display:inline">/ghi mua thêm dầu gội</span>
        vào group là có ngay một mẩu trong Hộp ghi nhanh. Gõ dấu <b>/</b> là Telegram
        hiện sẵn danh sách lệnh. Muốn gõ gọn hơn bằng dấu <b>+</b> thì vào
        BotFather → <b>/setprivacy</b> → <b>Disable</b> cho bot này.
      </div>
      <div class="btns" style="margin-top:8px">
        <button class="btn sm grow" data-act="tgHook">Nhắn /ghi mà không thấy gì?</button>
      </div>` : ''}
      <div class="btns" style="margin-top:8px">
        ${t.webhookOn
          ? `<button class="btn sm grow dngr" data-act="webhookOff">Tắt nút bấm</button>`
          : `<button class="btn sm grow" data-act="webhookOn">Bật nút bấm</button>`}
      </div>` : ''}
    ${t.cron ? `<div class="dim" style="margin-top:12px;line-height:1.6">
      <b>Bước cuối — hẹn giờ cho máy chủ.</b> Vào hPanel → Cron Jobs, tạo lịch chạy
      <b>mỗi 5 phút</b> với lệnh:
      <div class="mono">${esc(t.cron)}</div>
      Nếu gói hosting chỉ cho gọi bằng đường link thì dùng địa chỉ này thay cho lệnh trên:
      <div class="mono">${esc(t.cronUrl || '')}</div>
      Chưa làm bước này thì lời nhắc vẫn hiện trong app nhưng sẽ không có tin nào chạy vào Telegram.
    </div>` : ''}
  </div>`;

  /* Danh sách việc hằng ngày đã dọn sang màn riêng — để cả hai nơi thì sửa
     một chỗ mà chỗ kia vẫn hiện cũ. Ở đây chỉ còn đường dẫn sang. */
  h += secHd('Việc hằng ngày (' + list.length + ')',
             `<button data-act="nav" data-id="daily">Mở →</button>`);
  h += `<div class="card"><div class="dim" style="line-height:1.7">
    ${list.length
      ? 'Có <b>' + list.length + '</b> việc lặp lại đang dùng nhánh này — tập gym, trả lời tin khách…'
        + ' Giờ giấc, thời lượng và dòng thời gian nằm ở màn <b>Việc hằng ngày</b>.'
      : 'Chưa có việc nào. Ví dụ: <b>Tập gym</b> · T2·T3·T5·T6·T7 · 18:30 · 45 phút.'}
    </div>
    <div class="btns" style="margin-top:12px">
      <button class="btn sm grow" data-act="nav" data-id="daily">Mở Việc hằng ngày</button>
      <button class="btn sm grow" data-act="addRem">+ Thêm việc</button>
    </div></div>`;
  return h;
}

/* ---------------- CÀI ĐẶT ---------------- */
function vSettings(){
  const s = db.settings, st = Sync.status();
  const n = COLLECTIONS.reduce((a,k) => a + alive(db[k]).length, 0);
  return `
  ${secHd('Dữ liệu')}
  <div class="card">
    <div class="dim" style="margin-bottom:12px">${n} bản ghi · lưu trên thiết bị này</div>
    <div class="btns">
      <button class="btn sm" data-act="export">⬇︎ Xuất sao lưu</button>
      <button class="btn sm" data-act="import">⬆︎ Nhập sao lưu</button>
      <button class="btn sm" data-act="staffBox">👥 Nhân sự</button>
      <button class="btn sm" data-act="areaBox">🏷 Mảng việc</button>
      ${n===0 ? `<button class="btn sm" data-act="seed">✨ Dữ liệu mẫu</button>` : ''}
      <button class="btn sm dngr" data-act="wipe">Xoá sạch</button>
    </div>
  </div>

  ${secHd('Nhắc nhở')}
  <div class="card">
    <div class="row">
      <div class="grow"><div style="font-weight:600">Thông báo hằng ngày</div>
        <div class="dim">${Notify.supported()
          ? (Notify.granted() ? (s.notifyOn?'Đang bật':'Đã cấp quyền nhưng đang tắt') : 'Chưa cấp quyền')
          : 'Trình duyệt không hỗ trợ'}</div></div>
      <button class="btn sm ${s.notifyOn?'':'pri'}" data-act="toggleNotify">${s.notifyOn?'Tắt':'Bật'}</button>
    </div>
    <div class="f" style="margin-top:12px;margin-bottom:0"><label>Giờ nhắc mỗi ngày</label>
      <input type="number" min="0" max="23" id="set_hour" value="${s.notifyHour ?? 8}"></div>
    <div class="btns" style="margin-top:10px">
      <button class="btn sm" data-act="testNotify">Bắn thử</button>
      <button class="btn sm" data-act="saveHour">Lưu giờ</button>
    </div>
    <div class="dim" style="margin-top:10px;line-height:1.6">
      Đây là thông báo cục bộ: chỉ bắn khi app đang mở hoặc chạy nền. Trên iPhone cần
      “Thêm vào Màn hình chính” rồi mở app ít nhất một lần trong ngày.
    </div>
  </div>

  ${secHd('Cửa sổ làm việc')}
  <div class="card">
    <div class="dim" style="margin-bottom:14px;line-height:1.65">
      Mình làm việc từ mấy giờ tới mấy giờ. Đây là mốc để tính
      <b>còn trống khoảng nào</b> ở màn Việc hằng ngày — không có nó thì app chỉ
      đo được phần hở giữa hai việc, vì nó không biết mình thức lúc mấy giờ.
      Mốc kết thúc viết <b>24:00</b> nếu làm tới nửa đêm.
      Bấm <b>😴</b> để đánh dấu ngày nghỉ.
    </div>
    ${WDAYS.map(([wd, lbl]) => { const w = workWindow(wd); return `
      <div class="wkrow ${w.off ? 'off' : ''}">
        <span class="d">${lbl}</span>
        <input type="text" inputmode="numeric" data-wf="${wd}" placeholder="08:30"
          value="${w.off ? '' : esc(winText(w.from))}" ${w.off ? 'disabled' : ''}>
        <span class="dim">–</span>
        <input type="text" inputmode="numeric" data-wt="${wd}" placeholder="24:00"
          value="${w.off ? '' : esc(winText(w.to))}" ${w.off ? 'disabled' : ''}>
        <span class="len">${w.off ? 'nghỉ' : fmtDur(w.to - w.from)}</span>
        <button class="iconbtn sm" data-act="workOff" data-id="${wd}"
          title="${w.off ? 'Bỏ ngày nghỉ' : 'Đánh dấu ngày nghỉ'}"
          style="${w.off ? 'color:var(--warn)' : ''}">😴</button>
      </div>`; }).join('')}
    <div class="btns" style="margin-top:12px">
      <button class="btn sm grow pri" data-act="saveWork">Lưu cả tuần</button>
      <button class="btn sm grow" data-act="workAll">Đặt cả tuần theo T2</button>
    </div>
  </div>

  ${feedBlock()}

  ${Server.available() ? tgBlock() : ''}

  ${Server.available() ? `
  ${secHd('Tài khoản & máy chủ')}
  <div class="card">
    <div class="row" style="margin-bottom:12px">
      <span class="dot ${st.state==='error'?'bad':'ok'}"></span>
      <div class="grow dim">${st.state==='error' ? esc(st.lastError)
        : 'Đã đăng nhập · dữ liệu đồng bộ qua máy chủ của bạn'}</div>
    </div>
    <div class="dim" id="srvinfo" style="margin-bottom:12px">Bấm "Xem máy chủ" để lấy số liệu.</div>
    <div class="btns">
      <button class="btn sm" data-act="syncNow">Đồng bộ ngay</button>
      <button class="btn sm" data-act="srvStats">Xem máy chủ</button>
      <button class="btn sm" data-act="logout">Đăng xuất</button>
      <button class="btn sm dngr" data-act="logoutAll">Đăng xuất mọi thiết bị</button>
    </div>
    <div class="dim" style="margin-top:12px;line-height:1.6">
      Đổi mật khẩu: chạy <b>node tools/hash-password.js</b> ở máy, dán dòng nó in ra vào
      <b>api/config.php</b> rồi upload đè. Các máy đang đăng nhập vẫn giữ phiên —
      muốn đá hết ra thì bấm "Đăng xuất mọi thiết bị".
    </div>
  </div>` : ''}

  ${secHd(Server.available() ? 'Đồng bộ dự phòng qua Supabase' : 'Đồng bộ nhiều thiết bị (Supabase)')}
  <div class="card">
    ${Server.available() ? `<div class="dim" style="margin-bottom:12px;line-height:1.6">
      Bạn đang dùng máy chủ riêng nên phần này không cần thiết. Cứ để trống.</div>` : ''}
    <div class="row" style="margin-bottom:12px">
      <span class="dot ${!st.on?'':st.state==='error'?'bad':'ok'}"></span>
      <div class="grow dim">${st.mode === 'server' ? 'Đang dùng máy chủ riêng'
        : !st.on ? 'Đang tắt — dữ liệu chỉ nằm trên máy này'
        : st.state==='error' ? esc(st.lastError) : 'Đang bật · không gian "' + esc(st.workspace) + '"'}</div>
    </div>
    <div class="fgrid">
      <div class="f"><label>Supabase URL</label>
        <input id="set_url" placeholder="https://xxxx.supabase.co" value="${esc(s.supabaseUrl)}"></div>
      <div class="f"><label>Anon key</label>
        <input id="set_key" placeholder="eyJhbGciOi…" value="${esc(s.supabaseKey)}"></div>
      <div class="f half"><label>Tên không gian</label>
        <input id="set_ws" placeholder="nha-cua-toi" value="${esc(s.workspace)}"></div>
      <div class="f half"><label>Vai trò trên máy này</label>
        <select id="set_role">
          <option value="owner"${s.role==='owner'?' selected':''}>Chủ (thấy tất cả)</option>
          <option value="staff"${s.role==='staff'?' selected':''}>Nhân viên (chỉ thấy việc của mình)</option>
        </select></div>
      <div class="f"><label>Tên nhân viên (nếu chọn vai trò nhân viên)</label>
        <input id="set_staff" placeholder="Tên đúng như trên thẻ việc" value="${esc(s.staffName)}"></div>
    </div>
    <div class="btns">
      <button class="btn sm pri" data-act="saveSync">Lưu & kết nối</button>
      <button class="btn sm" data-act="syncNow">Đồng bộ ngay</button>
      <button class="btn sm" data-act="genWs">Tạo tên ngẫu nhiên</button>
    </div>
    <div class="dim" style="margin-top:12px;line-height:1.6">
      Cần chạy một lần file <b>supabase-schema.sql</b> trong SQL Editor của Supabase để tạo bảng.
      Ai biết tên không gian + anon key đều đọc ghi được dữ liệu đó, nên đặt tên khó đoán và
      chỉ đưa cho người bạn tin.
    </div>
  </div>

  ${buildBlock()}`;
}

/* Bản đang chạy là bản nào, và máy chủ đang giữ bản nào. Hai chuyện khác
   nhau: code chưa được kéo về Hostinger, hay máy mình còn giữ bản cũ —
   nhìn bề ngoài giống hệt, mà cách xử lý thì ngược nhau. */
/* Ai đang phục vụ trang này. Ẩn danh chạy được mà trình duyệt thường thì kẹt
   — gần như luôn là do dòng này: một service worker đời cũ vẫn đang cầm trịch,
   còn ẩn danh thì khởi đầu chẳng có gì. */
function swLine(){
  if (!('serviceWorker' in navigator)) return 'Trình duyệt này không chạy service worker.';
  const c = navigator.serviceWorker.controller;
  return c ? 'Đang có service worker phục vụ trang này.'
           : 'Không có service worker nào phục vụ trang này — mọi tệp lấy thẳng từ máy chủ.';
}
function buildBlock(){
  const b = BUILD;
  let dot = '', line = '', act = '';
  if (!b || b.busy){
    line = 'Đang hỏi máy chủ…';
  } else if (b.err){
    dot = 'bad';
    line = 'Không hỏi được máy chủ — ' + esc(b.err);
  } else if (b.srv === APP_BUILD){
    dot = 'ok';
    line = 'Máy chủ cũng đang ở bản này' +
      (b.at ? ' · file trên máy chủ sửa lúc <b>' + esc(httpTime(b.at)) + '</b>' : '');
  } else if (b.srv){
    dot = 'warn';
    line = 'Máy chủ đã có bản <b>' + esc(b.srv) + '</b> — app đang chạy bản cũ giữ trong máy này' +
      (b.at ? ', file trên máy chủ sửa lúc <b>' + esc(httpTime(b.at)) + '</b>' : '');
    act = `<button class="btn sm pri" data-act="doRefresh">Tải lại ngay</button>`;
  } else {
    dot = 'bad';
    line = 'Không đọc được dấu bản trong file trên máy chủ — có thể máy chủ đang trả về trang khác.';
  }
  return `
  ${secHd('Phiên bản')}
  <div class="card">
    <div class="row" style="margin-bottom:10px">
      <span class="dot ${dot}"></span>
      <div class="grow"><b>Đang chạy bản ${esc(APP_BUILD)}</b></div>
    </div>
    <div class="dim" style="line-height:1.65">${line}</div>
    <div class="dim" style="line-height:1.65;margin-top:4px">${swLine()}</div>
    <div class="btns" style="margin-top:12px">
      ${act}
      <button class="btn sm" data-act="buildAgain">Kiểm lại</button>
      <button class="btn sm dngr" data-act="hardReset"
        title="Gỡ service worker, xoá sạch đệm, tải lại từ máy chủ">Gỡ sạch & tải lại</button>
    </div>
    <div class="dim" style="margin-top:12px;line-height:1.65">
      Dùng khi thấy web như chưa đổi gì. Máy chủ ở bản cũ hơn nghĩa là
      Hostinger <b>chưa kéo code về</b> — vào hPanel → Git → Deploy. Máy chủ ở
      bản mới hơn nghĩa là <b>máy này còn giữ bản cũ</b> — bấm Tải lại ngay.
      Bấm rồi vẫn không đổi thì <b>Gỡ sạch &amp; tải lại</b>: nó gỡ hẳn service
      worker chứ không chỉ xoá đệm. Dữ liệu không mất — vẫn nằm trên máy chủ.
    </div>
  </div>`;
}
