/**
 * ==============================================================================
 * MARCH FOR VICTORY - CORE DASHBOARD APPLICATION LOGIC
 * File : js/app.js (v4.1 - 10-Column Schema + Legacy Shift Recovery)
 * ==============================================================================
 */

const DEFAULT_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwE2PH0pX90TAq5SDEG-e2qJtjPHeekQIUz9oBkh3DkuP0-A4sHv-XgmpFaDaXY5vUV/exec";

const KNOWN_SECTIONS = new Map([
    ['field commander', 'Field Commander'],
    ['brass', 'Brass'],
    ['battery', 'Battery'],
    ['pit percussion', 'Pit Percussion'],
    ['color guard', 'Color Guard']
]);

function getAppScriptUrl() {
    const savedUrl = localStorage.getItem('mb_setting_script');
    return savedUrl && savedUrl.trim() !== '' ? savedUrl : DEFAULT_SCRIPT_URL;
}

function getLocalDateString() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function getFormattedLocalDateTime() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function pickField(obj, keys) {
    if (!obj || typeof obj !== 'object') return '';
    for (const k of keys) {
        if (obj[k] !== undefined && obj[k] !== null && String(obj[k]).trim() !== '') {
            return String(obj[k]).replace(/^'/, '').trim();
        }
    }
    return '';
}

function normalizeSectionName(section) {
    const raw = String(section || '').trim();
    if (!raw) return '';
    return KNOWN_SECTIONS.get(raw.toLowerCase()) || raw;
}

function isKnownSection(value) {
    return KNOWN_SECTIONS.has(String(value || '').trim().toLowerCase());
}

function looksLikeEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

function looksLikeNimOrPhone(value) {
    return /^[0-9+\-\s]{6,}$/.test(String(value || '').trim());
}

function getPlayerFields(p) {
    let id = pickField(p, ['Id', 'ID', 'id']);
    let nama = pickField(p, ['Nama', 'NAMA', 'nama']);
    let namaPanggilan = pickField(p, ['NamaPanggilan', 'NAMA PANGGILAN', 'nama_panggilan']);
    let section = pickField(p, ['Section', 'SECTION', 'section']);
    let nim = pickField(p, ['NIM', 'Nim', 'nim']);
    let email = pickField(p, ['Email', 'EMAIL', 'email']);
    let kampus = pickField(p, ['Kampus', 'KAMPUS', 'kampus']);
    let fakultas = pickField(p, ['Fakultas', 'FAKULTAS', 'fakultas']);
    let programStudi = pickField(p, ['ProgramStudi', 'PROGRAM STUDI', 'program_studi']);
    let noHandphone = pickField(p, ['NoHandphone', 'NO. HANDPHONE', 'NO HP', 'no_handphone']);

    // Pulihkan baris berformat 5 kolom lama yang terbaca sebagai 10 kolom (seperti pada screenshot)
    const isLegacyShifted =
        !namaPanggilan &&
        !isKnownSection(section) &&
        isKnownSection(nim) &&
        !looksLikeEmail(email) &&
        !kampus &&
        !fakultas &&
        !programStudi &&
        !noHandphone;

    if (isLegacyShifted) {
        namaPanggilan = section;
        section = nim;
        nim = email;
        email = '';
    }

    // Jika NIM justru berisi email dan Email kosong
    if (!looksLikeEmail(email) && looksLikeEmail(nim)) {
        const tmp = email;
        email = nim;
        nim = tmp;
    }

    return {
        Id: id,
        Nama: nama,
        NamaPanggilan: namaPanggilan,
        Section: normalizeSectionName(section),
        NIM: looksLikeNimOrPhone(nim) ? nim : nim,
        Email: email,
        Kampus: kampus,
        Fakultas: fakultas,
        ProgramStudi: programStudi,
        NoHandphone: noHandphone
    };
}

function buildPlayerPayload(p) {
    const f = getPlayerFields(p);
    return {
        Id: f.Id,
        Nama: f.Nama,
        NamaPanggilan: f.NamaPanggilan,
        Section: f.Section,
        NIM: f.NIM,
        Email: f.Email,
        Kampus: f.Kampus,
        Fakultas: f.Fakultas,
        ProgramStudi: f.ProgramStudi,
        NoHandphone: f.NoHandphone
    };
}

// ==========================================
// 1. UI HELPER & TOAST NOTIFICATION
// ==========================================
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    const bgClass = type === 'success' ? 'bg-emerald-600' : (type === 'error' ? 'bg-red-600' : 'bg-slate-800');
    const icon = type === 'success' ? '✅' : (type === 'error' ? '⚠️' : 'ℹ️');

    toast.className = `${bgClass} text-white px-4 py-3 rounded-xl shadow-2xl text-xs sm:text-sm font-bold transform transition-all duration-300 translate-y-10 opacity-0 flex items-center gap-2 max-w-sm w-full mx-auto sm:mx-0 pointer-events-auto`;
    toast.innerHTML = `<span>${icon}</span> <span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => { toast.classList.remove('translate-y-10', 'opacity-0'); toast.classList.add('translate-y-0', 'opacity-100'); }, 10);
    setTimeout(() => { toast.classList.remove('translate-y-0', 'opacity-100'); toast.classList.add('translate-y-10', 'opacity-0'); setTimeout(() => toast.remove(), 300); }, 3000);
}

function setButtonLoading(button, isLoading, loadingText = "Memproses...") {
    if (!button) return;
    if (isLoading) {
        button.disabled = true;
        button.dataset.originalHtml = button.innerHTML;
        button.classList.add('opacity-65', 'cursor-not-allowed');
        button.innerHTML = `<svg class="animate-spin -ml-1 mr-2 h-4 w-4 text-white inline" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> ${escapeHtml(loadingText)}`;
    } else {
        button.disabled = false;
        button.classList.remove('opacity-65', 'cursor-not-allowed');
        if (button.dataset.originalHtml) button.innerHTML = button.dataset.originalHtml;
    }
}

function switchTab(targetId) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
    const targetElement = document.getElementById('tab-' + targetId);
    if (targetElement) targetElement.classList.remove('hidden');

    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('bg-white', 'text-maroon', 'shadow');
        btn.classList.add('text-white', 'hover:bg-red-900');
        if (btn.getAttribute('data-target') === targetId) {
            btn.classList.add('bg-white', 'text-maroon', 'shadow');
            btn.classList.remove('text-white', 'hover:bg-red-900');
        }
    });

    if (targetId === 'players') loadPlayersTable();
    if (targetId === 'qr') loadQRTable();
    if (targetId === 'report') {
        const reportDateEl = document.getElementById('reportDate');
        if (reportDateEl) reportDateEl.value = getLocalDateString();
        loadReportData(true);
    }
    if (targetId === 'setting') loadSettingsFromCloud(false);
}

// ==========================================
// 2. MASTER PLAYER MANAGEMENT
// ==========================================
function getStoredPlayers() {
    try {
        const raw = JSON.parse(localStorage.getItem('mb_players')) || [];
        return Array.isArray(raw) ? raw.map(getPlayerFields).filter(p => p.Id || p.Nama) : [];
    } catch (e) {
        return [];
    }
}

function saveStoredPlayers(players) {
    const normalized = (Array.isArray(players) ? players : []).map(getPlayerFields);
    localStorage.setItem('mb_players', JSON.stringify(normalized));
}

async function syncPlayersFromCloud(showAlert = false) {
    const scriptUrl = getAppScriptUrl();
    if (!scriptUrl) return;
    try {
        const response = await fetch(`${scriptUrl}?action=getPlayers`);
        const result = await response.json();
        if (result.result === 'success' && Array.isArray(result.data)) {
            saveStoredPlayers(result.data);
            loadPlayersTable();
            loadQRTable();
            if (showAlert) showToast("Data player direfresh dari Cloud!", "success");
        }
    } catch (e) {
        if (showAlert) showToast("Gagal terhubung ke Cloud.", "error");
    }
}

function manualRefreshPlayers() { syncPlayersFromCloud(true); }

const addPlayerForm = document.getElementById('addPlayerForm');
if (addPlayerForm) {
    addPlayerForm.addEventListener('submit', function (e) {
        e.preventDefault();
        const submitBtn = this.querySelector('button[type="submit"]');
        setButtonLoading(submitBtn, true, "Menyimpan...");

        const entry = getPlayerFields({
            Id: document.getElementById('pId')?.value,
            Nama: document.getElementById('pName')?.value,
            NamaPanggilan: document.getElementById('pNickname')?.value,
            Section: document.getElementById('pSection')?.value,
            NIM: document.getElementById('pNim')?.value,
            Email: document.getElementById('pEmail')?.value,
            Kampus: document.getElementById('pCampus')?.value,
            Fakultas: document.getElementById('pFaculty')?.value,
            ProgramStudi: document.getElementById('pMajor')?.value,
            NoHandphone: document.getElementById('pPhone')?.value
        });

        let players = getStoredPlayers();
        if (players.some(p => p.Id.toUpperCase() === entry.Id.toUpperCase())) {
            showToast("Error: ID Player sudah terdaftar!", "error");
            setButtonLoading(submitBtn, false);
            return;
        }

        players.push(entry);
        saveStoredPlayers(players);
        showToast("Data player berhasil disimpan!", "success");
        this.reset();
        loadPlayersTable();
        loadQRTable();
        setButtonLoading(submitBtn, false);

        const scriptUrl = getAppScriptUrl();
        if (scriptUrl) {
            const params = new URLSearchParams({
                action: 'savePlayer',
                id: entry.Id,
                nama: entry.Nama,
                namaPanggilan: entry.NamaPanggilan,
                section: entry.Section,
                nim: entry.NIM,
                email: entry.Email,
                kampus: entry.Kampus,
                fakultas: entry.Fakultas,
                programStudi: entry.ProgramStudi,
                noHandphone: entry.NoHandphone
            });
            fetch(`${scriptUrl}?${params.toString()}`).catch(() => {});
        }
    });
}

function handleExcelUpload() {
    const fileInput = document.getElementById('excelFile');
    const file = fileInput?.files?.[0];
    if (!file) { showToast("Pilih file Excel (.xlsx) terlebih dahulu!", "error"); return; }

    const reader = new FileReader();
    reader.onload = function (e) {
        try {
            const data = new Uint8Array(e.target.result);
            const workbook = XLSX.read(data, { type: 'array' });
            const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
            const jsonData = XLSX.utils.sheet_to_json(firstSheet);

            let players = getStoredPlayers();
            let countAdded = 0;
            const scriptUrl = getAppScriptUrl();

            jsonData.forEach(row => {
                const entry = getPlayerFields({
                    Id: row.ID ?? row.Id ?? row.id,
                    Nama: row.NAMA ?? row.Nama ?? row.nama,
                    NamaPanggilan: row['NAMA PANGGILAN'] ?? row.NamaPanggilan ?? row.nama_panggilan,
                    Section: (row.SECTION ?? row.Section ?? row.section) || 'Brass',
                    NIM: row.NIM ?? row.Nim ?? row.nim,
                    Email: row.EMAIL ?? row.Email ?? row.email,
                    Kampus: row.KAMPUS ?? row.Kampus ?? row.kampus,
                    Fakultas: row.FAKULTAS ?? row.Fakultas ?? row.fakultas,
                    ProgramStudi: row['PROGRAM STUDI'] ?? row.ProgramStudi ?? row.program_studi,
                    NoHandphone: row['NO. HANDPHONE'] ?? row.NoHandphone ?? row.no_handphone
                });

                if (entry.Id && entry.Nama && !players.some(p => p.Id.toUpperCase() === entry.Id.toUpperCase())) {
                    players.push(entry);
                    countAdded++;
                    if (scriptUrl) {
                        const params = new URLSearchParams({
                            action: 'savePlayer',
                            id: entry.Id,
                            nama: entry.Nama,
                            namaPanggilan: entry.NamaPanggilan,
                            section: entry.Section,
                            nim: entry.NIM,
                            email: entry.Email,
                            kampus: entry.Kampus,
                            fakultas: entry.Fakultas,
                            programStudi: entry.ProgramStudi,
                            noHandphone: entry.NoHandphone
                        });
                        fetch(`${scriptUrl}?${params.toString()}`).catch(() => {});
                    }
                }
            });

            saveStoredPlayers(players);
            showToast(`Berhasil mengimpor ${countAdded} data player!`, "success");
            fileInput.value = '';
            loadPlayersTable();
            loadQRTable();
        } catch (err) {
            showToast("Gagal membaca file Excel.", "error");
        }
    };
    reader.readAsArrayBuffer(file);
}

function loadPlayersTable() {
    const tbody = document.getElementById('playerTableBody');
    if (!tbody) return;
    const searchVal = (document.getElementById('filterPlayerSearch')?.value || '').toLowerCase();
    const sectionVal = normalizeSectionName(document.getElementById('filterPlayerSection')?.value || '');
    const players = getStoredPlayers();

    const filtered = players.filter(p => {
        const matchSearch = !searchVal || p.Id.toLowerCase().includes(searchVal) || p.Nama.toLowerCase().includes(searchVal);
        const matchSection = !sectionVal || normalizeSectionName(p.Section) === sectionVal;
        return matchSearch && matchSection;
    });

    tbody.innerHTML = '';
    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="p-4 text-center text-slate-400">Tidak ada data yang cocok.</td></tr>`;
        return;
    }

    filtered.forEach(p => {
        const sec = normalizeSectionName(p.Section) || '-';
        const tr = document.createElement('tr');
        tr.className = "border-b hover:bg-slate-50";
        tr.innerHTML = `
            <td class="p-3 font-mono font-bold whitespace-nowrap">${escapeHtml(p.Id)}</td>
            <td class="p-3 whitespace-nowrap">${escapeHtml(p.Nama)}</td>
            <td class="p-3 whitespace-nowrap"><span class="px-2.5 py-1 rounded-full text-xs font-semibold ${getSectionBadgeClass(sec)}">${escapeHtml(sec)}</span></td>
            <td class="p-3 font-mono text-xs whitespace-nowrap">${escapeHtml(p.NIM || '-')}</td>
            <td class="p-3 text-xs text-slate-500 whitespace-nowrap">${escapeHtml(p.Email || '-')}</td>
            <td class="p-3 text-center whitespace-nowrap"><button data-delete-id="${escapeHtml(p.Id)}" class="btn-delete-player bg-red-500 text-white px-2.5 py-1 rounded-lg text-xs hover:bg-red-600 font-bold shadow-sm">🗑️ Hapus</button></td>
        `;
        tbody.appendChild(tr);
    });
}

