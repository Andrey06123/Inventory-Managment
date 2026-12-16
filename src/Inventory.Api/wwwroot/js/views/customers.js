import { api } from '../api.js';
import { esc, icon, initials, formatDate, emptyState, toast, openModal, showFormErrors, setBusy } from '../ui.js';

export async function renderCustomers(el) {
    let customers = await api.customers();

    el.innerHTML = `
        <div class="card">
            <div class="toolbar">
                <span class="muted" data-count></span>
                <span class="spacer"></span>
                <button type="button" class="btn btn-primary" data-action="add">${icon('plus')} Add customer</button>
            </div>
            <div data-table></div>
        </div>`;

    function render() {
        el.querySelector('[data-count]').textContent = `${customers.length} customer${customers.length === 1 ? '' : 's'}`;
        el.querySelector('[data-table]').innerHTML = customers.length
            ? `<div class="table-wrap">
                   <table class="table responsive">
                       <thead><tr><th>Customer</th><th>Email</th><th class="num">Orders</th><th>Joined</th></tr></thead>
                       <tbody>
                           ${customers.map(c => `
                               <tr>
                                   <td data-label="Customer">
                                       <div class="cell-flex">
                                           <div class="avatar">${esc(initials(c.name))}</div>
                                           <span class="cell-main">${esc(c.name)}</span>
                                       </div>
                                   </td>
                                   <td data-label="Email"><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></td>
                                   <td data-label="Orders" class="num">${c.orderCount}</td>
                                   <td data-label="Joined" class="muted">${formatDate(c.createdAt)}</td>
                               </tr>`).join('')}
                       </tbody>
                   </table>
               </div>`
            : emptyState('No customers yet.', 'users');
    }

    render();

    el.querySelector('[data-action=add]').addEventListener('click', () => {
        const modal = openModal({
            title: 'Add customer',
            size: 'modal-sm',
            body: `
                <form id="customer-form" class="form-grid" novalidate>
                    <div class="field full">
                        <label for="cf-name">Full name</label>
                        <input class="input" id="cf-name" name="name" required>
                    </div>
                    <div class="field full">
                        <label for="cf-email">Email</label>
                        <input class="input" id="cf-email" name="email" type="email" placeholder="name@example.com" required>
                    </div>
                </form>`,
            footer: `
                <button type="button" class="btn btn-ghost" data-close>Cancel</button>
                <button type="submit" class="btn btn-primary" form="customer-form">Add customer</button>`
        });

        const form = modal.el.querySelector('form');
        const submit = modal.el.querySelector('[type=submit]');

        form.addEventListener('submit', async e => {
            e.preventDefault();
            setBusy(submit, true);
            try {
                const customer = await api.createCustomer({ name: form.elements.name.value, email: form.elements.email.value });
                modal.close();
                toast(`Added ${customer.name}`);
                customers = await api.customers();
                render();
            } catch (err) {
                showFormErrors(form, err);
            } finally {
                setBusy(submit, false);
            }
        });
    });
}
