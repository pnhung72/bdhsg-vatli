// Nhắc nạp đề theo đợt và quét link PDF. Chỉ chạy trên máy đã lưu token của thầy.
const DOT = [{ thang: 1, loai: 'hsgqg' }, { thang: 5, loai: 'apho' }, { thang: 6, loai: 'eupho' }, { thang: 7, loai: 'ipho' }];
const el = (t, text) => { const e = document.createElement(t); if (text) e.textContent = text; return e; };
const doc = k => { try { return localStorage[k] || ''; } catch { return ''; } };

export function khoiTao({ LOAI, layDs, layLoai, suaDanhSach, ve }) {
  const main = document.querySelector('main');
  const hop = el('section'), trang = el('input'), nam = el('input'), quet = el('button', 'Quét link');
  const cai = el('button', 'Cài đặt quét'), bao = el('p'), ds = el('div'), capNhat = el('button', 'Cập nhật');
  trang.type = 'url'; trang.placeholder = 'Dán link trang công bố đề, hoặc link file PDF';
  nam.type = 'number'; nam.min = 1960; nam.max = 2100; nam.value = new Date().getFullYear(); nam.style.width = '8em';
  bao.setAttribute('role', 'status'); capNhat.hidden = true;
  const nhanNam = el('label', 'Năm của đề '); nhanNam.append(nam);
  hop.append(el('h2', 'Quét link đề (nạp vào kì thi đang mở)'), trang, nhanNam, el('br'), quet, cai, bao, ds, capNhat);
  main.insertBefore(hop, document.getElementById('them'));
  const noi = t => bao.textContent = t;

  // Dải nhắc: trong tháng của đợt và tháng kế tiếp, khi chưa có đề năm đó
  const nay = new Date(), thang = nay.getMonth() + 1;
  DOT.filter(d => (thang === d.thang || thang === d.thang + 1) && !layDs().some(x => x.loai === d.loai && x.nam === nay.getFullYear()))
    .forEach(d => {
      const p = el('p'), b = el('button', 'Nạp đề ' + LOAI[d.loai] + ' ' + nay.getFullYear());
      p.style.cssText = 'padding:12px;border:2px solid var(--do);border-radius:8px';
      b.onclick = () => { location.hash = d.loai; nam.value = nay.getFullYear(); hop.scrollIntoView({ behavior: 'smooth' }); trang.focus(); };
      p.append('Đã đến đợt nạp đề ' + LOAI[d.loai] + '. ', b);
      main.prepend(p);
    });

  cai.onclick = () => {
    const u = prompt('Dán địa chỉ web app Apps Script (kết thúc bằng /exec):', doc('bdhsg_quet_url'));
    if (u === null) return;
    const k = prompt('Dán khóa quét (xem trong nhật kí khi chạy hsgCaiDat):');
    if (k === null) return;
    try { localStorage.bdhsg_quet_url = u.trim(); if (k.trim()) localStorage.bdhsg_quet_khoa = k.trim(); noi('Đã lưu cài đặt.'); }
    catch { noi('Trình duyệt không cho lưu.'); }
  };

  const hienDong = links => {
    ds.replaceChildren(...links.map(l => {
      const dong = el('p'), tich = el('input'), a = el('a', l.ten || decodeURIComponent(l.url.split('/').pop())), kieu = el('select'), nhan = el('input');
      const ten = decodeURIComponent(l.url.split('/').pop()) + ' ' + l.ten;
      const daCo = layDs().some(x => x.url === l.url);
      tich.type = 'checkbox'; tich.style.width = 'auto'; tich.disabled = daCo;
      a.href = l.url; a.target = '_blank'; a.rel = 'noopener'; a.style.margin = '0 8px';
      kieu.append(el('option', 'Đề thi'), el('option', 'Lời giải'));
      if (/solution|answer|marking|loi.?giai|dap.?an|đáp án|lời giải|huong.?dan|_S\d/i.test(ten)) kieu.value = 'Lời giải';
      const so = ten.match(/(?:[_-][QST]|problem|question|bai|bài)[ _-]?(\d{1,2})(?!\d)/i);
      nhan.value = so ? 'Bài ' + Number(so[1]) : ''; nhan.placeholder = 'Bài 1'; nhan.style.cssText = 'width:7em;padding:4px;margin-left:8px';
      dong.append(tich, a, el('br'), kieu, nhan);
      if (daCo) dong.append(' (đã có trên trang)');
      dong.dataset.url = l.url;
      return dong;
    }));
    capNhat.hidden = !links.length;
  };

  quet.onclick = async () => {
    const u = trang.value.trim();
    ds.replaceChildren(); capNhat.hidden = true;
    if (!/^https?:\/\//i.test(u)) return noi('Hãy dán một địa chỉ bắt đầu bằng http.');
    if (/\.pdf($|\?)/i.test(u)) { hienDong([{ url: u, ten: '' }]); return noi('Tích chọn, kiểm tra loại và tên rồi bấm Cập nhật.'); }
    if (!doc('bdhsg_quet_url') || !doc('bdhsg_quet_khoa')) return noi('Bấm Cài đặt quét trước (chỉ làm một lần).');
    quet.disabled = true; noi('Đang quét…');
    try {
      const r = await fetch(doc('bdhsg_quet_url') + '?' + new URLSearchParams({ action: 'hsgQuet', khoa: doc('bdhsg_quet_khoa'), url: u }));
      const d = await r.json();
      if (d.status !== 'success') throw new Error(d.message || 'Không quét được.');
      hienDong(d.links);
      noi(d.links.length ? `Thấy ${d.links.length} file PDF. Tích các file cần nạp rồi bấm Cập nhật.`
                         : 'Không thấy link PDF trên trang này. Thầy dán thẳng link file PDF.');
    } catch (e) { noi(e instanceof TypeError || e instanceof SyntaxError ? 'Không gọi được Apps Script. Kiểm tra lại Cài đặt quét.' : e.message); }
    quet.disabled = false;
  };

  capNhat.onclick = async () => {
    const loai = layLoai(), n = Number(nam.value);
    const moi = [...ds.children].filter(d => d.querySelector('input[type=checkbox]').checked).map(d => ({
      loai, nam: n, kieu: d.querySelector('select').value, nhan: d.querySelector('input:not([type=checkbox])').value.trim(), url: d.dataset.url }));
    if (!(n >= 1960 && n <= 2100)) return noi('Hãy nhập năm.');
    if (!moi.length) return noi('Chưa tích file nào.');
    const khoa = x => [x.loai, x.nam, x.kieu, x.nhan].join('|');
    if (moi.some(x => !x.nhan) || new Set(moi.map(khoa)).size < moi.length || moi.some(x => layDs().some(y => khoa(y) === khoa(x))))
      return noi('Mỗi file cần tên riêng (Bài 1, Bài 2…), đề và lời giải cùng bài thì cùng tên, không trùng đề đã có.');
    if (!confirm(`Nạp ${moi.length} file vào ${LOAI[loai]} năm ${n}?`)) return;
    capNhat.disabled = true; noi('Đang cập nhật…');
    try {
      await suaDanhSach(a => [...a, ...moi.filter(x => !a.some(y => y.url === x.url))], `Them de ${loai} ${n}`);
      ve(); ds.replaceChildren(); capNhat.hidden = true; trang.value = '';
      noi('Đã cập nhật. Đợi 1–3 phút rồi bấm Quét thư mục ở Lịch báo giảng để đưa vào hàng đợi video.');
    } catch (e) { noi(e.message); }
    capNhat.disabled = false;
  };
}
