    let allProducts = [];
        let filteredData = [];
        let currentPage = 1;
        let pageSize = 10;

    // Chuẩn hoá trường images của 1 product thành mảng URL sạch
    function normalizeProductImages(product, minCount = 4) {
        // Sử dụng Set để loại trùng URL gốc
        const urlSet = new Set();

        const addUrlRaw = (u) => {
            if (!u) return;
            const s = String(u).trim();
            if (!s) return;
            // nếu là URL trực tiếp
            if (/^https?:\/\//i.test(s)) { urlSet.add(s); return; }
            // nếu là chuỗi JSON like '["url"]' hoặc '"url"'
            try {
                const parsed = JSON.parse(s);
                if (Array.isArray(parsed)) {
                    parsed.forEach(x => { if (x) urlSet.add(String(x).trim()); });
                    return;
                }
                if (typeof parsed === 'string' && parsed) { urlSet.add(parsed.trim()); return; }
            } catch (e) {
                // fallback: loại bỏ ngoặc vuông và nháy thừa
                const clean = s.replace(/[\[\]\"]/g, '').trim();
                if (clean && /^https?:\/\//i.test(clean)) urlSet.add(clean);
            }
        };

        if (product && product.images) {
            if (Array.isArray(product.images)) product.images.forEach(addUrlRaw);
            else addUrlRaw(product.images);
        }

        let urls = Array.from(urlSet);

        // Nếu có URL gốc, cố gắng tạo các biến thể khác nhau bằng proxy images.weserv.nl
        // (loại bỏ protocol khi build proxy URL)
        const stripProtocol = (u) => u.replace(/^https?:\/\//i, '');
        if (urls.length > 0 && urls.length < minCount) {
            const base = urls[0];
            const stripped = stripProtocol(base);
            const sizes = [400, 350, 300, 250, 200];
            for (let i = 0; urls.length < minCount && i < sizes.length; i++) {
                const w = sizes[i % sizes.length];
                const h = sizes[(i+1) % sizes.length];
                const proxy = `https://images.weserv.nl/?url=${encodeURIComponent(stripped)}&w=${w}&h=${h}&fit=cover&q=80`;
                // add proxy variant only if it's not equal to the original
                if (!urls.includes(proxy)) urls.push(proxy);
            }
        }

        // Nếu vẫn chưa đủ, tạo placeholder nhiều màu như trước
        if (urls.length < minCount) {
            const need = minCount - urls.length;
            const palette = ['6f42c1','20c997','fd7e14','0d6efd','dc3545','198754','6610f2','d63384'];
            const title = product && product.title ? String(product.title).split(' ').slice(0,3).join('+') : `Product+${product && product.id ? product.id : 'X'}`;
            for (let i = 0; i < need; i++) {
                const color = palette[(urls.length + i) % palette.length];
                const text = encodeURIComponent(`${title}+${i+1}`);
                const placeholder = `https://placehold.co/300x300/${color}/ffffff?text=${text}`;
                urls.push(placeholder);
            }
        }

        // đảm bảo tối thiểu trả về minCount
        if (urls.length === 0) {
            return Array.from({ length: minCount }, (_, i) => `https://placehold.co/300x300/6c757d/ffffff?text=No+Image+${i+1}`);
        }

        return urls.slice(0, Math.max(minCount, urls.length));
    }

    // HÀM GET ALL
    async function fetchProducts() {
        try {
            const res = await fetch('https://api.escuelajs.co/api/v1/products');
            allProducts = await res.json();
            // Chuẩn hoá images cho mọi sản phẩm: đảm bảo là mảng URL sạch và có nhiều ảnh
            allProducts = allProducts.map(p => {
                try {
                    p.images = normalizeProductImages(p, 4);
                } catch (e) { p.images = normalizeProductImages({}, 4); }
                return p;
            });

            filteredData = [...allProducts];
            render();
        } catch (err) { console.error("Lỗi API:", err); }
    }

// --- Lightbox (click thumbnail to view larger) ---
function createLightbox() {
    if (document.getElementById('js-lightbox')) return;
    const lb = document.createElement('div');
    lb.id = 'js-lightbox';
    lb.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.8);display:none;align-items:center;justify-content:center;z-index:9999;';
    const img = document.createElement('img');
    img.id = 'js-lightbox-img';
    img.style.cssText = 'max-width:90%;max-height:90%;border-radius:8px;box-shadow:0 10px 40px rgba(0,0,0,0.6);';
    lb.appendChild(img);
    lb.addEventListener('click', () => { lb.style.display = 'none'; img.src = ''; });
    document.body.appendChild(lb);
}

function showLightbox(url) {
    const lb = document.getElementById('js-lightbox');
    const img = document.getElementById('js-lightbox-img');
    if (!lb || !img) return;
    img.src = url;
    lb.style.display = 'flex';
}

// Tạo lightbox sẵn
createLightbox();

    function render() {
        const tbody = document.getElementById('productTableBody');
        tbody.innerHTML = '';

        const start = (currentPage - 1) * pageSize;
        const end = start + pageSize;
        const pageItems = filteredData.slice(start, end);

        pageItems.forEach(item => {
            // XỬ LÝ HIỂN THỊ ĐA ẢNH
            // Một số sản phẩm có images là mảng chứa string rác ["[\"url\"]"], ta cần dọn dẹp
                // item.images đã được chuẩn hoá thành mảng URL sạch trong fetchProducts
                const imageArray = Array.isArray(item.images) ? item.images : [];
                const imagesHtml = imageArray.map((url, idx) => `
                    <img src="${url}" 
                         class="prod-img" 
                         data-full="${url}"
                         referrerpolicy="no-referrer"
                         onerror="this.src='https://placehold.co/70x70?text=Ảnh+${idx+1}'"
                         alt="${item.title} - ${idx+1}">
                `).join('');

            tbody.innerHTML += `
                <tr>
                    <td>${item.id}</td>
                    <td><div class="image-gallery">${imagesHtml}</div></td>
                    <td><strong>${item.title}</strong></td>
                    <td>${item.price.toLocaleString()}</td>
                    <td>${item.category.name}</td>
                </tr>
            `;
        });
        renderPagination();

        // Delegated click handler for thumbnails -> open lightbox
        const tbodyEl = document.getElementById('productTableBody');
        tbodyEl.onclick = (e) => {
            const t = e.target;
            if (t && t.tagName === 'IMG' && t.classList.contains('prod-img')) {
                const url = t.dataset.full || t.src;
                if (url) showLightbox(url);
            }
        };
    }

    function onSearch() {
        const key = document.getElementById('txtSearch').value.toLowerCase();
        filteredData = allProducts.filter(p => p.title.toLowerCase().includes(key));
        currentPage = 1;
        render();
    }

    function onSort() {
        const val = document.getElementById('selSort').value;
        if (val === 'p-asc') filteredData.sort((a, b) => a.price - b.price);
        else if (val === 'p-desc') filteredData.sort((a, b) => b.price - a.price);
        else if (val === 't-asc') filteredData.sort((a, b) => a.title.localeCompare(b.title));
        else if (val === 't-desc') filteredData.sort((a, b) => b.title.localeCompare(a.title));
        render();
    }

    function onPageSizeChange() {
        pageSize = parseInt(document.getElementById('selPageSize').value);
        currentPage = 1;
        render();
    }

    function renderPagination() {
        const totalPages = Math.ceil(filteredData.length / pageSize);
        const container = document.getElementById('paginationControls');
        container.innerHTML = '';
        for (let i = 1; i <= totalPages; i++) {
            const btn = document.createElement('button');
            btn.innerText = i;
            if (i === currentPage) btn.classList.add('active');
            btn.onclick = () => { currentPage = i; render(); window.scrollTo(0,0); };
            container.appendChild(btn);
        }
    }

    fetchProducts();
