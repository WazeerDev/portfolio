// ========== نظام قاعدة البيانات المتقدم ==========
class PharmacyDB {
    constructor() {
        this.dbName = 'PharmacySystem';
        this.dbVersion = 1;
        this.db = null;
        this.initDB();
    }

    initDB() {
        const request = indexedDB.open(this.dbName, this.dbVersion);

        request.onerror = () => console.error('خطأ في فتح قاعدة البيانات');

        request.onsuccess = (e) => {
            this.db = e.target.result;
        };

        request.onupgradeneeded = (e) => {
            const db = e.target.result;
            
            if (!db.objectStoreNames.contains('medicines')) {
                const store = db.createObjectStore('medicines', { keyPath: 'id' });
                store.createIndex('code', 'code', { unique: true });
            }
            
            if (!db.objectStoreNames.contains('sales')) {
                db.createObjectStore('sales', { keyPath: 'id' });
            }
        };
    }

    async addMedicine(medicine) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['medicines'], 'readwrite');
            const store = transaction.objectStore('medicines');
            const request = store.add({ ...medicine, id: Date.now() });

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async getAllMedicines() {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['medicines'], 'readonly');
            const store = transaction.objectStore('medicines');
            const request = store.getAll();

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async getMedicineByCode(code) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['medicines'], 'readonly');
            const store = transaction.objectStore('medicines');
            const index = store.index('code');
            const request = index.get(code);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async updateMedicine(medicine) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['medicines'], 'readwrite');
            const store = transaction.objectStore('medicines');
            const request = store.put(medicine);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async deleteMedicine(id) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['medicines'], 'readwrite');
            const store = transaction.objectStore('medicines');
            const request = store.delete(id);

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }

    async addSale(sale) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['sales'], 'readwrite');
            const store = transaction.objectStore('sales');
            const request = store.add({ ...sale, id: Date.now() });

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async getAllSales() {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['sales'], 'readonly');
            const store = transaction.objectStore('sales');
            const request = store.getAll();

            request.onsuccess = () => resolve(request.result.reverse());
            request.onerror = () => reject(request.error);
        });
    }

    async clearAll() {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['medicines', 'sales'], 'readwrite');
            const medicinesStore = transaction.objectStore('medicines');
            const salesStore = transaction.objectStore('sales');
            
            medicinesStore.clear();
            salesStore.clear();

            transaction.oncomplete = () => resolve();
            transaction.onerror = () => reject(transaction.error);
        });
    }
}

// ========== نظام الأمان ==========
class SecurityManager {
    constructor() {
        this.PASSWORD_HASH = this.hashPassword('pharmacy123');
        this.isLoggedIn = false;
    }

    hashPassword(password) {
        let hash = 0;
        for (let i = 0; i < password.length; i++) {
            const char = password.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        return hash.toString();
    }

    login(password) {
        const hash = this.hashPassword(password);
        if (hash === this.PASSWORD_HASH) {
            this.isLoggedIn = true;
            localStorage.setItem('pharmAdmin_logged', 'true');
            return true;
        }
        return false;
    }

    logout() {
        this.isLoggedIn = false;
        localStorage.removeItem('pharmAdmin_logged');
    }

    checkLogin() {
        this.isLoggedIn = localStorage.getItem('pharmAdmin_logged') === 'true';
        return this.isLoggedIn;
    }
}

// ========== نظام السلة ==========
class ShoppingCart {
    constructor() {
        this.items = [];
    }

    addItem(medicine, quantity) {
        const existingItem = this.items.find(item => item.id === medicine.id);
        
        if (existingItem) {
            if (existingItem.quantity + quantity <= medicine.quantity) {
                existingItem.quantity += quantity;
            } else {
                throw new Error('الكمية المطلوبة غير متوفرة');
            }
        } else {
            if (quantity <= medicine.quantity) {
                this.items.push({
                    id: medicine.id,
                    code: medicine.code,
                    name: medicine.name,
                    quantity: quantity,
                    price: medicine.salePrice,
                    totalPrice: quantity * medicine.salePrice,
                    purchasePrice: medicine.purchasePrice
                });
            } else {
                throw new Error('الكمية المطلوبة غير متوفرة');
            }
        }
    }

