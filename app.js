const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const STORE_INFO = {
  1: { name: 'LOCAL IKARO 1', address: 'Saavedra 716' },
  2: { name: 'LOCAL IKARO 2', address: 'Saavedra 698' }
};
const STORAGE_KEY = 'ikaro-demo-v1';
const money = value => '$ ' + Number(value || 0).toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const dateTime = value => new Date(value).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const today = () => new Date().toLocaleDateString('en-CA');
const makeStarterData = () => ({
  stores: {
    1: { products: [
      { id: 'p101', name: 'Remera básica', category: 'Remeras', price: 14500, qty: 14 },
      { id: 'p102', name: 'Camisa Oxford', category: 'Camisas', price: 32500, qty: 8 },
      { id: 'p103', name: 'Jean recto', category: 'Pantalones', price: 48900, qty: 6 },
      { id: 'p104', name: 'Buzo liviano', category: 'Abrigos', price: 41900, qty: 3 }
    ], sales: [], cash: { open: false, opening: 0, openedAt: null } },
    2: { products: [
      { id: 'p201', name: 'Remera básica', category: 'Remeras', price: 14500, qty: 11 },
      { id: 'p202', name: 'Camisa Oxford', category: 'Camisas', price: 32500, qty: 5 },
      { id: 'p203', name: 'Pantalón chino', category: 'Pantalones', price: 45500, qty: 7 },
      { id: 'p204', name: 'Campera urbana', category: 'Abrigos', price: 65900, qty: 2 }
    ], sales: [], cash: { open: false, opening: 0, openedAt: null } }
  }
});
let data = loadData();
let currentStore = '1';
let cart = [];
let pendingConfirm = null;
let currentSection = 'inicio';

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved?.stores?.['1']?.products && saved?.stores?.['2']?.products) return saved;
  } catch (error) { /* Si los datos guardados no se pueden leer, se carga la base de demostración. */ }
  return makeStarterData();
}
function saveData() { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }
function storeData() { return data.stores[currentStore]; }
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}
function makeId(prefix) { return prefix + '-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 5).toUpperCase(); }

$('#todayLabel').textContent = new Date().toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
$('#loginForm').addEventListener('submit', event => {
  event.preventDefault();
  const role = $('#role').value;
  if (role !== 'admin') {
    $('#loginMessage').textContent = 'El acceso de vendedores y clientes estará disponible en una próxima etapa.';
    return;
  }
  $('#loginMessage').textContent = '';
  $('#loginView').classList.add('hidden');
  $('#storeView').classList.remove('hidden');
});
$$('[data-store]').forEach(button => button.addEventListener('click', () => {
  currentStore = button.dataset.store;
  const info = STORE_INFO[currentStore];
  $('#sideStoreName').textContent = info.name;
  $('#sideStoreAddress').textContent = info.address;
  $('#storeView').classList.add('hidden');
  $('#dashboardView').classList.remove('hidden');
  currentSection = 'inicio';
  updateDashboard();
}));
$$('[data-action="logout"]').forEach(button => button.addEventListener('click', () => {
  $('#dashboardView').classList.add('hidden');
  $('#storeView').classList.add('hidden');
  $('#loginView').classList.remove('hidden');
  $('#loginForm').reset();
  $('#loginMessage').textContent = '';
}));
$$('[data-action="switch-store"]').forEach(button => button.addEventListener('click', () => {
  $('#dashboardView').classList.add('hidden');
  $('#storeView').classList.remove('hidden');
}));
$$('[data-section]').forEach(button => button.addEventListener('click', () => showSection(button.dataset.section)));
function showSection(section) {
  currentSection = section;
  $$('.page-section').forEach(page => page.classList.toggle('hidden', page.id !== `section-${section}`));
  $$('.nav-item').forEach(item => item.classList.toggle('active', item.dataset.section === section));
  const labels = { inicio: 'Resumen', caja: 'Caja', ventas: 'Ventas', stock: 'Stock', reportes: 'Reportes' };
  $('#crumbSection').textContent = labels[section];
  if (section === 'reportes') renderReports();
  if (section === 'stock') renderStock();
  if (section === 'ventas') renderSales();
  if (section === 'caja') renderCash();
}
$$('[data-open]').forEach(button => button.addEventListener('click', () => openModal(button.dataset.open)));
$$('[data-close]').forEach(button => button.addEventListener('click', closeModals));
$$('.modal').forEach(modal => modal.addEventListener('click', event => { if (event.target === modal) closeModals(); }));
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeModals(); });
function openModal(id) {
  if (id === 'saleModal') prepareSaleModal();
  if (id === 'productModal') prepareProductModal();
  $('#' + id).classList.remove('hidden');
  document.body.classList.add('modal-open');
}
function closeModals() {
  $$('.modal').forEach(modal => modal.classList.add('hidden'));
  document.body.classList.remove('modal-open');
  pendingConfirm = null;
}
function updateDashboard() {
  renderHome(); renderCash(); renderStock(); renderSales(); renderReports();
}
function renderHome() {
  const s = storeData();
  const sales = s.sales.filter(sale => sale.status === 'Completada' && sale.date.slice(0, 10) === today());
  $('#todaySalesValue').textContent = money(sales.reduce((sum, sale) => sum + sale.total, 0));
  $('#todaySalesCount').textContent = `${sales.length} ${sales.length === 1 ? 'operación registrada' : 'operaciones registradas'}`;
  $('#stockCount').textContent = s.products.reduce((sum, product) => sum + product.qty, 0);
  $('#cashStatus').textContent = s.cash.open ? 'Abierta' : 'Cerrada';
  $('#cashDetail').textContent = s.cash.open ? `Desde las ${new Date(s.cash.openedAt).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}` : 'Abrí la caja para comenzar';
  const recent = [...s.sales].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  $('#recentSales').innerHTML = recent.map(sale => saleRow(sale, false)).join('');
  $('#noRecentSales').classList.toggle('hidden', recent.length > 0);
}
function saleRow(sale, actions = true) {
  const products = sale.items.map(item => `${escapeHtml(item.name)} × ${item.qty}`).join(', ');
  return `<tr><td><span class="sale-ref">${escapeHtml(sale.id)}</span></td><td>${dateTime(sale.date)}</td><td>${products}</td><td>${escapeHtml(sale.payment)}</td><td class="align-right">${money(sale.total)}</td><td><span class="pill ${sale.status === 'Anulada' ? 'void' : ''}">${sale.status}</span></td>${actions ? `<td><div class="row-actions">${sale.status === 'Completada' ? `<button class="row-action" data-edit-sale="${escapeHtml(sale.id)}">Editar</button><button class="row-action" data-void-sale="${escapeHtml(sale.id)}">Anular</button>` : '—'}</div></td>` : '<td></td>'}</tr>`;
}
function renderSales() {
  const query = ($('#salesSearch')?.value || '').toLowerCase();
  const filter = $('#salesFilter')?.value || 'all';
  const sales = [...storeData().sales].sort((a, b) => b.date.localeCompare(a.date)).filter(sale => sale.id.toLowerCase().includes(query) && (filter === 'all' || sale.status === filter));
  $('#salesTable').innerHTML = sales.map(sale => saleRow(sale)).join('');
  $('#noSales').classList.toggle('hidden', sales.length > 0);
}
$('#salesSearch').addEventListener('input', renderSales);
$('#salesFilter').addEventListener('change', renderSales);
$('#salesTable').addEventListener('click', event => {
  const edit = event.target.closest('[data-edit-sale]');
  const cancel = event.target.closest('[data-void-sale]');
  if (edit) editSale(edit.dataset.editSale);
  if (cancel) confirmSaleVoid(cancel.dataset.voidSale);
});
function renderStock() {
  const query = ($('#stockSearch')?.value || '').toLowerCase();
  const filter = $('#stockFilter')?.value || 'all';
  const products = storeData().products.filter(product => (product.name + ' ' + product.category).toLowerCase().includes(query) && (filter === 'all' || product.qty <= 5));
  const total = storeData().products.reduce((sum, product) => sum + product.qty, 0);
  $('#stockTotal').textContent = total;
  $('#stockCount').textContent = total;
  $('#stockTable').innerHTML = products.map(product => `<tr><td><span class="sale-ref">${escapeHtml(product.name)}</span></td><td>${escapeHtml(product.category)}</td><td>${money(product.price)}</td><td>${product.qty}</td><td><span class="pill ${product.qty <= 5 ? 'void' : ''}">${product.qty <= 5 ? 'Stock bajo' : 'Disponible'}</span></td><td><div class="row-actions"><button class="row-action" data-edit-product="${escapeHtml(product.id)}">Editar</button><button class="row-action" data-delete-product="${escapeHtml(product.id)}">Eliminar</button></div></td></tr>`).join('');
  $('#noStock').classList.toggle('hidden', products.length > 0);
}
$('#stockSearch').addEventListener('input', renderStock);
$('#stockFilter').addEventListener('change', renderStock);
$('#stockTable').addEventListener('click', event => {
  const edit = event.target.closest('[data-edit-product]');
  const remove = event.target.closest('[data-delete-product]');
  if (edit) editProduct(edit.dataset.editProduct);
  if (remove) confirmProductDelete(remove.dataset.deleteProduct);
});
function prepareProductModal(product = null) {
  $('#productForm').reset(); $('#productMessage').textContent = '';
  $('#productId').value = product?.id || '';
  $('#productModalTitle').textContent = product ? 'Editar producto' : 'Agregar producto';
  if (product) {
    $('#productName').value = product.name; $('#productCategory').value = product.category;
    $('#productPrice').value = product.price; $('#productQty').value = product.qty;
  }
}
function editProduct(id) {
  const product = storeData().products.find(item => item.id === id);
  if (!product) return;
  prepareProductModal(product); openModal('productModal');
}
$('#productForm').addEventListener('submit', event => {
  event.preventDefault();
  const s = storeData();
  const id = $('#productId').value;
  const product = { id: id || makeId('P'), name: $('#productName').value.trim(), category: $('#productCategory').value.trim(), price: Number($('#productPrice').value), qty: Number($('#productQty').value) };
  if (!product.name || !product.category || !Number.isFinite(product.price) || product.price < 0 || !Number.isInteger(product.qty) || product.qty < 0) {
    $('#productMessage').textContent = 'Revisá el precio y las unidades ingresadas.'; return;
  }
  if (id) Object.assign(s.products.find(item => item.id === id), product);
  else s.products.push(product);
  saveData(); closeModals(); updateDashboard(); showSection('stock');
});
function confirmProductDelete(id) {
  const product = storeData().products.find(item => item.id === id);
  if (!product) return;
  askConfirm(`Se quitará “${product.name}” del inventario de este local.`, 'Eliminar producto', () => {
    storeData().products = storeData().products.filter(item => item.id !== id);
    saveData(); closeModals(); updateDashboard(); showSection('stock');
  }, 'Eliminar');
}
function prepareSaleModal(sale = null) {
  cart = sale ? sale.items.map(item => ({ ...item })) : [];
  $('#saleId').value = sale?.id || '';
  $('#saleModalTitle').textContent = sale ? `Editar venta ${sale.id}` : 'Nueva venta';
  $('#saleForm').querySelector('[type="submit"]').textContent = sale ? 'Guardar cambios' : 'Guardar venta';
  $('#saleMessage').textContent = '';
  $('#saleProduct').innerHTML = '<option value="">Seleccionar producto</option>' + storeData().products.map(product => `<option value="${escapeHtml(product.id)}">${escapeHtml(product.name)} · ${money(product.price)} · ${product.qty} u.</option>`).join('');
  $('#paymentMethod').value = sale?.payment || 'Efectivo';
  $('#cashReceived').value = sale?.received ?? '';
  renderCart();
}
function renderCart() {
  $('#cartItems').innerHTML = cart.map(item => `<div class="cart-item"><div>${escapeHtml(item.name)}<small>${money(item.price)} c/u</small></div><strong>${item.qty} × ${money(item.price)}</strong><button type="button" class="cart-remove" data-remove-cart="${escapeHtml(item.productId)}" aria-label="Quitar ${escapeHtml(item.name)}">×</button></div>`).join('');
  $('#cartEmpty').classList.toggle('hidden', cart.length > 0);
  $('#saleTotal').textContent = money(cart.reduce((sum, item) => sum + item.price * item.qty, 0));
  updateChange();
}
$('#addSaleProduct').addEventListener('click', () => {
  const product = storeData().products.find(item => item.id === $('#saleProduct').value);
  const qty = Number($('#saleQty').value);
  if (!product || !Number.isInteger(qty) || qty < 1) { $('#saleMessage').textContent = 'Elegí un producto y una cantidad válida.'; return; }
  const existing = cart.find(item => item.productId === product.id);
  const previousQty = existing?.qty || 0;
  if (previousQty + qty > product.qty) { $('#saleMessage').textContent = `Solo hay ${product.qty - previousQty} unidades disponibles para agregar.`; return; }
  if (existing) existing.qty += qty;
  else cart.push({ productId: product.id, name: product.name, price: product.price, qty });
  $('#saleMessage').textContent = ''; $('#saleQty').value = 1; renderCart();
});
$('#cartItems').addEventListener('click', event => {
  const button = event.target.closest('[data-remove-cart]');
  if (!button) return;
  cart = cart.filter(item => item.productId !== button.dataset.removeCart); renderCart();
});
$('#paymentMethod').addEventListener('change', () => {
  $('#cashChangeFields').classList.toggle('hidden', $('#paymentMethod').value !== 'Efectivo');
  updateChange();
});
$('#cashReceived').addEventListener('input', updateChange);
function updateChange() {
  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const received = Number($('#cashReceived').value || 0);
  const change = received - total;
  $('#changeAmount').textContent = money(Math.max(0, change));
  $('#changeAmount').style.color = change < 0 ? 'var(--danger)' : 'var(--accent)';
}
$('#saleForm').addEventListener('submit', event => {
  event.preventDefault();
  const s = storeData();
  const editingId = $('#saleId').value;
  const previous = editingId ? s.sales.find(item => item.id === editingId) : null;
  if (!cart.length) { $('#saleMessage').textContent = 'Agregá al menos un producto a la venta.'; return; }
  if (!s.cash.open) { $('#saleMessage').textContent = 'Abrí la caja antes de registrar una venta.'; return; }
  const available = new Map(s.products.map(product => [product.id, product.qty + (previous?.status === 'Completada' ? (previous.items.find(item => item.productId === product.id)?.qty || 0) : 0)]));
  for (const item of cart) if ((available.get(item.productId) ?? -1) < item.qty) { $('#saleMessage').textContent = `No hay unidades suficientes de ${item.name}.`; return; }
  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const payment = $('#paymentMethod').value;
  const received = payment === 'Efectivo' ? Number($('#cashReceived').value || 0) : total;
  if (payment === 'Efectivo' && received < total) { $('#saleMessage').textContent = 'El efectivo recibido debe cubrir el total de la venta.'; return; }
  if (previous?.status === 'Completada') previous.items.forEach(item => {
    const product = s.products.find(row => row.id === item.productId); if (product) product.qty += item.qty;
  });
  cart.forEach(item => {
    const product = s.products.find(row => row.id === item.productId); if (product) product.qty -= item.qty;
  });
  const record = { id: previous?.id || makeId('V'), date: previous?.date || new Date().toISOString(), items: cart.map(item => ({ ...item })), total, payment, received, status: 'Completada' };
  if (previous) Object.assign(previous, record); else s.sales.push(record);
  saveData(); closeModals(); updateDashboard();
});
function editSale(id) {
  const sale = storeData().sales.find(item => item.id === id);
  if (!sale || sale.status !== 'Completada') return;
  prepareSaleModal(sale); openModal('saleModal');
}
function confirmSaleVoid(id) {
  const sale = storeData().sales.find(item => item.id === id);
  if (!sale || sale.status !== 'Completada') return;
  askConfirm(`Se anulará ${sale.id} y se devolverán ${sale.items.reduce((sum, item) => sum + item.qty, 0)} unidades al stock.`, 'Anular venta', () => {
    sale.status = 'Anulada';
    sale.items.forEach(item => { const product = storeData().products.find(row => row.id === item.productId); if (product) product.qty += item.qty; });
    saveData(); closeModals(); updateDashboard();
  }, 'Anular venta');
}
function askConfirm(message, title, action, buttonLabel) {
  $('#confirmText').textContent = message; $('#confirmTitle').textContent = title;
  $('#confirmAction').textContent = buttonLabel; pendingConfirm = action; openModal('confirmModal');
}
$('#confirmAction').addEventListener('click', () => { if (pendingConfirm) pendingConfirm(); });

