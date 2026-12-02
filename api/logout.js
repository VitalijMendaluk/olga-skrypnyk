const { clearCookie } = require('./_lib.js');
module.exports = async (req, res) => {
  res.setHeader('Set-Cookie', clearCookie());
  res.status(200).json({ ok: true });
};
