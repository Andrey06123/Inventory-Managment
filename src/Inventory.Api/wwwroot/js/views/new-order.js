import { api } from '../api.js';
import { esc, money, icon, initials, toast, setBusy, emptyState } from '../ui.js';

export async function renderNewOrder(el) {
    let [customers, products] = await Promise.all([api.customers(), api.products()]);

    if (!customers.length) {
        el.innerHTML = `<div class="card">${emptyState('Add a customer before creating an order.', 'users')}</div>`;
        return;
    }

    const state = { customerId: '', lines: [newLine()] };

    el.innerHTML = `
        <a href="#/orders" class="back-link">${icon('arrowLeft')} Back to orders</a>
        <div class="order-layout">
            <div class="stack">
                <div class="form-alert" data-alert hidden></div>

                <section class="card card-pad">
                    <h3 class="section-title">Customer</h3>
                    <select class="input" name="customer" aria-label="Customer">
                        <option value="">Choose a customer…</option>
                        ${customers.map(c => `<option value="${c.id}">${esc(c.name)} · ${esc(c.email)}</option>`).join('')}
                    </select>
                    <p class="hint">Not in the list? <a href="#/customers">Add a new customer</a></p>
                </section>

                <section class="card card-pad">
                    <h3 class="section-title">Products</h3>
                    <div class="line-head"><span>Product</span><span>Qty</span><span class="num">Line total</span><span></span></div>
                    <div data-lines></div>
                    <button type="button" class="btn btn-ghost add-line" data-action="add-line">${icon('plus')} Add product line</button>
                </section>
            </div>

            <aside class="card card-pad summary">
                <h3 class="section-title">Summary</h3>
                <div data-summary></div>
                <div class="summary-total"><span class="muted">Total</span><strong data-total>${money(0)}</strong></div>
                <button type="button" class="btn btn-primary btn-block" data-action="submit">${icon('check')} Place order</button>
            </aside>
        </div>`;

    const linesEl = el.querySelector('[data-lines]');
    const alertEl = el.querySelector('[data-alert]');
    const submitBtn = el.querySelector('[data-action=submit]');

    const productById = (id) => products.find(p => p.id === Number(id));

    function productOptions(selectedId) {
        return '<option value="">Choose a product…</option>' + products.map(p => {
            const selected = p.id === Number(selectedId);
            const out = p.stockQuantity === 0;
            const label = `${p.name} · ${money(p.price)} · ${out ? 'out of stock' : `${p.stockQuantity} in stock`}`;
            return `<option value="${p.id}" ${selected ? 'selected' : ''} ${out && !selected ? 'disabled' : ''}>${esc(label)}</option>`;
        }).join('');
    }

    function renderLines() {
        linesEl.innerHTML = state.lines.map((line, i) => `
            <div class="line" data-index="${i}">
                <select class="input" name="product" aria-label="Product">${productOptions(line.productId)}</select>
                <input class="input" name="quantity" type="number" min="1" step="1" value="${line.quantity}" aria-label="Quantity">
                <div class="line-total num" data-line-total></div>
                <button type="button" class="icon-btn danger" data-action="remove-line" title="Remove line"
                        aria-label="Remove line" ${state.lines.length === 1 ? 'disabled' : ''}>${icon('trash')}</button>
                <div class="line-hint" data-hint></div>
            </div>`).join('');
        update();
    }

    // Recalculates totals and hints without re-rendering the inputs, so typing is not interrupted.
    function update() {
        const requested = {};
        state.lines.forEach(l => {
            if (l.productId) requested[l.productId] = (requested[l.productId] ?? 0) + l.quantity;
        });

        let total = 0;
        state.lines.forEach((line, i) => {
            const row = linesEl.querySelector(`[data-index="${i}"]`);
            const product = productById(line.productId);
            const lineTotal = product ? product.price * line.quantity : 0;
            total += lineTotal;

            row.querySelector('[data-line-total]').textContent = product ? money(lineTotal) : '—';

            const hint = product && requested[line.productId] > product.stockQuantity
                ? `Only ${product.stockQuantity} in stock`
                : '';
            row.querySelector('[data-hint]').textContent = hint;
            row.querySelector('[name=quantity]').classList.toggle('invalid', !!hint || line.quantity < 1);
        });

        const customer = customers.find(c => c.id === Number(state.customerId));
        const chosen = state.lines.filter(l => productById(l.productId));

        el.querySelector('[data-summary]').innerHTML = `
            <div class="summary-customer">
                ${customer
                    ? `<div class="avatar">${esc(initials(customer.name))}</div>
                       <div><div class="cell-main">${esc(customer.name)}</div><div class="cell-sub">${esc(customer.email)}</div></div>`
                    : '<span class="muted">No customer selected</span>'}
            </div>
            ${chosen.length
                ? `<ul class="summary-lines">${chosen.map(l => {
                        const p = productById(l.productId);
                        return `<li><span>${esc(p.name)} <span class="qty">× ${l.quantity}</span></span><span class="num">${money(p.price * l.quantity)}</span></li>`;
                    }).join('')}</ul>`
                : '<p class="muted" style="margin:0 0 16px">No products added yet</p>'}`;

        el.querySelector('[data-total]').textContent = money(total);
        submitBtn.disabled = !customer || !chosen.length || state.lines.some(l => l.productId && l.quantity < 1);
    }

    function showError(err) {
        const details = Object.values(err.errors ?? {}).flat();
        alertEl.innerHTML = `${icon('alert')}<div><strong>${esc(err.message)}</strong>${details.length
            ? `<ul>${details.map(d => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}</div>`;
        alertEl.hidden = false;
        alertEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    el.addEventListener('input', e => {
        const lineEl = e.target.closest('.line');
        if (e.target.name === 'customer') state.customerId = e.target.value;
        if (lineEl && e.target.name === 'product') state.lines[lineEl.dataset.index].productId = e.target.value;
        if (lineEl && e.target.name === 'quantity') state.lines[lineEl.dataset.index].quantity = parseInt(e.target.value, 10) || 0;
        update();
    });

    el.addEventListener('click', async e => {
        const action = e.target.closest('[data-action]')?.dataset.action;

        if (action === 'add-line') {
            state.lines.push(newLine());
            renderLines();
            linesEl.querySelector('.line:last-child select').focus();
        }

        if (action === 'remove-line') {
            state.lines.splice(Number(e.target.closest('.line').dataset.index), 1);
            renderLines();
        }

        if (action === 'submit') {
            alertEl.hidden = true;
            setBusy(submitBtn, true, 'Placing order…');
            try {
                const order = await api.createOrder({
                    customerId: Number(state.customerId),
                    lines: state.lines
                        .filter(l => l.productId)
                        .map(l => ({ productId: Number(l.productId), quantity: l.quantity }))
                });
                toast(`Order #${order.id} placed for ${money(order.total)}`);
                location.hash = '#/orders';
            } catch (err) {
                setBusy(submitBtn, false);
                showError(err);
                // Stock may have changed in the meantime, so show fresh numbers.
                if (err.status === 409) {
                    products = await api.products();
                    renderLines();
                }
            }
        }
    });

    renderLines();
}

function newLine() {
    return { productId: '', quantity: 1 };
}
