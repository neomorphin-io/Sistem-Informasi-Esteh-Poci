function formatDateCode(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

async function generateTransactionNumber(tx) {
  const todayCode = formatDateCode();
  const prefix = `TRX-${todayCode}-`;
  const lastTx = await tx.transaction.findFirst({
    where: { transactionNumber: { startsWith: prefix } },
    orderBy: { transactionNumber: 'desc' },
    select: { transactionNumber: true },
  });

  let nextSeq = 1;
  if (lastTx && lastTx.transactionNumber) {
    const parts = lastTx.transactionNumber.split('-');
    const lastNum = parseInt(parts[2], 10);
    if (!Number.isNaN(lastNum)) {
      nextSeq = lastNum + 1;
    }
  }
  return `${prefix}${String(nextSeq).padStart(4, '0')}`;
}

async function generatePurchaseNumber(tx) {
  const todayCode = formatDateCode();
  const prefix = `PO-${todayCode}-`;
  const lastPo = await tx.purchase.findFirst({
    where: { purchaseNumber: { startsWith: prefix } },
    orderBy: { purchaseNumber: 'desc' },
    select: { purchaseNumber: true },
  });

  let nextSeq = 1;
  if (lastPo && lastPo.purchaseNumber) {
    const parts = lastPo.purchaseNumber.split('-');
    const lastNum = parseInt(parts[2], 10);
    if (!Number.isNaN(lastNum)) {
      nextSeq = lastNum + 1;
    }
  }
  return `${prefix}${String(nextSeq).padStart(4, '0')}`;
}

module.exports = {
  generateTransactionNumber,
  generatePurchaseNumber,
};
