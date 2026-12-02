const crypto = require('crypto');
const { isAuthed, saveImage, readJsonBody } = require('./_lib.js');

const EXT = { 'image/jpeg': '.jpg', 'image/jpg': '.jpg', 'image/png': '.png',
  'image/webp': '.webp', 'image/gif': '.gif', 'image/avif': '.avif' };

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'method' }); }
  if (!isAuthed(req)) return res.status(401).json({ error: 'unauthorized' });

  const b = readJsonBody(req) || {};
  const m = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(b.dataUrl || '');
  if (!m) return res.status(400).json({ error: 'Невірний формат зображення' });

  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 8 * 1024 * 1024) return res.status(413).json({ error: 'Файл завеликий (макс. 8 МБ)' });

  const ext = EXT[m[1]] || '.img';
  const name = Date.now() + '-' + crypto.randomBytes(4).toString('hex') + ext;
  try {
    const url = await saveImage(name, buf, m[1]);
    return res.status(200).json({ url });
  } catch (e) {
    console.error('upload failed', e);
    return res.status(500).json({ error: 'Помилка завантаження' });
  }
};
