// ==========================================
// CONFIGURATION
// ==========================================
// ⚠️ IMPORTANT: Apna Google Apps Script Web App URL yahan paste karein
// Jab tak URL nahi daaloge, demo/cached data dikhega
const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwU5kCXgQYRGkGGrKzaTQV8TPUV8G01U2BeGkPJtsfnAraXGDka1BnVSumbyd8tHFxgEQ/exec';

// Auto-sync interval (milliseconds) — 5 minutes
const SYNC_INTERVAL = 5 * 60 * 1000;

// LocalStorage keys
const LS_KEY_DATA = 'trust_allData';
const LS_KEY_SYNC = 'trust_lastSync';
const LS_KEY_DONORS = 'trust_donors'; // Legacy donor list

// ==========================================
// PWA Service Worker Registration
// ==========================================
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
            .then((reg) => {
                console.log('[App] SW registered:', reg.scope);
                reg.addEventListener('updatefound', () => {
                    const newWorker = reg.installing;
                    newWorker.addEventListener('statechange', () => {
                        if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                            const banner = document.getElementById('updateBanner');
                            const refreshBtn = document.getElementById('refreshBtn');
                            if (banner) banner.classList.add('show');
                            if (refreshBtn) {
                                refreshBtn.addEventListener('click', () => {
                                    newWorker.postMessage({ type: 'SKIP_WAITING' });
                                });
                            }
                        }
                    });
                });
            })
            .catch((err) => console.log('[App] SW failed:', err));

        let refreshing = false;
        navigator.serviceWorker.addEventListener('controllerchange', () => {
            if (!refreshing) {
                window.location.reload();
                refreshing = true;
            }
        });
    });
}

