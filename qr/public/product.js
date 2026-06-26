document.addEventListener('DOMContentLoaded', () => {
    fetchProductDetails();
});

async function fetchProductDetails() {
    const loader = document.getElementById('product-loader');
    const content = document.getElementById('product-content');
    const errorState = document.getElementById('product-error');
    
    // Parse product ID from URL query parameters (?id=...)
    const urlParams = new URLSearchParams(window.location.search);
    const productId = urlParams.get('id');

    if (!productId) {
        loader.style.display = 'none';
        errorState.style.display = 'block';
        return;
    }

    try {
        const response = await fetch(`/api/products/${productId}`);
        
        if (!response.ok) {
            throw new Error('Ürün bulunamadı');
        }

        const product = await response.json();
        
        // Populate product data
        document.getElementById('detail-title').textContent = product.name;
        document.getElementById('detail-desc').textContent = product.description;
        document.getElementById('detail-price').textContent = formatCurrency(product.price);
        document.getElementById('detail-code').textContent = `#PRD-${product.id}`;
        document.getElementById('detail-category-name').textContent = product.category;
        
        // Category Tags
        document.getElementById('detail-category-tag').textContent = product.category;
        document.getElementById('detail-fallback-category').textContent = product.category;

        // Image Handling
        const img = document.getElementById('detail-img');
        const fallbackImg = document.getElementById('detail-fallback-img');
        
        if (product.image && product.image.trim() !== '') {
            img.src = product.image;
            img.alt = product.name;
            img.style.display = 'block';
            fallbackImg.style.display = 'none';
        } else {
            img.style.display = 'none';
            fallbackImg.style.display = 'flex';
        }

        // Stock Level Handling
        const stock = parseInt(product.stock) || 0;
        const indicator = document.getElementById('detail-stock-indicator');
        const text = document.getElementById('detail-stock-text');
        const label = document.getElementById('detail-stock-label');
        
        indicator.className = 'stock-indicator'; // Reset
        
        if (stock === 0) {
            indicator.classList.add('out-of-stock');
            text.textContent = 'Stokta Yok';
            label.textContent = 'Tükendi';
            label.style.color = 'var(--danger)';
        } else if (stock <= 5) {
            indicator.classList.add('low-stock');
            text.textContent = `Son ${stock} Ürün`;
            label.textContent = `Kritik Seviye (${stock} Adet)`;
            label.style.color = '#ffbe0b';
        } else {
            indicator.classList.add('in-stock');
            text.textContent = 'Stokta Var';
            label.textContent = `Mevcut (${stock} Adet)`;
            label.style.color = 'var(--secondary)';
        }

        // Show Content
        loader.style.display = 'none';
        content.style.display = 'block';

        // Start active session ping heartbeat
        startHeartbeat();

    } catch (err) {
        console.error('Ürün detayları alınırken hata:', err);
        loader.style.display = 'none';
        errorState.style.display = 'block';
    }
}

// Start Active User Heartbeat
function startHeartbeat() {
    const sessionId = 'mobile_' + Math.random().toString(36).substring(2, 11);
    const sendPing = () => {
        fetch('/api/ping', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId })
        }).catch(err => console.error('Ping failed:', err));
    };
    sendPing();
    setInterval(sendPing, 3000); // Ping every 3 seconds
}

// Utility: format Currency
function formatCurrency(value) {
    return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(value);
}
