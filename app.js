// Firebase Configuration
const firebaseConfig = {
    apiKey: "AIzaSyCrDgQQJ75A8KjMMJ2nIWkkvj1-IOunz4A",
    authDomain: "v3takip.firebaseapp.com",
    projectId: "v3takip",
    storageBucket: "v3takip.firebasestorage.app",
    messagingSenderId: "670023516906",
    appId: "1:670023516906:web:e8725355fd8e693080cd93",
    measurementId: "G-GGTXMFCXR7"
};

// Initialize Firebase
try {
    firebase.initializeApp(firebaseConfig);
    console.log("Firebase initialized");
    
    // Enable offline persistence
    firebase.firestore().enablePersistence({ synchronizeTabs: true })
        .catch((err) => {
            if (err.code == 'failed-precondition') {
                console.warn("Persistence failed: Multiple tabs open");
            } else if (err.code == 'unimplemented') {
                console.warn("Persistence failed: Browser not supported");
            }
        });
} catch (e) {
    console.error("Firebase initialization failed:", e);
}

const db = firebase.firestore();

// Constants
const CONSTANTS = {
    DEVICE_ID_KEY: 'taaakip_device_id',
    STORAGE_KEY: 'paket_takip_data_v3',
    THEME_KEY: 'paket_takip_theme',
    MS_PER_DAY: 1000 * 60 * 60 * 24,
    TOAST_DURATION: 3000,
    STATUS_LABELS: {
        'scheduled': 'Planlandı',
        'completed': 'Tamamlandı',
        'burned': 'Yakıldı',
        'cancelled': 'İptal/İade'
    },
    TOAST_ICONS: {
        'success': '✅',
        'error': '❌',
        'warning': '⚠️',
        'info': 'ℹ️'
    }
};