function renderCash() {
  const cash = storeData().cash;
  $('#cashPill').textContent = cash.open ? 'ABIERTA' : 'CERRADA';
  $('#cashPill').classList.toggle('open', cash.open);
  $('#cashTitle').textContent = cash.open ? 'La caja está abierta' : 'La caja está cerrada';
  $('#cashText').textContent = cash.open ? `Apertura registrada a las ${new Date(cash.openedAt).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}.` : 'Ingresá el monto inicial para comenzar a registrar la jornada.';
  $('#cashAmount').value = cash.open ? cash.opening : 0;
  $('#cashAmount').disabled = cash.open;
  $('#cashAmountLabel').textContent = cash.open ? 'Monto contado al cierre' : 'Monto inicial en efectivo';
  $('#cashToggle').textContent = cash.open ? 'Cerrar caja' : 'Abrir caja';
  $('#cashSummary').classList.toggle('hidden', !cash.lastClose);
  if (cash.lastClose) $('#cashSummary').innerHTML = `<strong>Último cierre</strong><br>Esperado: ${money(cash.lastClose.expected)} · Contado: ${money(cash.lastClose.counted)} · Diferencia: ${money(cash.lastClose.counted - cash.lastClose.expected)}`;
}
$('#cashToggle').addEventListener('click', () => {
  const cash = storeData().cash;
  const amount = Number($('#cashAmount').value);
  if (!Number.isFinite(amount) || amount < 0) return;
  if (!cash.open) {
    cash.open = true; cash.opening = amount; cash.openedAt = new Date().toISOString();
    saveData(); updateDashboard(); return;
  }
  $('#cashAmount').disabled = false;
  $('#cashAmount').value = cash.opening;
  const sales = storeData().sales.filter(sale => sale.status === 'Completada' && sale.date >= cash.openedAt);
  const cashSales = sales.filter(sale => sale.payment === 'Efectivo').reduce((sum, sale) => sum + sale.total, 0);
  const expected = cash.opening + cashSales;
  askConfirm(`Efectivo esperado en caja: ${money(expected)}. Ingresá el efectivo contado en el campo de monto y confirmá el cierre.`, 'Cerrar caja', () => {
    const counted = Number($('#cashAmount').value);
    cash.lastClose = { expected, counted, closedAt: new Date().toISOString() };
    cash.open = false; cash.opening = 0; cash.openedAt = null;
    saveData(); closeModals(); updateDashboard(); showSection('caja');
  }, 'Confirmar cierre');
});

