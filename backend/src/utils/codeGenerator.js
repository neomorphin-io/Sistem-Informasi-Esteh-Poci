function formatDateCode(date = new Date()) {
  // Pakai zona waktu outlet (WIB) agar pergantian tanggal di server UTC akurat
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' })
    .format(date)
    .replace(/-/g, '');
}

async function generateSequenceCode(tx, delegate, field, codePrefix) {
  const prefix = `${codePrefix}-${formatDateCode()}-`;
  const lastRecord = await tx[delegate].findFirst({
    where: { [field]: { startsWith: prefix } },
    orderBy: { [field]: 'desc' },
    select: { [field]: true },
  });

  let nextSeq = 1;
  const lastCode = lastRecord?.[field];
  if (lastCode) {
    const lastNum = parseInt(lastCode.split('-')[2], 10);
    if (!Number.isNaN(lastNum)) {
      nextSeq = lastNum + 1;
    }
  }
  return `${prefix}${String(nextSeq).padStart(4, '0')}`;
}

const generateTransactionNumber = (tx) =>
  generateSequenceCode(tx, 'transaction', 'transactionNumber', 'TRX');

const generatePurchaseNumber = (tx) =>
  generateSequenceCode(tx, 'purchase', 'purchaseNumber', 'PO');

module.exports = {
  generateTransactionNumber,
  generatePurchaseNumber,
};
