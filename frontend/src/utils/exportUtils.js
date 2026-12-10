import { formatRupiah, formatDate, formatNumber } from './formatters';

export async function exportReportToExcel(reportData, activeTab, dateFilter) {
  // Library berat dimuat hanya saat tombol Export diklik
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const summaryRows = [
    ['LAPORAN OPERASIONAL POCIPOS'],
    ['Usaha', reportData.businessName || 'Es Teh Poci'],
    ['Outlet', reportData.outletName || 'Outlet Utama'],
    ['Periode', `${dateFilter.startDate} s/d ${dateFilter.endDate}`],
    [],
    ['RINGKASAN EKSEKUTIF'],
    ['Total Transaksi Berhasil', reportData.summary?.totalTransactions || 0],
    ['Total Produk Terjual (Cup/Item)', reportData.summary?.totalItemsSold || 0],
    ['Total Pendapatan (Rp)', reportData.summary?.totalRevenue || 0],
    ['Estimasi HPP (Rp)', reportData.summary?.estimatedCogs || 0],
    ['Estimasi Laba Kotor (Rp)', reportData.summary?.estimatedGrossProfit || 0],
    ['Margin Laba Kotor (%)', `${reportData.summary?.profitMargin || 0}%`],
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan');

  // Sheet Penjualan Harian
  const salesRows = (reportData.salesReport?.dailyBreakdown || []).map((row) => ({
    Tanggal: row.date,
    'Jumlah Transaksi': row.transactionCount,
    'Item Terjual': row.itemsSold,
    'Pendapatan (Rp)': row.revenue,
    'Estimasi HPP (Rp)': row.cogs,
    'Estimasi Laba Kotor (Rp)': row.grossProfit,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(salesRows.length ? salesRows : [{ Info: 'Belum ada transaksi pada periode ini' }]),
    'Penjualan Harian'
  );

  // Sheet Produk
  const productRows = (reportData.productReport || []).map((p, idx) => ({
    Rank: idx + 1,
    'Nama Produk': p.productName,
    Kategori: p.categoryName,
    'Jumlah Terjual': p.quantitySold,
    'Pendapatan (Rp)': p.revenue,
    'Estimasi HPP (Rp)': p.estimatedCost,
    'Estimasi Laba (Rp)': p.estimatedProfit,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(productRows.length ? productRows : [{ Info: 'Belum ada data produk terjual' }]),
    'Produk Terlaris'
  );

  // Sheet Persediaan
  const invRows = (reportData.inventoryReport?.allStock || []).map((i) => ({
    Kode: i.code,
    'Bahan Baku': i.name,
    'Stok Saat Ini': i.currentStock,
    Satuan: i.unit,
    'Batas Minimum': i.minimumStock,
    Status: i.status,
    'Nilai Persediaan (Rp)': i.stockValue,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(invRows.length ? invRows : [{ Info: 'Belum ada bahan baku' }]),
    'Persediaan'
  );

  XLSX.writeFile(
    wb,
    `Laporan_PociPOS_${activeTab}_${dateFilter.startDate}_${dateFilter.endDate}.xlsx`
  );
}

export async function exportReportToPDF(reportData, activeTab, dateFilter) {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const doc = new jsPDF();

  // Branded Header
  doc.setFillColor(105, 61, 42); // #693D2A
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text(`${reportData.businessName || 'Es Teh Poci'} — Laporan PociPOS`, 14, 14);
  doc.setFontSize(10);
  doc.text(
    `Outlet: ${reportData.outletName || '-'}  |  Periode: ${dateFilter.startDate} s/d ${dateFilter.endDate}`,
    14,
    23
  );

  doc.setTextColor(40, 30, 25);
  doc.setFontSize(11);
  doc.text('Ringkasan Operasional', 14, 42);

  autoTable(doc, {
    startY: 46,
    head: [['Total Transaksi', 'Produk Terjual', 'Total Pendapatan', 'Estimasi HPP', 'Estimasi Laba Kotor']],
    body: [
      [
        `${reportData.summary?.totalTransactions || 0} trx`,
        `${reportData.summary?.totalItemsSold || 0} item`,
        formatRupiah(reportData.summary?.totalRevenue || 0),
        formatRupiah(reportData.summary?.estimatedCogs || 0),
        `${formatRupiah(reportData.summary?.estimatedGrossProfit || 0)} (${reportData.summary?.profitMargin || 0}%)`,
      ],
    ],
    headStyles: { fillColor: [217, 139, 72] },
    styles: { fontSize: 9 },
  });

  const nextY = (doc.lastAutoTable?.finalY || 70) + 10;

  if (activeTab === 'products') {
    doc.text('Detail Laporan Penjualan Produk', 14, nextY);
    autoTable(doc, {
      startY: nextY + 4,
      head: [['#', 'Produk', 'Kategori', 'Terjual', 'Pendapatan', 'Estimasi Laba']],
      body: (reportData.productReport || []).map((p, idx) => [
        idx + 1,
        p.productName,
        p.categoryName,
        p.quantitySold,
        formatRupiah(p.revenue),
        formatRupiah(p.estimatedProfit),
      ]),
      headStyles: { fillColor: [105, 61, 42] },
      styles: { fontSize: 8.5 },
    });
  } else if (activeTab === 'inventory') {
    doc.text('Detail Laporan Persediaan Bahan Baku', 14, nextY);
    autoTable(doc, {
      startY: nextY + 4,
      head: [['Kode', 'Bahan Baku', 'Stok Saat Ini', 'Batas Min', 'Status', 'Nilai Stok']],
      body: (reportData.inventoryReport?.allStock || []).map((i) => [
        i.code,
        i.name,
        `${formatNumber(i.currentStock)} ${i.unit}`,
        `${formatNumber(i.minimumStock)} ${i.unit}`,
        i.status,
        formatRupiah(i.stockValue),
      ]),
      headStyles: { fillColor: [105, 61, 42] },
      styles: { fontSize: 8.5 },
    });
  } else {
    doc.text('Detail Penjualan & Laba Kotor Harian', 14, nextY);
    autoTable(doc, {
      startY: nextY + 4,
      head: [['Tanggal', 'Jml Transaksi', 'Item Terjual', 'Pendapatan', 'Estimasi HPP', 'Laba Kotor']],
      body: (reportData.salesReport?.dailyBreakdown || []).map((d) => [
        formatDate(d.date),
        d.transactionCount,
        d.itemsSold,
        formatRupiah(d.revenue),
        formatRupiah(d.cogs),
        formatRupiah(d.grossProfit),
      ]),
      headStyles: { fillColor: [105, 61, 42] },
      styles: { fontSize: 8.5 },
    });
  }

  doc.save(`Laporan_PociPOS_${activeTab}_${dateFilter.startDate}_${dateFilter.endDate}.pdf`);
}
