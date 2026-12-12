// 플레이 기록 → 비공개 저장소의 월별 이슈에 댓글로 남김 (기본: hye-jade/tilevale)
// 닉네임이 공개되지 않도록, 대상 저장소가 비공개일 때만 기록함
const GH = 'https://api.github.com/repos/';
let privCache = null;
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const token = process.env.GITHUB_TOKEN, repo = process.env.LOG_REPO || process.env.REPORT_REPO || 'hye-jade/tilevale';
  if (!token) return res.status(204).end();
  const head = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'User-Agent': 'tilevale' };
  if (privCache === null || Date.now() - privCache.t > 600e3) {
    try { const r = await fetch(GH + repo, { headers: head }); const j = r.ok ? await r.json() : {}; privCache = { v: j.private === true, t: Date.now() }; }
    catch (e) { privCache = { v: false, t: Date.now() }; }
  }
  if (!privCache.v) return res.status(204).end();
  const b = req.body || {};
  const clip = (v, n) => String(v == null ? '' : v).replace(/[\r\n|`<>]/g, ' ').slice(0, n);
  const ev = b.ev === 'end' ? 'end' : 'start';
  const players = (Array.isArray(b.players) ? b.players : []).slice(0, 6)
    .map(p => `${p.b ? '🤖' : p.h ? '👑' : '🙂'}${clip(p.n, 12)}${ev === 'end' ? ' ' + (+p.s || 0) : ''}`).join(', ');
  const h = req.headers;
  let place = clip(h['x-vercel-ip-country'], 4);
  try { const c = decodeURIComponent(h['x-vercel-ip-city'] || ''); if (c) place = clip(c, 30) + ', ' + place; } catch (e) {}
  const kst = new Date(Date.now() + 9 * 3600e3);
  const when = kst.toISOString().slice(5, 16).replace('T', ' ');
  const line = ev === 'start'
    ? `▶️ \`${clip(b.gid, 8)}\` ${when} KST · 방 ${clip(b.room, 6)} · ${b.river ? '강' : '-'}/${b.inns ? '여관' : '-'}/${clip(b.lang, 2)} · ${place || '?'}\n${players}`
    : `🏁 \`${clip(b.gid, 8)}\` ${when} KST · ${+b.min || 0}분 · 결과: ${players}`;
  const title = '플레이 기록 ' + kst.toISOString().slice(0, 7);
  try {
    let r = await fetch(GH + repo + '/issues?labels=play-log&state=all&per_page=20', { headers: head });
    const list = r.ok ? await r.json() : [];
    let issue = list.find(i => i.title === title);
    if (!issue) {
      r = await fetch(GH + repo + '/issues', { method: 'POST', headers: head, body: JSON.stringify({ title, body: '이음마을 게임 시작/종료 기록 (자동)', labels: ['play-log'] }) });
      if (!r.ok) return res.status(502).end();
      issue = await r.json();
    }
    r = await fetch(GH + repo + '/issues/' + issue.number + '/comments', { method: 'POST', headers: head, body: JSON.stringify({ body: line }) });
    return res.status(r.ok ? 200 : 502).end();
  } catch (e) { return res.status(502).end(); }
}