// Utility: get local date string YYYY-MM-DD (fixes UTC date bug)
function getLocalDateStr(date) {
    if (!date) date = new Date();
    if (typeof date === 'string') date = new Date(date + 'T00:00:00');
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

// Generate unique ID for lessons
function generateLessonId() {
    return 'les_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
}

// Main Application
const app = {
    subscriptions: [],
    currentSubId: null,
    calendarDate: new Date(),
    editingLessonId: null,
    searchFilters: {
        active: '',
        completed: ''
    },
    deviceId: null,

    // ========== INITIALIZATION ==========
    async init() {
        this.loadTheme();
        this.setupEventListeners();
        this.setupKeyboardShortcuts();
        this.setDefaultDate();

        // Check for stored device ID first
        const storedId = localStorage.getItem(CONSTANTS.DEVICE_ID_KEY);
        if (storedId) {
            this.deviceId = storedId;
            await this.loadData();
        } else {
            // Show access code modal
            this.showAccessCodeModal();
        }
    },

    showAccessCodeModal() {
        // Create overlay
        const overlay = document.createElement('div');
        overlay.id = 'access-code-overlay';
        overlay.style.cssText = `
            position:fixed; inset:0; background:rgba(0,0,0,0.6);
            display:flex; align-items:center; justify-content:center;
            z-index:3000; backdrop-filter:blur(10px);
        `;
        overlay.innerHTML = `
            <div style="
                background:var(--surface); border-radius:var(--radius-lg);
                padding:36px; max-width:400px; width:90%;
                box-shadow:var(--shadow-lg); border:1px solid var(--border-color);
                text-align:center;
            ">
                <div style="font-size:2.5rem; margin-bottom:12px;">🔑</div>
                <h2 style="color:var(--text); margin-bottom:8px; font-weight:700;">Erişim Kodu</h2>
                <p style="color:var(--text-secondary); font-size:0.88rem; margin-bottom:24px; line-height:1.5;">
                    Verilerinize her yerden erişmek için bir kod oluşturun veya mevcut kodunuzu girin.
                    <br><strong>Tarayıcı sıfırlansa bile bu kodla verilerinize ulaşabilirsiniz.</strong>
                </p>
                <input type="text" id="access-code-input" placeholder="Örn: ahmet2024" style="
                    width:100%; padding:14px; border:2px solid var(--border-color);
                    border-radius:var(--radius-sm); font-family:var(--font);
                    font-size:1.1rem; text-align:center; letter-spacing:1px;
                    background:var(--bg); color:var(--text); font-weight:600;
                " autocomplete="off" autofocus>
                <p style="color:var(--text-muted); font-size:0.75rem; margin-top:8px; margin-bottom:20px;">
                    En az 3 karakter. Harf, rakam ve alt çizgi kullanabilirsiniz.
                </p>
                <button id="access-code-btn" style="
                    width:100%; padding:14px; border:none;
                    border-radius:var(--radius-sm); cursor:pointer;
                    font-family:var(--font); font-weight:700; font-size:1rem;
                    background:linear-gradient(135deg, var(--primary), var(--accent));
                    color:white; transition:all 0.3s ease;
                ">Giriş Yap / Oluştur</button>
            </div>
        `;
        document.body.appendChild(overlay);

        const input = document.getElementById('access-code-input');
        const btn = document.getElementById('access-code-btn');

        const submit = async () => {
            const code = input.value.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
            if (code.length < 3) {
                input.style.borderColor = 'var(--danger)';
                input.placeholder = 'En az 3 karakter gerekli!';
                return;
            }
            this.deviceId = 'user_' + code;
            localStorage.setItem(CONSTANTS.DEVICE_ID_KEY, this.deviceId);
            overlay.remove();
            await this.loadData();
            this.showToast(`"${code}" koduyla giriş yapıldı`, 'success');
        };

        btn.addEventListener('click', submit);
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') submit();
        });

        setTimeout(() => input.focus(), 100);
    },

    showCurrentCode() {
        const code = (this.deviceId || '').replace('user_', '').replace('dev_', '');
        const newCode = prompt(
            `Mevcut erişim kodunuz: ${code}\n\nYeni kod girmek isterseniz yazın (iptal için boş bırakın):`
        );
        if (newCode !== null && newCode.trim().length >= 3) {
            const clean = newCode.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
            if (clean.length < 3) {
                this.showToast('Kod en az 3 karakter olmalı', 'warning');
                return;
            }
            if (confirm(`Erişim kodu "${clean}" olarak değiştirilecek. Mevcut cihazdaki veriler korunacak ama yeni kodla farklı verilere erişirsiniz. Devam?`)) {
                this.deviceId = 'user_' + clean;
                localStorage.setItem(CONSTANTS.DEVICE_ID_KEY, this.deviceId);
                this.loadData();
                this.showToast(`Kod "${clean}" olarak değiştirildi`, 'success');
            }
        }
    },

    setupEventListeners() {
        const form = document.getElementById('subscription-form');
        if (form) {
            form.addEventListener('submit', (e) => this.handleFormSubmit(e));
        }
    },

    setupKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                const activeModal = document.querySelector('.modal.active');
                if (activeModal) {
                    this.closeModal(activeModal.id);
                }
            }
        });
    },

    setDefaultDate() {
        const startDateInput = document.getElementById('start-date');
        if (startDateInput) {
            startDateInput.value = getLocalDateStr();
        }
    },

    // ========== DATA MANAGEMENT (FIREBASE) ==========
    async loadData() {
        try {
            // Show loading state
            document.getElementById('active-subscriptions').innerHTML = '<div style="text-align:center;padding:40px;"><div class="loading" style="margin:0 auto 12px;"></div><div style="color:var(--text-muted)">Yükleniyor...</div></div>';

            const docRef = db.collection('user_data').doc(this.deviceId);
            const doc = await docRef.get();

            if (doc.exists) {
                const data = doc.data();
                this.subscriptions = data.subscriptions || [];
                console.log("Data loaded from Firebase");
            } else {
                console.log("No data found for this device, starting fresh.");
                this.subscriptions = [];
                // Check local storage for migration
                const localData = localStorage.getItem(CONSTANTS.STORAGE_KEY);
                if (localData) {
                    try {
                        this.subscriptions = JSON.parse(localData);
                        await this.save(); // Migrate to cloud
                        console.log("Migrated local data to cloud");
                    } catch (e) {
                        console.error("Migration error", e);
                    }
                }
            }
            this.renderList();
        } catch (error) {
            console.error('Error loading data from Firebase:', error);
            // Fallback to localStorage
            const localData = localStorage.getItem(CONSTANTS.STORAGE_KEY);
            if (localData) {
                try {
                    this.subscriptions = JSON.parse(localData);
                    console.log("Loaded data from localStorage (offline fallback)");
                    this.showToast('Çevrimdışı mod: Yerel veriler yüklendi', 'warning');
                } catch (e) {
                    this.subscriptions = [];
                    this.showToast('Veri yüklenirken hata oluştu', 'error');
                }
            } else {
                this.subscriptions = [];
            }
            this.renderList();
        }
    },

    async save() {
        // Always save to localStorage first (guaranteed)
        localStorage.setItem(CONSTANTS.STORAGE_KEY, JSON.stringify(this.subscriptions));

        try {
            const docRef = db.collection('user_data').doc(this.deviceId);
            await docRef.set({
                subscriptions: this.subscriptions,
                lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
            });
            console.log("Data saved to Firebase");
        } catch (error) {
            console.error('Error saving to Firebase:', error);
            console.log("Data saved to localStorage only (offline)");
        }
    },

    // ========== THEME MANAGEMENT ==========
    loadTheme() {
        const savedTheme = localStorage.getItem(CONSTANTS.THEME_KEY) || 'light';
        document.documentElement.setAttribute('data-theme', savedTheme);
        this.updateThemeIcon(savedTheme);
    },

    toggleDarkMode() {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';

        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem(CONSTANTS.THEME_KEY, newTheme);
        this.updateThemeIcon(newTheme);
        this.showToast(`${newTheme === 'dark' ? 'Karanlık' : 'Aydınlık'} tema aktif`, 'info');
    },

    updateThemeIcon(theme) {
        const icon = document.querySelector('.theme-icon');
        if (icon) {
            icon.textContent = theme === 'dark' ? '☀️' : '🌙';
        }
    },

    // ========== TOAST NOTIFICATIONS ==========
    showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `
            <span class="toast-icon">${CONSTANTS.TOAST_ICONS[type]}</span>
            <span class="toast-message">${this.escapeHtml(message)}</span>
            <button class="toast-close" onclick="this.parentElement.remove()">×</button>
        `;

        container.appendChild(toast);

        setTimeout(() => {
            toast.style.animation = 'slideInRight 0.3s ease reverse';
            setTimeout(() => toast.remove(), 300);
        }, CONSTANTS.TOAST_DURATION);
    },

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    },

    // ========== TAB MANAGEMENT ==========
    switchTab(tabName) {
        document.querySelectorAll('.tab').forEach(t => {
            t.classList.remove('active');
            t.setAttribute('aria-selected', 'false');
        });
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));

        const tabs = ['active', 'completed', 'new'];
        const index = tabs.indexOf(tabName);
        const tabElements = document.querySelectorAll('.tab');
        if (tabElements[index]) {
            tabElements[index].classList.add('active');
            tabElements[index].setAttribute('aria-selected', 'true');
        }

        const page = document.getElementById(tabName + '-page');
        if (page) page.classList.add('active');

        if (tabName !== 'new') this.renderList();
    },

    togglePackageType() {
        const type = document.getElementById('package-type-select')?.value;
        const countPackage = document.getElementById('count-package');
        const lessonCountInput = document.getElementById('lesson-count');
        if (countPackage) {
            countPackage.style.display = type === 'count' ? 'block' : 'none';
        }
        // Dynamic required validation
        if (lessonCountInput) {
            lessonCountInput.required = (type === 'count');
        }
    },

    // ========== FORM HANDLING ==========
    async handleFormSubmit(e) {
        e.preventDefault();

        const type = document.getElementById('package-type-select').value;
        const startDate = document.getElementById('start-date').value;
        const validity = parseInt(document.getElementById('validity-days').value);
        const price = parseFloat(document.getElementById('price').value);

        if (!startDate || !validity || !price) {
            this.showToast('Lütfen tüm alanları doldurun', 'warning');
            return;
        }

        const startObj = new Date(startDate + 'T00:00:00');
        const endObj = new Date(startObj.getTime() + validity * CONSTANTS.MS_PER_DAY);
        const endDate = getLocalDateStr(endObj);

        const newSub = {
            id: Date.now(),
            category: document.getElementById('category').value.trim(),
            price: price,
            startDate: startDate,
            endDate: endDate,
            validityDays: validity,
            type: type,
            totalLessons: type === 'count' ? parseInt(document.getElementById('lesson-count').value) || 0 : 0,
            lessons: [],
            active: true
        };

        if (document.getElementById('first-day-lesson')?.checked) {
            newSub.lessons.push({
                id: generateLessonId(),
                date: startDate,
                startTime: '09:00',
                endTime: '10:00',
                status: 'completed',
                note: 'İlk Ders'
            });
        }

        this.subscriptions.push(newSub);
        await this.save();

        e.target.reset();
        this.setDefaultDate();
        this.switchTab('active');
        this.showToast('Paket başarıyla eklendi', 'success');
    },

    // ========== RENDERING ==========
    async renderList() {
        const activeContainer = document.getElementById('active-subscriptions');
        const completedContainer = document.getElementById('completed-subscriptions');

        if (!activeContainer || !completedContainer) return;

        activeContainer.innerHTML = '';
        completedContainer.innerHTML = '';

        // Update active status and save if changed
        let statusChanged = false;
        this.subscriptions.forEach(sub => {
            if (new Date() > new Date(sub.endDate + 'T23:59:59') && sub.active) {
                sub.active = false;
                statusChanged = true;

                if (sub.type === 'count' && sub.totalLessons > 0) {
                    const usedLessons = sub.lessons.filter(l =>
                        l.status === 'completed' || l.status === 'burned'
                    ).length;

                    const remainingLessons = sub.totalLessons - usedLessons;

                    if (remainingLessons > 0) {
                        const expireDate = sub.endDate;
                        for (let i = 0; i < remainingLessons; i++) {
                            sub.lessons.push({
                                id: generateLessonId(),
                                date: expireDate,
                                startTime: '00:00',
                                endTime: '00:00',
                                status: 'burned',
                                note: 'Paket süresi doldu - Kullanılmadı'
                            });
                        }
                    }
                }
            }
        });

        if (statusChanged) {
            await this.save();
        }

        const sorted = [...this.subscriptions].sort((a, b) =>
            new Date(b.startDate) - new Date(a.startDate)
        );

        const activeFiltered = sorted.filter(sub => {
            const matchesFilter = sub.category.toLowerCase().includes(this.searchFilters.active.toLowerCase());
            return sub.active && matchesFilter;
        });

        const completedFiltered = sorted.filter(sub => {
            const matchesFilter = sub.category.toLowerCase().includes(this.searchFilters.completed.toLowerCase());
            return !sub.active && matchesFilter;
        });

        activeFiltered.forEach(sub => {
            activeContainer.innerHTML += this.renderSubscriptionCard(sub);
        });

        completedFiltered.forEach(sub => {
            completedContainer.innerHTML += this.renderSubscriptionCard(sub);
        });

        if (activeFiltered.length === 0) {
            activeContainer.innerHTML = this.renderEmptyState('Aktif aboneliğiniz yok', '<span style="color: var(--danger)">❌</span>');
        }

        if (completedFiltered.length === 0) {
            completedContainer.innerHTML = this.renderEmptyState('Geçmiş aboneliğiniz yok', '<span style="color: var(--text); opacity: 0.5;">📋</span>');
        }
    },

    renderEmptyState(message, icon) {
        return `
            <div class="empty-state">
                <div class="empty-state-icon">${icon}</div>
                <div class="empty-state-text">${message}</div>
                <div class="empty-state-subtext">Yeni paket eklemek için "Yeni Ekle" sekmesini kullanın</div>
            </div>
        `;
    },

    renderSubscriptionCard(sub) {
        const used = sub.lessons.filter(l => l.status === 'completed' || l.status === 'burned').length;

        let progress = 0;
        let progressText = "";
        let remainingText = "";

        const daysTotal = (new Date(sub.endDate) - new Date(sub.startDate)) / CONSTANTS.MS_PER_DAY;
        const daysLeft = Math.ceil((new Date(sub.endDate) - new Date()) / CONSTANTS.MS_PER_DAY);

        if (sub.type === 'count') {
            progress = (used / sub.totalLessons) * 100;
            progressText = `${used} / ${sub.totalLessons} Ders Kullanıldı`;
            remainingText = `${sub.totalLessons - used} Ders Kaldı`;
        } else {
            const daysUsed = daysTotal - daysLeft;
            progress = (daysUsed / daysTotal) * 100;
            progressText = `${Math.max(0, daysLeft)} Gün Kaldı`;
            remainingText = "Süre Bazlı";
        }

        progress = Math.min(100, Math.max(0, progress));

        return `
            <div class="subscription-card" onclick="app.openDetail(${sub.id})" 
                 style="border-left-color: ${sub.active ? 'var(--primary)' : '#6c757d'}"
                 role="button" tabindex="0">
                <div class="subscription-header">
                    <h3>${this.escapeHtml(sub.category)}</h3>
                    <span style="font-size:0.8em; color:#666">${sub.price.toFixed(2)} ₺</span>
                </div>
                
                <div class="progress-container">
                    <div class="progress-bar" style="width: ${progress}%; background: ${sub.active ? '' : '#999'}"></div>
                </div>
                <div class="progress-text">${progressText}</div>

                <div class="subscription-info">
                    <span>📅 Bitiş: ${new Date(sub.endDate).toLocaleDateString('tr-TR')}</span>
                    <span>📊 ${remainingText}</span>
                </div>
            </div>
        `;
    },

    filterSubscriptions(type) {
        const input = document.getElementById(`search-${type}`);
        if (input) {
            this.searchFilters[type] = input.value;
            this.renderList();
        }
    },

    // ========== DETAIL MODAL ==========
    openDetail(id) {
        this.currentSubId = id;
        const sub = this.subscriptions.find(s => s.id === id);
        if (!sub) return;

        const titleEl = document.getElementById('modal-title');
        if (titleEl) titleEl.textContent = sub.category;

        const renewBtn = document.getElementById('btn-renew');
        if (renewBtn) renewBtn.style.display = sub.active ? 'none' : 'block';

        this.renderModalSummary(sub);
        this.renderFinancials(sub);
        this.calendarDate = new Date();
        this.renderCalendar();
        this.renderLessonList();

        const modal = document.getElementById('detail-modal');
        if (modal) {
            modal.classList.add('active');
            const closeBtn = modal.querySelector('.close-modal');
            if (closeBtn) closeBtn.focus();
        }
    },

    renderModalSummary(sub) {
        const container = document.getElementById('modal-summary');
        if (!container) return;

        const daysTotal = Math.round((new Date(sub.endDate + 'T00:00:00') - new Date(sub.startDate + 'T00:00:00')) / CONSTANTS.MS_PER_DAY);
        const daysLeft = Math.max(0, Math.ceil((new Date(sub.endDate + 'T23:59:59') - new Date()) / CONSTANTS.MS_PER_DAY));
        const used = sub.lessons.filter(l => l.status === 'completed' || l.status === 'burned').length;

        let items = `
            <div class="summary-item">
                <div class="label">Başlangıç</div>
                <div class="value">${new Date(sub.startDate + 'T00:00:00').toLocaleDateString('tr-TR')}</div>
            </div>
            <div class="summary-item">
                <div class="label">Bitiş</div>
                <div class="value">${new Date(sub.endDate + 'T00:00:00').toLocaleDateString('tr-TR')}</div>
            </div>
            <div class="summary-item">
                <div class="label">Kalan Gün</div>
                <div class="value ${daysLeft <= 5 ? 'danger' : ''}">${sub.active ? daysLeft : 0}</div>
            </div>`;

        if (sub.type === 'count') {
            const remaining = sub.totalLessons - used;
            items += `
            <div class="summary-item">
                <div class="label">Kalan Ders</div>
                <div class="value ${remaining <= 2 ? 'danger' : 'success'}">${remaining}</div>
            </div>`;
        }

        container.innerHTML = items;
    },

    renderFinancials(sub) {
        const container = document.getElementById('modal-financials');
        if (!container) return;

        let html = '';

        if (sub.type === 'count' && sub.totalLessons > 0) {
            const unitCost = sub.price / sub.totalLessons;
            const burnedCount = sub.lessons.filter(l => l.status === 'burned').length;
            const burnedMoney = burnedCount * unitCost;

            html += `<span class="badge badge-cost">Ders Başı: ${unitCost.toFixed(2)} ₺</span>`;
            if (burnedMoney > 0) {
                html += `<span class="badge badge-burned">Yanan: ${burnedMoney.toFixed(2)} ₺</span>`;
            }
        } else {
            const days = (new Date(sub.endDate) - new Date(sub.startDate)) / CONSTANTS.MS_PER_DAY;
            const unitCost = sub.price / (days || 1);
            html += `<span class="badge badge-cost">Günlük: ${unitCost.toFixed(2)} ₺</span>`;
        }

        container.innerHTML = html;
    },

    closeModal(id) {
        const modal = document.getElementById(id);
        if (modal) {
            modal.classList.remove('active');
            if (id === 'detail-modal') this.currentSubId = null;
        }
    },

    async deleteCurrentSubscription() {
        if (!this.currentSubId) return;

        const sub = this.subscriptions.find(s => s.id === this.currentSubId);
        if (!sub) return;

        if (confirm(`"${sub.category}" paketini silmek istediğinize emin misiniz?`)) {
            this.subscriptions = this.subscriptions.filter(s => s.id !== this.currentSubId);
            await this.save();
            this.closeModal('detail-modal');
            this.switchTab('active');
            this.showToast('Paket silindi', 'success');
        }
    },

    renewCurrentSubscription() {
        const sub = this.subscriptions.find(s => s.id === this.currentSubId);
        if (!sub) return;

        this.closeModal('detail-modal');
        this.switchTab('new');

        document.getElementById('category').value = sub.category;
        document.getElementById('price').value = sub.price;
        document.getElementById('validity-days').value = sub.validityDays;
        document.getElementById('package-type-select').value = sub.type;
        this.togglePackageType();
        if (sub.type === 'count') {
            document.getElementById('lesson-count').value = sub.totalLessons;
        }
        this.setDefaultDate();

        this.showToast('Bilgiler kopyalandı. Tarihi kontrol edip kaydedin.', 'info');
    },

    // ========== CALENDAR ==========
    changeCalendarMonth(delta) {
        this.calendarDate.setMonth(this.calendarDate.getMonth() + delta);
        this.renderCalendar();
    },

    renderCalendar() {
        const grid = document.getElementById('calendar-grid');
        if (!grid) return;

        grid.innerHTML = '';

        ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].forEach(d => {
            grid.innerHTML += `<div class="calendar-day-header">${d}</div>`;
        });

        const year = this.calendarDate.getFullYear();
        const month = this.calendarDate.getMonth();

        const monthYearEl = document.getElementById('calendar-month-year');
        if (monthYearEl) {
            monthYearEl.textContent = this.calendarDate.toLocaleDateString('tr-TR', {
                month: 'long',
                year: 'numeric'
            });
        }

        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);

        let startPad = firstDay.getDay() - 1;
        if (startPad === -1) startPad = 6;

        for (let i = 0; i < startPad; i++) {
            grid.innerHTML += `<div class="calendar-day empty"></div>`;
        }

        const sub = this.subscriptions.find(s => s.id === this.currentSubId);
        if (!sub) return;

        const todayStr = getLocalDateStr();

        for (let d = 1; d <= lastDay.getDate(); d++) {
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const dayLessons = sub.lessons.filter(l => l.date === dateStr);
            const lesson = dayLessons.length > 0 ? dayLessons[0] : null;

            let classes = 'calendar-day';
            if (dateStr === todayStr) classes += ' today';
            if (lesson) classes += ` has-lesson ${lesson.status}`;

            const onclick = lesson ? `onclick="app.editLesson('${lesson.id || dateStr}')"` : '';
            const tabindex = lesson ? 'tabindex="0"' : '';
            const badge = dayLessons.length > 1 ? `<span style="position:absolute;top:1px;right:3px;font-size:0.55rem;color:var(--primary);font-weight:800;">${dayLessons.length}</span>` : '';

            grid.innerHTML += `<div class="${classes}" ${onclick} ${tabindex} style="position:relative">${d}${badge}</div>`;
        }
    },

    // ========== LESSON MANAGEMENT ==========
    openAddLesson() {
        const titleEl = document.getElementById('action-title');
        if (titleEl) titleEl.textContent = "Yeni Ders Ekle";

        const dateInput = document.getElementById('action-date');
        if (dateInput) dateInput.value = getLocalDateStr();

        const statusGroup = document.getElementById('status-group');
        if (statusGroup) statusGroup.style.display = 'block';

        // Smart default: future = scheduled, today/past = completed
        const statusSelect = document.getElementById('action-status');
        if (statusSelect) {
            this._autoSetStatus(dateInput?.value, statusSelect);
        }

        const noteInput = document.getElementById('action-note');
        if (noteInput) noteInput.value = '';

        const startInput = document.getElementById('action-start');
        if (startInput) startInput.value = '09:00';
        const endInput = document.getElementById('action-end');
        if (endInput) endInput.value = '10:00';

        const deleteBtn = document.getElementById('delete-lesson-btn');
        if (deleteBtn) deleteBtn.style.display = 'none';

        this.editingLessonId = null;

        const modal = document.getElementById('action-modal');
        if (modal) modal.classList.add('active');
    },

    _autoSetStatus(dateStr, selectEl) {
        if (!dateStr || !selectEl) return;
        const today = getLocalDateStr();
        selectEl.value = (dateStr > today) ? 'scheduled' : 'completed';
    },

    editLesson(lessonIdOrDate) {
        const sub = this.subscriptions.find(s => s.id === this.currentSubId);
        if (!sub) return;

        // Support both lesson ID and date-based lookup (backward compat)
        let lesson = sub.lessons.find(l => l.id === lessonIdOrDate);
        if (!lesson) {
            lesson = sub.lessons.find(l => l.date === lessonIdOrDate);
        }
        if (!lesson) return;

        this.editingLessonId = lesson.id || null;

        document.getElementById('action-title').textContent = "Dersi Düzenle";
        document.getElementById('action-date').value = lesson.date;
        document.getElementById('action-start').value = lesson.startTime;
        document.getElementById('action-end').value = lesson.endTime;
        document.getElementById('status-group').style.display = 'block';
        document.getElementById('action-status').value = lesson.status;
        document.getElementById('action-note').value = lesson.note || '';

        const deleteBtn = document.getElementById('delete-lesson-btn');
        if (deleteBtn) deleteBtn.style.display = 'block';

        document.getElementById('action-modal').classList.add('active');
    },

    async saveLessonAction() {
        const sub = this.subscriptions.find(s => s.id === this.currentSubId);
        if (!sub) return;

        const date = document.getElementById('action-date').value;
        const start = document.getElementById('action-start').value;
        const end = document.getElementById('action-end').value;
        const note = document.getElementById('action-note').value.trim();
        const status = document.getElementById('action-status').value;

        if (!date) {
            this.showToast('Lütfen tarih seçin', 'warning');
            return;
        }

        if (this.editingLessonId) {
            // Update existing lesson by ID
            const lessonIndex = sub.lessons.findIndex(l => l.id === this.editingLessonId);
            if (lessonIndex >= 0) {
                sub.lessons[lessonIndex] = {
                    ...sub.lessons[lessonIndex],
                    date,
                    startTime: start,
                    endTime: end,
                    note,
                    status
                };
                this.showToast('Ders güncellendi', 'success');
            }
        } else {
            // Add new lesson with unique ID
            sub.lessons.push({
                id: generateLessonId(),
                date,
                startTime: start,
                endTime: end,
                note,
                status
            });
            this.showToast('Ders eklendi', 'success');
        }

        await this.save();
        this.closeModal('action-modal');
        this.renderCalendar();
        this.renderLessonList();
        this.renderModalSummary(sub);
        this.renderFinancials(sub);
        this.renderList();
    },

    async deleteLesson() {
        const sub = this.subscriptions.find(s => s.id === this.currentSubId);
        if (!sub || !this.editingLessonId) return;

        if (confirm('Bu dersi silmek istediğinize emin misiniz?')) {
            sub.lessons = sub.lessons.filter(l => l.id !== this.editingLessonId);
            await this.save();
            this.closeModal('action-modal');
            this.renderCalendar();
            this.renderLessonList();
            this.renderModalSummary(sub);
            this.renderFinancials(sub);
            this.renderList();
            this.showToast('Ders silindi', 'success');
        }
    },

    renderLessonList() {
        const sub = this.subscriptions.find(s => s.id === this.currentSubId);
        const list = document.getElementById('modal-lessons-list');
        if (!list || !sub) return;

        list.innerHTML = '';

        const sortedLessons = [...sub.lessons].sort((a, b) =>
            new Date(b.date) - new Date(a.date)
        );

        if (sortedLessons.length === 0) {
            list.innerHTML = '<p style="text-align:center; color:#999; padding:20px;">Henüz ders eklenmemiş</p>';
            return;
        }

        sortedLessons.forEach(l => {
            const editId = l.id || l.date;
            list.innerHTML += `
                <div class="lesson-list-item">
                    <div>
                        <strong>${new Date(l.date + 'T00:00:00').toLocaleDateString('tr-TR')}</strong> 
                        <span style="font-size:0.85em; color:var(--text-muted)">(${l.startTime}-${l.endTime})</span>
                        <div style="font-size:0.8em; color:var(--text-muted); margin-top:2px;">${this.escapeHtml(l.note || '')}</div>
                    </div>
                    <div style="display:flex; gap:6px; align-items:center;">
                        <span class="badge badge-${l.status}">${CONSTANTS.STATUS_LABELS[l.status]}</span>
                        <button class="btn btn-outline" style="padding:5px 10px; font-size:0.8em" 
                                onclick="app.editLesson('${editId}')" aria-label="Dersi düzenle">✏️</button>
                    </div>
                </div>
            `;
        });
    },

    // ========== STATISTICS ==========
    openStatsModal() {
        const modal = document.getElementById('stats-modal');
        const content = document.getElementById('stats-content');
        if (!modal || !content) return;

        const stats = this.calculateStats();
        content.innerHTML = this.renderStats(stats);
        modal.classList.add('active');
    },

    calculateStats() {
        const active = this.subscriptions.filter(s => s.active);
        const completed = this.subscriptions.filter(s => !s.active);

        let totalSpent = 0;
        let totalBurned = 0;
        let totalLessons = 0;
        let completedLessons = 0;
        let burnedLessons = 0;

        this.subscriptions.forEach(sub => {
            totalSpent += sub.price;

            sub.lessons.forEach(lesson => {
                totalLessons++;
                if (lesson.status === 'completed') completedLessons++;
                if (lesson.status === 'burned') {
                    burnedLessons++;
                    if (sub.type === 'count' && sub.totalLessons > 0) {
                        totalBurned += sub.price / sub.totalLessons;
                    }
                }
            });
        });

        const attendanceRate = totalLessons > 0
            ? ((completedLessons / totalLessons) * 100).toFixed(1)
            : 0;

        return {
            activeCount: active.length,
            completedCount: completed.length,
            totalSpent: totalSpent.toFixed(2),
            totalBurned: totalBurned.toFixed(2),
            totalLessons,
            completedLessons,
            burnedLessons,
            attendanceRate
        };
    },

    renderStats(stats) {
        return `
            <div class="stats-grid">
                <div class="stat-card">
                    <div class="stat-label">Aktif Paketler</div>
                    <div class="stat-value">${stats.activeCount}</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Tamamlanan Paketler</div>
                    <div class="stat-value">${stats.completedCount}</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Toplam Harcama</div>
                    <div class="stat-value">${stats.totalSpent} ₺</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Yanan Para</div>
                    <div class="stat-value" style="color: var(--danger)">${stats.totalBurned} ₺</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Toplam Ders</div>
                    <div class="stat-value">${stats.totalLessons}</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Tamamlanan Ders</div>
                    <div class="stat-value" style="color: var(--success)">${stats.completedLessons}</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Yakılan Ders</div>
                    <div class="stat-value" style="color: var(--danger)">${stats.burnedLessons}</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Katılım Oranı</div>
                    <div class="stat-value">${stats.attendanceRate}%</div>
                </div>
            </div>
        `;
    },

    // ========== IMPORT/EXPORT ==========
    openImportExport() {
        const modal = document.getElementById('import-export-modal');
        if (modal) modal.classList.add('active');
    },

    exportData() {
        try {
            const dataStr = JSON.stringify(this.subscriptions, null, 2);
            const blob = new Blob([dataStr], { type: 'application/json' });
            const url = URL.createObjectURL(blob);

            const a = document.createElement('a');
            a.href = url;
            a.download = `paket-takip-yedek-${new Date().toISOString().split('T')[0]}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            this.showToast('Veriler başarıyla dışa aktarıldı', 'success');
        } catch (error) {
            console.error('Export error:', error);
            this.showToast('Dışa aktarma sırasında hata oluştu', 'error');
        }
    },

    async importData(event) {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const data = JSON.parse(e.target.result);

                if (!Array.isArray(data)) {
                    throw new Error('Invalid data format');
                }

                if (confirm(`${data.length} paket içe aktarılacak. Mevcut veriler silinecek. Devam edilsin mi?`)) {
                    this.subscriptions = data;
                    await this.save();
                    this.closeModal('import-export-modal');
                    this.showToast('Veriler başarıyla içe aktarıldı', 'success');
                    this.renderList();
                }
            } catch (error) {
                console.error('Import error:', error);
                this.showToast('Geçersiz dosya formatı', 'error');
            }
        };
        reader.readAsText(file);
        event.target.value = '';
    },

    async clearAllData() {
        if (confirm('⚠️ TÜM VERİLER SİLİNECEK! Bu işlem geri alınamaz. Emin misiniz?')) {
            if (confirm('Son kez soruyoruz: Tüm verileri silmek istediğinize emin misiniz?')) {
                this.subscriptions = [];
                await this.save();
                this.closeModal('import-export-modal');
                this.showToast('Tüm veriler silindi', 'info');
                this.renderList();
            }
        }
    }
};

// Initialize app when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => app.init());
} else {
    app.init();
}