document.addEventListener('click', function (e) {
    const delBtn = e.target.closest('.btn-delete-player');
    if (delBtn) deletePlayer(delBtn.dataset.deleteId, delBtn);

    const qrBtn = e.target.closest('.btn-download-qr');
    if (qrBtn && qrBtn.dataset.player) {
        try {
            previewAndDownloadQR(JSON.parse(decodeURIComponent(qrBtn.dataset.player)));
        } catch (err) {
            showToast("Gagal membuka data QR.", "error");
        }
    }
});

function deletePlayer(id) {
    if (!confirm(`Yakin ingin menghapus player ${id}?`)) return;
    saveStoredPlayers(getStoredPlayers().filter(p => p.Id !== id));
    loadPlayersTable();
    loadQRTable();
    const scriptUrl = getAppScriptUrl();
    if (scriptUrl) fetch(`${scriptUrl}?action=deletePlayer&id=${encodeURIComponent(id)}`).catch(() => {});
}

function getSectionBadgeClass(section) {
    switch (normalizeSectionName(section)) {
        case 'Field Commander': return 'bg-amber-100 text-amber-800 border border-amber-300 whitespace-nowrap inline-block';
        case 'Brass': return 'bg-blue-100 text-blue-800 border border-blue-300 whitespace-nowrap inline-block';
        case 'Battery': return 'bg-red-100 text-red-800 border border-red-300 whitespace-nowrap inline-block';
        case 'Pit Percussion': return 'bg-pink-100 text-pink-800 border border-pink-300 whitespace-nowrap inline-block';
        case 'Color Guard': return 'bg-emerald-100 text-emerald-800 border border-emerald-300 whitespace-nowrap inline-block';
        default: return 'bg-slate-100 text-slate-800 border border-slate-300 whitespace-nowrap inline-block';
    }
}

