// Nút "Giải đáp" kèm số bình luận chưa trả lời. Chỉ chạy trên máy đã lưu token của thầy.
const API = 'https://www.googleapis.com/youtube/v3/';
const doc = k => { try { return localStorage[k] || ''; } catch { return ''; } };
const ghi = (k, v) => { try { localStorage[k] = v; } catch {} };

async function yt(path, tham) {
  const r = await fetch(API + path + '?' + new URLSearchParams({ ...tham, key: doc('bdhsg_yt_key') }));
  const d = await r.json();
  if (!r.ok) throw new Error(d.error?.message || 'YouTube báo lỗi ' + r.status);
  return d;
}

// Cùng cách đếm với công cụ trên máy: tin cuối chưa phải của thầy và chưa bị Bỏ qua
async function dem() {
  const kenh = doc('bdhsg_yt_kenh'), boqua = new Set(JSON.parse(doc('bdhsg_boqua') || '[]'));
  const cuaThay = c => c.snippet.authorChannelId?.value === kenh;
  let so = 0, trang = '';
  for (let i = 0; i < 3; i++) {
    const d = await yt('commentThreads', { part: 'snippet,replies', allThreadsRelatedToChannelId: kenh, order: 'time', maxResults: 100, ...(trang && { pageToken: trang }) });
    for (const t of d.items || []) {
      let tin = t.replies?.comments || [];
      if (t.snippet.totalReplyCount > tin.length) tin = (await yt('comments', { part: 'snippet', parentId: t.snippet.topLevelComment.id, maxResults: 100 })).items || [];
      const cuoi = [...tin].sort((a, b) => a.snippet.publishedAt.localeCompare(b.snippet.publishedAt)).pop() || t.snippet.topLevelComment;
      if (!cuaThay(cuoi) && !boqua.has(cuoi.id)) so++;
    }
    trang = d.nextPageToken;
    if (!trang) break;
  }
  return so;
}

async function caiDat() {
  const k = prompt('Dán khóa API YouTube (chỉ lưu trên trình duyệt này):');
  if (!k?.trim()) return false;
  const ten = prompt('Dán tên người dùng kênh (dạng @tenkenh) hoặc mã kênh (UC…):', doc('bdhsg_yt_kenh'));
  if (!ten?.trim()) return false;
  ghi('bdhsg_yt_key', k.trim());
  try {
    let id = ten.trim().split('/').pop();
    if (!/^UC[\w-]{22}$/.test(id)) id = (await yt('channels', { part: 'id', forHandle: id })).items?.[0]?.id;
    if (!id) throw new Error('Không tìm thấy kênh này.');
    ghi('bdhsg_yt_kenh', id);
    return true;
  } catch (e) { alert(e.message); return false; }
}

export function khoiTao() {
  const dau = document.querySelector('header');
  // Trang của công cụ trả về danh sách đã Bỏ qua
  const m = location.hash.match(/^#bq=([\w.,-]*)$/);
  if (m) { ghi('bdhsg_boqua', JSON.stringify(m[1].split(',').filter(Boolean))); history.replaceState(null, '', location.pathname); }

  const nut = document.createElement('button'), so = document.createElement('span');
  nut.type = 'button'; nut.textContent = 'Giải đáp';
  nut.style.cssText = 'position:relative;margin:0 16px 0 0;padding:4px 14px;border-radius:99px';
  so.style.cssText = 'position:absolute;top:-9px;right:-9px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:#d50000;color:#fff;font:700 12px/20px system-ui;text-align:center';
  so.hidden = true;
  nut.append(so);
  dau.insertBefore(nut, dau.lastElementChild);

  let loi = '', lan = 0;
  const capNhat = async () => {
    if (!doc('bdhsg_yt_key') || !doc('bdhsg_yt_kenh')) { nut.title = 'Bấm để cài đặt (một lần)'; return; }
    lan = Date.now();
    try {
      const n = await dem();
      loi = ''; so.textContent = n > 99 ? '99+' : n; so.hidden = !n;
      nut.title = n ? n + ' bình luận chưa trả lời' : 'Không có bình luận chờ trả lời';
    } catch (e) { loi = e.message; so.textContent = '!'; so.hidden = false; nut.title = loi; }
  };
  nut.onclick = async () => {
    if (!doc('bdhsg_yt_key') || !doc('bdhsg_yt_kenh')) { if (await caiDat()) capNhat(); return; }
    if (loi && confirm('Không đếm được: ' + loi + '\nOK để nhập lại cài đặt, Hủy để mở công cụ trả lời.')) { if (await caiDat()) capNhat(); return; }
    location.href = 'bdhsgbl:mo';
  };
  capNhat();
  setInterval(() => { if (!document.hidden) capNhat(); }, 10 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - lan > 60 * 1000) capNhat(); });
}
