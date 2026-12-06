// Helpers for the Pix "copia e cola" payload (BR Code / EMV).
// The application does not build the payload: each invoice carries the code
// issued by the bank, so all we do here is normalize and validate it.

const EMV_ID_CRC = '6304';

// Only line breaks/tabs are dropped: spaces inside merchant fields are part of
// the payload and must be preserved, otherwise the CRC no longer matches.
export function normalizePixPayload(code) {
  return String(code || '').replace(/[\r\n\t]+/g, '').trim();
}

// CRC16/CCITT-FALSE, the checksum required by the BR Code spec.
export function crc16(payload) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * @returns {{ ok: boolean, reason?: string, payload: string }}
 */
export function validatePixPayload(code) {
  const payload = normalizePixPayload(code);
  if (!payload) {
    return { ok: false, reason: 'Nenhum código Pix cadastrado nesta fatura.', payload };
  }
  if (!payload.startsWith('000201')) {
    return {
      ok: false,
      reason: 'O código Pix não parece um BR Code (deve começar com 000201).',
      payload,
    };
  }
  const crcIndex = payload.length - 8;
  if (payload.length < 8 || payload.slice(crcIndex, crcIndex + 4) !== EMV_ID_CRC) {
    return { ok: false, reason: 'O código Pix está incompleto (CRC ausente).', payload };
  }
  const expected = crc16(payload.slice(0, crcIndex + EMV_ID_CRC.length));
  const informed = payload.slice(-4).toUpperCase();
  if (expected !== informed) {
    return { ok: false, reason: 'O código Pix está corrompido (CRC inválido).', payload };
  }
  return { ok: true, payload };
}

export function buildQrCodeDataUrl(code, cellSize = 6) {
  const text = normalizePixPayload(code);
  if (!text || typeof window.qrcode !== 'function') return null;
  try {
    // Type 0 = automatic sizing; 'M' is the usual error correction for Pix.
    const qr = window.qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    return qr.createDataURL(cellSize, 2);
  } catch (error) {
    console.error('Falha ao gerar o QR Code Pix:', error);
    return null;
  }
}