function getStatusBadgeClass(status) {
    switch (status) {
        case 'Hadir': return 'bg-emerald-100 text-emerald-800 font-bold border border-emerald-300 whitespace-nowrap inline-block';
        case 'Terlambat': return 'bg-amber-100 text-amber-800 font-bold border border-amber-300 whitespace-nowrap inline-block';
        case 'Izin': return 'bg-orange-100 text-orange-800 font-bold border border-orange-300 whitespace-nowrap inline-block';
        case 'Sakit': return 'bg-slate-200 text-slate-700 font-bold border border-slate-300 whitespace-nowrap inline-block';
        case 'Alpa': return 'bg-red-100 text-red-800 font-bold border border-red-300 whitespace-nowrap inline-block';
        default: return 'bg-slate-100 text-slate-800 font-bold border border-slate-300 whitespace-nowrap inline-block';
    }
}

// ==========================================
// 3. QR GENERATOR & EXPORT PDF LIST
// ==========================================
function generateQRCodeWithLogo(playerData, callback) {
    if (typeof QRCode === 'undefined') { callback(null); return; }
    const jsonString = JSON.stringify(buildPlayerPayload(playerData));
    const tempDiv = document.createElement('div');
    tempDiv.style.display = 'none';
    document.body.appendChild(tempDiv);

    try {
        new QRCode(tempDiv, {
            text: jsonString,
            width: 400,
            height: 400,
            colorDark: "#800000",
            colorLight: "#ffffff",
            correctLevel: QRCode.CorrectLevel.H
        });
    } catch (err) {
        document.body.removeChild(tempDiv);
        callback(null);
        return;
    }

    setTimeout(() => {
        const qrCanvas = tempDiv.querySelector('canvas');
        if (!qrCanvas) { document.body.removeChild(tempDiv); callback(null); return; }

        const padding = 40;
        const finalCanvas = document.createElement('canvas');
        finalCanvas.width = qrCanvas.width + (padding * 2);
        finalCanvas.height = qrCanvas.height + (padding * 2);
        const ctx = finalCanvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, finalCanvas.width, finalCanvas.height);
        ctx.drawImage(qrCanvas, padding, padding);

        const cleanupAndFinish = (url) => {
            if (tempDiv.parentNode) document.body.removeChild(tempDiv);
            callback(url);
        };

        const logoImg = new Image();
        logoImg.crossOrigin = "anonymous";
        logoImg.src = "1.png";
        logoImg.onload = function () {
            const maxLogoSize = qrCanvas.width / 4;
            let logoW = logoImg.width, logoH = logoImg.height;
            if (logoW > maxLogoSize || logoH > maxLogoSize) {
                if (logoW > logoH) { logoH = (maxLogoSize / logoW) * logoH; logoW = maxLogoSize; }
                else { logoW = (maxLogoSize / logoH) * logoW; logoH = maxLogoSize; }
            }
            try {
                ctx.drawImage(logoImg, padding + (qrCanvas.width - logoW) / 2, padding + (qrCanvas.height - logoH) / 2, logoW, logoH);
                cleanupAndFinish(finalCanvas.toDataURL("image/png"));
            } catch (err) {
                try { cleanupAndFinish(qrCanvas.toDataURL("image/png")); }
                catch (e2) { cleanupAndFinish(null); }
            }
        };
        logoImg.onerror = function () {
            try { cleanupAndFinish(finalCanvas.toDataURL("image/png")); }
            catch (err) { cleanupAndFinish(null); }
        };
    }, 250);
}

