(function () {
  'use strict';

  const ITEMS = window.PRICE_DATA || [];
  const RULES = window.PRICE_RULES || {};
  const BY_CODE = Object.fromEntries(ITEMS.map(i => [i.code, i]));
  const STORAGE_KEY = 'cv_fee_calculator_v1';

  const $ = sel => document.querySelector(sel);
  const el = {
    search: $('#searchInput'), clearSearch: $('#clearSearch'),
    catFilters: $('#categoryFilters'), typeFilters: $('#typeFilters'),
    itemList: $('#itemList'), catalogEmpty: $('#catalogEmpty'), catalogCount: $('#catalogCount'),
    billBody: $('#billBody'), billEmpty: $('#billEmpty'), billCount: $('#billCount'),
    alerts: $('#alerts'), summary: $('#summary'), summaryBar: $('#summaryBar'), sumCount: $('#sumCount'),
    sumItems: $('#sumItems'), sumAdjust: $('#sumAdjust'), insBreakdown: $('#insBreakdown'),
    grandTotal: $('#grandTotal'), childToggle: $('#childToggle'),
    detailModal: $('#detailModal'), detailCode: $('#detailCode'), detailTitle: $('#detailTitle'),
    detailBody: $('#detailBody'), detailAdd: $('#detailAdd'),
    helpModal: $('#helpModal'), toast: $('#toast'),
    exportModal: $('#exportModal'), exportImage: $('#exportImage'), exportShareBtn: $('#exportShareBtn'),
    printBtnLabel: $('#printBtnLabel'),
    layout: $('.layout'), viewCount: $('#viewCount')
  };

  const state = {
    category: '全部',
    type: 'all',
    query: '',
    bill: [],
    child: false,
    detailCode: null,
    uid: 1
  };

  const money = n => '¥' + (Math.round(n * 100) / 100).toLocaleString('zh-CN', { maximumFractionDigits: 2 });
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  const UA = navigator.userAgent || '';
  const isWeChat = /MicroMessenger/i.test(UA);
  const isMobile = isWeChat || /Android|iPhone|iPad|iPod|Mobile/i.test(UA);

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      state.child = !!saved.child;
      state.bill = (saved.bill || []).filter(l => BY_CODE[l.code]).map(l => ({ ...l, uid: state.uid++ }));
    } catch (_) { /* ignore corrupt storage */ }
  }
  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ child: state.child, bill: state.bill.map(({ uid, ...rest }) => rest) }));
    } catch (_) { /* storage unavailable */ }
  }

  let toastTimer;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2200);
  }

  /* ---------- 计费规则 ---------- */
  // 计时规则：≤30分钟→0.5小时；>30分钟不足60分钟→1小时；
  // 超过1小时后按1小时周期，每周期≤30分钟不计、>30分钟计1小时
  function billableHours(minutes) {
    const m = Math.max(0, Number(minutes) || 0);
    if (m === 0) return 0;
    if (m <= 30) return 0.5;
    if (m < 60) return 1;
    let hours = 1;
    let rest = m - 60;
    while (rest > 0) {
      const cycle = Math.min(60, rest);
      if (cycle > 30) hours += 1;
      rest -= 60;
    }
    return hours;
  }

  function lineMode(line) {
    const modes = RULES.modes[line.code];
    if (!modes || !modes.length) return null;
    return modes.find(m => m.id === line.mode) || modes[0];
  }

  function calc(line) {
    const item = BY_CODE[line.code];
    if (!item) return { amount: 0, detail: '', price: 0 };
    const mode = lineMode(line);
    let price = mode ? mode.price : item.price;
    let detail = '';

    if (item.unit === '血管') {
      const n = clamp(Math.round(Number(line.qty) || 1), 1, 99);
      const rule = RULES.vessel[line.code];
      const rate = rule ? rule.secondRate : 0.5;
      let amount = price * (1 + (n - 1) * rate);
      let cap = mode && mode.cap ? mode.cap : (rule ? rule.cap : null);
      if (cap && amount > cap) {
        detail = `第1根 ${money(price)}，第2根起按50%，共${n}根 → 封顶 ${money(cap)}`;
        amount = cap;
      } else {
        detail = `第1根 ${money(price)}，第2根起按50%，共${n}根`;
      }
      return { amount, detail, price };
    }

    if (item.unit === '小时') {
      const mins = Math.max(0, Number(line.minutes) || 0);
      const hours = billableHours(mins);
      let amount;
      if ((RULES.bypassCodes || []).indexOf(item.code) !== -1) {
        amount = Math.min(hours, 2) * price + Math.max(0, hours - 2) * price * 0.1;
        detail = `时长 ${mins} 分钟 → 计费 ${hours} 小时；第3小时起按10%计收`;
      } else {
        amount = hours * price;
        detail = `时长 ${mins} 分钟 → 计费 ${hours} 小时；单价 ${money(price)}/小时`;
      }
      return { amount, detail, price };
    }

    const qty = clamp(Math.round(Number(line.qty) || 0), 0, 999);
    let amount = price * qty;
    if (/减收/.test(item.name)) {
      amount = -amount;
      detail = `减收项：从主项目价格中扣减 ${money(price)} × ${qty}`;
    } else if (mode) {
      detail = `计价方式：${mode.label}；${money(price)} × ${qty}`;
    }
    return { amount, detail, price };
  }

  function insuranceKey(text) {
    if (!text) return '未标注';
    if (text.indexOf('甲类') === 0) return '甲类';
    if (text.indexOf('乙类') === 0) return '乙类';
    if (text.indexOf('丙类') === 0) return '丙类';
    return '未标注';
  }

  /* ---------- 目录 ---------- */
  function initFilters() {
    const cats = ['全部'].concat(Array.from(new Set(ITEMS.map(i => i.category))));
    el.catFilters.innerHTML = cats.map(c => `<button class="chip ${c === '全部' ? 'active' : ''}" data-cat="${esc(c)}" type="button">${esc(c)}</button>`).join('');
    const types = [
      { k: 'all', label: '全部' }, { k: 'main', label: '主项目' },
      { k: 'surcharge', label: '加收项' }, { k: 'extension', label: '扩展项' }
    ];
    el.typeFilters.innerHTML = types.map(t => `<button class="chip secondary ${t.k === 'all' ? 'active' : ''}" data-type="${t.k}" type="button">${t.label}</button>`).join('');
  }

  function filteredItems() {
    const q = state.query.trim().toLowerCase();
    return ITEMS.filter(i => {
      if (state.category !== '全部' && i.category !== state.category) return false;
      if (state.type !== 'all' && i.type !== state.type) return false;
      if (q && i.name.toLowerCase().indexOf(q) === -1 && i.code.toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
  }

  function renderCatalog() {
    const list = filteredItems();
    el.catalogCount.textContent = `共 ${list.length} 项`;
    el.catalogEmpty.hidden = list.length > 0;
    el.itemList.innerHTML = list.map(i => {
      const typeTag = i.type === 'surcharge' ? '<span class="tag tag-surcharge">加收</span>'
        : i.type === 'extension' ? '<span class="tag tag-extension">扩展</span>' : '';
      const ins = insuranceKey(i.insurance);
      const insTag = ins === '甲类' ? '<span class="tag tag-ins-a">甲</span>'
        : ins === '乙类' ? '<span class="tag tag-ins-b">乙</span>'
        : ins === '丙类' ? '<span class="tag tag-ins-c">丙</span>' : '';
      return `<div class="item-row" tabindex="0" role="button" data-code="${esc(i.code)}" title="${esc(i.name)}">
        <div class="item-main">
          <div class="item-name">${esc(i.name)}${typeTag}${insTag}</div>
          <div class="item-code">${esc(i.code)}${i.category ? `<span>${esc(i.category)}</span>` : ''}</div>
        </div>
        <div class="item-meta"><div class="item-price">${money(i.price)}</div><div class="item-unit">/${esc(i.unit)}</div></div>
        <button class="add-btn" data-add="${esc(i.code)}" type="button" aria-label="添加 ${esc(i.name)}">＋</button>
      </div>`;
    }).join('');
  }

  /* ---------- 清单 ---------- */
  function childSurchargeFor(code) {
    const item = BY_CODE[code];
    if (!item || item.type !== 'main') return null;
    const children = ITEMS.filter(i => i.parent === code && /儿童/.test(i.name) && /加收/.test(i.name));
    if (children.length) return children[0].code;
    return (RULES.childSurcharge || {})[code] || null;
  }

  function addItem(code, opts) {
    const item = BY_CODE[code];
    if (!item) return;
    const modes = RULES.modes[code];
    state.bill.push({
      uid: state.uid++, code, qty: 1, minutes: item.unit === '小时' ? 60 : 0,
      mode: modes ? modes[0].id : null, autoChild: !!(opts && opts.autoChild)
    });

    if (state.child && item.type === 'main') {
      const childCode = childSurchargeFor(code);
      if (childCode && BY_CODE[childCode] && !state.bill.some(l => l.code === childCode)) {
        const childModes = RULES.modes[childCode];
        state.bill.push({
          uid: state.uid++, code: childCode, qty: 1,
          minutes: BY_CODE[childCode].unit === '小时' ? 60 : 0,
          mode: childModes ? childModes[0].id : null, autoChild: true
        });
        toast(`已添加「${item.name}」及儿童加收项`);
        save(); renderBill();
        return;
      }
    }
    toast(`已添加「${item.name}」`);
    save(); renderBill();
  }

  const EMPTY_BILL_HTML = `<div class="empty-state">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" stroke-linejoin="round"/><path d="M9 8h6M9 12h6M9 16h4" stroke-linecap="round"/></svg>
    <p>清单为空</p><span>从左侧目录选择医疗项目开始计费</span>
  </div>`;

  function activeConflicts(bill) {
    const codes = new Set(bill.map(l => l.code));
    return (RULES.conflicts || []).filter(c => codes.has(c.a) && codes.has(c.b));
  }

  function renderBill() {
    const bill = state.bill;
    const conflicts = activeConflicts(bill);
    const conflictCodes = new Set(conflicts.flatMap(c => [c.a, c.b]));
    const vesselConflictCodes = new Set(conflicts.filter(c => c.sameVessel).flatMap(c => [c.a, c.b]));
    el.billCount.textContent = `${bill.length} 项`;
    el.viewCount.textContent = bill.length;
    el.summary.hidden = bill.length === 0;
    el.summaryBar.hidden = bill.length === 0;
    el.alerts.hidden = true;

    if (!bill.length) {
      el.billBody.innerHTML = EMPTY_BILL_HTML;
      renderSummary(bill);
      return;
    }

    el.billBody.innerHTML = bill.map((line, idx) => {
      const i = BY_CODE[line.code];
      const c = calc(line);
      const modes = RULES.modes[line.code];
      const isTime = i.unit === '小时';
      const isVessel = i.unit === '血管';
      const typeTag = i.type === 'surcharge' ? '<span class="tag tag-surcharge">加收</span>'
        : i.type === 'extension' ? '<span class="tag tag-extension">扩展</span>' : '';
      const childTag = line.autoChild ? '<span class="tag tag-surcharge">儿童加收</span>' : '';
      const conflicted = conflictCodes.has(line.code);
      const conflictTag = vesselConflictCodes.has(line.code)
        ? '<span class="tag tag-conflict">同一血管互斥</span>'
        : conflicted ? '<span class="tag tag-conflict">互斥提示</span>' : '';
      let control;
      if (isTime) {
        control = `<div class="field"><label>监测时长（分钟）</label><input type="number" min="0" step="1" value="${esc(line.minutes)}" data-field="minutes" data-uid="${line.uid}"></div>`;
      } else {
        control = `<div class="field"><label>${isVessel ? '血管数' : '数量'}</label><div class="stepper">
          <button type="button" data-step="-1" data-uid="${line.uid}" aria-label="减少">−</button>
          <input type="number" min="0" max="99" step="1" value="${esc(line.qty)}" data-field="qty" data-uid="${line.uid}">
          <button type="button" data-step="1" data-uid="${line.uid}" aria-label="增加">＋</button>
        </div></div>`;
      }
      const modeSelect = modes ? `<div class="field"><label>计价方式</label><select data-field="mode" data-uid="${line.uid}">${modes.map(m => `<option value="${esc(m.id)}" ${line.mode === m.id ? 'selected' : ''}>${esc(m.label)} · ${money(m.price)}</option>`).join('')}</select></div>` : '';
      return `<div class="line${conflicted ? ' conflict' : ''}">
        <div class="line-head">
          <span class="line-index">${String(idx + 1).padStart(2, '0')}</span>
          <div class="line-title"><div class="line-name">${esc(i.name)} ${typeTag}${childTag}${conflictTag}</div><div class="line-code">${esc(i.code)} · ${esc(i.unit)} ${money(c.price)}</div></div>
          <button class="line-remove" data-remove="${line.uid}" type="button" aria-label="移除">×</button>
        </div>
        <div class="line-controls">${control}${modeSelect}</div>
        ${c.detail ? `<div class="line-note">${esc(c.detail)}</div>` : ''}
        <div class="line-foot"><span>${insuranceKey(i.insurance)} · 医保</span><span class="line-amount ${c.amount < 0 ? 'adjust' : ''}">${money(c.amount)}</span></div>
      </div>`;
    }).join('');

    renderSummary(bill);
    renderAlerts(bill);
  }

  function renderSummary(bill) {
    const results = bill.map(l => ({ line: l, item: BY_CODE[l.code], calc: calc(l) }));
    const total = results.reduce((s, r) => s + r.calc.amount, 0);
    const adjust = results.filter(r => r.item.type === 'surcharge').reduce((s, r) => s + r.calc.amount, 0);
    const itemsTotal = results.filter(r => r.item.type !== 'surcharge').reduce((s, r) => s + r.calc.amount, 0);
    el.sumCount.textContent = bill.length;
    el.sumItems.textContent = money(itemsTotal);
    el.sumAdjust.textContent = (adjust >= 0 ? '+' : '') + money(adjust);
    el.grandTotal.textContent = money(total);

    const groups = {};
    results.forEach(r => {
      const k = insuranceKey(r.item.insurance);
      groups[k] = (groups[k] || 0) + r.calc.amount;
    });
    const cls = { 甲类: 'tag-ins-a', 乙类: 'tag-ins-b', 丙类: 'tag-ins-c', 未标注: 'tag-ins-c' };
    el.insBreakdown.innerHTML = Object.keys(groups).sort().map(k =>
      `<span class="tag ${cls[k] || 'tag-ins-c'}" style="font-size:11px;padding:4px 8px">${esc(k)} ${money(groups[k])}</span>`
    ).join('');
  }

  function renderAlerts(bill) {
    const alerts = activeConflicts(bill).map(c => c.reason);
    if (!alerts.length) return;
    el.alerts.hidden = false;
    el.alerts.innerHTML = alerts.map(a => `<div class="alert">⚠ ${esc(a)}</div>`).join('');
  }

  /* ---------- 详情弹窗 ---------- */
  function openDetail(code) {
    const i = BY_CODE[code];
    if (!i) return;
    state.detailCode = code;
    el.detailCode.textContent = i.code;
    el.detailTitle.textContent = i.name;
    const typeLabel = i.type === 'surcharge' ? '加收项' : i.type === 'extension' ? '扩展项' : '主项目';
    const related = ITEMS.filter(x => x.parent === i.code);
    el.detailBody.innerHTML = `
      <div class="detail-facts">
        <div class="fact"><span>项目价格</span><strong>${money(i.price)} / ${esc(i.unit)}</strong></div>
        <div class="fact"><span>项目类型</span><strong style="font-size:14px">${typeLabel}</strong></div>
        <div class="fact"><span>医保类别</span><strong style="font-size:14px">${esc(i.insurance || '—')}</strong></div>
        <div class="fact"><span>工伤保险类别</span><strong style="font-size:14px">${esc(i.workInsurance || '—')}</strong></div>
      </div>
      ${i.service ? `<div class="detail-section"><h4>服务产出</h4><p>${esc(i.service)}</p></div>` : ''}
      ${i.composition ? `<div class="detail-section"><h4>价格构成</h4><p>${esc(i.composition)}</p></div>` : ''}
      ${i.note ? `<div class="detail-section"><h4>计价说明</h4><p>${esc(i.note)}</p></div>` : ''}
      ${related.length ? `<div class="detail-section"><h4>相关子项（点击加入）</h4><div class="related">${related.map(r => `<button type="button" data-related="${esc(r.code)}">${esc(r.name)} · ${money(r.price)}</button>`).join('')}</div></div>` : ''}`;
    el.detailModal.hidden = false;
  }
  function closeDetail() { el.detailModal.hidden = true; state.detailCode = null; }

  /* ---------- 导出 ---------- */
  function buildBillText() {
    const results = state.bill.map(l => ({ item: BY_CODE[l.code], calc: calc(l), line: l }));
    const lines = results.map((r, idx) => {
      const qty = r.item.unit === '小时' ? `${r.line.minutes}分钟` : `${r.line.qty}${r.item.unit}`;
      return `${idx + 1}. ${r.item.name}（${r.item.code}） ${qty}  ${money(r.calc.amount)}`;
    });
    const total = results.reduce((s, r) => s + r.calc.amount, 0);
    const alerts = activeConflicts(state.bill).map(c => c.reason);
    return `心血管系统医疗费用清单\n${state.child ? '患者类型：儿童（≤6周岁）\n' : ''}`
      + lines.join('\n')
      + (alerts.length ? '\n\n提示：' + alerts.join('；') : '')
      + `\n\n费用总计：${money(total)}\n\n（辅助计算，实际收费以医院收费系统为准）`;
  }

  function wrapCanvasText(ctx, text, maxWidth) {
    const out = [];
    String(text == null ? '' : text).split('\n').forEach(paragraph => {
      let line = '';
      for (const ch of paragraph) {
        const test = line + ch;
        if (line && ctx.measureText(test).width > maxWidth) { out.push(line); line = ch; }
        else line = test;
      }
      if (line) out.push(line);
    });
    return out.length ? out : [''];
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function renderBillImage() {
    const results = state.bill.map(l => ({ item: BY_CODE[l.code], calc: calc(l), line: l }));
    const total = results.reduce((s, r) => s + r.calc.amount, 0);
    const W = 750, PAD = 44, INNER = W - PAD * 2;
    const FONT = '-apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    const canvas = document.createElement('canvas');
    const measure = canvas.getContext('2d');

    const blocks = [{ type: 'header', h: 178 }];
    results.forEach((r, idx) => {
      const qty = r.item.unit === '小时' ? `${r.line.minutes}分钟` : `${r.line.qty}${r.item.unit}`;
      measure.font = `bold 30px ${FONT}`;
      const nameLines = wrapCanvasText(measure, r.item.name, INNER - 150);
      measure.font = `24px ${FONT}`;
      const detailLines = r.calc.detail ? wrapCanvasText(measure, r.calc.detail, INNER - 40) : [];
      const h = 162 + nameLines.length * 38 + (detailLines.length ? 34 + detailLines.length * 30 : 0);
      blocks.push({ type: 'item', r, idx, qty, nameLines, detailLines, h });
    });

    const alerts = activeConflicts(state.bill).map(c => c.reason);
    if (alerts.length) {
      measure.font = `24px ${FONT}`;
      const lines = alerts.flatMap(a => wrapCanvasText(measure, '⚠ ' + a, INNER - 44));
      blocks.push({ type: 'alert', lines, h: 18 + lines.length * 34 + 18 });
    }
    blocks.push({ type: 'total', h: 140 });
    measure.font = `22px ${FONT}`;
    const footerLines = wrapCanvasText(measure, '本工具按所列价格说明辅助计算，实际收费以医院收费系统及当地政策为准。', INNER);
    blocks.push({ type: 'footer', lines: footerLines, h: 40 + footerLines.length * 30 });

    let H = 40;
    blocks.forEach(b => { b.y = H; H += b.h + 14; });
    canvas.width = W;
    canvas.height = Math.ceil(H + 20);

    const d = canvas.getContext('2d');
    d.fillStyle = '#f3f6fb';
    d.fillRect(0, 0, W, canvas.height);

    blocks.forEach(b => {
      const y = b.y;
      if (b.type === 'header') {
        const g = d.createLinearGradient(PAD, y, PAD + INNER, y + b.h - 14);
        g.addColorStop(0, '#2563eb'); g.addColorStop(.68, '#3b82f6'); g.addColorStop(1, '#0ea5e9');
        d.fillStyle = g; roundRect(d, PAD, y, INNER, b.h - 14, 20); d.fill();
        d.textAlign = 'left';
        d.fillStyle = '#fff'; d.font = `bold 38px ${FONT}`;
        d.fillText('心血管系统医疗费用清单', PAD + 32, y + 64);
        d.fillStyle = 'rgba(255,255,255,.88)'; d.font = `24px ${FONT}`;
        const date = new Date().toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
        d.fillText(`${state.child ? '儿童患者（≤6周岁）' : '成人患者'} · ${date}`, PAD + 32, y + 108);
        d.fillText(`共 ${state.bill.length} 项`, PAD + 32, y + 146);
      } else if (b.type === 'item') {
        d.fillStyle = '#fff'; roundRect(d, PAD, y, INNER, b.h - 14, 16); d.fill();
        d.strokeStyle = '#e4eaf2'; d.lineWidth = 2; d.stroke();
        d.fillStyle = '#eaf1ff'; roundRect(d, PAD + 20, y + 20, 48, 40, 10); d.fill();
        d.fillStyle = '#1d4ed8'; d.font = 'bold 20px ui-monospace, Consolas, monospace';
        d.textAlign = 'center'; d.fillText(String(b.idx + 1).padStart(2, '0'), PAD + 44, y + 47);
        d.textAlign = 'left';
        d.fillStyle = '#10243e'; d.font = `bold 30px ${FONT}`;
        const nameBaseY = y + 48;
        b.nameLines.forEach((ln, i) => d.fillText(ln, PAD + 84, nameBaseY + i * 38));
        const codeBaseY = nameBaseY + b.nameLines.length * 38;
        d.fillStyle = '#7b899d'; d.font = `24px ${FONT}`;
        d.fillText(`${b.r.item.code} · ${b.qty} · ${insuranceKey(b.r.item.insurance)}`, PAD + 84, codeBaseY);
        let lastBaseY = codeBaseY;
        if (b.detailLines.length) {
          const detailBaseY = codeBaseY + 34;
          d.fillStyle = '#0d9488'; d.font = `22px ${FONT}`;
          b.detailLines.forEach((ln, i) => d.fillText(ln, PAD + 84, detailBaseY + i * 30));
          lastBaseY = detailBaseY + (b.detailLines.length - 1) * 30;
        }
        const dividerY = lastBaseY + 18;
        d.strokeStyle = '#eef2f7'; d.lineWidth = 1;
        d.beginPath(); d.moveTo(PAD + 20, dividerY); d.lineTo(PAD + INNER - 20, dividerY); d.stroke();
        d.fillStyle = '#10243e'; d.font = `bold 36px ${FONT}`; d.textAlign = 'right';
        d.fillText(money(b.r.calc.amount), PAD + INNER - 24, dividerY + 36);
        d.textAlign = 'left';
      } else if (b.type === 'alert') {
        d.fillStyle = '#fff7ed'; roundRect(d, PAD, y, INNER, b.h - 14, 14); d.fill();
        d.strokeStyle = '#fed7aa'; d.lineWidth = 2; d.stroke();
        d.fillStyle = '#9a3412'; d.font = `24px ${FONT}`; d.textAlign = 'left';
        b.lines.forEach((ln, i) => d.fillText(ln, PAD + 22, y + 46 + i * 34));
      } else if (b.type === 'total') {
        const g = d.createLinearGradient(PAD, y, PAD + INNER, y + b.h - 14);
        g.addColorStop(0, '#2563eb'); g.addColorStop(.68, '#3b82f6'); g.addColorStop(1, '#0ea5e9');
        d.fillStyle = g; roundRect(d, PAD, y, INNER, b.h - 14, 18); d.fill();
        d.textAlign = 'left';
        d.fillStyle = '#fff'; d.font = `bold 28px ${FONT}`;
        d.fillText('费用总计', PAD + 28, y + 56);
        d.fillStyle = 'rgba(255,255,255,.82)'; d.font = `22px ${FONT}`;
        d.fillText('辅助计算 · 实际收费以医院系统为准', PAD + 28, y + 92);
        d.textAlign = 'right'; d.fillStyle = '#fff'; d.font = `bold 52px ${FONT}`;
        d.fillText(money(total), PAD + INNER - 28, y + 84);
        d.textAlign = 'left';
      } else if (b.type === 'footer') {
        d.fillStyle = '#7b899d'; d.font = `22px ${FONT}`; d.textAlign = 'left';
        b.lines.forEach((ln, i) => d.fillText(ln, PAD, y + 34 + i * 30));
      }
    });
    return canvas.toDataURL('image/png');
  }

  function openExport() {
    if (!state.bill.length) { toast('清单为空，暂无可导出的内容'); return; }
    try {
      el.exportImage.src = renderBillImage();
      el.exportModal.hidden = false;
    } catch (_) {
      toast('图片生成失败，请使用复制清单文本');
    }
  }
  function closeExport() { el.exportModal.hidden = true; }

  /* ---------- 事件 ---------- */
  el.itemList.addEventListener('click', e => {
    const add = e.target.closest('[data-add]');
    if (add) { e.stopPropagation(); addItem(add.dataset.add); return; }
    const row = e.target.closest('.item-row');
    if (row) openDetail(row.dataset.code);
  });
  el.itemList.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      const row = e.target.closest('.item-row');
      if (row) { e.preventDefault(); openDetail(row.dataset.code); }
    }
  });

  el.catFilters.addEventListener('click', e => {
    const b = e.target.closest('[data-cat]'); if (!b) return;
    state.category = b.dataset.cat;
    el.catFilters.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c === b));
    renderCatalog();
  });
  el.typeFilters.addEventListener('click', e => {
    const b = e.target.closest('[data-type]'); if (!b) return;
    state.type = b.dataset.type;
    el.typeFilters.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c === b));
    renderCatalog();
  });

  el.search.addEventListener('input', () => {
    state.query = el.search.value;
    el.clearSearch.hidden = !state.query;
    renderCatalog();
  });
  el.clearSearch.addEventListener('click', () => {
    el.search.value = ''; state.query = ''; el.clearSearch.hidden = true; renderCatalog(); el.search.focus();
  });

  el.billBody.addEventListener('click', e => {
    const rm = e.target.closest('[data-remove]');
    if (rm) {
      state.bill = state.bill.filter(l => l.uid !== Number(rm.dataset.remove));
      save(); renderBill(); return;
    }
    const step = e.target.closest('[data-step]');
    if (step) {
      const line = state.bill.find(l => l.uid === Number(step.dataset.uid));
      if (line) { line.qty = clamp((Number(line.qty) || 0) + Number(step.dataset.step), 0, 999); save(); renderBill(); }
    }
  });
  el.billBody.addEventListener('change', e => {
    const f = e.target.closest('[data-field]'); if (!f) return;
    const line = state.bill.find(l => l.uid === Number(f.dataset.uid)); if (!line) return;
    if (f.dataset.field === 'qty') line.qty = clamp(Math.round(Number(f.value) || 0), 0, 999);
    if (f.dataset.field === 'minutes') line.minutes = Math.max(0, Number(f.value) || 0);
    if (f.dataset.field === 'mode') line.mode = f.value;
    save(); renderBill();
  });

  el.childToggle.addEventListener('change', () => { state.child = el.childToggle.checked; save(); toast(state.child ? '已开启儿童患者模式（≤6周岁）' : '已关闭儿童患者模式'); });

  $('#resetBtn').addEventListener('click', () => {
    if (!state.bill.length) { toast('清单已是空的'); return; }
    if (!confirm('确定清空当前计费清单吗？')) return;
    state.bill = []; save(); renderBill(); toast('清单已清空');
  });
  // 移动端：目录 / 清单 视图切换
  document.querySelectorAll('.view-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const view = tab.dataset.view;
      el.layout.dataset.mobileView = view;
      document.querySelectorAll('.view-tab').forEach(t => t.classList.toggle('active', t === tab));
      window.scrollTo(0, 0);
    });
  });

  $('#helpBtn').addEventListener('click', () => { el.helpModal.hidden = false; });
  ['#helpClose', '#helpClose2'].forEach(s => $(s).addEventListener('click', () => { el.helpModal.hidden = true; }));
  ['#detailClose', '#detailClose2'].forEach(s => $(s).addEventListener('click', closeDetail));
  el.detailAdd.addEventListener('click', () => { if (state.detailCode) { addItem(state.detailCode); closeDetail(); } });
  el.detailBody.addEventListener('click', e => {
    const b = e.target.closest('[data-related]'); if (b) addItem(b.dataset.related);
  });
  [el.detailModal, el.helpModal, el.exportModal].forEach(m => m.addEventListener('click', e => { if (e.target === m) m.hidden = true; }));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeDetail(); el.helpModal.hidden = true; closeExport(); }
  });

  async function copyBillText() {
    const text = buildBillText();
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(text);
      else {
        const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
      }
      toast('清单已复制到剪贴板');
    } catch (_) { toast('复制失败，请尝试导出图片'); }
  }
  $('#copyBtn').addEventListener('click', copyBillText);
  $('#exportCopyBtn').addEventListener('click', copyBillText);
  ['#exportClose', '#exportClose2'].forEach(s => $(s).addEventListener('click', closeExport));

  if (navigator.share) {
    el.exportShareBtn.hidden = false;
    el.exportShareBtn.addEventListener('click', async () => {
      try {
        await navigator.share({ title: '心血管系统医疗费用清单', text: buildBillText() });
      } catch (_) { /* 用户取消分享 */ }
    });
  }

  $('#printBtn').addEventListener('click', () => {
    if (isMobile) openExport();
    else window.print();
  });

  /* ---------- 启动 ---------- */
  initFilters();
  load();
  if (isMobile) {
    el.printBtnLabel.textContent = '导出清单';
    $('#printBtn').setAttribute('title', '生成清单图片，可长按保存');
  }
  el.childToggle.checked = state.child;
  el.layout.dataset.mobileView = 'catalog';
  renderCatalog();
  renderBill();
})();
