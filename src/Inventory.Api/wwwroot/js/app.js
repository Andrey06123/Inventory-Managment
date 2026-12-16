import { icon, esc } from './ui.js';
import { renderDashboard } from './views/dashboard.js';
import { renderProducts } from './views/products.js';
import { renderOrders } from './views/orders.js';
import { renderNewOrder } from './views/new-order.js';
import { renderCustomers } from './views/customers.js';

const routes = {
    '': { nav: 'dashboard', title: 'Dashboard', subtitle: 'Stock and sales at a glance', render: renderDashboard },
    'products': { nav: 'products', title: 'Products', subtitle: 'Your catalogue and stock levels', render: renderProducts },
    'orders': { nav: 'orders', title: 'Orders', subtitle: 'Track and update customer orders', render: renderOrders },
    'orders/new': { nav: 'orders', title: 'New order', subtitle: 'Pick a customer and add products', render: renderNewOrder, hideCta: true },
    'customers': { nav: 'customers', title: 'Customers', subtitle: 'People who buy from you', render: renderCustomers }
};

const view = document.getElementById('view');

function parseHash() {
    const raw = location.hash.replace(/^#\/?/, '');
    const [path, search = ''] = raw.split('?');
    return { path: path.replace(/\/$/, ''), params: new URLSearchParams(search) };
}

async function navigate() {
    const { path, params } = parseHash();
    const route = routes[path] ?? routes[''];

    document.title = `${route.title} · Stockroom`;
    document.getElementById('page-title').textContent = route.title;
    document.getElementById('page-subtitle').textContent = route.subtitle;
    document.getElementById('topbar-cta').hidden = !!route.hideCta;

    document.querySelectorAll('[data-nav]').forEach(link => {
        const active = link.dataset.nav === route.nav;
        link.classList.toggle('active', active);
        active ? link.setAttribute('aria-current', 'page') : link.removeAttribute('aria-current');
    });
    document.body.classList.remove('nav-open');

    // Every page renders into a fresh container. If the user navigates away before
    // a slow request finishes, the old page just writes into a detached element.
    const container = document.createElement('div');
    container.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    view.replaceChildren(container);
    window.scrollTo(0, 0);

    try {
        await route.render(container, params);
    } catch (error) {
        container.innerHTML = `
            <div class="card empty">${icon('alert')}
                <div>${esc(error.message)}</div>
                <button class="btn btn-ghost" style="margin-top:16px" onclick="location.reload()">Try again</button>
            </div>`;
    }
}

document.querySelectorAll('[data-icon]').forEach(el => { el.outerHTML = icon(el.dataset.icon); });

document.getElementById('menu-btn').addEventListener('click', () => document.body.classList.add('nav-open'));
document.getElementById('backdrop').addEventListener('click', () => document.body.classList.remove('nav-open'));

window.addEventListener('hashchange', navigate);
navigate();
