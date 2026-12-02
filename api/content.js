const { isAuthed, readContent, writeContent, readJsonBody } = require('./_lib.js');

module.exports = async (req, res) => {
  if (req.method === 'GET') {
    try {
      const c = await readContent();
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json(c);
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: 'read failed' });
    }
  }
  if (req.method === 'POST') {
    if (!isAuthed(req)) return res.status(401).json({ error: 'unauthorized' });
    const body = readJsonBody(req);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json({ error: 'bad data' });
    }
    try {
      await writeContent(body);
      return res.status(200).json({ ok: true });
    } catch (e) {
      console.error('write failed', e);
      return res.status(500).json({ error: 'save failed' });
    }
  }
  res.setHeader('Allow', 'GET, POST');
  return res.status(405).json({ error: 'method not allowed' });
};