    removeItem(medicineId) {
        this.items = this.items.filter(item => item.id !== medicineId);
    }

    updateItemQuantity(medicineId, quantity) {
        const item = this.items.find(item => item.id === medicineId);
        if (item) {
            item.quantity = quantity;
            item.totalPrice = quantity * item.price;
        }
    }

    getTotal() {
        return this.items.reduce((sum, item) => sum + item.totalPrice, 0);
    }

    getItemsCount() {
        return this.items.length;
    }

    clear() {
        this.items = [];
    }

    calculateProfit() {
        return this.items.reduce((sum, item) => {
            const cost = item.quantity * item.purchasePrice;
            return sum + (item.totalPrice - cost);
        }, 0);
    }
}

// ========== نظام الماسح ==========
class ScannerManager {
    constructor(inputElement, onScan) {
        this.input = inputElement;
        this.onScan = onScan;
        this.lastScanTime = 0;
        this.scanBuffer = '';
        
        this.input.addEventListener('keypress', (e) => this.handleKeypress(e));
    }

    handleKeypress(e) {
        if (e.key === 'Enter') {
            const barcode = this.input.value.trim();
            if (barcode) {
                const now = Date.now();
                if (now - this.lastScanTime > 100) {
                    this.onScan(barcode);
                    this.input.value = '';
                }
                this.lastScanTime = now;
            }
        }
    }

    focus() {
        this.input.focus();
    }
}

// ========== تطبيق الصيدلية الرئيسي ==========
class PharmacyApp {
    constructor() {
        this.db = new PharmacyDB();
        this.security = new SecurityManager();
        this.cart = new ShoppingCart();
        this.isAdmin = false;
        
        // الانتظار قليلاً حتى يتم تهيئة DB
        setTimeout(() => this.init(), 500);
    }

    async init() {
        this.setupEventListeners();
        this.security.checkLogin();
        this.updateUIBasedOnAuth();
        await this.refreshAllData();
        
        // تفعيل البيع اليدوي افتراضياً
        this.switchSalesMode('manual');

        // نظام الماسح (عند الحاجة)
        const scanner = new ScannerManager(
            document.getElementById('scannerInput'),
            (barcode) => this.handleScan(barcode)
        );
    }

    setupEventListeners() {
        // تسجيل الدخول
        document.getElementById('adminLoginBtn').addEventListener('click', () => {
            document.getElementById('loginModal').classList.add('show');
            document.getElementById('adminPassword').focus();
        });

        document.getElementById('loginBtn').addEventListener('click', () => this.handleLogin());
        document.getElementById('adminPassword').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleLogin();
        });
        document.getElementById('closeLoginBtn').addEventListener('click', () => {
            document.getElementById('loginModal').classList.remove('show');
        });

        document.getElementById('logoutBtn').addEventListener('click', () => this.handleLogout());