function loadQRTable() {
    const tbody = document.getElementById('qrTableBody');
    if (!tbody) return;
    const searchVal = (document.getElementById('filterQrSearch')?.value || '').toLowerCase();
    const sectionVal = normalizeSectionName(document.getElementById('filterQrSection')?.value || '');
    const players = getStoredPlayers();
    tbody.innerHTML = '';

    if (players.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="p-4 text-center text-slate-400">Tidak ada data player.</td></tr>`;
        return;
    }

    const filtered = players.filter(p =>
        (!searchVal || p.Id.toLowerCase().includes(searchVal) || p.Nama.toLowerCase().includes(searchVal)) &&
        (!sectionVal || normalizeSectionName(p.Section) === sectionVal)
    );

    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="p-4 text-center text-slate-400">Tidak ada player yang cocok.</td></tr>`;
        return;
    }

    filtered.forEach(p => {
        const sec = normalizeSectionName(p.Section) || '-';
        const encoded = encodeURIComponent(JSON.stringify(buildPlayerPayload(p)));
        const tr = document.createElement('tr');
        tr.className = "border-b hover:bg-slate-50";
        tr.innerHTML = `
            <td class="p-3 font-mono font-bold whitespace-nowrap">${escapeHtml(p.Id)}</td>
            <td class="p-3 whitespace-nowrap">${escapeHtml(p.Nama)}</td>
            <td class="p-3 whitespace-nowrap"><span class="px-2.5 py-1 rounded-full text-xs font-semibold ${getSectionBadgeClass(sec)}">${escapeHtml(sec)}</span></td>
            <td class="p-3 text-center whitespace-nowrap"><button data-player="${encoded}" class="btn-download-qr btn-maroon px-3 py-1.5 rounded-lg text-xs font-bold">📥 Download QR</button></td>
        `;
        tbody.appendChild(tr);
    });
}

function previewAndDownloadQR(player) {
    const p = getPlayerFields(player);
    showToast(`Membuat QR untuk ${p.Nama}...`, "success");
    generateQRCodeWithLogo(p, function (dataUrl) {
        if (!dataUrl) return showToast("Gagal membuat QR.", "error");
        const win = window.open("", "_blank");
        if (!win) return showToast("Pop-up diblokir browser. Izinkan pop-up untuk preview.", "error");
        win.document.write(`<html><head><title>Cetak - ${escapeHtml(p.Nama)}</title><script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script></head><body class="bg-slate-900 flex items-center justify-center min-h-screen p-4"><div class="bg-slate-100 p-8 rounded-3xl shadow-xl text-center max-w-sm w-full space-y-4"><h2 class="text-xs font-bold text-amber-600 uppercase">Marching Band UMM</h2><h1 class="text-2xl font-black text-[#800000]">${escapeHtml(p.Nama)}</h1><p class="text-xs font-mono font-bold text-amber-600">ID: ${escapeHtml(p.Id)}</p><div class="flex justify-center p-2 bg-white rounded-2xl border"><img src="${dataUrl}" class="w-48 h-48 object-contain"></div><a href="${dataUrl}" download="QR_${escapeHtml(p.Id)}.png" class="block w-full bg-[#800000] text-white py-3 rounded-xl font-bold">💾 Download Gambar</a></div></body></html>`);
        win.document.close();
    });
}