// ==========================================
// Main App Logic
// ==========================================
document.addEventListener('DOMContentLoaded', () => {

    // --- DOM Elements ---
    const settingsBtn = document.getElementById('settingsBtn');
    const settingsDropdown = document.getElementById('settingsDropdown');
    const openDonorModal = document.getElementById('openDonorModal');
    const donorModal = document.getElementById('donorModal');
    const closeDonorModal = document.getElementById('closeDonorModal');
    const donorNameInput = document.getElementById('donorNameInput');
    const addDonorBtn = document.getElementById('addDonorBtn');
    const donorList = document.getElementById('donorList');

    const menuItems = document.querySelectorAll('.menu-item');
    const viewSections = document.querySelectorAll('.view-section');

    const syncBtn = document.getElementById('syncBtn');
    const syncStatus = document.getElementById('syncStatus');
    const loadingSpinner = document.getElementById('loadingSpinner');
    const ownersList = document.getElementById('ownersList');
    const bookOwnersList = document.getElementById('bookOwnersList');
    const bookDetail = document.getElementById('bookDetail');
    const bookOwnerName = document.getElementById('bookOwnerName');
    const tableHead = document.getElementById('tableHead');
    const tableBody = document.getElementById('tableBody');
    const tableFoot = document.getElementById('tableFoot');
    const backBtn = document.getElementById('backBtn');

    // --- State ---
    let allData = null; // { sheetName: { headers: [...], data: [[...], ...] }, ... }
    let donors = [];
    try {
        donors = JSON.parse(localStorage.getItem(LS_KEY_DONORS)) || [];
    } catch (e) { donors = []; }

    // ==========================================
    // 1. Settings Dropdown
    // ==========================================
    if (settingsBtn && settingsDropdown) {
        settingsBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            settingsDropdown.classList.toggle('show');
        });
        document.addEventListener('click', (e) => {
            if (!settingsDropdown.contains(e.target) && e.target !== settingsBtn) {
                settingsDropdown.classList.remove('show');
            }
        });
    }

    // ==========================================
    // 2. Tab Switching
    // ==========================================
    menuItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            menuItems.forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');

            const tabName = item.textContent.trim();
            viewSections.forEach(view => view.classList.remove('active'));

            if (tabName === 'મુખ્ય પૃષ્ઠ') {
                const el = document.getElementById('view-home');
                if (el) el.classList.add('active');
            } else if (tabName === 'દાતા શ્રી') {
                const el = document.getElementById('view-donors');
                if (el) el.classList.add('active');
            }
        });
    });

    // ==========================================
    // 3. Modal (Legacy Donor Add - settings se)
    // ==========================================
    if (openDonorModal && donorModal) {
        openDonorModal.addEventListener('click', (e) => {
            e.preventDefault();
            if (settingsDropdown) settingsDropdown.classList.remove('show');
            donorModal.classList.add('show');
            renderModalDonors();
            if (donorNameInput) donorNameInput.focus();
        });
    }
    if (closeDonorModal && donorModal) {
        closeDonorModal.addEventListener('click', () => donorModal.classList.remove('show'));
    }
    if (donorModal) {
        donorModal.addEventListener('click', (e) => {
            if (e.target === donorModal) donorModal.classList.remove('show');
        });
    }

    // Modal CRUD
    function saveDonors() {
        localStorage.setItem(LS_KEY_DONORS, JSON.stringify(donors));
    }

    function renderModalDonors() {
        if (!donorList) return;
        donorList.innerHTML = '';
        if (donors.length === 0) {
            donorList.innerHTML = '<li style="text-align:center; color:#666; padding:1rem;">કોઈ દાતા નથી.</li>';
            return;
        }
        donors.forEach((donor, index) => {
            const li = document.createElement('li');
            li.className = 'donor-item';
            li.innerHTML = `
                <span class="donor-name">${donor}</span>
                <div class="action-btns">
                    <button class="action-btn edit-btn" data-index="${index}" title="Edit">✏️</button>
                    <button class="action-btn delete-btn" data-index="${index}" title="Delete">🗑️</button>
                </div>
            `;
            donorList.appendChild(li);
        });
        // Edit
        document.querySelectorAll('.edit-btn').forEach(btn => {
            btn.addEventListener('click', function () {
                const i = parseInt(this.getAttribute('data-index'));
                const newName = prompt('નવું નામ લખો:', donors[i]);
                if (newName !== null && newName.trim() !== '') {
                    donors[i] = newName.trim();
                    saveDonors();
                    renderModalDonors();
                }
            });
        });
        // Delete
        document.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', function () {
                const i = parseInt(this.getAttribute('data-index'));
                if (confirm('શું તમે ખરેખર આ નામ કાઢી નાખવા માંગો છો?')) {
                    donors.splice(i, 1);
                    saveDonors();
                    renderModalDonors();
                }
            });
        });
    }

    function addDonor() {
        if (!donorNameInput) return;
        const name = donorNameInput.value.trim();
        if (name === '') return;
        donors.push(name);
        saveDonors();
        renderModalDonors();
        donorNameInput.value = '';
        donorNameInput.focus();
    }

    if (addDonorBtn) addDonorBtn.addEventListener('click', addDonor);
    if (donorNameInput) {
        donorNameInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') addDonor();
        });
    }

    // ==========================================
    // 4. Google Sheets Data Fetching
    // ==========================================

    // Load cached data from localStorage
    function loadCachedData() {
        try {
            const cached = localStorage.getItem(LS_KEY_DATA);
            if (cached) {
                allData = JSON.parse(cached);
                return true;
            }
        } catch (e) {
            console.log('[App] Cache read error:', e);
        }
        return false;
    }

    // Save data to localStorage
    function saveCachedData() {
        try {
            localStorage.setItem(LS_KEY_DATA, JSON.stringify(allData));
            localStorage.setItem(LS_KEY_SYNC, new Date().toISOString());
        } catch (e) {
            console.log('[App] Cache write error:', e);
        }
    }

    // Fetch all data from Google Sheets
    async function fetchAllData() {
        if (!APPS_SCRIPT_URL) {
            console.log('[App] No Apps Script URL configured');
            return false;
        }

        try {
            const url = APPS_SCRIPT_URL + '?action=getAll';
            const response = await fetch(url);
            const json = await response.json();

            if (json.status === 'ok' && json.allData) {
                allData = json.allData;
                saveCachedData();
                return true;
            } else {
                console.log('[App] API Error:', json.message);
                return false;
            }
        } catch (err) {
            console.log('[App] Fetch error:', err);
            return false;
        }
    }

    // ==========================================
    // 5. Render Book Owners List
    // ==========================================
    function renderBookOwners() {
        if (!ownersList) return;
        ownersList.innerHTML = '';

        if (!allData || Object.keys(allData).length === 0) {
            ownersList.innerHTML = `
                <div class="empty-state">
                    <div class="emoji">📋</div>
                    <p>કોઈ ડેટા નથી.</p>
                    <p style="font-size:0.9rem; margin-top:0.5rem;">Google Sheet connect karein ya 🔄 Sync dabayein.</p>
                </div>
            `;
            return;
        }

        const sheetNames = Object.keys(allData);
        sheetNames.forEach((name) => {
            const li = document.createElement('li');
            li.className = 'owner-item';
            li.innerHTML = `<span>${name}</span><span class="arrow">›</span>`;
            li.addEventListener('click', () => showBookDetail(name));
            ownersList.appendChild(li);
        });
    }

    // ==========================================
    // 6. Show Book Detail (Table)
    // ==========================================
    function showBookDetail(ownerName) {
        if (!allData || !allData[ownerName]) return;

        const bookData = allData[ownerName];

        // Switch view
        if (bookOwnersList) bookOwnersList.style.display = 'none';
        if (bookDetail) bookDetail.style.display = 'block';
        if (bookOwnerName) bookOwnerName.textContent = ownerName;

        // Render table headers (from Row 6)
        if (tableHead) {
            tableHead.innerHTML = '';
            if (bookData.headers && bookData.headers.length > 0) {
                const tr = document.createElement('tr');
                bookData.headers.forEach(header => {
                    const th = document.createElement('th');
                    th.textContent = header || '';
                    tr.appendChild(th);
                });
                tableHead.appendChild(tr);
            }
        }

        // Render table body (from Row 7+)
        if (tableBody) {
            tableBody.innerHTML = '';
            if (bookData.data && bookData.data.length > 0) {
                bookData.data.forEach(row => {
                    const tr = document.createElement('tr');
                    row.forEach(cell => {
                        const td = document.createElement('td');
                        td.textContent = (cell !== null && cell !== undefined) ? cell : '';
                        tr.appendChild(td);
                    });
                    tableBody.appendChild(tr);
                });
            } else {
                const tr = document.createElement('tr');
                const td = document.createElement('td');
                td.colSpan = (bookData.headers || []).length || 8;
                td.style.textAlign = 'center';
                td.style.padding = '2rem';
                td.style.color = '#666';
                td.textContent = 'કોઈ ડેટા નથી.';
                tr.appendChild(td);
                tableBody.appendChild(tr);
            }
        }

        // Render total row (sum of રકમ column)
        if (tableFoot && bookData.headers && bookData.data) {
            tableFoot.innerHTML = '';
            
            // Find the amount column index (રકમ)
            let amountColIndex = -1;
            for (let i = 0; i < bookData.headers.length; i++) {
                const h = (bookData.headers[i] || '').toString().trim();
                if (h === 'રકમ' || h.toLowerCase() === 'amount') {
                    amountColIndex = i;
                    break;
                }
            }

            if (amountColIndex >= 0 && bookData.data.length > 0) {
                let total = 0;
                bookData.data.forEach(row => {
                    let val = (row[amountColIndex] !== null && row[amountColIndex] !== undefined) ? row[amountColIndex].toString().replace(/,/g, '') : '0';
                    const num = parseFloat(val);
                    if (!isNaN(num)) total += num;
                });

                const tr = document.createElement('tr');
                for (let i = 0; i < bookData.headers.length; i++) {
                    const td = document.createElement('td');
                    if (i === amountColIndex) {
                        td.textContent = '₹ ' + total.toLocaleString('en-IN');
                    } else if (i === amountColIndex - 1) {
                        td.textContent = 'કુલ (Total)';
                    } else {
                        td.textContent = '';
                    }
                    tr.appendChild(td);
                }
                tableFoot.appendChild(tr);
            }
        }
    }

    // Back button
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            if (bookDetail) bookDetail.style.display = 'none';
            if (bookOwnersList) bookOwnersList.style.display = 'block';
        });
    }

    // ==========================================
    // 7. Sync Logic
    // ==========================================
    function showLoading(show) {
        if (loadingSpinner) {
            loadingSpinner.classList.toggle('hidden', !show);
        }
        if (ownersList) {
            ownersList.style.display = show ? 'none' : '';
        }
    }

    function updateSyncStatus(msg) {
        if (syncStatus) syncStatus.textContent = msg;
    }

    function getLastSyncText() {
        const lastSync = localStorage.getItem(LS_KEY_SYNC);
        if (!lastSync) return 'ક્યારેય sync નથી થયું';
        const date = new Date(lastSync);
        const now = new Date();
        const diffMs = now - date;
        const diffMin = Math.floor(diffMs / 60000);

        if (diffMin < 1) return 'હમણાં sync થયું';
        if (diffMin < 60) return diffMin + ' min પહેલાં sync';
        const diffHr = Math.floor(diffMin / 60);
        if (diffHr < 24) return diffHr + ' hr પહેલાં sync';
        return date.toLocaleDateString('gu-IN');
    }

    async function doSync(isManual) {
        if (!APPS_SCRIPT_URL) {
            updateSyncStatus('⚠️ Google Sheet URL set નથી');
            showLoading(false);
            renderBookOwners();
            return;
        }

        if (isManual && syncBtn) {
            syncBtn.classList.add('syncing');
        }
        updateSyncStatus('🔄 Sync થઈ રહ્યું છે...');

        const success = await fetchAllData();

        if (success) {
            updateSyncStatus('✅ ' + getLastSyncText());
        } else {
            updateSyncStatus('❌ Sync fail — ' + getLastSyncText());
        }

        if (syncBtn) syncBtn.classList.remove('syncing');
        showLoading(false);
        renderBookOwners();
    }

    // Sync button click
    if (syncBtn) {
        syncBtn.addEventListener('click', () => doSync(true));
    }

    // Auto-sync every 5 minutes
    setInterval(() => doSync(false), SYNC_INTERVAL);

    // ==========================================
    // 8. Initial Load
    // ==========================================
    function init() {
        // Try loading from cache first
        const hasCached = loadCachedData();

        if (hasCached) {
            showLoading(false);
            renderBookOwners();
            updateSyncStatus(getLastSyncText());
            // Background sync
            doSync(false);
        } else {
            showLoading(true);
            doSync(false);
        }
    }

    init();
});
