import { api } from '../api.js';
import {
    esc, money, icon, emptyState, debounce, toast, openModal, confirmDialog,
    showFormErrors, setBusy
} from '../ui.js';

export async function renderProducts(el, params) {
    const filters = {
        search: params.get('search') ?? '',
        category: params.get('category') ?? '',
        lowStock: ['1', 'true'].includes(params.get('lowStock'))
    };

    let categories = await api.categories();
    let products = [];

    el.innerHTML = `
        <div class="card">
            <div class="toolbar">
                <label class="search">
                    ${icon('search')}
                    <input class="input" type="search" name="search" placeholder="Search by name or SKU"
                           value="${esc(filters.search)}" aria-label="Search products">
                </label>
                <select class="input" name="category" aria-label="Category"></select>
                <label class="toggle">
                    <input type="checkbox" name="lowStock" ${filters.lowStock ? 'checked' : ''}>
                    <span class="toggle-track"></span>
                    Low stock only
                </label>
                <span class="spacer"></span>
                <span class="muted" data-count></span>
                <button type="button" class="btn btn-primary" data-action="add">${icon('plus')} Add product</button>
            </div>
            <div data-table></div>
        </div>`;

    const table = el.querySelector('[data-table]');
    const categorySelect = el.querySelector('[name=category]');

    function renderCategories() {
        categorySelect.innerHTML = '<option value="">All categories</option>' + categories
            .map(c => `<option value="${esc(c)}" ${c === filters.category ? 'selected' : ''}>${esc(c)}</option>`)
            .join('');
    }

    async function load() {
        products = await api.products(filters);
        el.querySelector('[data-count]').textContent = `${products.length} product${products.length === 1 ? '' : 's'}`;

        table.innerHTML = products.length
            ? `<div class="table-wrap">
                   <table class="table responsive">
                       <thead><tr><th>Product</th><th>Category</th><th class="num">Price</th><th class="num">Stock</th><th></th></tr></thead>
                       <tbody>${products.map(row).join('')}</tbody>
                   </table>
               </div>`
            : emptyState('No products match your filters.', 'search');
    }

    async function refreshAll() {
        categories = await api.categories();
        renderCategories();
        await load();
    }

    renderCategories();
    await load();

    const reload = () => load().catch(err => toast(err.message, 'error'));

    el.querySelector('[name=search]').addEventListener('input', debounce(e => {
        filters.search = e.target.value.trim();
        reload();
    }));

    categorySelect.addEventListener('change', e => {
        filters.category = e.target.value;
        reload();
    });

    el.querySelector('[name=lowStock]').addEventListener('change', e => {
        filters.lowStock = e.target.checked;
        reload();
    });

    el.addEventListener('click', async e => {
        const button = e.target.closest('[data-action]');
        if (!button) return;

        const product = products.find(p => p.id === Number(button.dataset.id));

        if (button.dataset.action === 'add') openProductForm(null, categories, refreshAll);
        if (button.dataset.action === 'edit') openProductForm(product, categories, refreshAll);
        if (button.dataset.action === 'delete') await deleteProduct(product, refreshAll);
    });
}

function row(p) {
    return `
        <tr>
            <td data-label="Product">
                <div>
                    <div class="cell-main">${esc(p.name)}</div>
                    <div class="cell-sub mono">${esc(p.sku)}</div>
                </div>
            </td>
            <td data-label="Category"><span class="chip">${esc(p.category)}</span></td>
            <td data-label="Price" class="num">${money(p.price)}</td>
            <td data-label="Stock" class="num">
                <div class="stock-cell">
                    ${p.isLowStock ? '<span class="badge badge-low">Low stock</span>' : ''}
                    <span class="stock-num ${p.isLowStock ? 'low' : ''}">${p.stockQuantity}</span>
                </div>
            </td>
            <td data-label="" class="actions">
                <button type="button" class="icon-btn" data-action="edit" data-id="${p.id}" title="Edit" aria-label="Edit ${esc(p.name)}">${icon('edit')}</button>
                <button type="button" class="icon-btn danger" data-action="delete" data-id="${p.id}" title="Delete" aria-label="Delete ${esc(p.name)}">${icon('trash')}</button>
            </td>
        </tr>`;
}

function openProductForm(product, categories, onSaved) {
    const p = product ?? { name: '', sku: '', category: '', price: '', stockQuantity: 0, lowStockThreshold: 5 };

    const modal = openModal({
        title: product ? 'Edit product' : 'Add product',
        body: `
            <form id="product-form" class="form-grid" novalidate>
                <div class="field full">
                    <label for="pf-name">Name</label>
                    <input class="input" id="pf-name" name="name" value="${esc(p.name)}" required>
                </div>
                <div class="field">
                    <label for="pf-sku">SKU</label>
                    <input class="input mono" id="pf-sku" name="sku" value="${esc(p.sku)}" placeholder="EL-1001" required>
                </div>
                <div class="field">
                    <label for="pf-category">Category</label>
                    <input class="input" id="pf-category" name="category" value="${esc(p.category)}" list="pf-categories" required>
                    <datalist id="pf-categories">${categories.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
                </div>
                <div class="field">
                    <label for="pf-price">Price (USD)</label>
                    <input class="input" id="pf-price" name="price" type="number" min="0" step="0.01" value="${esc(p.price)}" required>
                </div>
                <div class="field">
                    <label for="pf-stock">Stock quantity</label>
                    <input class="input" id="pf-stock" name="stockQuantity" type="number" min="0" step="1" value="${esc(p.stockQuantity)}">
                </div>
                <div class="field full">
                    <label for="pf-threshold">Low-stock threshold</label>
                    <input class="input" id="pf-threshold" name="lowStockThreshold" type="number" min="0" step="1" value="${esc(p.lowStockThreshold)}">
                    <p class="hint">The product is flagged as low stock when quantity drops to this number or below.</p>
                </div>
            </form>`,
        footer: `
            <button type="button" class="btn btn-ghost" data-close>Cancel</button>
            <button type="submit" class="btn btn-primary" form="product-form">${product ? 'Save changes' : 'Add product'}</button>`
    });

    const form = modal.el.querySelector('form');
    const submit = modal.el.querySelector('[type=submit]');

    form.addEventListener('submit', async e => {
        e.preventDefault();
        const f = form.elements;
        const data = {
            name: f.name.value,
            sku: f.sku.value,
            category: f.category.value,
            price: Number(f.price.value || 0),
            stockQuantity: Number(f.stockQuantity.value || 0),
            lowStockThreshold: Number(f.lowStockThreshold.value || 0)
        };

        setBusy(submit, true);
        try {
            const saved = product
                ? await api.updateProduct(product.id, data)
                : await api.createProduct(data);
            modal.close();
            toast(product ? `Saved “${saved.name}”` : `Added “${saved.name}”`);
            await onSaved();
        } catch (err) {
            showFormErrors(form, err);
        } finally {
            setBusy(submit, false);
        }
    });
}

async function deleteProduct(product, onDeleted) {
    const ok = await confirmDialog({
        title: 'Delete product?',
        message: `“${product.name}” will be removed from the catalogue. This cannot be undone.`,
        confirmText: 'Delete',
        danger: true
    });
    if (!ok) return;

    try {
        await api.deleteProduct(product.id);
        toast(`Deleted “${product.name}”`);
        await onDeleted();
    } catch (err) {
        toast(err.message, 'error');
    }
}
