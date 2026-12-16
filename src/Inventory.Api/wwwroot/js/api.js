// Thin wrapper around fetch. Errors from the API always have { status, code, message, errors }.
async function request(method, url, body) {
    const options = { method, headers: {} };

    if (body !== undefined) {
        options.headers['Content-Type'] = 'application/json';
        options.body = JSON.stringify(body);
    }

    let response;
    try {
        response = await fetch(url, options);
    } catch {
        throw new ApiError('Cannot reach the server. Is the API running?', 0);
    }

    if (response.status === 204) return null;

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        throw new ApiError(
            data?.message ?? `Request failed (${response.status})`,
            response.status,
            data?.code,
            data?.errors ?? {});
    }

    return data;
}

export class ApiError extends Error {
    constructor(message, status, code = null, errors = {}) {
        super(message);
        this.status = status;
        this.code = code;
        this.errors = errors;
    }
}

function query(params) {
    const clean = Object.entries(params).filter(([, v]) => v !== '' && v !== false && v != null);
    return clean.length ? '?' + new URLSearchParams(clean) : '';
}

export const api = {
    dashboard: () => request('GET', '/api/dashboard'),

    products: (filters = {}) => request('GET', '/api/products' + query(filters)),
    categories: () => request('GET', '/api/products/categories'),
    createProduct: (data) => request('POST', '/api/products', data),
    updateProduct: (id, data) => request('PUT', `/api/products/${id}`, data),
    deleteProduct: (id) => request('DELETE', `/api/products/${id}`),

    customers: () => request('GET', '/api/customers'),
    createCustomer: (data) => request('POST', '/api/customers', data),

    orders: () => request('GET', '/api/orders'),
    createOrder: (data) => request('POST', '/api/orders', data),
    setOrderStatus: (id, status) => request('PATCH', `/api/orders/${id}/status`, { status })
};
