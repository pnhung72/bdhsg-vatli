const $ = s => document.querySelector(s);
const laThay = (() => { try { return !!localStorage.bdhsg_token; } catch { return false; } })();
function chen(e, text, goc = '', tam = {}) {
  String(text).split(/(\[hinh:\s*img\/[\w.-]+\s*\])/).forEach(p => {
    const m = p.match(/^\[hinh:\s*(img\/[\w.-]+)\s*\]$/);
    if (!m) return e.append(p);
    const i = document.createElement('img');
    i.src = tam[m[1]] || goc + m[1]; i.alt = 'Hình minh họa'; i.loading = 'lazy';
    i.style.cssText = 'display:block;max-width:100%;margin:8px auto;background:#fff';
    e.append(i);
  });
}
function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text) chen(e, text);
  if (cls) e.className = cls;
  return e;
}
const toan = node => renderMathInElement(node, { delimiters: [
  { left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }] });
const tai = async url => {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(url);
  return r.json();
};
const khongDau = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();

// Xóa bài ngay trên trang chủ (chỉ máy đã lưu token mới có nút)
async function xoaTrenGitHub(id) {
  const goi = async (path, method = 'GET', body) => {
    const r = await fetch('https://api.github.com/repos/pnhung72/bdhsg-vatli/contents/' + path, {
      method, cache: 'no-store', body: body && JSON.stringify(body),
      headers: { Authorization: 'Bearer ' + localStorage.bdhsg_token, Accept: 'application/vnd.github+json' }
    });
    if (r.status === 404 && method === 'GET') return null;
    if (r.status === 401) throw new Error('Token sai hoặc hết hạn.');
    if (r.status === 403 || r.status === 404) throw new Error('Token thiếu quyền ghi vào repo.');
    if (!r.ok) throw new Error('GitHub báo lỗi ' + r.status + '. Hãy thử lại.');
    return r.json();
  };
  const f = await goi('data/lessons.json');
  if (!f) throw new Error('Không đọc được danh sách bài.');
  const cu = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(f.content.replace(/\n/g, '')), c => c.charCodeAt(0))));
  const moi = cu.filter(x => x.id !== id);
  if (moi.length < cu.length) {
    let chuoi = '';
    new TextEncoder().encode(JSON.stringify(moi, null, 2)).forEach(b => chuoi += String.fromCharCode(b));
    await goi('data/lessons.json', 'PUT', { message: 'Xoa bai ' + id, content: btoa(chuoi), sha: f.sha });
  }
  const bai = await goi(`data/lessons/${id}.json`);
  if (bai) await goi(`data/lessons/${id}.json`, 'DELETE', { message: 'Xoa bai ' + id, sha: bai.sha });
}

async function trangChu() {
  const ds = (await tai('data/lessons.json')).filter(b => laThay || !b.nhap);
  let lop = '';
  const ve = () => {
    const q = khongDau($('#tim').value);
    const loc = ds.filter(b => (!lop || String(b.lop) === lop) && khongDau(b.tieu_de + ' ' + b.chuyen_de).includes(q));
    $('#ds').replaceChildren(...loc.map(b => {
      const li = el('li'), a = el('a', b.tieu_de + (b.nhap ? ' (nháp)' : ''));
      a.href = 'bai.html?id=' + encodeURIComponent(b.id);
      li.append(a, el('span', `Lớp ${b.lop}, ${b.chuyen_de}, mức ${b.muc_do}`));
      if (laThay) {
        const x = el('button', 'Xóa');
        x.type = 'button';
        x.style.cssText = 'float:right;color:#c62828';
        x.onclick = async () => {
          if (!confirm('Xóa hẳn bài này?\n' + b.tieu_de)) return;
          x.disabled = true; x.textContent = 'Đang xóa…';
          try {
            await xoaTrenGitHub(b.id);
            ds.splice(ds.indexOf(b), 1);
            ve();
          } catch (e) {
            x.disabled = false; x.textContent = 'Xóa';
            alert(e.message);
          }
        };
        li.prepend(x);
      }
      return li;
    }));
    if (!loc.length) $('#ds').append(el('li', 'Chưa có bài phù hợp. Thử lớp khác hoặc từ khóa ngắn hơn.'));
  };
  $('#tim').oninput = ve;
  document.querySelectorAll('#lop button').forEach(n => n.onclick = () => {
    lop = n.dataset.lop;
    document.querySelectorAll('#lop button').forEach(m => m.setAttribute('aria-pressed', m === n));
    ve();
  });
  ve();
}

