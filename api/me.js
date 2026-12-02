const { isAuthed } = require('./_lib.js');
module.exports = async (req, res) => {
  res.status(200).json({ auth: isAuthed(req) });
};
