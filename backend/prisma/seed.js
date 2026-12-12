const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('🍵 Memulai proses seeding database PociPOS...');

  // 1. Roles
  const rolesData = [
    {
      name: 'OWNER',
      displayName: 'Owner',
      description: 'Pemilik usaha dengan hak akses penuh terhadap seluruh modul dan pengaturan sistem.',
    },
    {
      name: 'ADMIN',
      displayName: 'Admin',
      description: 'Pengelola operasional harian, produk, persediaan, pembelian, pelanggan, dan laporan.',
    },
    {
      name: 'KASIR',
      displayName: 'Kasir',
      description: 'Petugas penjualan POS kasir, pembayaran, cetak struk, dan riwayat transaksi.',
    },
    {
      name: 'PENGELOLA_STOK',
      displayName: 'Pengelola Stok',
      description: 'Penanggung jawab stok bahan baku, stok masuk/keluar, pemasok, dan pembelian.',
    },
  ];

  const roleMap = {};
  for (const r of rolesData) {
    const saved = await prisma.role.upsert({
      where: { name: r.name },
      update: { displayName: r.displayName, description: r.description },
      create: r,
    });
    roleMap[r.name] = saved;
  }

  // 2. Default Users (Password: password123)
  const defaultPasswordHash = await bcrypt.hash('password123', 10);
  const usersData = [
    {
      username: 'owner',
      email: 'owner@pocipos.id',
      fullName: 'Budi Santoso',
      phone: '081234560001',
      roleId: roleMap.OWNER.id,
    },
    {
      username: 'admin',
      email: 'admin@pocipos.id',
      fullName: 'Siti Rahmawati',
      phone: '081234560002',
      roleId: roleMap.ADMIN.id,
    },
    {
      username: 'kasir',
      email: 'kasir@pocipos.id',
      fullName: 'Rina Amelia',
      phone: '081234560003',
      roleId: roleMap.KASIR.id,
    },
    {
      username: 'kasir2',
      email: 'kasir2@pocipos.id',
      fullName: 'Dimas Pratama',
      phone: '081234560004',
      roleId: roleMap.KASIR.id,
    },
    {
      username: 'stok',
      email: 'stok@pocipos.id',
      fullName: 'Hendra Wijaya',
      phone: '081234560005',
      roleId: roleMap.PENGELOLA_STOK.id,
    },
  ];

  const userMap = {};
  for (const u of usersData) {
    const saved = await prisma.user.upsert({
      where: { username: u.username },
      update: {
        fullName: u.fullName,
        email: u.email,
        phone: u.phone,
        roleId: u.roleId,
      },
      create: {
        ...u,
        passwordHash: defaultPasswordHash,
        isActive: true,
        lastLoginAt: new Date(),
      },
    });
    userMap[u.username] = saved;
  }

  // 3. Business Settings & Payment Methods
  await prisma.businessSetting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      businessName: 'Es Teh Poci Nusantara',
      tagline: 'Segar, Harum Melati, Manisnya Pas di Hati',
      outletName: 'Outlet Es Teh Poci Sudirman',
      address: 'Jl. Jend. Sudirman No. 45, Kecamatan Tengah, Kota Nusantara',
      phone: '0812-8899-7766',
      email: 'outlet@estehpoci.id',
      receiptHeader: 'ES TEH POCI NUSANTARA\nOutlet Sudirman No. 45',
      receiptFooter: 'Terima kasih telah berbelanja!\nNikmati kesegaran Teh Poci asli setiap hari.',
      showLogoOnReceipt: true,
      showCustomerOnReceipt: true,
      defaultMinStockAlert: 15,
      enableLowStockBlock: true,
    },
  });

  const pmCash = await prisma.paymentMethod.upsert({
    where: { code: 'CASH' },
    update: {},
    create: {
      code: 'CASH',
      name: 'Tunai',
      description: 'Pembayaran uang tunai langsung di kasir',
      isActive: true,
    },
  });

  const pmQris = await prisma.paymentMethod.upsert({
    where: { code: 'QRIS' },
    update: {},
    create: {
      code: 'QRIS',
      name: 'QRIS',
      description: 'Pembayaran QRIS statis dengan pencatatan manual oleh kasir',
      isActive: true,
    },
  });

  // Check if sample operational data already seeded
  const existingProductCount = await prisma.product.count();
  if (existingProductCount > 0) {
    console.log('✅ Data produk & transaksi sudah tersedia, melewati duplikasi seed operasional.');
    return;
  }

  // 4. Categories
  const categoriesInput = [
    { name: 'Es Teh Original', description: 'Varian teh poci melati klasik segar', icon: 'Leaf' },
    { name: 'Milk Tea Series', description: 'Perpaduan teh poci pilihan dengan susu creamy', icon: 'Milk' },
    { name: 'Fruit Tea Series', description: 'Kesegaran teh poci dengan sari buah asli', icon: 'Citrus' },
    { name: 'Yakult & Squash', description: 'Minuman segar probiotik dan soda buah', icon: 'Sparkles' },
    { name: 'Topping & Snack', description: 'Camilan pendamping dan ekstra topping', icon: 'Cookie' },
  ];

  const categoryMap = {};
  for (const c of categoriesInput) {
    const saved = await prisma.category.create({ data: c });
    categoryMap[c.name] = saved;
  }

  // 5. Ingredients (Bahan Baku)
  const ingredientsInput = [
    { code: 'ING-001', name: 'Biang Teh Poci Melati', unit: 'ml', currentStock: 25000, minimumStock: 5000, costPerUnit: 8 },
    { code: 'ING-002', name: 'Gula Cair Murni', unit: 'ml', currentStock: 18000, minimumStock: 4000, costPerUnit: 15 },
    { code: 'ING-003', name: 'Es Batu Kristal', unit: 'gram', currentStock: 45000, minimumStock: 10000, costPerUnit: 3 },
    { code: 'ING-004', name: 'Air Mineral Filtrasi', unit: 'ml', currentStock: 60000, minimumStock: 15000, costPerUnit: 2 },
    { code: 'ING-005', name: 'Cup Poci Regular 16oz', unit: 'pcs', currentStock: 420, minimumStock: 100, costPerUnit: 650 },
    { code: 'ING-006', name: 'Cup Poci Jumbo 22oz', unit: 'pcs', currentStock: 350, minimumStock: 100, costPerUnit: 850 },
    { code: 'ING-007', name: 'Sedotan Steril Higienis', unit: 'pcs', currentStock: 780, minimumStock: 150, costPerUnit: 120 },
    { code: 'ING-008', name: 'Lid Sealer Roll Cup', unit: 'pcs', currentStock: 900, minimumStock: 200, costPerUnit: 90 },
    { code: 'ING-009', name: 'Krimer Kental Manis', unit: 'ml', currentStock: 8500, minimumStock: 2000, costPerUnit: 28 },
    { code: 'ING-010', name: 'Susu UHT Full Cream', unit: 'ml', currentStock: 12000, minimumStock: 3000, costPerUnit: 20 },
    // 3 low-stock items to highlight inventory alert & red bars
    { code: 'ING-011', name: 'Sirup Lemon Segar', unit: 'ml', currentStock: 650, minimumStock: 1200, costPerUnit: 35 },
    { code: 'ING-012', name: 'Sirup Leci Premium', unit: 'ml', currentStock: 480, minimumStock: 1000, costPerUnit: 38 },
    { code: 'ING-013', name: 'Bubuk Matcha Uji', unit: 'gram', currentStock: 210, minimumStock: 400, costPerUnit: 180 },
    { code: 'ING-014', name: 'Jelly & Cincau Hitam', unit: 'gram', currentStock: 4500, minimumStock: 1000, costPerUnit: 25 },
    { code: 'ING-015', name: 'Minuman Yakult Botol', unit: 'pcs', currentStock: 85, minimumStock: 25, costPerUnit: 2100 },
  ];

  const ingMap = {};
  for (const ing of ingredientsInput) {
    const saved = await prisma.ingredient.create({ data: ing });
    ingMap[ing.code] = saved;
  }

  // 6. Products + Variants + Recipes
  const productsCatalog = [
    {
      sku: 'POCI-001',
      name: 'Es Teh Poci Original',
      categoryId: categoryMap['Es Teh Original'].id,
      imageUrl: '/drinks/original-tea.svg',
      costPrice: 2300,
      sellingPrice: 5000,
      description: 'Es teh melati khas Poci dengan aroma sepat-wangi autentik.',
      variants: [
        { name: 'Regular (16 oz)', priceAdjustment: 0, costAdjustment: 0, recipeMultiplier: 1.0 },
        { name: 'Jumbo (22 oz)', priceAdjustment: 3000, costAdjustment: 900, recipeMultiplier: 1.35 },
      ],
      recipes: [
        { code: 'ING-001', qty: 120 },
        { code: 'ING-002', qty: 35 },
        { code: 'ING-003', qty: 150 },
        { code: 'ING-004', qty: 80 },
        { code: 'ING-005', qty: 1 },
        { code: 'ING-007', qty: 1 },
        { code: 'ING-008', qty: 1 },
      ],
    },
    {
      sku: 'POCI-002',
      name: 'Es Teh Poci Tawar Segar',
      categoryId: categoryMap['Es Teh Original'].id,
      imageUrl: '/drinks/plain-tea.svg',
      costPrice: 1800,
      sellingPrice: 4000,
      description: 'Seduhan teh poci melati murni tanpa tambahan gula.',
      variants: [
        { name: 'Regular (16 oz)', priceAdjustment: 0, costAdjustment: 0, recipeMultiplier: 1.0 },
        { name: 'Jumbo (22 oz)', priceAdjustment: 2000, costAdjustment: 700, recipeMultiplier: 1.35 },
      ],
      recipes: [
        { code: 'ING-001', qty: 140 },
        { code: 'ING-003', qty: 150 },
        { code: 'ING-004', qty: 90 },
        { code: 'ING-005', qty: 1 },
        { code: 'ING-007', qty: 1 },
        { code: 'ING-008', qty: 1 },
      ],
    },
    {
      sku: 'POCI-003',
      name: 'Es Teh Tarik Poci Creamy',
      categoryId: categoryMap['Milk Tea Series'].id,
      imageUrl: '/drinks/milk-tea.svg',
      costPrice: 4200,
      sellingPrice: 10000,
      description: 'Teh poci pekat dikocok lembut bersama susu full cream dan krimer.',
      variants: [
        { name: 'Regular (16 oz)', priceAdjustment: 0, costAdjustment: 0, recipeMultiplier: 1.0 },
        { name: 'Jumbo (22 oz)', priceAdjustment: 3000, costAdjustment: 1400, recipeMultiplier: 1.3 },
      ],
      recipes: [
        { code: 'ING-001', qty: 120 },
        { code: 'ING-009', qty: 40 },
        { code: 'ING-010', qty: 80 },
        { code: 'ING-003', qty: 150 },
        { code: 'ING-005', qty: 1 },
        { code: 'ING-007', qty: 1 },
        { code: 'ING-008', qty: 1 },
      ],
    },
    {
      sku: 'POCI-004',
      name: 'Matcha Milk Tea Poci',
      categoryId: categoryMap['Milk Tea Series'].id,
      imageUrl: '/drinks/matcha-tea.svg',
      costPrice: 5800,
      sellingPrice: 13000,
      description: 'Perpaduan bubuk Matcha Jepang lembut dengan susu segar dan teh melati.',
      variants: [
        { name: 'Regular (16 oz)', priceAdjustment: 0, costAdjustment: 0, recipeMultiplier: 1.0 },
        { name: 'Jumbo (22 oz)', priceAdjustment: 4000, costAdjustment: 1800, recipeMultiplier: 1.3 },
      ],
      recipes: [
        { code: 'ING-013', qty: 15 },
        { code: 'ING-010', qty: 120 },
        { code: 'ING-002', qty: 30 },
        { code: 'ING-003', qty: 150 },
        { code: 'ING-005', qty: 1 },
        { code: 'ING-007', qty: 1 },
        { code: 'ING-008', qty: 1 },
      ],
    },
    {
      sku: 'POCI-005',
      name: 'Es Teh Susu Cincau Hitam',
      categoryId: categoryMap['Milk Tea Series'].id,
      imageUrl: '/drinks/cincau-milk.svg',
      costPrice: 4900,
      sellingPrice: 12000,
      description: 'Milk tea poci dengan potongan cincau hitam kenyal menyegarkan.',
      variants: [
        { name: 'Regular (16 oz)', priceAdjustment: 0, costAdjustment: 0, recipeMultiplier: 1.0 },
        { name: 'Jumbo (22 oz)', priceAdjustment: 3000, costAdjustment: 1500, recipeMultiplier: 1.3 },
      ],
      recipes: [
        { code: 'ING-001', qty: 110 },
        { code: 'ING-009', qty: 35 },
        { code: 'ING-010', qty: 70 },
        { code: 'ING-014', qty: 50 },
        { code: 'ING-003', qty: 140 },
        { code: 'ING-005', qty: 1 },
        { code: 'ING-007', qty: 1 },
      ],
    },
    {
      sku: 'POCI-006',
      name: 'Es Lemon Tea Poci',
      categoryId: categoryMap['Fruit Tea Series'].id,
      imageUrl: '/drinks/lemon-tea.svg',
      costPrice: 3500,
      sellingPrice: 8000,
      description: 'Kesegaran asam manis lemon asli berpadu teh melati Poci dingin.',
      variants: [
        { name: 'Regular (16 oz)', priceAdjustment: 0, costAdjustment: 0, recipeMultiplier: 1.0 },
        { name: 'Jumbo (22 oz)', priceAdjustment: 3000, costAdjustment: 1100, recipeMultiplier: 1.3 },
      ],
      recipes: [
        { code: 'ING-001', qty: 120 },
        { code: 'ING-011', qty: 35 },
        { code: 'ING-002', qty: 25 },
        { code: 'ING-003', qty: 160 },
        { code: 'ING-005', qty: 1 },
        { code: 'ING-007', qty: 1 },
        { code: 'ING-008', qty: 1 },
      ],
    },
    {
      sku: 'POCI-007',
      name: 'Es Lychee Tea Poci',
      categoryId: categoryMap['Fruit Tea Series'].id,
      imageUrl: '/drinks/lychee-tea.svg',
      costPrice: 3900,
      sellingPrice: 9000,
      description: 'Teh poci dingin dengan aroma buah leci manis menyegarkan.',
      variants: [
        { name: 'Regular (16 oz)', priceAdjustment: 0, costAdjustment: 0, recipeMultiplier: 1.0 },
        { name: 'Jumbo (22 oz)', priceAdjustment: 3000, costAdjustment: 1200, recipeMultiplier: 1.3 },
      ],
      recipes: [
        { code: 'ING-001', qty: 120 },
        { code: 'ING-012', qty: 35 },
        { code: 'ING-002', qty: 20 },
        { code: 'ING-003', qty: 160 },
        { code: 'ING-005', qty: 1 },
        { code: 'ING-007', qty: 1 },
        { code: 'ING-008', qty: 1 },
      ],
    },
    {
      sku: 'POCI-008',
      name: 'Teh Yakult Leci Segar',
      categoryId: categoryMap['Yakult & Squash'].id,
      imageUrl: '/drinks/yakult-tea.svg',
      costPrice: 5600,
      sellingPrice: 13000,
      description: 'Kombinasi Yakult dingin, teh melati, dan sirup leci favorit pelanggan.',
      variants: [
        { name: 'Regular (16 oz)', priceAdjustment: 0, costAdjustment: 0, recipeMultiplier: 1.0 },
        { name: 'Jumbo (22 oz)', priceAdjustment: 3000, costAdjustment: 1400, recipeMultiplier: 1.25 },
      ],
      recipes: [
        { code: 'ING-001', qty: 100 },
        { code: 'ING-015', qty: 1 },
        { code: 'ING-012', qty: 25 },
        { code: 'ING-003', qty: 150 },
        { code: 'ING-005', qty: 1 },
        { code: 'ING-007', qty: 1 },
      ],
    },
    {
      sku: 'POCI-009',
      name: 'Teh Yakult Lemon Fizz',
      categoryId: categoryMap['Yakult & Squash'].id,
      imageUrl: '/drinks/lemon-yakult.svg',
      costPrice: 5400,
      sellingPrice: 12000,
      description: 'Paduan Yakult dan lemon tea yang segar melepas dahaga.',
      variants: [
        { name: 'Regular (16 oz)', priceAdjustment: 0, costAdjustment: 0, recipeMultiplier: 1.0 },
      ],
      recipes: [
        { code: 'ING-001', qty: 100 },
        { code: 'ING-015', qty: 1 },
        { code: 'ING-011', qty: 25 },
        { code: 'ING-003', qty: 150 },
        { code: 'ING-005', qty: 1 },
        { code: 'ING-007', qty: 1 },
      ],
    },
    {
      sku: 'POCI-010',
      name: 'Ekstra Topping Jelly Cincau',
      categoryId: categoryMap['Topping & Snack'].id,
      imageUrl: '/drinks/jelly-topping.svg',
      costPrice: 1200,
      sellingPrice: 3000,
      description: 'Tambahan porsi cincau hitam & jelly kenyal untuk semua varian minuman.',
      variants: [],
      recipes: [{ code: 'ING-014', qty: 45 }],
    },
  ];

  const createdProducts = [];
  for (const item of productsCatalog) {
    const prod = await prisma.product.create({
      data: {
        sku: item.sku,
        name: item.name,
        categoryId: item.categoryId,
        imageUrl: item.imageUrl,
        costPrice: item.costPrice,
        sellingPrice: item.sellingPrice,
        description: item.description,
        isAvailable: true,
        variants: {
          create: item.variants,
        },
        recipes: {
          create: item.recipes.map((r) => ({
            ingredientId: ingMap[r.code].id,
            quantity: r.qty,
          })),
        },
      },
      include: { variants: true, recipes: true },
    });
    // Link Jumbo (22 oz) variants explicitly to Cup Poci Jumbo 22oz (ING-006)
    const jumboVariant = prod.variants.find((v) => v.name.toLowerCase().includes('jumbo'));
    if (jumboVariant && ingMap['ING-006']) {
      await prisma.productRecipe.create({
        data: {
          productId: prod.id,
          variantId: jumboVariant.id,
          ingredientId: ingMap['ING-006'].id,
          quantity: 1,
          notes: 'Cup ukuran Jumbo 22oz',
        },
      });
    }
    createdProducts.push(prod);
  }

  // 7. Suppliers & Purchases
  const sup1 = await prisma.supplier.create({
    data: {
      code: 'SUP-001',
      name: 'PT Gunung Slamat Distribusi Teh',
      contactPerson: 'Pak Hendro',
      phone: '0811-2233-4455',
      email: 'order@tehpocidistribusi.co.id',
      address: 'Jl. Industri Teh Melati No. 12, Slawi - Tegal',
    },
  });

  const sup2 = await prisma.supplier.create({
    data: {
      code: 'SUP-002',
      name: 'CV Kemasan Cup & Plastik Jaya',
      contactPerson: 'Ibu Maya',
      phone: '0813-9988-7766',
      email: 'sales@kemasanjaya.id',
      address: 'Kawasan Pergudangan Sentosa Blok C8, Bekasi',
    },
  });

  const sup3 = await prisma.supplier.create({
    data: {
      code: 'SUP-003',
      name: 'Agen Susu & Sirup Prima Segar',
      contactPerson: 'Pak Wahyu',
      phone: '0817-6655-4433',
      email: 'wahyu@primasegar.id',
      address: 'Jl. Pasar Besar No. 99, Kota Nusantara',
    },
  });

  // Received Purchase Order
  const fiveDaysAgo = new Date();
  fiveDaysAgo.setDate(fiveDaysAgo.getDate() - 5);

  await prisma.purchase.create({
    data: {
      purchaseNumber: 'PO-20261205-0001',
      supplierId: sup1.id,
      userId: userMap.stok.id,
      receivedById: userMap.stok.id,
      purchaseDate: fiveDaysAgo,
      receivedAt: fiveDaysAgo,
      totalAmount: 470000,
      status: 'RECEIVED',
      notes: 'Restock rutin mingguan teh poci & gula cair',
      details: {
        create: [
          { ingredientId: ingMap['ING-001'].id, quantity: 25000, unitPrice: 8, subtotal: 200000 },
          { ingredientId: ingMap['ING-002'].id, quantity: 18000, unitPrice: 15, subtotal: 270000 },
        ],
      },
    },
  });

  // Pending Purchase Order (ready for user to click "Konfirmasi Diterima")
  await prisma.purchase.create({
    data: {
      purchaseNumber: 'PO-20261210-0001',
      supplierId: sup3.id,
      userId: userMap.stok.id,
      purchaseDate: new Date(),
      totalAmount: 152500,
      status: 'PENDING',
      notes: 'Restock bahan baku sirup lemon, sirup leci, dan bubuk matcha yang menipis',
      details: {
        create: [
          { ingredientId: ingMap['ING-011'].id, quantity: 1500, unitPrice: 35, subtotal: 52500 },
          { ingredientId: ingMap['ING-012'].id, quantity: 1500, unitPrice: 38, subtotal: 57000 },
          { ingredientId: ingMap['ING-013'].id, quantity: 250, unitPrice: 172, subtotal: 43000 },
        ],
      },
    },
  });

  // 8. Customers
  const customersData = [
    { name: 'Andi Saputra', phone: '081298761111', email: 'andi.saputra@gmail.com', address: 'Perum Griya Asri Blok A3' },
    { name: 'Dewi Lestari', phone: '081298762222', email: 'dewi.lestari@gmail.com', address: 'Jl. Melati Indah No. 14' },
    { name: 'Rizky Ramadhan', phone: '081298763333', email: 'rizky.rmd@gmail.com', address: 'Gedung Perkantoran Sudirman Lt. 5' },
    { name: 'Nadia Putri', phone: '081298764444', email: 'nadia.putri@gmail.com', address: 'Apartemen Harmoni Tower B' },
    { name: 'Fajar Nugroho', phone: '081298765555', email: 'fajar.n@gmail.com', address: 'Kampus Merdeka Fakultas Ekonomi' },
  ];

  const createdCustomers = [];
  for (const c of customersData) {
    createdCustomers.push(await prisma.customer.create({ data: c }));
  }

  // 9. Historical Transactions across the past 10 days for rich Dashboard & Reports
  const sampleOrders = [
    { daysAgo: 9, cashier: userMap.kasir, customer: createdCustomers[0], method: 'CASH', items: [[0, 4], [5, 2]] },
    { daysAgo: 8, cashier: userMap.kasir2, customer: null, method: 'QRIS', items: [[2, 3], [3, 2]] },
    { daysAgo: 7, cashier: userMap.kasir, customer: createdCustomers[1], method: 'CASH', items: [[0, 5], [6, 3]] },
    { daysAgo: 6, cashier: userMap.kasir, customer: createdCustomers[2], method: 'QRIS', items: [[7, 3], [4, 2]] },
    { daysAgo: 5, cashier: userMap.kasir2, customer: null, method: 'CASH', items: [[0, 6], [2, 2], [9, 2]] },
    { daysAgo: 4, cashier: userMap.kasir, customer: createdCustomers[3], method: 'QRIS', items: [[3, 3], [6, 2]] },
    { daysAgo: 3, cashier: userMap.kasir2, customer: createdCustomers[0], method: 'CASH', items: [[0, 4], [5, 3], [7, 2]] },
    { daysAgo: 2, cashier: userMap.kasir, customer: createdCustomers[4], method: 'QRIS', items: [[2, 4], [8, 2]] },
    { daysAgo: 1, cashier: userMap.kasir, customer: createdCustomers[1], method: 'CASH', items: [[0, 5], [4, 3], [6, 2]] },
    { daysAgo: 0, cashier: userMap.kasir, customer: createdCustomers[2], method: 'QRIS', items: [[0, 3], [2, 2], [7, 2]] },
    { daysAgo: 0, cashier: userMap.kasir2, customer: createdCustomers[0], method: 'CASH', items: [[3, 2], [5, 2]] },
  ];

  let seqCounter = 1;
  for (const ord of sampleOrders) {
    const txDate = new Date();
    txDate.setDate(txDate.getDate() - ord.daysAgo);
    const y = txDate.getFullYear();
    const m = String(txDate.getMonth() + 1).padStart(2, '0');
    const d = String(txDate.getDate()).padStart(2, '0');
    const txNumber = `TRX-${y}${m}${d}-${String(seqCounter++).padStart(4, '0')}`;

    let subtotal = 0;
    let totalCost = 0;
    const detailRows = [];

    for (const [prodIdx, qty] of ord.items) {
      const prod = createdProducts[prodIdx];
      const variant = prod.variants[0] || null;
      const unitPrice = Number(prod.sellingPrice) + (variant ? Number(variant.priceAdjustment) : 0);
      const unitCost = Number(prod.costPrice) + (variant ? Number(variant.costAdjustment) : 0);
      const lineSub = unitPrice * qty;
      subtotal += lineSub;
      totalCost += unitCost * qty;

      detailRows.push({
        productId: prod.id,
        variantId: variant ? variant.id : null,
        productNameSnapshot: prod.name,
        variantNameSnapshot: variant ? variant.name : null,
        unitCostSnapshot: unitCost,
        unitPriceSnapshot: unitPrice,
        quantity: qty,
        subtotal: lineSub,
        recipeSnapshot: [],
      });
    }

    const paid = ord.method === 'CASH' ? Math.ceil(subtotal / 10000) * 10000 : subtotal;
    const change = paid - subtotal;

    await prisma.transaction.create({
      data: {
        transactionNumber: txNumber,
        userId: ord.cashier.id,
        customerId: ord.customer ? ord.customer.id : null,
        subtotal,
        discountAmount: 0,
        totalAmount: subtotal,
        totalCost,
        paymentMethod: ord.method,
        amountPaid: paid,
        changeAmount: change,
        status: 'COMPLETED',
        createdAt: txDate,
        updatedAt: txDate,
        details: { create: detailRows },
        payments: {
          create: {
            paymentMethodId: ord.method === 'CASH' ? pmCash.id : pmQris.id,
            methodCode: ord.method,
            amountPaid: paid,
            changeAmount: change,
            paidAt: txDate,
          },
        },
      },
    });
  }

  // Initial Stock Movement history samples
  await prisma.stockMovement.createMany({
    data: [
      {
        ingredientId: ingMap['ING-001'].id,
        userId: userMap.stok.id,
        movementType: 'PURCHASE',
        quantity: 25000,
        stockBefore: 3500,
        stockAfter: 28500,
        referenceType: 'PURCHASE',
        referenceId: 'PO-20261205-0001',
        notes: 'Penerimaan PO rutin teh poci melati',
        createdAt: fiveDaysAgo,
      },
      {
        ingredientId: ingMap['ING-001'].id,
        userId: userMap.kasir.id,
        movementType: 'SALE',
        quantity: -3500,
        stockBefore: 28500,
        stockAfter: 25000,
        referenceType: 'TRANSACTION',
        referenceId: 'TRX-PENJUALAN',
        notes: 'Akumulasi pemakaian penjualan produk',
      },
      {
        ingredientId: ingMap['ING-011'].id,
        userId: userMap.kasir.id,
        movementType: 'SALE',
        quantity: -550,
        stockBefore: 1200,
        stockAfter: 650,
        referenceType: 'TRANSACTION',
        referenceId: 'TRX-PENJUALAN',
        notes: 'Pemakaian Sirup Lemon Segar untuk Es Lemon Tea',
      },
    ],
  });

  console.log('✅ Seeding database PociPOS selesai dengan sukses!');
  console.log('------------------------------------------------------------');
  console.log('Akun Default PociPOS (Password semua akun: password123):');
  console.log('1. Owner          -> username: owner   | email: owner@pocipos.id');
  console.log('2. Admin          -> username: admin   | email: admin@pocipos.id');
  console.log('3. Kasir          -> username: kasir   | email: kasir@pocipos.id');
  console.log('4. Pengelola Stok -> username: stok    | email: stok@pocipos.id');
  console.log('------------------------------------------------------------');
}

main()
  .catch((e) => {
    console.error('❌ Gagal menjalankan seeder:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
