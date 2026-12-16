import { api } from '../api.js';
import { esc, money, icon, statusBadge, formatDateTime, emptyState, toast, openModal, confirmDialog } from '../ui.js';

const STATUSES = ['Pending', 'Paid', 'Shipped', 'Cancelled'];

// What the user can do next from each status. Mirrors the rules in OrderService.
const NEXT_ACTIONS = {
    Pending: [{ status: 'Paid', label: 'Mark paid', icon: 'card', style: 'btn-ghost' }],
    Paid: [{ status: 'Shipped', label: 'Ship', icon: 'truck', style: 'btn-ghost' }],
    Shipped: [],
    Cancelled: []
};

const canCancel = (status) => status === 'Pending' || status === 'Paid';

export async function renderOrders(el, params) {
    let filter = STATUSES.includes(params.get('status')) ? params.get('status') : '';
    let orders = await api.orders();

    el.innerHTML = `
        <div class="card">
            <div class="tabs" role="tablist"></div>
            <div data-table></div>
        </div>`;

    const tabs = el.querySelector('.tabs');
    const table = el.querySelector('[data-table]');

    function render() {
        tabs.innerHTML = ['', ...STATUSES].map(s => {
            const count = s ? orders.filter(o => o.status === s).length : orders.length;
            return `<button type="button" class="tab ${s === filter ? 'active' : ''}" role="tab" data-filter="${s}">
                        ${s || 'All'} <span class="count">${count}</span>
                    </button>`;
        }).join('');

        const visible = filter ? orders.filter(o => o.status === filter) : orders;

        table.innerHTML = visible.length
            ? `<div class="table-wrap">
                   <table class="table responsive">
                       <thead><tr><th>Order</th><th>Customer</th><th>Placed</th><th class="num">Items</th><th class="num">Total</th><th>Status</th><th></th></tr></thead>
                       <tbody>${visible.map(row).join('')}</tbody>
                   </table>
               </div>`
            : emptyState(filter ? `No ${filter.toLowerCase()} orders.` : 'No orders yet.');
    }

    async function reload() {
        orders = await api.orders();
        render();
    }

    async function changeStatus(order, status) {
        if (status === 'Cancelled') {
            const ok = await confirmDialog({
                title: `Cancel order #${order.id}?`,
                message: 'The order will be cancelled and all of its items go back into stock.',
                confirmText: 'Cancel order',
                danger: true
            });
            if (!ok) return false;
        }

        try {
            await api.setOrderStatus(order.id, status);
            toast(status === 'Cancelled' ? `Order #${order.id} cancelled, stock restored` : `Order #${order.id} marked ${status.toLowerCase()}`);
            await reload();
            return true;
        } catch (err) {
            toast(err.message, 'error');
            await reload();
            return false;
        }
    }

    function openDetails(order) {
        const actions = [
            ...(canCancel(order.status) ? [`<button type="button" class="btn btn-soft-danger" data-status="Cancelled">Cancel order</button>`] : []),
            ...NEXT_ACTIONS[order.status].map(a =>
                `<button type="button" class="btn btn-primary" data-status="${a.status}">${icon(a.icon)} ${a.label}</button>`)
        ];

        const modal = openModal({
            title: `Order #${order.id}`,
            size: 'modal-lg',
            body: `
                <div class="detail-grid">
                    <div><div class="label">Customer</div><div class="cell-main">${esc(order.customerName)}</div></div>
                    <div><div class="label">Placed</div><div>${formatDateTime(order.createdAt)}</div></div>
                    <div><div class="label">Status</div><div>${statusBadge(order.status)}</div></div>
                </div>
                <div class="detail-lines">
                    <table class="table">
                        <thead><tr><th>Product</th><th class="num">Unit price</th><th class="num">Qty</th><th class="num">Total</th></tr></thead>
                        <tbody>
                            ${order.lines.map(l => `
                                <tr>
                                    <td>${esc(l.productName)}</td>
                                    <td class="num">${money(l.unitPrice)}</td>
                                    <td class="num">${l.quantity}</td>
                                    <td class="num">${money(l.lineTotal)}</td>
                                </tr>`).join('')}
                        </tbody>
                    </table>
                </div>
                <div class="detail-total"><span class="muted">Order total</span><strong>${money(order.total)}</strong></div>
                <p class="hint">Prices are the ones the customer saw when the order was placed.</p>`,
            footer: actions.length ? actions.join('') : ''
        });

        modal.el.querySelectorAll('[data-status]').forEach(button =>
            button.addEventListener('click', async () => {
                modal.close();
                await changeStatus(order, button.dataset.status);
            }));
    }

    render();

    tabs.addEventListener('click', e => {
        const tab = e.target.closest('[data-filter]');
        if (!tab) return;
        filter = tab.dataset.filter;
        render();
    });

    table.addEventListener('click', async e => {
        const tr = e.target.closest('tr[data-id]');
        if (!tr) return;
        const order = orders.find(o => o.id === Number(tr.dataset.id));

        const button = e.target.closest('[data-status]');
        if (button) {
            await changeStatus(order, button.dataset.status);
            return;
        }
        openDetails(order);
    });

    const openId = Number(params.get('open'));
    const toOpen = orders.find(o => o.id === openId);
    if (toOpen) openDetails(toOpen);
}

function row(o) {
    const items = o.lines.reduce((sum, l) => sum + l.quantity, 0);
    const buttons = [
        ...NEXT_ACTIONS[o.status].map(a =>
            `<button type="button" class="btn btn-sm ${a.style}" data-status="${a.status}">${icon(a.icon)} ${a.label}</button>`),
        ...(canCancel(o.status)
            ? [`<button type="button" class="btn btn-sm btn-soft-danger" data-status="Cancelled">Cancel</button>`]
            : [])
    ];

    return `
        <tr class="clickable" data-id="${o.id}">
            <td data-label="Order" class="cell-main">#${o.id}</td>
            <td data-label="Customer">${esc(o.customerName)}</td>
            <td data-label="Placed" class="muted">${formatDateTime(o.createdAt)}</td>
            <td data-label="Items" class="num">${items}</td>
            <td data-label="Total" class="num cell-main">${money(o.total)}</td>
            <td data-label="Status">${statusBadge(o.status)}</td>
            <td data-label="" class="actions">${buttons.join('') || '<span class="cell-sub">—</span>'}</td>
        </tr>`;
}
