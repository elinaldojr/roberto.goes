const api = (path, opts = {}) => fetch('/api' + path, {
  headers: { 'Content-Type': 'application/json' },
  ...opts
}).then(r => r.json().catch(() => ({})));

const authArea = document.getElementById('authArea');
const userBox = document.getElementById('userBox');
const mainArea = document.getElementById('mainArea');

let currentUser = null;

function renderAuth() {
  if (currentUser) {
    authArea.innerHTML = `<div class="text-sm">Olá, <strong>${currentUser.name}</strong><br/><button id='logout' class='mt-2 px-3 py-1 rounded bg-red-500 text-white text-xs'>Sair</button></div>`;
    document.getElementById('logout').onclick = () => { currentUser = null; localStorage.removeItem('user'); renderAuth(); renderUserBox(); };
  } else {
    authArea.innerHTML = `
      <div class="space-y-2">
        <input id="name" class="w-full p-2 border rounded" placeholder="Nome" />
        <input id="email" class="w-full p-2 border rounded" placeholder="Email" />
        <input id="password" type="password" class="w-full p-2 border rounded" placeholder="Senha" />
        <div class="flex gap-2">
          <button id="btnRegister" class="flex-1 py-2 rounded bg-green-600 text-white">Cadastrar</button>
          <button id="btnLogin" class="flex-1 py-2 rounded border">Login</button>
        </div>
        <div id="authMsg" class="text-xs text-red-500"></div>
      </div>`;

    document.getElementById('btnRegister').onclick = async () => {
      const name = document.getElementById('name').value;
      const email = document.getElementById('email').value;
      const password = document.getElementById('password').value;
      const res = await api('/register', { method: 'POST', body: JSON.stringify({ name, email, password }) });
      if (res.error) document.getElementById('authMsg').innerText = res.error; else { currentUser = res.user; localStorage.setItem('user', JSON.stringify(currentUser)); renderAuth(); renderUserBox(); }
    };

    document.getElementById('btnLogin').onclick = async () => {
      const email = document.getElementById('email').value;
      const password = document.getElementById('password').value;
      const res = await api('/login', { method: 'POST', body: JSON.stringify({ email, password }) });
      if (res.error) document.getElementById('authMsg').innerText = res.error; else { currentUser = res.user; localStorage.setItem('user', JSON.stringify(currentUser)); renderAuth(); renderUserBox(); }
    };
  }
}

function renderUserBox(){ userBox.innerText = currentUser ? currentUser.email : 'não autenticado'; }

// Actions
document.getElementById('btnNewMaterial').onclick = () => showNewMaterial();
document.getElementById('btnViewMaterials').onclick = () => loadMaterials();
document.getElementById('btnStockReport').onclick = () => showStockReport();
document.getElementById('btnQuote').onclick = () => showQuoteForm();

async function showNewMaterial() {
  if (!currentUser) return alert('Faça login para registrar materiais');
  mainArea.innerHTML = `
    <h3 class="font-medium mb-2">Registrar Material</h3>
    <div class="grid gap-2">
      <select id="mtype" class="p-2 border rounded">
        <option value="plastico">Plástico</option>
        <option value="ferro">Ferro</option>
        <option value="papelao">Papelão</option>
      </select>
      <input id="mqty" type="number" class="p-2 border rounded" placeholder="Quantidade (kg)" />
      <input id="mprice" type="number" class="p-2 border rounded" placeholder="Preço unitário (R$) - opcional" />
      <textarea id="mdesc" class="p-2 border rounded" placeholder="Descrição (opcional)"></textarea>
      <div class="flex gap-2">
        <button id="saveMat" class="flex-1 py-2 rounded bg-indigo-600 text-white">Salvar</button>
        <button id="cancelMat" class="flex-1 py-2 rounded border">Cancelar</button>
      </div>
      <div id="matMsg" class="text-sm text-green-600"></div>
    </div>
  `;
  document.getElementById('cancelMat').onclick = () => mainArea.innerHTML = '';
  document.getElementById('saveMat').onclick = async () => {
    const type = document.getElementById('mtype').value;
    const quantity = document.getElementById('mqty').value;
    const unitPrice = document.getElementById('mprice').value;
    const description = document.getElementById('mdesc').value;
    const res = await api('/materials', { method: 'POST', body: JSON.stringify({ type, quantity, unitPrice, description }) });
    if (res.error) document.getElementById('matMsg').innerText = res.error; else { document.getElementById('matMsg').innerText = 'Material salvo!'; loadMaterials(); }
  };
}