async function trangBai() {
  const id = new URLSearchParams(location.search).get('id') || '';
  if (!/^[\w-]+$/.test(id)) throw new Error('id');
  const [tatCa, b] = await Promise.all([tai('data/lessons.json'), tai(`data/lessons/${id}.json`)]);
  const ds = tatCa.filter(x => laThay || !x.nhap || x.id === id);
  const i = ds.findIndex(x => x.id === id), m = ds[i], main = $('#bai');
  main.replaceChildren(el('h1', m.tieu_de));
  document.title = m.tieu_de;
  if (/^[\w-]{11}$/.test(m.youtube_id)) {
    const f = el('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + m.youtube_id;
    f.allowFullscreen = true; f.title = m.tieu_de;
    main.append(f);
  } else main.append(el('p', 'Video của bài này sẽ được bổ sung.'));
  const muc = (ten, ...nd) => {
    nd = nd.filter(n => n.textContent.trim() || n.querySelector('img'));
    if (nd.length) main.append(el('h2', ten), ...nd);
  };
  const list = (a, cls, tag = 'ul') => { const u = el(tag, '', cls); u.append(...a.map(t => el('li', t))); return u; };
  const an = (nhan, nd) => { const d = el('details'); d.append(el('summary', nhan), nd); return d; };
  muc('Câu hỏi mở đầu', el('p', b.mo_dau), el('p', b.muc_tieu && 'Mục tiêu: ' + b.muc_tieu));
  muc('Kiến thức cốt lõi', list(b.kien_thuc));
  muc('Lỗi sai thường gặp', list(b.loi_sai, 'sai'));
  b.bai.forEach(x => muc(x.ten, el('p', x.de), an('Xem lời giải', list(x.giai, '', 'ol'))));
  muc('Tổng kết', list(b.tong_ket));
  muc('Tự luyện', ...b.tu_luyen.flatMap(x => [el('p', x.de), an('Xem đáp án', el('p', x.dap_an))]));
  const nav = el('p');
  [[ds[i - 1], 'Bài trước'], [ds[i + 1], 'Bài sau']].forEach(([x, t]) => {
    if (!x) return;
    const a = el('a', t); a.href = 'bai.html?id=' + x.id; nav.append(a, ' ');
  });
  main.append(nav);
  toan(main);
}

($('#bai') ? trangBai() : trangChu()).catch(() => {
  ($('#bai') || $('#ds')).replaceChildren(el('p', 'Không tải được dữ liệu. Kiểm tra đường dẫn bài hoặc thử tải lại trang.'));
});

// Tab "Soạn bài": chỉ hiện trên trình duyệt đã lưu token ở trang soạn
(() => {
  let token = '';
  try { token = localStorage.bdhsg_token; } catch {}
  const dau = document.querySelector('header');
  if (!token || !dau) return;
  const a = document.createElement('a');
  a.href = 'admin/';
  a.textContent = 'Soạn bài';
  a.style.cssText = 'margin-left:auto;margin-right:16px;padding:4px 14px;border:1px solid currentColor;border-radius:99px;text-decoration:none';
  dau.insertBefore(a, dau.lastElementChild);
})();

// Hàng tab đề thi, mức độ tăng dần
(() => {
  const dau = document.querySelector('header');
  if (!dau) return;
  const nav = document.createElement('nav');
  nav.style.cssText = 'display:flex;gap:8px;overflow-x:auto;padding:8px 16px;white-space:nowrap';
  [['./', 'Bài giảng'], ['dethi.html#hsgqg', 'HSG Quốc gia'], ['dethi.html#tst', 'Chọn đội tuyển'],
   ['dethi.html#apho', 'APhO'], ['dethi.html#eupho', 'EuPhO'], ['dethi.html#ipho', 'IPhO'], ['dethi.html#khac', 'Kì thi khác']]
    .forEach(([href, ten]) => {
      const a = document.createElement('a');
      a.href = href; a.textContent = ten;
      a.style.cssText = 'padding:4px 12px;border:1px solid currentColor;border-radius:99px;text-decoration:none';
      nav.append(a);
    });
  dau.after(nav);
})();

// Nút "Giải đáp" (bình luận YouTube): chỉ trên trang chủ, máy đã lưu token
if (laThay && !$('#bai') && document.querySelector('header')) import('./giaidap.js').then(m => m.khoiTao()).catch(() => {});
