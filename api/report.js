// 버그 제보 → GitHub 이슈 (라벨: bug-report)
// Vercel 환경 변수 GITHUB_TOKEN 필요 (이 저장소 Issues: Read and write 권한만 있는 fine-grained 토큰)
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const token = process.env.GITHUB_TOKEN;
  if (!token) return res.status(503).json({ error: 'no token' });
  let { title, body } = req.body || {};
  title = String(title || '').slice(0, 80).trim();
  body = String(body || '').slice(0, 6000);
  if (!title) return res.status(400).json({ error: 'empty' });
  const r = await fetch('https://api.github.com/repos/' + (process.env.REPORT_REPO || 'hye-jade/tilevale') + '/issues', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'User-Agent': 'tilevale' },
    body: JSON.stringify({ title, body, labels: ['bug-report'] }),
  });
  return res.status(r.ok ? 200 : 502).json({ ok: r.ok });
}