$('#reportPeriod').addEventListener('change', renderReports);
function reportStart(period) {
  const now = new Date(); const start = new Date(now);
  if (period === 'day') start.setHours(0, 0, 0, 0);
  else if (period === 'week') start.setDate(start.getDate() - 6), start.setHours(0, 0, 0, 0);
  else if (period === 'month') start.setDate(1), start.setHours(0, 0, 0, 0);
  else start.setMonth(0, 1), start.setHours(0, 0, 0, 0);
  return start;
}
function renderReports() {
  if (!$('#reportPeriod')) return;
  const s = storeData();
  const start = reportStart($('#reportPeriod').value);
  const allInRange = s.sales.filter(sale => new Date(sale.date) >= start);
  const sales = allInRange.filter(sale => sale.status === 'Completada');
  const total = sales.reduce((sum, sale) => sum + sale.total, 0);
  $('#reportTotal').textContent = money(total);
  $('#reportCount').textContent = `${sales.length} ${sales.length === 1 ? 'venta completada' : 'ventas completadas'}`;
  $('#reportAverage').textContent = money(sales.length ? total / sales.length : 0);
  const units = new Map();
  sales.forEach(sale => sale.items.forEach(item => units.set(item.name, (units.get(item.name) || 0) + item.qty)));
  const popular = [...units.entries()].sort((a, b) => b[1] - a[1])[0];
  $('#reportTopProduct').textContent = popular ? popular[0] : '—';
  $('#reportTopQty').textContent = popular ? `${popular[1]} unidades vendidas` : 'Sin ventas en el período';
  const payments = ['Efectivo', 'Transferencia', 'Tarjeta de débito', 'Tarjeta de crédito'].map(method => [method, sales.filter(sale => sale.payment === method).reduce((sum, sale) => sum + sale.total, 0)]);
  const max = Math.max(...payments.map(row => row[1]), 1);
  $('#paymentReport').innerHTML = payments.map(([method, amount]) => `<div class="payment-row"><span>${method}</span><div class="payment-track"><div class="payment-fill" style="width:${amount ? Math.max(3, amount / max * 100) : 0}%"></div></div><span class="payment-amount">${money(amount)}</span></div>`).join('');
  $('#periodSales').textContent = sales.length;
  $('#periodVoids').textContent = allInRange.filter(sale => sale.status === 'Anulada').length;
  $('#periodUnits').textContent = sales.reduce((sum, sale) => sum + sale.items.reduce((items, item) => items + item.qty, 0), 0);
  $('#periodStock').textContent = s.products.reduce((sum, product) => sum + product.qty, 0);
}

renderStock();