async function downloadAllQRZip() {
    const players = getStoredPlayers();
    if (players.length === 0) return showToast("Tidak ada data player.", "error");
    if (typeof JSZip === 'undefined' || typeof saveAs === 'undefined') {
        return showToast("Library ZIP belum termuat. Refresh halaman.", "error");
    }

    showToast(`Menyiapkan ZIP (${players.length} QR)...`, "info");
    const zip = new JSZip();
    const folder = zip.folder("qr_codes");
    let addedCount = 0;

    for (const p of players) {
        await new Promise(resolve => {
            let done = false;
            const timer = setTimeout(() => { if (!done) { done = true; resolve(); } }, 3000);
            try {
                generateQRCodeWithLogo(p, dataUrl => {
                    if (done) return;
                    done = true;
                    clearTimeout(timer);
                    if (dataUrl && dataUrl.startsWith("data:image/png;base64,")) {
                        const safeId = (p.Id || 'member').replace(/[^a-zA-Z0-9_-]/g, '_');
                        folder.file(`qr_${safeId}.png`, dataUrl.split(",")[1], { base64: true });
                        addedCount++;
                    }
                    resolve();
                });
            } catch (err) {
                if (!done) { done = true; clearTimeout(timer); resolve(); }
            }
        });
    }

    if (addedCount === 0) {
        return showToast("Gagal membuat gambar QR untuk ZIP (cek CORS 1.png / console).", "error");
    }

    try {
        const blob = await zip.generateAsync({ type: "blob" });
        saveAs(blob, "QR_Codes_MBUMM.zip");
        showToast(`Berhasil mengunduh ${addedCount} QR dalam ZIP!`, "success");
    } catch (err) {
        console.error("ZIP Error:", err);
        showToast("Gagal mengunduh file ZIP.", "error");
    }
}

function copyPortalLink() {
    const url = window.location.href.replace(/\/[^/]*$/, '/portal.html');
    navigator.clipboard.writeText(url).then(() => showToast("Link Portal disalin!", "success"));
}

function exportQRPDF() {
    const players = getStoredPlayers();
    if (players.length === 0) return showToast("Tidak ada data untuk diekspor!", "error");
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    doc.setFontSize(14); doc.setTextColor(128, 0, 0);
    doc.text("Kamus Daftar ID Anggota Marching Band UMM", 14, 15);
    doc.setFontSize(10); doc.setTextColor(100, 100, 100);
    doc.text("Gunakan PDF ini untuk melihat ID Anggota sebelum generate QR.", 14, 22);

    const tableColumn = ["Nomor ID", "Nama Anggota", "Section"];
    const tableRows = players.map(p => [p.Id, p.Nama, normalizeSectionName(p.Section) || '-']);
    doc.autoTable({ head: [tableColumn], body: tableRows, startY: 28, theme: 'grid', headStyles: { fillColor: [128, 0, 0] } });
    doc.save("Kamus_ID_Anggota_MBUMM.pdf");
    showToast("PDF Daftar ID berhasil diunduh!", "success");
}

// ==========================================
// 4. CLOUD SETTING (MULTI-ALARM SCHEDULE) v4
// ==========================================
function getSchedules() {
    try { return JSON.parse(localStorage.getItem('mb_schedules')) || []; }
    catch (e) { return []; }
}

function saveSchedulesLocally(schedules) {
    localStorage.setItem('mb_schedules', JSON.stringify(schedules));
}

async function saveSchedulesToCloud(schedules) {
    saveSchedulesLocally(schedules);
    const scriptUrl = getAppScriptUrl();
    if (scriptUrl) {
        try {
            await fetch(`${scriptUrl}?action=saveSettings`, {
                method: 'POST',
                body: new URLSearchParams({ schedules: JSON.stringify(schedules) })
            });
        } catch (e) { console.log("Gagal sinkron jadwal ke cloud, tersimpan lokal."); }
    }
    updateDashboardStatusBanner();
    renderSchedules();
}

function renderSchedules() {
    const area = document.getElementById('scheduleListArea');
    if (!area) return;
    const schedules = [...getSchedules()].sort((a, b) => new Date(a.date) - new Date(b.date));

    if (schedules.length === 0) {
        area.innerHTML = '<p class="text-center text-xs text-slate-400 py-4">Belum ada alarm jadwal tersimpan. Tambahkan jadwal di atas.</p>';
        return;
    }

    area.innerHTML = schedules.map(s => {
        const isActive = Boolean(s.isActive);
        const bgCard = isActive ? 'bg-white border-emerald-300 shadow-md ring-1 ring-emerald-500' : 'bg-slate-50 border-slate-200 opacity-70';
        const statusBadge = isActive
            ? '<span class="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded text-[10px] font-bold shadow-sm">AKTIF</span>'
            : '<span class="bg-slate-200 text-slate-600 px-2 py-0.5 rounded text-[10px] font-bold">NONAKTIF</span>';

        return `
        <div class="p-3 sm:p-4 rounded-2xl border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 transition ${bgCard}">
            <div>
                <div class="flex items-center gap-2 mb-1"><h4 class="text-sm font-bold text-[#800000]">${escapeHtml(s.eventTitle)}</h4>${statusBadge}</div>
                <p class="text-[11px] text-slate-600 font-semibold font-mono">📅 ${escapeHtml(s.date)} | ⏰ ${escapeHtml(s.openTime)} - ${escapeHtml(s.closeTime)}</p>
            </div>
            <div class="flex items-center gap-2 w-full sm:w-auto">
                <button onclick="toggleSchedule('${escapeHtml(s.id)}')" class="flex-1 sm:flex-none px-3 py-1.5 rounded-xl text-xs font-bold transition shadow-sm ${isActive ? 'bg-slate-200 hover:bg-slate-300 text-slate-700' : 'bg-emerald-500 hover:bg-emerald-600 text-white'}">${isActive ? 'Matikan' : 'Nyalakan'}</button>
                <button onclick="deleteSchedule('${escapeHtml(s.id)}')" class="flex-1 sm:flex-none px-3 py-1.5 rounded-xl text-xs font-bold bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 transition shadow-sm">🗑️</button>
            </div>
        </div>`;
    }).join('');
}

