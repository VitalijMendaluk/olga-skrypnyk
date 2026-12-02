const { checkLogin, sessionCookie, readJsonBody } = require('./_lib.js');

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'method' }); }
  const b = readJsonBody(req) || {};
  if (checkLogin(b.username, b.password)) {
    res.setHeader('Set-Cookie', sessionCookie());
    return res.status(200).json({ ok: true });
  }
  return res.status(401).json({ error: 'Невірний логін або пароль' });
};