async function loadMaterials() {
  const materials = await api('/materials');
  mainArea.innerHTML = `<h3 class='font-medium mb-2'>Materiais (${materials.length})</h3>` +
    (materials.length ? `<div class='space-y-2'>${materials.map(m => `<div class='p-3 rounded border flex justify-between items-center'><div><div class='font-semibold'>${m.type} — ${m.quantity} kg</div><div class='text-xs text-gray-500'>R$ ${m.unitPrice} — ${m.description || ''}</div></div><div><button data-id='${m.id}' class='del px-3 py-1 rounded border text-sm'>Excluir</button></div></div>`).join('')}</div>` : `<div class='text-sm text-gray-500'>Nenhum registro</div>`);
  document.querySelectorAll('.del').forEach(b => b.onclick = async (ev) => {
    const id = ev.target.getAttribute('data-id');
    await fetch('/api/materials/' + id, { method: 'DELETE' });
    loadMaterials();
  });
}

async function showStockReport() {
  const res = await api('/stock-report');
  let html = `<h3 class='font-medium mb-2'>Relatório de Estoque</h3>`;
  const report = res.report || {};
  html += `<div class='grid grid-cols-1 md:grid-cols-3 gap-3'>`;
  for (const t of ['plastico','ferro','papelao']){
    const r = report[t] || { quantity:0, value:0 };
    html += `<div class='p-3 rounded-lg border'><div class='text-sm text-gray-500'>${t}</div><div class='text-xl font-semibold'>${r.quantity} kg</div><div class='text-sm'>Valor estimado: R$ ${r.value.toFixed(2)}</div></div>`;
  }
  html += `</div>`;
  mainArea.innerHTML = html;
}

async function showQuoteForm(){
  mainArea.innerHTML = `
    <h3 class='font-medium mb-2'>Cotação de Valor</h3>
    <div id='quoteRows' class='space-y-2'>
      <div class='flex gap-2'>
        <select class='qtype p-2 border rounded flex-1'>
          <option value='plastico'>Plástico</option>
          <option value='ferro'>Ferro</option>
          <option value='papelao'>Papelão</option>
        </select>
        <input class='qqty p-2 border rounded w-32' type='number' placeholder='Quantidade' />
      </div>
    </div>
    <div class='flex gap-2 mt-2'>
      <button id='addRow' class='px-3 py-2 rounded border'>+ Item</button>
      <button id='doQuote' class='px-3 py-2 rounded bg-indigo-600 text-white'>Calcular Cotação</button>
    </div>
    <div id='quoteResult' class='mt-4'></div>
  `;
  document.getElementById('addRow').onclick = () => {
    const r = document.createElement('div');
    r.className = 'flex gap-2';
    r.innerHTML = `<select class='qtype p-2 border rounded flex-1'><option value='plastico'>Plástico</option><option value='ferro'>Ferro</option><option value='papelao'>Papelão</option></select><input class='qqty p-2 border rounded w-32' type='number' placeholder='Quantidade' />`;
    document.getElementById('quoteRows').appendChild(r);
  };
  document.getElementById('doQuote').onclick = async () => {
    const types = Array.from(document.querySelectorAll('.qtype')).map((s,i) => ({ type: s.value, quantity: Number(document.querySelectorAll('.qqty')[i].value || 0) }));
    const res = await api('/quote', { method: 'POST', body: JSON.stringify({ items: types }) });
    const breakdown = res.breakdown || [];
    let html = `<div class='p-3 rounded border'>`;
    html += breakdown.map(b => `<div class='flex justify-between'><div>${b.type} — ${b.quantity} kg</div><div>R$ ${b.subtotal.toFixed(2)}</div></div>`).join('');
    html += `<hr class='my-2' /><div class='flex justify-between font-semibold'><div>Total</div><div>R$ ${res.total.toFixed(2)}</div></div>`;
    html += `</div>`;
    document.getElementById('quoteResult').innerHTML = html;
  };
}

// init
(function(){
  const u = localStorage.getItem('user');
  if (u) currentUser = JSON.parse(u);
  renderAuth(); renderUserBox();
})();
