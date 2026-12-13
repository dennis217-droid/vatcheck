// Same-origin proxy for the EU VIES check: VIES sends no CORS header, so browsers cannot call it directly.
// VIES uses EL, not GR, for Greece.
const MEMBER_STATES = [
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI',
  'FR', 'DE', 'EL', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU',
  'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
];

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const ms = String(req.query.ms || '').toUpperCase();
  const vat = String(req.query.vat || '').toUpperCase();
  if (req.method !== 'GET' || !MEMBER_STATES.includes(ms) || !/^[A-Z0-9]{2,12}$/.test(vat)) {
    return res.status(400).json({ error: 'bad_request' });
  }
  try {
    const upstream = await fetch(
      `https://ec.europa.eu/taxation_customs/vies/rest-api/ms/${ms}/vat/${vat}`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!upstream.ok) throw new Error('HTTP ' + upstream.status);
    const data = await upstream.json();
    // Anything other than VALID/INVALID (e.g. MS_UNAVAILABLE) means no answer, not "not registered".
    if (data.userError !== 'VALID' && data.userError !== 'INVALID') {
      return res.status(503).json({ error: 'unavailable' });
    }
    const clean = (v) => (v && v !== '---' ? v : '');
    return res.status(200).json({
      isValid: data.isValid === true,
      name: clean(data.name),
      address: clean(data.address),
      requestDate: data.requestDate || '',
    });
  } catch (e) {
    return res.status(503).json({ error: 'unavailable' });
  }
};
