const ICONS = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    box: '<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
    receipt: '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2V2z"/><path d="M9 7h6M9 11h6M9 15h4"/>',
    users: '<circle cx="9" cy="8" r="4"/><path d="M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1"/><path d="M16 3.5a4 4 0 0 1 0 9"/><path d="M22 21v-1a6 6 0 0 0-4-5.6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
    trash: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    alert: '<path d="M12 3l10 18H2L12 3z"/><path d="M12 10v4M12 17.5h.01"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    check: '<path d="M5 12l5 5 9-10"/>',
    truck: '<path d="M3 6h11v10H3z"/><path d="M14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
    card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
    arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/>',
    inbox: '<path d="M3 13l3-8h12l3 8v6H3v-6z"/><path d="M3 13h5l1 3h6l1-3h5"/>'
};

export function icon(name) {
    return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] ?? ''}</svg>`;
}

export function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
}

const moneyFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const dateTimeFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export const money = (value) => moneyFormat.format(value ?? 0);
export const formatDate = (value) => dateFormat.format(new Date(value));
export const formatDateTime = (value) => dateTimeFormat.format(new Date(value));

export function initials(name) {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase()).join('');
}

export function statusBadge(status) {
    return `<span class="badge badge-${status.toLowerCase()}">${esc(status)}</span>`;
}

export function emptyState(text, iconName = 'inbox') {
    return `<div class="empty">${icon(iconName)}<div>${esc(text)}</div></div>`;
}

export function debounce(fn, ms = 250) {
    let timer;
    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), ms);
    };
}

export function setBusy(button, busy, text = 'Saving…') {
    if (!button) return;
    if (busy) {
        button.dataset.label = button.innerHTML;
        button.textContent = text;
        button.disabled = true;
    } else if (button.dataset.label) {
        button.innerHTML = button.dataset.label;
        button.disabled = false;
    }
}

export function toast(message, type = 'success') {
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.innerHTML = `${icon(type === 'error' ? 'alert' : 'check')}<span>${esc(message)}</span>`;
    document.getElementById('toasts').appendChild(el);

    setTimeout(() => {
        el.classList.add('hide');
        setTimeout(() => el.remove(), 300);
    }, 3500);
}

export function openModal({ title, body, footer = '', size = '' }) {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
        <div class="modal ${size}" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <div class="modal-header">
                <h3 id="modal-title">${esc(title)}</h3>
                <button type="button" class="icon-btn" data-close aria-label="Close">${icon('x')}</button>
            </div>
            <div class="modal-body">${body}</div>
            ${footer ? `<div class="modal-footer">${footer}</div>` : ''}
        </div>`;

    const onKey = (e) => { if (e.key === 'Escape') close(); };

    function close() {
        document.removeEventListener('keydown', onKey);
        backdrop.classList.add('closing');
        setTimeout(() => backdrop.remove(), 150);
    }

    backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop || e.target.closest('[data-close]')) close();
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(backdrop);
    backdrop.querySelector('.modal-body input, .modal-body select')?.focus();

    return { el: backdrop, close };
}

export function confirmDialog({ title, message, confirmText = 'Confirm', danger = false }) {
    return new Promise((resolve) => {
        let answered = false;
        const modal = openModal({
            title,
            size: 'modal-sm',
            body: `<p class="muted" style="margin:0">${esc(message)}</p>`,
            footer: `
                <button type="button" class="btn btn-ghost" data-close>Keep it</button>
                <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-confirm>${esc(confirmText)}</button>`
        });

        modal.el.querySelector('[data-confirm]').addEventListener('click', () => {
            answered = true;
            modal.close();
            resolve(true);
        });

        // Any other way of closing (X, backdrop, Escape, "Keep it") means no.
        new MutationObserver((_, observer) => {
            if (!modal.el.isConnected) {
                observer.disconnect();
                if (!answered) resolve(false);
            }
        }).observe(document.body, { childList: true });
    });
}

// Shows API validation errors next to matching inputs, everything else in an alert box.
export function showFormErrors(form, error) {
    clearFormErrors(form);
    const unmatched = [];

    for (const [key, messages] of Object.entries(error.errors ?? {})) {
        const input = form.elements[key];
        if (input) {
            input.classList.add('invalid');
            input.insertAdjacentHTML('afterend', `<div class="field-error">${esc(messages[0])}</div>`);
        } else {
            unmatched.push(...messages);
        }
    }

    if (!Object.keys(error.errors ?? {}).length || unmatched.length) {
        const list = unmatched.length ? `<ul>${unmatched.map(m => `<li>${esc(m)}</li>`).join('')}</ul>` : '';
        form.insertAdjacentHTML('afterbegin',
            `<div class="form-alert full" data-form-alert>${icon('alert')}<div>${esc(error.message)}${list}</div></div>`);
    }
}

export function clearFormErrors(form) {
    form.querySelectorAll('.field-error, [data-form-alert]').forEach(el => el.remove());
    form.querySelectorAll('.invalid').forEach(el => el.classList.remove('invalid'));
}
