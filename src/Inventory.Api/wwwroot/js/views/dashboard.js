import { api } from '../api.js';
import { esc, money, icon, statusBadge, formatDateTime, emptyState } from '../ui.js';

export async function renderDashboard(el) {
    const d = await api.dashboard();

    el.innerHTML = `
        <div class="stats">
            ${stat('Total products', d.totalProducts, 'box', 'blue', '<a href="#/products">View catalogue</a>')}
            ${stat('Low-stock items', d.lowStockCount, 'alert', 'red',
                d.lowStockCount ? '<a href="#/products?lowStock=1">Review now</a>' : 'Everything is stocked')}
            ${stat('Orders today', d.ordersToday, 'receipt', 'amber', `${d.pendingOrders} pending in total`)}
            ${stat('Revenue this month', money(d.revenueThisMonth), 'trend', 'green', 'Paid and shipped orders')}
        </div>

        <div class="grid-2">
            <section class="card">
                <div class="card-header">
                    <h3>Recent orders</h3>
                    <a href="#/orders">View all</a>
                </div>
                ${d.recentOrders.length ? recentOrdersTable(d.recentOrders) : emptyState('No orders yet.')}
            </section>

            <section class="card">
                <div class="card-header">
                    <h3>Running low</h3>
                    <a href="#/products?lowStock=1">See all</a>
                </div>
                ${d.lowStockProducts.length ? lowStockList(d.lowStockProducts) : emptyState('No low-stock products.', 'check')}
            </section>
        </div>`;

    el.querySelectorAll('tr[data-href]').forEach(row =>
        row.addEventListener('click', () => { location.hash = row.dataset.href; }));
}

function stat(label, value, iconName, tone, hint) {
    return `
        <div class="card stat tone-${tone}">
            <div class="stat-top">
                <span class="stat-label">${label}</span>
                <span class="stat-icon">${icon(iconName)}</span>
            </div>
            <div class="stat-value">${esc(value)}</div>
            <div class="stat-hint">${hint}</div>
        </div>`;
}

function recentOrdersTable(orders) {
    return `
        <div class="table-wrap">
            <table class="table responsive">
                <thead><tr><th>Order</th><th>Customer</th><th>Placed</th><th class="num">Total</th><th>Status</th></tr></thead>
                <tbody>
                    ${orders.map(o => `
                        <tr class="clickable" data-href="#/orders?open=${o.id}">
                            <td data-label="Order" class="cell-main">#${o.id}</td>
                            <td data-label="Customer">${esc(o.customerName)}</td>
                            <td data-label="Placed" class="muted">${formatDateTime(o.createdAt)}</td>
                            <td data-label="Total" class="num">${money(o.total)}</td>
                            <td data-label="Status">${statusBadge(o.status)}</td>
                        </tr>`).join('')}
                </tbody>
            </table>
        </div>`;
}

function lowStockList(products) {
    return `
        <ul class="stock-list">
            ${products.map(p => {
                const percent = Math.min(100, Math.round(p.stockQuantity / Math.max(p.lowStockThreshold, 1) * 100));
                return `
                    <li>
                        <div class="stock-row">
                            <div>
                                <div class="cell-main">${esc(p.name)}</div>
                                <div class="cell-sub mono">${esc(p.sku)}</div>
                            </div>
                            <div class="num">
                                <span class="stock-num low">${p.stockQuantity}</span>
                                <span class="cell-sub"> / min ${p.lowStockThreshold}</span>
                            </div>
                        </div>
                        <div class="bar"><span style="width:${percent}%"></span></div>
                    </li>`;
            }).join('')}
        </ul>`;
}