        // التبويبات الرئيسية
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.switchTab(e.target));
        });

        // تبويبات الإدارة
        document.querySelectorAll('.admin-tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.switchAdminTab(e.target));
        });

        // تبديل موضع البيع
        document.getElementById('scanModeBtn').addEventListener('click', () => this.switchSalesMode('scan'));
        document.getElementById('manualModeBtn').addEventListener('click', () => this.switchSalesMode('manual'));

        // عمليات البيع
        document.getElementById('addMedicineForm').addEventListener('submit', (e) => this.handleAddMedicine(e));
        document.getElementById('checkoutBtn').addEventListener('click', () => this.handleCheckout());
        document.getElementById('clearCartBtn').addEventListener('click', () => this.clearCart());
        document.getElementById('paidAmount').addEventListener('input', () => this.updateChange());
        
        // البيع اليدوي
        document.getElementById('manualAddBtn').addEventListener('click', () => this.handleManualAdd());

        // البحث والتصفية
        document.getElementById('medicineSearch').addEventListener('input', (e) => this.filterMedicines(e.target.value));
        document.getElementById('adminSearch').addEventListener('input', (e) => this.filterAdminMedicines(e.target.value));
        document.getElementById('barcodeSearch').addEventListener('input', (e) => this.filterBarcodes(e.target.value));

        // التقارير
        document.getElementById('exportReportBtn').addEventListener('click', () => this.exportReport());
        document.getElementById('resetDataBtn').addEventListener('click', () => this.resetAllData());
    }

    switchSalesMode(mode) {
        const scanModeBtn = document.getElementById('scanModeBtn');
        const manualModeBtn = document.getElementById('manualModeBtn');
        const scannerSection = document.getElementById('scannerSection');
        const manualSection = document.getElementById('manualSection');

        if (mode === 'scan') {
            scanModeBtn.classList.add('active');
            manualModeBtn.classList.remove('active');
            scannerSection.style.display = 'block';
            manualSection.style.display = 'none';
            setTimeout(() => document.getElementById('scannerInput').focus(), 100);
        } else {
            manualModeBtn.classList.add('active');
            scanModeBtn.classList.remove('active');
            manualSection.style.display = 'block';
            scannerSection.style.display = 'none';
            this.updateManualMedicinesList();
        }
    }

    async updateManualMedicinesList() {
        const medicines = await this.db.getAllMedicines();
        const select = document.getElementById('manualSelectMedicine');
        
        select.innerHTML = '<option value="">-- اختر دواء --</option>';
        medicines.filter(m => m.quantity > 0).forEach(medicine => {
            const option = document.createElement('option');
            option.value = medicine.id;
            option.textContent = `${medicine.name} - ${medicine.salePrice.toFixed(2)} ج.م (متوفر: ${medicine.quantity})`;
            select.appendChild(option);
        });
    }

    async handleManualAdd() {
        const selectedId = parseInt(document.getElementById('manualSelectMedicine').value);
        const quantity = parseInt(document.getElementById('manualQuantity').value);

        if (!selectedId) {
            alert('اختر دواء من فضلك');
            return;
        }

        try {
            const medicines = await this.db.getAllMedicines();
            const medicine = medicines.find(m => m.id === selectedId);

            if (!medicine) {
                alert('الدواء غير موجود');
                return;
            }

            this.cart.addItem(medicine, quantity);
            this.updateCartDisplay();
            this.showNotification(`✓ تم إضافة ${medicine.name} x${quantity}`);
            
            document.getElementById('manualSelectMedicine').value = '';
            document.getElementById('manualQuantity').value = '1';
        } catch (error) {
            alert('خطأ: ' + error.message);
        }
    }

    handleLogin() {
        const password = document.getElementById('adminPassword').value;
        
        if (!password) {
            alert('أدخل كلمة المرور من فضلك');
            return;
        }

        if (this.security.login(password)) {
            document.getElementById('loginModal').classList.remove('show');
            document.getElementById('adminPassword').value = '';
            this.isAdmin = true;
            this.updateUIBasedOnAuth();
            
            // الانتقال تلقائياً إلى صفحة الإدارة وتبويب إضافة الدواء
            setTimeout(() => {
                const adminTabBtn = document.getElementById('adminTabBtn');
                const addMedicineBtn = document.querySelector('[data-admin-tab="add-medicine"]');
                
                if (adminTabBtn) this.switchTab(adminTabBtn);
                if (addMedicineBtn) this.switchAdminTab(addMedicineBtn);
                
                // التركيز على حقل كود الدواء
                document.getElementById('medicineCode').focus();
            }, 100);
            
            this.showNotification('✓ تم تسجيل الدخول بنجاح - مرحباً بك في الإدارة');
        } else {
            alert('كلمة المرور غير صحيحة ❌');
            document.getElementById('adminPassword').value = '';
        }
    }

    handleLogout() {
        if (confirm('هل تريد تسجيل الخروج؟')) {
            this.security.logout();
            this.isAdmin = false;
            this.updateUIBasedOnAuth();
            alert('تم تسجيل الخروج');
        }
    }

    updateUIBasedOnAuth() {
        const adminTabBtn = document.getElementById('adminTabBtn');
        const logoutBtn = document.getElementById('logoutBtn');
        const userStatus = document.getElementById('userStatus');

        if (this.isAdmin) {
            adminTabBtn.style.display = 'button';
            logoutBtn.style.display = 'inline-block';
            userStatus.textContent = '👤 مسؤول الصيدلية';
            userStatus.style.color = '#ff9800';
        } else {
            adminTabBtn.style.display = 'none';
            logoutBtn.style.display = 'none';
            userStatus.textContent = '👥 موضع البيع';
            userStatus.style.color = 'white';
        }
    }

    switchTab(btn) {
        const tabName = btn.getAttribute('data-tab');
        
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
        
        btn.classList.add('active');
        document.getElementById(tabName).classList.add('active');

        if (tabName === 'admin-panel') {
            this.refreshAdminPanel();
        }
    }

    switchAdminTab(btn) {
        const tabName = btn.getAttribute('data-admin-tab');
        
        document.querySelectorAll('.admin-tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.admin-tab-content').forEach(content => content.classList.remove('active'));
        
        btn.classList.add('active');
        document.getElementById(tabName).classList.add('active');

        if (tabName === 'barcode-print') {
            this.refreshBarcodeList();
        }
    }

    async handleScan(barcode) {
        try {
            const medicine = await this.db.getMedicineByCode(barcode);
            
            if (!medicine) {
                alert('الدواء غير موجود ❌');
                return;
            }

            if (medicine.quantity <= 0) {
                alert('الدواء غير متوفر في المخزون ❌');
                return;
            }

            // إضافة الدواء للسلة تلقائياً (وحدة واحدة)
            this.cart.addItem(medicine, 1);
            this.updateCartDisplay();
            this.showNotification(`✓ ${medicine.name} - ${medicine.salePrice.toFixed(2)} ج.م`);
            
            // إعادة التركيز على الماسح
            document.getElementById('scannerInput').focus();
        } catch (error) {
            alert('خطأ: ' + error.message);
        }
    }

    async handleAddMedicine(e) {
        e.preventDefault();

        if (!this.isAdmin) {
            alert('أنت لا تملك صلاحية الوصول لهذه الميزة');
            return;
        }

        const medicine = {
            code: document.getElementById('medicineCode').value,
            name: document.getElementById('medicineName').value,
            quantity: parseInt(document.getElementById('quantity').value),
            purchasePrice: parseFloat(document.getElementById('purchasePrice').value),
            salePrice: parseFloat(document.getElementById('salePrice').value),
            expiryDate: document.getElementById('expiryDate').value,
            dateAdded: new Date().toLocaleString('ar-EG')
        };

        try {
            await this.db.addMedicine(medicine);
            
            // إعادة تعيين النموذج
            const form = document.getElementById('addMedicineForm');
            form.reset();

            // عرض الباركود المُنشأ
            await this.showBarcodePreview(medicine);

            // تحديث البيانات
            await this.refreshAllData();
            this.showNotification(`✓ تم إضافة ${medicine.name} بنجاح`);
        } catch (error) {
            alert('خطأ: ' + error.message);
        }
    }

    async showBarcodePreview(medicine) {
        const container = document.getElementById('barcodePreviewContainer');
        const nameEl = document.getElementById('previewMedicineName');
        const codeEl = document.getElementById('previewMedicineCode');
        const barcodeEl = document.getElementById('previewBarcode');

        nameEl.textContent = `📦 ${medicine.name}`;
        codeEl.textContent = `الكود: ${medicine.code}`;

        // إنشاء الباركود
        JsBarcode('#previewBarcode', medicine.code, {
            format: 'CODE128',
            width: 2,
            height: 60,
            displayValue: true
        });

        container.style.display = 'block';

        // زر الطباعة
        document.getElementById('printNewBarcodeBtn').onclick = () => {
            this.printBarcode(0, medicine.name, medicine.code);
        };
    }

    updateCartDisplay() {
        const cartDiv = document.getElementById('cart');
        
        if (this.cart.items.length === 0) {
            cartDiv.innerHTML = '<p class="empty">السلة فارغة</p>';
        } else {
            cartDiv.innerHTML = this.cart.items.map(item => `
                <div class="cart-item">
                    <div class="cart-item-info">
                        <div class="cart-item-name">${item.name}</div>
                        <div class="cart-item-code">الكود: ${item.code}</div>
                        <div class="cart-item-qty">الكمية: ${item.quantity}</div>
                    </div>
                    <div class="cart-item-price">${item.totalPrice.toFixed(2)} ج.م</div>
                    <button class="remove-from-cart" onclick="app.removeFromCart(${item.id})">✕</button>
                </div>
            `).join('');
        }

        document.getElementById('cartItemsCount').textContent = this.cart.getItemsCount();
        document.getElementById('cartTotal').textContent = this.cart.getTotal().toFixed(2);
        this.updateChange();
    }

    removeFromCart(medicineId) {
        this.cart.removeItem(medicineId);
        this.updateCartDisplay();
    }

    clearCart() {
        if (confirm('هل تريد إفراغ السلة؟')) {
            this.cart.clear();
            this.updateCartDisplay();
        }
    }

    updateChange() {
        const total = this.cart.getTotal();
        const paid = parseFloat(document.getElementById('paidAmount').value) || 0;
        const change = paid - total;
        
        const changeSpan = document.getElementById('change');
        changeSpan.textContent = change.toFixed(2);
        changeSpan.style.color = change >= 0 ? '#11998e' : '#dc3545';
    }

    async handleCheckout() {
        if (this.cart.items.length === 0) {
            alert('السلة فارغة!');
            return;
        }

        const total = this.cart.getTotal();
        const paid = parseFloat(document.getElementById('paidAmount').value) || 0;

        if (paid < total) {
            alert(`المبلغ المدفوع غير كافي. المطلوب: ${total.toFixed(2)} ج.م`);
            return;
        }

        try {
            // تحديث المخزون
            for (const cartItem of this.cart.items) {
                const medicines = await this.db.getAllMedicines();
                const medicine = medicines.find(m => m.id === cartItem.id);
                
                if (medicine) {
                    medicine.quantity -= cartItem.quantity;
                    await this.db.updateMedicine(medicine);
                }
            }

            // تسجيل البيع
            const sale = {
                items: this.cart.items,
                total: total,
                paid: paid,
                change: paid - total,
                profit: this.cart.calculateProfit(),
                dateTime: new Date().toLocaleString('ar-EG'),
                timestamp: Date.now()
            };

            await this.db.addSale(sale);

            // طباعة الفاتورة
            this.printReceipt(sale);

            // إعادة تعيين
            this.cart.clear();
            document.getElementById('paidAmount').value = '';
            this.updateCartDisplay();
            await this.refreshAllData();

            alert('✓ تم إتمام البيع بنجاح');
        } catch (error) {
            alert('خطأ: ' + error.message);
        }
    }

    printReceipt(sale) {
        const receiptWindow = window.open('', '', 'height=400,width=600');
        const receiptHTML = `
            <!DOCTYPE html>
            <html dir="rtl">
            <head>
                <title>فاتورة مبيعات</title>
                <style>
                    body { font-family: Arial; direction: rtl; text-align: right; padding: 20px; }
                    .receipt { border: 1px solid #000; padding: 20px; max-width: 400px; margin: 0 auto; }
                    h1 { text-align: center; margin: 0; }
                    .line { border-bottom: 1px dashed #000; margin: 10px 0; }
                    .item { display: flex; justify-content: space-between; margin: 8px 0; }
                    .total { font-weight: bold; font-size: 1.2em; }
                    .footer { text-align: center; margin-top: 20px; font-size: 0.9em; }
                </style>
            </head>
            <body>
                <div class="receipt">
                    <h1>💊 صيدلية الحياة</h1>
                    <div class="line"></div>
                    <p style="text-align: center; margin: 5px 0;">${sale.dateTime}</p>
                    <div class="line"></div>
                    
                    ${sale.items.map(item => `
                        <div class="item">
                            <span>${item.totalPrice.toFixed(2)} ج.م</span>
                            <span>${item.name} x${item.quantity}</span>
                        </div>
                    `).join('')}
                    
                    <div class="line"></div>
                    <div class="item total">
                        <span>${sale.total.toFixed(2)} ج.م</span>
                        <span>الإجمالي:</span>
                    </div>
                    <div class="item">
                        <span>${sale.paid.toFixed(2)} ج.م</span>
                        <span>المبلغ المدفوع:</span>
                    </div>
                    <div class="item">
                        <span>${sale.change.toFixed(2)} ج.م</span>
                        <span>الباقي:</span>
                    </div>
                    <div class="line"></div>
                    <div class="footer">شكراً لتعاملك معنا</div>
                </div>
            </body>
            </html>
        `;
        receiptWindow.document.write(receiptHTML);
        receiptWindow.document.close();
        receiptWindow.print();
    }

    async refreshAllData() {
        await this.updateMedicinesList();
        await this.updateInventoryTable();
        await this.updateAdminReports();
        await this.updateManualMedicinesList();
    }

    async updateMedicinesList() {
        const medicines = await this.db.getAllMedicines();
        const medicinesList = document.getElementById('medicinesList');

        if (medicines.length === 0) {
            medicinesList.innerHTML = '<p class="empty">لم يتم إضافة أدوية بعد</p>';
            return;
        }

        medicinesList.innerHTML = medicines.map(medicine => `
            <button class="medicine-card ${medicine.quantity <= 0 ? 'out-of-stock' : ''}" 
                    onclick="app.addToCart(${medicine.id})"
                    ${medicine.quantity <= 0 ? 'disabled' : ''}>
                <div class="medicine-card-name">${medicine.name}</div>
                <div class="medicine-card-code">${medicine.code}</div>
                <div class="medicine-card-qty">متوفر: ${medicine.quantity}</div>
                <div class="medicine-card-price">${medicine.salePrice.toFixed(2)} ج.م</div>
            </button>
        `).join('');
    }

    async addToCart(medicineId) {
        try {
            const medicines = await this.db.getAllMedicines();
            const medicine = medicines.find(m => m.id === medicineId);
            
            if (medicine) {
                this.cart.addItem(medicine, 1);
                this.updateCartDisplay();
                this.showNotification(`✓ تم إضافة ${medicine.name}`);
            }
        } catch (error) {
            alert('خطأ: ' + error.message);
        }
    }

    async updateInventoryTable() {
        const medicines = await this.db.getAllMedicines();
        const table = document.getElementById('inventoryAdminTable');

        if (medicines.length === 0) {
            table.innerHTML = '<tr><td colspan="8" class="empty">لا توجد أدوية</td></tr>';
            return;
        }

        table.innerHTML = medicines.map(medicine => {
            const expiryDate = new Date(medicine.expiryDate).toLocaleDateString('ar-EG');
            let status = medicine.quantity > 10 ? 'ok' : medicine.quantity > 0 ? 'low' : 'out';
            let statusText = status === 'ok' ? 'متوفر' : status === 'low' ? 'كمية قليلة' : 'نفذ المخزون';

            return `
                <tr>
                    <td>${medicine.code}</td>
                    <td>${medicine.name}</td>
                    <td>${medicine.quantity}</td>
                    <td>${medicine.purchasePrice.toFixed(2)}</td>
                    <td>${medicine.salePrice.toFixed(2)}</td>
                    <td>${expiryDate}</td>
                    <td><span class="status ${status}">${statusText}</span></td>
                    <td>
                        <button class="btn btn-danger" onclick="app.deleteMedicine(${medicine.id})">حذف</button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    async deleteMedicine(id) {
        if (confirm('هل تريد حذف هذا الدواء؟')) {
            try {
                await this.db.deleteMedicine(id);
                await this.refreshAllData();
                this.showNotification('✓ تم حذف الدواء');
            } catch (error) {
                alert('خطأ: ' + error.message);
            }
        }
    }

    filterMedicines(searchTerm) {
        const cards = document.querySelectorAll('.medicine-card');
        cards.forEach(card => {
            const text = card.textContent.toLowerCase();
            card.style.display = text.includes(searchTerm.toLowerCase()) ? 'block' : 'none';
        });
    }

    filterAdminMedicines(searchTerm) {
        const rows = document.querySelectorAll('#inventoryAdminTable tr');
        rows.forEach(row => {
            const text = row.textContent.toLowerCase();
            row.style.display = text.includes(searchTerm.toLowerCase()) ? 'table-row' : 'none';
        });
    }

    async filterBarcodes(searchTerm) {
        const medicines = await this.db.getAllMedicines();
        const filtered = medicines.filter(m => 
            m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            m.code.toLowerCase().includes(searchTerm.toLowerCase())
        );
        this.displayBarcodes(filtered);
    }

    async refreshBarcodeList() {
        const medicines = await this.db.getAllMedicines();
        this.displayBarcodes(medicines);
    }

    displayBarcodes(medicines) {
        const barcodeList = document.getElementById('barcodeList');

        if (medicines.length === 0) {
            barcodeList.innerHTML = '<p class="empty">لا توجد أدوية</p>';
            return;
        }

        barcodeList.innerHTML = medicines.map(medicine => `
            <div class="barcode-item">
                <div class="barcode-item-name">${medicine.name}</div>
                <div class="barcode-item-code">${medicine.code}</div>
                <svg id="barcode-${medicine.id}" class="barcode-svg"></svg>
                <button class="btn btn-primary" onclick="app.printBarcode(${medicine.id}, '${medicine.name}', '${medicine.code}')">🖨️ طباعة</button>
            </div>
        `).join('');

        // إنشاء الباركودات
        medicines.forEach(medicine => {
            JsBarcode(`#barcode-${medicine.id}`, medicine.code, {
                format: 'CODE128',
                width: 2,
                height: 50
            });
        });
    }

    printBarcode(medicineId, name, code) {
        const printWindow = window.open('', '', 'height=500,width=700');
        const printHTML = `
            <!DOCTYPE html>
            <html dir="rtl">
            <head>
                <title>طباعة الباركود</title>
                <script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.5/dist/JsBarcode.all.min.js"><\/script>
                <style>
                    * { margin: 0; padding: 0; }
                    body { font-family: Arial, sans-serif; direction: rtl; text-align: center; padding: 20px; background: white; }
                    .barcode-page { 
                        border: 2px solid #333; 
                        padding: 30px; 
                        max-width: 400px; 
                        margin: 20px auto;
                        background: white;
                        box-shadow: 0 5px 15px rgba(0,0,0,0.1);
                    }
                    h3 { margin: 15px 0; font-size: 1.3em; color: #333; }
                    p { margin: 10px 0; color: #666; font-size: 1em; }
                    svg { margin: 20px 0; display: inline-block; }
                    .footer { margin-top: 15px; font-size: 0.9em; color: #999; }
                    @media print {
                        body { margin: 0; padding: 10px; }
                        .barcode-page { margin: 0; box-shadow: none; }
                    }
                </style>
            </head>
            <body>
                <div class="barcode-page">
                    <h3>💊 ${name}</h3>
                    <p style="font-family: monospace; font-weight: bold;">${code}</p>
                    <svg id="printBarcode"></svg>
                    <div class="footer">صيدلية الحياة - نظام الإدارة</div>
                </div>
                <script>
                    JsBarcode("#printBarcode", "${code}", { 
                        format: "CODE128", 
                        width: 2, 
                        height: 80,
                        displayValue: true
                    });
                    window.print();
                    setTimeout(() => window.close(), 500);
                <\/script>
            </body>
            </html>
        `;
        printWindow.document.write(printHTML);
        printWindow.document.close();
    }

    async updateAdminReports() {
        const medicines = await this.db.getAllMedicines();
        const sales = await this.db.getAllSales();

        const totalSales = sales.reduce((sum, sale) => sum + sale.total, 0);
        const totalProfit = sales.reduce((sum, sale) => sum + sale.profit, 0);
        const inventoryValue = medicines.reduce((sum, m) => sum + (m.quantity * m.purchasePrice), 0);

        document.getElementById('adminTotalSales').textContent = totalSales.toFixed(2);
        document.getElementById('adminTotalProfit').textContent = totalProfit.toFixed(2);
        document.getElementById('adminSalesCount').textContent = sales.length;
        document.getElementById('adminInventoryValue').textContent = inventoryValue.toFixed(2);

        const salesTable = document.getElementById('adminSalesTable');
        if (sales.length === 0) {
            salesTable.innerHTML = '<tr><td colspan="5" class="empty">لا توجد مبيعات</td></tr>';
        } else {
            salesTable.innerHTML = sales.slice(0, 20).map(sale => `
                <tr>
                    <td>${sale.items.map(i => i.name).join(', ')}</td>
                    <td>${sale.items.reduce((sum, i) => sum + i.quantity, 0)}</td>
                    <td>${sale.total.toFixed(2)}</td>
                    <td style="color: green; font-weight: bold;">${sale.profit.toFixed(2)}</td>
                    <td>${sale.dateTime}</td>
                </tr>
            `).join('');
        }
    }

    async refreshAdminPanel() {
        await this.updateInventoryTable();
        await this.updateAdminReports();
    }

    async exportReport() {
        const medicines = await this.db.getAllMedicines();
        const sales = await this.db.getAllSales();

        let csv = 'تقرير الصيدلية\\n';
        csv += `التاريخ: ${new Date().toLocaleString('ar-EG')}\\n\\n`;

        csv += '=== المخزون ===\\n';
        csv += 'الكود,اسم الدواء,الكمية,سعر الشراء,سعر البيع,تاريخ الانتهاء\\n';
        medicines.forEach(m => {
            csv += `${m.code},${m.name},${m.quantity},${m.purchasePrice},${m.salePrice},${m.expiryDate}\\n`;
        });

        csv += '\\n=== المبيعات ===\\n';
        csv += 'الأدوية,الكمية,الإجمالي,الربح,التاريخ\\n';
        sales.forEach(s => {
            csv += `${s.items.map(i => i.name).join('|')},${s.items.reduce((sum, i) => sum + i.quantity, 0)},${s.total},${s.profit},${s.dateTime}\\n`;
        });

        const element = document.createElement('a');
        element.setAttribute('href', 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv));
        element.setAttribute('download', `pharmacy_${new Date().toLocaleDateString('ar-EG')}.csv`);
        element.style.display = 'none';
        document.body.appendChild(element);
        element.click();
        document.body.removeChild(element);

        this.showNotification('✓ تم تصدير التقرير');
    }

    async resetAllData() {
        if (confirm('⚠️ هل أنت متأكد؟ هذا سيحذف جميع البيانات بشكل نهائي!')) {
            if (confirm('تأكيد النهائي: هل تريد المتابعة؟')) {
                try {
                    await this.db.clearAll();
                    this.cart.clear();
                    await this.refreshAllData();
                    this.updateCartDisplay();
                    alert('✓ تم حذف جميع البيانات');
                } catch (error) {
                    alert('خطأ: ' + error.message);
                }
            }
        }
    }

    showNotification(message) {
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: linear-gradient(135deg, #11998e 0%, #38ef7d 100%);
            color: white;
            padding: 15px 25px;
            border-radius: 8px;
            box-shadow: 0 5px 20px rgba(0, 0, 0, 0.2);
            z-index: 9999;
            animation: slideIn 0.3s ease;
        `;
        notification.textContent = message;
        document.body.appendChild(notification);

        setTimeout(() => {
            notification.style.opacity = '0';
            notification.style.transition = 'opacity 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }
}

// تشغيل التطبيق
const app = new PharmacyApp();