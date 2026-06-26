// Global State
let products = [];
let editingProductId = null;
let serverIp = '127.0.0.1';
let serverPort = 3000;

// DOM Elements
const networkIpEl = document.getElementById('network-ip');
const productForm = document.getElementById('product-form');
const productIdInput = document.getElementById('product-id');
const nameInput = document.getElementById('product-name');
const priceInput = document.getElementById('product-price');
const stockInput = document.getElementById('product-stock');
const categoryInput = document.getElementById('product-category');
const imageInput = document.getElementById('product-image');
const descInput = document.getElementById('product-description');
const btnSubmit = document.getElementById('btn-submit');
const btnCancel = document.getElementById('btn-cancel');
const formTitle = document.getElementById('form-title');
const productsGrid = document.getElementById('products-grid');
const gridLoader = document.getElementById('grid-loader');

// Modal Elements
const qrModal = document.getElementById('qr-modal');
const modalProductTitle = document.getElementById('modal-product-title');
const qrCanvas = document.getElementById('qr-canvas');
const qrUrlEl = document.getElementById('qr-url');
const btnCloseModal = document.getElementById('btn-close-modal');
const btnDownloadQr = document.getElementById('btn-download-qr');

// Toast Element
const toastEl = document.getElementById('toast');

// API Base URL
const API_URL = ''; // Relative path because backend serves frontend

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    fetchServerInfo();
    loadProducts();
    setupEventListeners();
    
    // Active User Tracking Polling
    fetchActiveUsers();
    setInterval(fetchActiveUsers, 2000);
});

// Event Listeners
function setupEventListeners() {
    productForm.addEventListener('submit', handleFormSubmit);
    btnCancel.addEventListener('click', resetForm);
    btnCloseModal.addEventListener('click', closeModal);
    qrModal.addEventListener('click', (e) => {
        if (e.target === qrModal) closeModal();
    });
    btnDownloadQr.addEventListener('click', downloadQRCode);
}

// Fetch Server Local IP Info
async function fetchServerInfo() {
    try {
        const response = await fetch(`${API_URL}/api/info`);
        const data = await response.json();
        serverIp = data.ip;
        serverPort = data.port;
        networkIpEl.textContent = `http://${serverIp}:${serverPort}`;
    } catch (error) {
        console.error('Sunucu bilgileri alınamadı:', error);
        networkIpEl.textContent = 'http://localhost:3000';
    }
}

// Fetch Active User Count
async function fetchActiveUsers() {
    try {
        const response = await fetch(`${API_URL}/api/active-users`);
        if (response.ok) {
            const data = await response.json();
            const countEl = document.getElementById('active-users-count');
            if (countEl) {
                countEl.textContent = data.count;
            }
        }
    } catch (error) {
        console.error('Aktif kullanıcı sayısı alınamadı:', error);
    }
}

// Fetch and Render Products
async function loadProducts() {
    showLoader();
    try {
        const response = await fetch(`${API_URL}/api/products`);
        products = await response.json();
        renderProducts();
    } catch (error) {
        console.error('Ürünler yüklenirken hata:', error);
        showToast('Ürünler yüklenemedi. Lütfen sunucuyu kontrol edin.', 'error');
    } finally {
        hideLoader();
    }
}

// Render Products Grid
function renderProducts() {
    productsGrid.innerHTML = '';
    
    if (products.length === 0) {
        productsGrid.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-folder-open empty-icon"></i>
                <p>Henüz eklenmiş bir ürün bulunmuyor.</p>
                <p style="font-size: 0.85rem; color: var(--text-muted); margin-top: 5px;">
                    Sol taraftaki formu kullanarak ilk ürününüzü ekleyebilirsiniz.
                </p>
            </div>
        `;
        return;
    }

    products.forEach(product => {
        const card = document.createElement('div');
        card.className = 'product-card';
        
        // Stock status settings
        const stock = parseInt(product.stock) || 0;
        let stockClass = 'in-stock';
        let stockText = 'Stokta Var';
        
        if (stock === 0) {
            stockClass = 'out-of-stock';
            stockText = 'Tükendi';
        } else if (stock <= 5) {
            stockClass = 'low-stock';
            stockText = `Son ${stock} Ürün`;
        } else {
            stockText = `${stock} Adet`;
        }

        // Image template
        let imgHtml = '';
        if (product.image && product.image.trim() !== '') {
            imgHtml = `<img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" class="product-img" onerror="this.src=''; this.className='hidden'; this.nextElementSibling.style.display='flex';">`;
        }
        
        // Dynamic fallback gradient image
        const fallbackImgHtml = `
            <div class="placeholder-img" style="${product.image ? 'display:none;' : ''}">
                <i class="fa-solid fa-box-open placeholder-icon"></i>
                <span>${escapeHtml(product.category)}</span>
            </div>
        `;

        card.innerHTML = `
            <div class="product-image-container">
                <span class="category-tag">${escapeHtml(product.category)}</span>
                ${imgHtml}
                ${fallbackImgHtml}
            </div>
            <div class="product-body">
                <h3 class="product-title" title="${escapeHtml(product.name)}">${escapeHtml(product.name)}</h3>
                <p class="product-desc">${escapeHtml(product.description)}</p>
                <div class="product-meta">
                    <span class="product-price">${formatCurrency(product.price)}</span>
                    <span class="product-stock">
                        <span class="stock-indicator ${stockClass}"></span>
                        ${stockText}
                    </span>
                </div>
                <div class="product-actions">
                    <button class="btn btn-sm btn-qr" onclick="showQRCode('${product.id}')">
                        <i class="fa-solid fa-qrcode"></i> QR Kod Göster
                    </button>
                    <button class="btn btn-sm btn-secondary" onclick="editProduct('${product.id}')">
                        <i class="fa-solid fa-pen-to-square"></i> Düzenle
                    </button>
                    <button class="btn btn-sm btn-danger" onclick="deleteProduct('${product.id}')">
                        <i class="fa-solid fa-trash-can"></i> Sil
                    </button>
                </div>
            </div>
        `;
        productsGrid.appendChild(card);
    });
}