function addSchedule() {
    const eventTitle = (document.getElementById('setEventTitle')?.value || '').trim();
    const date = document.getElementById('setDate')?.value || '';
    const openTime = document.getElementById('setOpenTime')?.value || '';
    const closeTime = document.getElementById('setCloseTime')?.value || '';

    if (!eventTitle || !date || !openTime || !closeTime) return showToast("Lengkapi semua form jadwal!", "error");

    const schedules = getSchedules();
    schedules.push({ id: 'SCH-' + Date.now(), eventTitle, date, openTime, closeTime, isActive: true });
    saveSchedulesToCloud(schedules);

    ['setEventTitle', 'setDate', 'setOpenTime', 'setCloseTime'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    showToast("Alarm Jadwal berhasil ditambahkan!", "success");
}

function toggleSchedule(id) {
    const schedules = getSchedules();
    const schedule = schedules.find(s => s.id === id);
    if (schedule) {
        schedule.isActive = !schedule.isActive;
        saveSchedulesToCloud(schedules);
        showToast(schedule.isActive ? "Jadwal diaktifkan" : "Jadwal dinonaktifkan", "success");
    }
}

function deleteSchedule(id) {
    if (!confirm("Yakin ingin menghapus jadwal latihan ini?")) return;
    saveSchedulesToCloud(getSchedules().filter(s => s.id !== id));
    showToast("Jadwal terhapus.", "success");
}

async function loadSettingsFromCloud(showAlert = false) {
    const scriptUrl = getAppScriptUrl();
    if (!scriptUrl) return;
    try {
        const response = await fetch(`${scriptUrl}?action=getSettings`);
        const result = await response.json();
        if (result.result === 'success' && Array.isArray(result.data)) {
            saveSchedulesLocally(result.data);
            renderSchedules();
            updateDashboardStatusBanner();
            if (showAlert) showToast("Data alarm jadwal direfresh dari Cloud!", "success");
        }
    } catch (e) {
        if (showAlert) showToast("Gagal terhubung ke Cloud. Memuat jadwal lokal.", "error");
        renderSchedules();
        updateDashboardStatusBanner();
    }
}

function manualRefreshSettings() { loadSettingsFromCloud(true); }

function updateDashboardStatusBanner() {
    const todayStr = getLocalDateString();
    const todaySchedule = getSchedules().find(s => s.date === todayStr && s.isActive);

    const banner = document.getElementById('attendanceStatusBanner');
    const dot = document.getElementById('statusDot');
    const title = document.getElementById('statusTitle');
    const desc = document.getElementById('statusDesc');
    const hours = document.getElementById('statusHours');
    if (!banner) return;

    if (todaySchedule) {
        banner.className = "p-3.5 sm:p-4 rounded-2xl shadow-sm border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-emerald-50 border-emerald-200";
        if (dot) dot.className = "w-3.5 h-3.5 rounded-full bg-emerald-600 shrink-0 shadow-sm";
        if (title) { title.textContent = `SESI HARI INI AKTIF: ${todaySchedule.eventTitle}`; title.className = "text-xs sm:text-sm font-bold text-emerald-900"; }
        if (desc) desc.textContent = "Alarm jadwal untuk hari ini menyala. Scanner siap digunakan.";
        if (hours) hours.textContent = `${todaySchedule.openTime} - ${todaySchedule.closeTime}`;
    } else {
        banner.className = "p-3.5 sm:p-4 rounded-2xl shadow-sm border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-red-50 border-red-200";
        if (dot) dot.className = "w-3.5 h-3.5 rounded-full bg-red-600 animate-pulse shrink-0";
        if (title) { title.textContent = "Status Sesi: NONAKTIF / BELUM DIATUR"; title.className = "text-xs sm:text-sm font-bold text-red-900"; }
        if (desc) desc.textContent = "Scanner hari ini tidak bisa digunakan. Atur Alarm aktif di tab Setting.";
        if (hours) hours.textContent = "Belum Diatur";
    }
}

// ==========================================
// 5. LIVE REPORT & ANALYTICS ENGINE
// ==========================================
let reportCache = { date: '', data: [] };

async function loadReportData(forceRefresh = false) {
    const dateVal = document.getElementById('reportDate')?.value || getLocalDateString();
    const tbody = document.getElementById('reportTableBody');
    if (!tbody) return;
    const scriptUrl = getAppScriptUrl();
    if (!scriptUrl) return;

    if (reportCache.date !== dateVal || forceRefresh || reportCache.data.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="p-4 text-center text-slate-400">Memuat data...</td></tr>`;
        try {
            const res = await fetch(`${scriptUrl}?action=getReport&date=${encodeURIComponent(dateVal)}`);
            const json = await res.json();
            reportCache = { date: dateVal, data: json.result === 'success' ? (json.data || []) : [] };
        } catch (e) {
            tbody.innerHTML = `<tr><td colspan="6" class="p-4 text-center text-red-500">Gagal memuat.</td></tr>`;
            return;
        }
    }
    renderReportTable();
}

function renderReportTable() {
    const dateVal = document.getElementById('reportDate')?.value || getLocalDateString();
    const tbody = document.getElementById('reportTableBody');
    if (!tbody) return;
    const searchVal = (document.getElementById('filterSearch')?.value || '').toLowerCase();
    const sectionVal = normalizeSectionName(document.getElementById('filterSection')?.value || '');
    const statusVal = document.getElementById('filterStatus')?.value || '';

    const list = reportCache.data.filter(r => {
        const matchSearch = !searchVal || String(r.Id || '').toLowerCase().includes(searchVal) || String(r.Nama || '').toLowerCase().includes(searchVal);
        const matchSection = !sectionVal || normalizeSectionName(r.Section) === sectionVal;
        const matchStatus = !statusVal || r.Status === statusVal;
        return matchSearch && matchSection && matchStatus;
    });

    updateChart(list);
    tbody.innerHTML = '';

    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="p-4 text-center text-slate-400">Tidak ada data absensi.</td></tr>`;
        return;
    }

    list.forEach(r => {
        const sec = normalizeSectionName(r.Section) || '-';
        const tr = document.createElement('tr');
        tr.className = "border-b hover:bg-slate-50";
        tr.innerHTML = `
            <td class="p-3 font-mono whitespace-nowrap">${escapeHtml(r.Time)}</td>
            <td class="p-3 font-mono text-[#800000] font-bold whitespace-nowrap">${escapeHtml(r.Id)}</td>
            <td class="p-3 font-semibold whitespace-nowrap">${escapeHtml(r.Nama)}</td>
            <td class="p-3 whitespace-nowrap"><span class="px-2.5 py-1 rounded-full text-xs font-bold border ${getSectionBadgeClass(sec)}">${escapeHtml(sec)}</span></td>
            <td class="p-3 whitespace-nowrap"><span class="px-2.5 py-1 rounded-full text-xs shadow-sm ${getStatusBadgeClass(r.Status)}">${escapeHtml(r.Status)}</span></td>
            <td class="p-3 text-center flex items-center justify-center gap-2 whitespace-nowrap">
                <select onchange="updateStatus('${escapeHtml(dateVal)}', '${escapeHtml(r.Id)}', this.value)" class="border border-slate-300 rounded-lg text-xs p-1.5 bg-white cursor-pointer outline-none"><option value="">Ubah...</option><option value="Hadir">Hadir</option><option value="Terlambat">Terlambat</option><option value="Izin">Izin</option><option value="Sakit">Sakit</option><option value="Alpa">Alpa</option></select>
                <button onclick="deleteDailyRecord('${escapeHtml(dateVal)}', '${escapeHtml(r.Id)}', this)" class="bg-red-50 hover:bg-red-100 text-red-600 px-2.5 py-1.5 rounded-lg text-xs font-bold transition border border-red-200 shadow-sm">✕ Hapus</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

async function updateStatus(dateStr, playerId, newStatus) {
    if (!newStatus) return;
    const scriptUrl = getAppScriptUrl();
    if (!scriptUrl) return;
    const item = reportCache.data.find(r => r.Id === playerId);
    if (item) item.Status = newStatus;
    renderReportTable();
    try {
        await fetch(`${scriptUrl}?action=updateStatus&date=${encodeURIComponent(dateStr)}&id=${encodeURIComponent(playerId)}&status=${encodeURIComponent(newStatus)}`);
        showToast("Status berhasil diperbarui!", "success");
    } catch (err) {
        showToast("Gagal memperbarui status ke server.", "error");
    }
}

async function deleteDailyRecord(dateStr, playerId) {
    if (!confirm(`Yakin menghapus data absensi ID ${playerId}?`)) return;
    const scriptUrl = getAppScriptUrl();
    if (!scriptUrl) return;
    reportCache.data = reportCache.data.filter(r => r.Id !== playerId);
    renderReportTable();
    try {
        await fetch(`${scriptUrl}?action=deleteRecord&date=${encodeURIComponent(dateStr)}&id=${encodeURIComponent(playerId)}`);
        showToast("Data absensi dihapus.", "success");
    } catch (err) {
        showToast("Gagal menghapus data.", "error");
        loadReportData(true);
    }
}

let attendanceChart = null;
function updateChart(records) {
    const ctx = document.getElementById('attendanceChart');
    if (!ctx || typeof Chart === 'undefined') return;
    const stats = { Hadir: 0, Terlambat: 0, Izin: 0, Sakit: 0, Alpa: 0 };
    records.forEach(r => { if (stats[r.Status] !== undefined) stats[r.Status]++; });
    if (attendanceChart) attendanceChart.destroy();
    attendanceChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alpa'],
            datasets: [{ label: 'Jumlah Anggota', data: [stats.Hadir, stats.Terlambat, stats.Izin, stats.Sakit, stats.Alpa], backgroundColor: ['#10b981', '#f59e0b', '#f97316', '#94a3b8', '#ef4444'], borderRadius: 6 }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }
    });
}

function checkUnattendedPlayers() {
    const dateVal = document.getElementById('reportDate')?.value;
    if (!dateVal) return showToast("Pilih tanggal terlebih dahulu!", "error");

    const modal = document.getElementById('unattendedModal');
    const content = document.getElementById('unattendedModalContent');
    const subtitle = document.getElementById('unattendedModalSubtitle');
    if (!modal || !content) return;

    modal.classList.remove('hidden');
    if (subtitle) subtitle.textContent = `Tanggal: ${dateVal} • Klik inisial untuk input manual`;

    const allPlayers = getStoredPlayers();
    const attendedIds = reportCache.data.map(r => String(r.Id));
    const unattended = allPlayers.filter(p => !attendedIds.includes(String(p.Id)));

    if (unattended.length === 0) {
        content.innerHTML = `<div class="text-center py-8"><p class="text-emerald-600 font-bold text-lg">🎉 Sempurna!</p><p class="text-sm text-slate-500">Semua anggota telah hadir / tercatat hari ini.</p></div>`;
        return;
    }

    const rows = unattended.map(p => {
        const sec = normalizeSectionName(p.Section) || '-';
        return `
        <tr class="hover:bg-slate-50">
            <td class="p-3 font-mono font-bold whitespace-nowrap">${escapeHtml(p.Id)}</td>
            <td class="p-3 whitespace-nowrap">${escapeHtml(p.Nama)}</td>
            <td class="p-3 whitespace-nowrap"><span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${getSectionBadgeClass(sec)}">${escapeHtml(sec)}</span></td>
            <td class="p-3 text-center whitespace-nowrap">
                <div class="flex items-center justify-center gap-1" id="btn-group-${escapeHtml(p.Id)}">
                    <button onclick="markUnattendedStatus('${escapeHtml(p.Id)}', 'Hadir', document.getElementById('btn-group-${escapeHtml(p.Id)}'))" title="Hadir" class="w-7 h-7 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-xs transition transform hover:scale-105 cursor-pointer">H</button>
                    <button onclick="markUnattendedStatus('${escapeHtml(p.Id)}', 'Terlambat', document.getElementById('btn-group-${escapeHtml(p.Id)}'))" title="Terlambat" class="w-7 h-7 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-black text-xs shadow-xs transition transform hover:scale-105 cursor-pointer">T</button>
                    <button onclick="markUnattendedStatus('${escapeHtml(p.Id)}', 'Izin', document.getElementById('btn-group-${escapeHtml(p.Id)}'))" title="Izin" class="w-7 h-7 rounded-lg bg-orange-500 hover:bg-orange-600 text-white font-black text-xs shadow-xs transition transform hover:scale-105 cursor-pointer">I</button>
                    <button onclick="markUnattendedStatus('${escapeHtml(p.Id)}', 'Sakit', document.getElementById('btn-group-${escapeHtml(p.Id)}'))" title="Sakit" class="w-7 h-7 rounded-lg bg-slate-500 hover:bg-slate-600 text-white font-black text-xs shadow-xs transition transform hover:scale-105 cursor-pointer">S</button>
                    <button onclick="markUnattendedStatus('${escapeHtml(p.Id)}', 'Alpa', document.getElementById('btn-group-${escapeHtml(p.Id)}'))" title="Alpa" class="w-7 h-7 rounded-lg bg-red-600 hover:bg-red-700 text-white font-black text-xs shadow-xs transition transform hover:scale-105 cursor-pointer">A</button>
                </div>
            </td>
        </tr>`;
    }).join('');

    content.innerHTML = `<div class="overflow-x-auto border rounded-2xl no-scrollbar"><table class="w-full text-left text-xs min-w-[420px]"><thead class="bg-slate-50 border-b text-slate-700"><tr><th class="p-3 whitespace-nowrap">ID</th><th class="p-3 whitespace-nowrap">Nama</th><th class="p-3 whitespace-nowrap">Section</th><th class="p-3 text-center whitespace-nowrap">Aksi Input Status</th></tr></thead><tbody class="divide-y divide-slate-100">${rows}</tbody></table></div>`;
}

async function markUnattendedStatus(playerId, newStatus, btnGroup) {
    const player = getStoredPlayers().find(p => String(p.Id) === String(playerId));
    if (!player || !btnGroup) return;
    const originalHtml = btnGroup.innerHTML;
    btnGroup.innerHTML = `<span class="text-[10px] text-slate-400 animate-pulse font-bold">Menyimpan...</span>`;
    const timestamp = getFormattedLocalDateTime();
    const timeOnly = timestamp.split(' ')[1] || '';
    const scriptUrl = getAppScriptUrl();

    try {
        if (scriptUrl) {
            const res = await fetch(`${scriptUrl}?${new URLSearchParams({ id: player.Id, nama: player.Nama, section: player.Section || '', status: newStatus, timestamp }).toString()}`);
            const data = await res.json();
            if (data.result === 'duplicate') showToast(`Peringatan: ${player.Nama} sudah tercatat hari ini.`, "error");
            else showToast(`Presensi ${player.Nama} (${newStatus}) tersimpan!`, "success");
        }
        reportCache.data.push({ Time: timeOnly, Id: player.Id, Nama: player.Nama, Section: player.Section || '', Status: newStatus });
        renderReportTable();
        checkUnattendedPlayers();
    } catch (e) {
        showToast("Tersimpan secara lokal (Offline).", "error");
        btnGroup.innerHTML = originalHtml;
    }
}

function closeUnattendedModal() {
    document.getElementById('unattendedModal')?.classList.add('hidden');
}

function exportToPDF() {
    const dateVal = document.getElementById('reportDate')?.value;
    if (!dateVal || reportCache.data.length === 0) return showToast("Tidak ada data untuk diekspor!", "error");
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    doc.setFontSize(14); doc.setTextColor(128, 0, 0);
    doc.text("Laporan Absensi Marching Band UMM", 14, 15);
    doc.setFontSize(10); doc.setTextColor(100, 100, 100);
    doc.text(`Tanggal: ${dateVal}`, 14, 22);

    const tableColumn = ["Waktu Scan", "ID", "Nama", "Section", "Status"];
    const tableRows = reportCache.data.map(r => [r.Time, r.Id, r.Nama, normalizeSectionName(r.Section) || '-', r.Status]);
    doc.autoTable({ head: [tableColumn], body: tableRows, startY: 28, theme: 'grid', headStyles: { fillColor: [128, 0, 0] } });
    doc.save(`Absensi_MBUMM_${dateVal}.pdf`);
    showToast("PDF Laporan berhasil diunduh!", "success");
}

window.onload = async function () {
    const settingUrlEl = document.getElementById('settingScriptUrl');
    if (settingUrlEl) settingUrlEl.value = getAppScriptUrl();
    loadQRTable();
    await syncPlayersFromCloud();
    await loadSettingsFromCloud(false);
    switchTab('home');
};