// Add or Update Product Form Handler
async function handleFormSubmit(e) {
    e.preventDefault();
    
    const productData = {
        name: nameInput.value.trim(),
        price: parseFloat(priceInput.value),
        stock: parseInt(stockInput.value),
        category: categoryInput.value,
        image: imageInput.value.trim(),
        description: descInput.value.trim()
    };

    if (editingProductId) {
        // Update product (PUT)
        try {
            const response = await fetch(`${API_URL}/api/products/${editingProductId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(productData)
            });

            if (response.ok) {
                showToast('Ürün başarıyla güncellendi!', 'success');
                resetForm();
                loadProducts();
            } else {
                throw new Error('Güncelleme başarısız');
            }
        } catch (error) {
            console.error('Ürün güncellenirken hata:', error);
            showToast('Ürün güncellenemedi.', 'error');
        }
    } else {
        // Create product (POST)
        try {
            const response = await fetch(`${API_URL}/api/products`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(productData)
            });

            if (response.ok) {
                showToast('Ürün başarıyla eklendi!', 'success');
                resetForm();
                loadProducts();
            } else {
                throw new Error('Ekleme başarısız');
            }
        } catch (error) {
            console.error('Ürün eklenirken hata:', error);
            showToast('Ürün eklenemedi.', 'error');
        }
    }
}

// Fill form for editing
window.editProduct = function(id) {
    const product = products.find(p => p.id === id);
    if (!product) return;

    editingProductId = id;
    productIdInput.value = product.id;
    nameInput.value = product.name;
    priceInput.value = product.price;
    stockInput.value = product.stock;
    categoryInput.value = product.category;
    imageInput.value = product.image || '';
    descInput.value = product.description;

    formTitle.innerHTML = `<i class="fa-solid fa-pen-to-square" style="margin-right: 8px; color: var(--primary);"></i>Ürünü Düzenle`;
    btnSubmit.innerHTML = `<i class="fa-solid fa-floppy-disk"></i> Güncelle`;
    btnCancel.style.display = 'inline-flex';
    
    // Smooth scroll to form on mobile
    productForm.scrollIntoView({ behavior: 'smooth' });
};

// Reset Form State
function resetForm() {
    editingProductId = null;
    productForm.reset();
    productIdInput.value = '';
    
    formTitle.innerHTML = `<i class="fa-solid fa-circle-plus" style="margin-right: 8px; color: var(--primary);"></i>Yeni Ürün Ekle`;
    btnSubmit.innerHTML = `<i class="fa-solid fa-check"></i> Ekle`;
    btnCancel.style.display = 'none';
}

// Delete Product
window.deleteProduct = async function(id) {
    if (!confirm('Bu ürünü silmek istediğinize emin misiniz? Bu işlem geri alınamaz.')) return;

    try {
        const response = await fetch(`${API_URL}/api/products/${id}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            showToast('Ürün başarıyla silindi!', 'success');
            if (editingProductId === id) {
                resetForm();
            }
            loadProducts();
        } else {
            throw new Error('Silme işlemi başarısız');
        }
    } catch (error) {
        console.error('Ürün silinirken hata:', error);
        showToast('Ürün silinemedi.', 'error');
    }
};

// Open QR Code Modal and Render QR Code
window.showQRCode = function(id) {
    const product = products.find(p => p.id === id);
    if (!product) return;

    modalProductTitle.textContent = `${escapeHtml(product.name)}`;
    
    // Generate detail page URL (using server's local IP address instead of localhost)
    const scanUrl = `http://${serverIp}:${serverPort}/product.html?id=${product.id}`;
    qrUrlEl.textContent = scanUrl;

    // Use QRCode library to generate QR inside canvas
    QRCode.toCanvas(qrCanvas, scanUrl, {
        width: 250,
        margin: 1,
        color: {
            dark: '#07050f',  // Deep dark code matching theme
            light: '#ffffff'  // Clean white bg for perfect readability
        },
        errorCorrectionLevel: 'H'
    }, function (error) {
        if (error) {
            console.error('QR Kod oluşturulamadı:', error);
            showToast('QR Kod oluşturulurken hata oluştu.', 'error');
        } else {
            qrModal.classList.add('active');
        }
    });
};

// Download QR Code image
function downloadQRCode() {
    const link = document.createElement('a');
    const productNameSafe = modalProductTitle.textContent.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    link.download = `qr_${productNameSafe}.png`;
    link.href = qrCanvas.toDataURL('image/png');
    link.click();
}

// Close Modal
function closeModal() {
    qrModal.classList.remove('active');
}

// Loader Utilities
function showLoader() {
    gridLoader.style.display = 'block';
}

function hideLoader() {
    gridLoader.style.display = 'none';
}

// Toast Notification Utility
let toastTimeout;
function showToast(message, type = 'success') {
    toastEl.textContent = message;
    toastEl.className = 'toast active';
    
    if (type === 'error') {
        toastEl.classList.add('toast-error');
    } else {
        toastEl.classList.add('toast-success');
    }

    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
        toastEl.classList.remove('active');
    }, 3000);
}

// Utility: format Currency
function formatCurrency(value) {
    return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(value);
}

// Utility: Escape HTML
function escapeHtml(str) {
    if (!str) return '';
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}
