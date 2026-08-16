let todosOsDados = {};
let turnoAtual = 'manha';
let turmaSelecionada = 'todas';
let modoModalTurma = 'criar'; 
let codigoEmEdicao = null;
let acaoConfirmarCallback = null;

// SESSÃO E BANCO DE USUÁRIOS
let usuariosBanco = [];
let usuarioLogado = null;

document.addEventListener('DOMContentLoaded', () => {
  inicializarUsuarios();
  verificarSessao();
  injetarModaisNoHTML();
  carregarHorarios();
});

// 1. GESTÃO DE USUÁRIOS E AUTENTICAÇÃO
function inicializarUsuarios() {
  const usuariosSalvos = localStorage.getItem('usuariosEscola');
  if (usuariosSalvos) {
    try {
      usuariosBanco = JSON.parse(usuariosSalvos);
    } catch (e) {
      usuariosBanco = [];
    }
  }

  // Se não existirem usuários cadastrados, cria os padrão do sistema
  if (!usuariosBanco || usuariosBanco.length === 0) {
    usuariosBanco = [
      { email: 'admin@escola.com', senha: '123', nome: 'Administrador Principal', cargo: 'Administrador' },
      { email: 'professor@escola.com', senha: '123', nome: 'Prof. Carlos Silva', cargo: 'Professor' }
    ];
    salvarUsuariosNoStorage();
  }
}

function salvarUsuariosNoStorage() {
  localStorage.setItem('usuariosEscola', JSON.stringify(usuariosBanco));
}

function verificarSessao() {
  const sessao = localStorage.getItem('usuarioLogadoEscola');
  if (sessao) {
    try {
      usuarioLogado = JSON.parse(sessao);
    } catch (e) {
      usuarioLogado = null;
    }
  }
  atualizarInterfaceUsuario();
}

function podeEditar() {
  return usuarioLogado && (usuarioLogado.cargo === 'Administrador' || usuarioLogado.cargo === 'Professor');
}

function podeGerenciar() {
  return usuarioLogado && usuarioLogado.cargo === 'Administrador';
}

function atualizarInterfaceUsuario() {
  const nomeSidebar = document.getElementById('nome-usuario-sidebar');
  const cargoSidebar = document.getElementById('cargo-usuario-sidebar');
  const avatarSidebar = document.getElementById('avatar-usuario');
  const btnAcaoLogin = document.getElementById('btn-acao-login');
  const btnHeaderAuth = document.getElementById('btn-header-auth');
  const labelHeaderAuth = document.getElementById('label-header-auth');
  const badgePermissao = document.getElementById('status-permissao-badge');
  const bannerLeitura = document.getElementById('banner-aviso-leitura');
  const btnMenuUsuarios = document.getElementById('btn-menu-usuarios');
  const textoNivelAcesso = document.getElementById('texto-nivel-acesso');

  if (usuarioLogado) {
    nomeSidebar.textContent = usuarioLogado.nome;
    cargoSidebar.textContent = usuarioLogado.cargo;
    avatarSidebar.innerHTML = `<i class="ph ph-user-check text-emerald-400"></i>`;
    btnAcaoLogin.innerHTML = `<i class="ph ph-sign-out text-rose-400"></i>`;
    btnAcaoLogin.title = "Sair da Conta";
    btnAcaoLogin.onclick = fazerLogout;

    if (labelHeaderAuth) labelHeaderAuth.textContent = "Sair";
    if (btnHeaderAuth) btnHeaderAuth.onclick = fazerLogout;

    if (textoNivelAcesso) textoNivelAcesso.textContent = `Acesso: ${usuarioLogado.cargo}`;

    if (podeGerenciar()) {
      if (badgePermissao) badgePermissao.textContent = "Total (Admin)";
      if (badgePermissao) badgePermissao.className = "text-emerald-400 font-bold";
      if (btnMenuUsuarios) btnMenuUsuarios.classList.remove('hidden');
    } else {
      if (badgePermissao) badgePermissao.textContent = "Edição (Professor)";
      if (badgePermissao) badgePermissao.className = "text-indigo-400 font-bold";
      if (btnMenuUsuarios) btnMenuUsuarios.classList.add('hidden');
    }

    if (bannerLeitura) bannerLeitura.classList.add('hidden');

  } else {
    nomeSidebar.textContent = "Visitante";
    cargoSidebar.textContent = "Modo Consulta";
    avatarSidebar.innerHTML = `<i class="ph ph-user"></i>`;
    btnAcaoLogin.innerHTML = `<i class="ph ph-sign-in text-indigo-400"></i>`;
    btnAcaoLogin.title = "Entrar no Sistema";
    btnAcaoLogin.onclick = abrirModalLogin;

    if (labelHeaderAuth) labelHeaderAuth.textContent = "Entrar no Sistema";
    if (btnHeaderAuth) btnHeaderAuth.onclick = abrirModalLogin;

    if (badgePermissao) badgePermissao.textContent = "Somente Leitura";
    if (badgePermissao) badgePermissao.className = "text-amber-400 font-bold";

    if (textoNivelAcesso) textoNivelAcesso.textContent = "Acesso: Visitante";
    if (btnMenuUsuarios) btnMenuUsuarios.classList.add('hidden');
    if (bannerLeitura) bannerLeitura.classList.remove('hidden');
  }

  renderizarBotoesTurmas();
  renderizarGrade();
}

function realizarLogin(event) {
  event.preventDefault();
  const emailInput = document.getElementById('login-email').value.trim().toLowerCase();
  const senhaInput = document.getElementById('login-senha').value;

  const usuarioEncontrado = usuariosBanco.find(u => u.email.toLowerCase() === emailInput && u.senha === senhaInput);

  if (usuarioEncontrado) {
    usuarioLogado = {
      nome: usuarioEncontrado.nome,
      email: usuarioEncontrado.email,
      cargo: usuarioEncontrado.cargo
    };
    localStorage.setItem('usuarioLogadoEscola', JSON.stringify(usuarioLogado));
    fecharModalLogin();
    atualizarInterfaceUsuario();
  } else {
    alert("E-mail ou senha incorretos. Tente admin@escola.com com senha 123");
  }
}

function fazerLogout() {
  usuarioLogado = null;
  localStorage.removeItem('usuarioLogadoEscola');
  atualizarInterfaceUsuario();
}

function alternarAbaLoginModal(aba) {
  const formLogin = document.getElementById('form-login');
  const formCadastro = document.getElementById('form-cadastro');
  const tabLogin = document.getElementById('tab-btn-login');
  const tabCadastro = document.getElementById('tab-btn-cadastro');

  if (aba === 'login') {
    formLogin.classList.remove('hidden');
    formCadastro.classList.add('hidden');
    tabLogin.className = "py-2 px-4 text-xs font-bold border-b-2 border-indigo-600 text-indigo-600";
    tabCadastro.className = "py-2 px-4 text-xs font-semibold border-b-2 border-transparent text-slate-400 hover:text-slate-600";
  } else {
    formLogin.classList.add('hidden');
    formCadastro.classList.remove('hidden');
    tabCadastro.className = "py-2 px-4 text-xs font-bold border-b-2 border-indigo-600 text-indigo-600";
    tabLogin.className = "py-2 px-4 text-xs font-semibold border-b-2 border-transparent text-slate-400 hover:text-slate-600";
  }
}

function cadastrarNovoUsuarioPublico(event) {
  event.preventDefault();
  const nome = document.getElementById('cad-nome').value.trim();
  const email = document.getElementById('cad-email').value.trim().toLowerCase();
  const senha = document.getElementById('cad-senha').value;
  const cargo = document.getElementById('cad-cargo').value;

  if (usuariosBanco.some(u => u.email.toLowerCase() === email)) {
    alert("Este e-mail já está cadastrado!");
    return;
  }

  const novoUser = { nome, email, senha, cargo };
  usuariosBanco.push(novoUser);
  salvarUsuariosNoStorage();

  alert("Usuário cadastrado com sucesso! Agora você já pode fazer login.");
  alternarAbaLoginModal('login');
  document.getElementById('login-email').value = email;
}

// GESTÃO DE CREDENCIAIS (SÓ ADMIN)
function abrirModalGerenciarUsuarios() {
  if (!podeGerenciar()) return;
  renderizarListaUsuariosAdmin();
  document.getElementById('modal-gerenciar-usuarios-custom').classList.remove('hidden');
}

function fecharModalGerenciarUsuarios() {
  document.getElementById('modal-gerenciar-usuarios-custom').classList.add('hidden');
}

function renderizarListaUsuariosAdmin() {
  const container = document.getElementById('lista-usuarios-admin');
  if (!container) return;

  container.innerHTML = usuariosBanco.map((u, index) => `
    <div class="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl">
      <div>
        <p class="text-xs font-bold text-slate-800">${u.nome}</p>
        <p class="text-[10px] text-slate-500">${u.email} • <span class="font-bold text-indigo-600">${u.cargo}</span></p>
      </div>
      ${u.email !== usuarioLogado.email ? `
        <button onclick="removerUsuarioAdmin(${index})" class="text-rose-500 hover:text-rose-700 p-1.5 rounded-lg hover:bg-rose-50 transition-colors" title="Excluir Usuário">
          <i class="ph ph-trash text-base"></i>
        </button>
      ` : `<span class="text-[10px] bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-md font-bold">Você</span>`}
    </div>
  `).join('');
}

function cadastrarUsuarioPeloAdmin(event) {
  event.preventDefault();
  const nome = document.getElementById('admin-cad-nome').value.trim();
  const email = document.getElementById('admin-cad-email').value.trim().toLowerCase();
  const senha = document.getElementById('admin-cad-senha').value;
  const cargo = document.getElementById('admin-cad-cargo').value;

  if (usuariosBanco.some(u => u.email.toLowerCase() === email)) {
    alert("E-mail já existente.");
    return;
  }

  usuariosBanco.push({ nome, email, senha, cargo });
  salvarUsuariosNoStorage();
  renderizarListaUsuariosAdmin();
  
  document.getElementById('form-admin-cad-usuario').reset();
  alert(`Usuário ${nome} credenciado com sucesso!`);
}

function removerUsuarioAdmin(index) {
  const user = usuariosBanco[index];
  if (confirm(`Deseja remover o acesso de "${user.nome}"?`)) {
    usuariosBanco.splice(index, 1);
    salvarUsuariosNoStorage();
    renderizarListaUsuariosAdmin();
  }
}

// 2. LÓGICA DA GRADE E TURMAS
async function carregarHorarios() {
  const dadosSalvos = localStorage.getItem('horariosEscola');
  
  if (dadosSalvos) {
    try {
      const parsed = JSON.parse(dadosSalvos);
      const dadosValidos = parsed.turnos ? parsed.turnos : parsed;
      if (dadosValidos && (dadosValidos.manha || dadosValidos.tarde || dadosValidos.noite)) {
        todosOsDados = dadosValidos;
        renderizarBotoesTurmas();
        renderizarGrade();
        return;
      }
    } catch (e) {
      localStorage.removeItem('horariosEscola');
    }
  }

  try {
    const resposta = await fetch('horarios.json');
    if (!resposta.ok) throw new Error(`Erro: ${resposta.status}`);
    const data = await resposta.json();
    todosOsDados = data.turnos || data;
    salvarNoLocalStorage();
    
    renderizarBotoesTurmas();
    renderizarGrade();
  } catch (erro) {
    console.error('Erro ao carregar o JSON:', erro);
  }
}

function salvarNoLocalStorage() {
  localStorage.setItem('horariosEscola', JSON.stringify(todosOsDados));
}

function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebar-overlay');
  if (sidebar && overlay) {
    sidebar.classList.toggle('-translate-x-full');
    overlay.classList.toggle('hidden');
  }
}

function selecionarTurno(turno) {
  turnoAtual = turno;
  turmaSelecionada = 'todas';

  document.querySelectorAll('.btn-turno').forEach(btn => {
    btn.classList.remove('bg-indigo-600', 'text-white', 'shadow-sm');
    btn.classList.add('bg-slate-100', 'text-slate-700');
  });

  const btnAtivo = document.getElementById(`btn-${turno}`);
  if (btnAtivo) {
    btnAtivo.classList.remove('bg-slate-100', 'text-slate-700');
    btnAtivo.classList.add('bg-indigo-600', 'text-white', 'shadow-sm');
  }

  renderizarBotoesTurmas();
  aplicarFiltros();
}

function renderizarBotoesTurmas() {
  const containerBotoes = document.getElementById('botoes-turmas');
  if (!containerBotoes) return;
  containerBotoes.innerHTML = '';

  const turmasDoTurno = todosOsDados[turnoAtual] || [];

  const btnTodas = document.createElement('button');
  btnTodas.className = `btn-turma px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all ${turmaSelecionada === 'todas' ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'}`;
  btnTodas.textContent = `Todas as Turmas (${turmasDoTurno.length})`;
  btnTodas.onclick = () => selecionarTurma('todas');
  containerBotoes.appendChild(btnTodas);

  turmasDoTurno.forEach(t => {
    const btn = document.createElement('button');
    btn.className = `btn-turma px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold border transition-all ${turmaSelecionada === t.codigo ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-indigo-50 hover:text-indigo-600'}`;
    btn.textContent = t.codigo;
    btn.onclick = () => selecionarTurma(t.codigo);
    containerBotoes.appendChild(btn);
  });

  if (podeGerenciar()) {
    const btnAddTurma = document.createElement('button');
    btnAddTurma.className = 'btn-turma px-3.5 py-1.5 rounded-lg text-xs font-bold border border-dashed border-indigo-400 text-indigo-600 bg-indigo-50/50 hover:bg-indigo-100 transition-all flex items-center gap-1';
    btnAddTurma.innerHTML = '<i class="ph ph-plus font-bold"></i> Nova Turma';
    btnAddTurma.onclick = abrirModalCriarTurma;
    containerBotoes.appendChild(btnAddTurma);
  }
}

function selecionarTurma(codigo) {
  turmaSelecionada = codigo;
  renderizarBotoesTurmas();
  aplicarFiltros();
}

function aplicarFiltros() {
  renderizarGrade();
}

function renderizarGrade() {
  const container = document.getElementById('container-turmas');
  const msgVazia = document.getElementById('mensagem-vazia');
  const campoBusca = document.getElementById('campo-busca');
  const termoBusca = campoBusca ? campoBusca.value.toLowerCase().trim() : '';

  if (!container) return;
  container.innerHTML = '';

  let turmasDoTurno = todosOsDados[turnoAtual] || [];

  if (turmaSelecionada !== 'todas') {
    turmasDoTurno = turmasDoTurno.filter(t => t.codigo === turmaSelecionada);
  }

  let encontrouAlguma = false;
  const usuarioPodeEditar = podeEditar();
  const usuarioPodeGerenciar = podeGerenciar();

  turmasDoTurno.forEach(turma => {
    const coincideBusca = turma.codigo.toLowerCase().includes(termoBusca) ||
                          turma.nome.toLowerCase().includes(termoBusca) ||
                          turma.horarios.some(h => 
                            (h.segunda && h.segunda.toLowerCase().includes(termoBusca)) ||
                            (h.terca && h.terca.toLowerCase().includes(termoBusca)) ||
                            (h.quarta && h.quarta.toLowerCase().includes(termoBusca)) ||
                            (h.quinta && h.quinta.toLowerCase().includes(termoBusca)) ||
                            (h.sexta && h.sexta.toLowerCase().includes(termoBusca))
                          );

    if (coincideBusca) {
      encontrouAlguma = true;
      const dias = ['segunda', 'terca', 'quarta', 'quinta', 'sexta'];
      const codEnc = encodeURIComponent(turma.codigo);

      let linhasTabela = turma.horarios.map((h, idx) => {
        if (h.isIntervalo) {
          return `
            <tr class="bg-amber-50/80 font-bold text-amber-900 border-y border-amber-200/80">
              <td class="px-4 py-2 text-xs whitespace-nowrap bg-amber-100/80">${h.horario}</td>
              <td colspan="5" class="px-4 py-2 text-xs text-center tracking-wider uppercase text-amber-800">INTERVALO</td>
              <td class="px-4 py-2 text-xs text-center">
                ${usuarioPodeGerenciar ? `<button onclick="removerHorario('${codEnc}', ${idx})" class="text-rose-500 hover:text-rose-700 font-bold transition-colors" title="Excluir Intervalo">✕</button>` : '-'}
              </td>
            </tr>
          `;
        }

        const celulasDias = dias.map(dia => `
          <td 
            ${usuarioPodeEditar ? `contenteditable="true" onblur="atualizarMateria('${codEnc}', ${idx}, '${dia}', this.innerText)"` : ''}
            class="px-4 py-2.5 text-xs text-slate-800 ${usuarioPodeEditar ? 'focus:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 cursor-text hover:bg-slate-100/50' : 'cursor-default'} rounded transition-all"
          >${h[dia] || ''}</td>
        `).join('');

        return `
          <tr class="${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'} hover:bg-indigo-50/50 transition-colors">
            <td class="px-4 py-2.5 text-xs font-bold text-slate-700 whitespace-nowrap bg-slate-50/80 border-r border-slate-200/60">${h.horario}</td>
            ${celulasDias}
            <td class="px-4 py-2.5 text-xs text-center">
              ${usuarioPodeGerenciar ? `<button onclick="removerHorario('${codEnc}', ${idx})" class="text-rose-500 hover:text-rose-700 font-bold transition-colors" title="Excluir Horário">✕</button>` : '-'}
            </td>
          </tr>
        `;
      }).join('');

      const turmaHTML = `
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-6">
          <div class="bg-indigo-50/80 px-6 py-4 border-b border-indigo-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="flex items-center gap-3 flex-wrap">
              <span class="bg-indigo-600 text-white text-xs font-mono font-bold px-3 py-1 rounded-lg shadow-sm">${turma.codigo}</span>
              <h2 class="text-lg font-bold text-slate-800">${turma.nome}</h2>
              ${usuarioPodeGerenciar ? `
                <button onclick="abrirModalEditarTurma('${codEnc}')" class="text-slate-400 hover:text-indigo-600 p-1 transition-colors rounded-lg hover:bg-white" title="Editar Informações da Turma">
                  <i class="ph ph-pencil-simple text-base"></i>
                </button>
              ` : ''}
            </div>
            <div class="flex items-center gap-2 flex-wrap text-xs text-slate-500">
              <span class="flex items-center gap-1 font-semibold text-slate-700 bg-white px-3 py-1.5 rounded-lg border border-slate-200">
                <i class="ph ph-door text-indigo-500 text-sm"></i> ${turma.sala}
              </span>
              ${usuarioPodeGerenciar ? `
                <button onclick="adicionarHorario('${codEnc}')" class="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-3 py-1.5 rounded-lg shadow-sm transition-all text-xs flex items-center gap-1">
                  <i class="ph ph-plus font-bold"></i> Adicionar Horário
                </button>
                <button onclick="removerTurma('${codEnc}')" class="bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold px-3 py-1.5 rounded-lg border border-rose-200/80 transition-all text-xs flex items-center gap-1" title="Excluir Turma">
                  <i class="ph ph-trash text-sm"></i> Excluir Turma
                </button>
              ` : ''}
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="border-b border-slate-200 bg-slate-100/80 text-slate-600 text-xs font-bold uppercase tracking-wider">
                  <th class="px-4 py-2.5 w-36">Horário</th>
                  <th class="px-4 py-2.5">Segunda</th>
                  <th class="px-4 py-2.5">Terça</th>
                  <th class="px-4 py-2.5">Quarta</th>
                  <th class="px-4 py-2.5">Quinta</th>
                  <th class="px-4 py-2.5">Sexta</th>
                  <th class="px-4 py-2.5 text-center w-12">Ações</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${linhasTabela}
              </tbody>
            </table>
          </div>
        </div>
      `;

      container.innerHTML += turmaHTML;
    }
  });

  if (msgVazia) {
    if (!encontrouAlguma) {
      msgVazia.classList.remove('hidden');
    } else {
      msgVazia.classList.add('hidden');
    }
  }
}

// 3. INJEÇÃO DOS MODAIS NO HTML
function injetarModaisNoHTML() {
  if (document.getElementById('modal-turma-custom')) return;

  const modaisHTML = `
    <!-- Modal Formulário da Turma -->
    <div id="modal-turma-custom" class="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 hidden flex items-center justify-center p-4">
      <div class="bg-white rounded-2xl shadow-2xl border border-slate-100 max-w-md w-full p-6 transition-all">
        <div class="flex justify-between items-center mb-4 pb-3 border-b border-slate-100">
          <h3 id="modal-turma-titulo" class="text-base font-bold text-slate-800 flex items-center gap-2">
            <i class="ph ph-chalkboard-teacher text-indigo-600 text-lg"></i> <span>Nova Turma</span>
          </h3>
          <button onclick="fecharModalTurma()" class="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition-colors">✕</button>
        </div>

        <form id="form-turma-custom" onsubmit="salvarTurmaModal(event)" class="space-y-4">
          <div>
            <label class="block text-xs font-bold text-slate-600 uppercase mb-1">Código da Turma *</label>
            <input type="text" id="input-modal-codigo" required placeholder="Ex: 1002, M1MNM01" class="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all">
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-600 uppercase mb-1">Nome da Turma *</label>
            <input type="text" id="input-modal-nome" required placeholder="Ex: 1º Ano B" class="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all">
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-600 uppercase mb-1">Sala</label>
            <input type="text" id="input-modal-sala" placeholder="Ex: Sala 02" class="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all">
          </div>

          <div class="flex justify-end gap-2 pt-4 border-t border-slate-100">
            <button type="button" onclick="fecharModalTurma()" class="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all">Cancelar</button>
            <button type="submit" class="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm transition-all">Salvar Turma</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal de Confirmação -->
    <div id="modal-confirm-custom" class="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 hidden flex items-center justify-center p-4">
      <div class="bg-white rounded-2xl shadow-2xl border border-slate-100 max-w-sm w-full p-6 text-center">
        <div class="w-12 h-12 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-3 text-2xl">
          <i class="ph ph-warning"></i>
        </div>
        <h3 id="confirm-titulo" class="text-base font-bold text-slate-800 mb-1">Confirmar Ação</h3>
        <p id="confirm-texto" class="text-xs text-slate-500 mb-6">Tem certeza que deseja realizar esta ação?</p>
        <div class="flex justify-center gap-3">
          <button type="button" onclick="fecharModalConfirm()" class="w-full py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all">Cancelar</button>
          <button type="button" onclick="executarConfirmacao()" class="w-full py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-sm transition-all">Confirmar</button>
        </div>
      </div>
    </div>

    <!-- Modal de Login e Cadastro -->
    <div id="modal-login-custom" class="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 hidden flex items-center justify-center p-4">
      <div class="bg-white rounded-2xl shadow-2xl border border-slate-100 max-w-sm w-full p-6 transition-all">
        <div class="flex justify-between items-center mb-2 pb-2 border-b border-slate-100">
          <h3 class="text-base font-bold text-slate-800 flex items-center gap-2">
            <i class="ph ph-lock-key text-indigo-600 text-lg"></i> <span>Acesso ao Sistema</span>
          </h3>
          <button onclick="fecharModalLogin()" class="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition-colors">✕</button>
        </div>

        <!-- Abas do Modal -->
        <div class="flex border-b border-slate-200 mb-4">
          <button id="tab-btn-login" onclick="alternarAbaLoginModal('login')" class="py-2 px-4 text-xs font-bold border-b-2 border-indigo-600 text-indigo-600">Entrar</button>
          <button id="tab-btn-cadastro" onclick="alternarAbaLoginModal('cadastro')" class="py-2 px-4 text-xs font-semibold border-b-2 border-transparent text-slate-400 hover:text-slate-600">Criar Conta</button>
        </div>

        <!-- Form de Login -->
        <form id="form-login" onsubmit="realizarLogin(event)" class="space-y-3.5">
          <div>
            <label class="block text-xs font-bold text-slate-600 uppercase mb-1">E-mail</label>
            <input type="email" id="login-email" required placeholder="admin@escola.com" class="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none">
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-600 uppercase mb-1">Senha</label>
            <input type="password" id="login-senha" required placeholder="••••••••" class="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none">
          </div>

          <div class="pt-2">
            <button type="submit" class="w-full py-2.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm transition-all flex items-center justify-center gap-2">
              <i class="ph ph-sign-in text-base"></i> Entrar
            </button>
          </div>
          <p class="text-[11px] text-slate-400 text-center pt-1">Testes rápidos: <strong>admin@escola.com</strong> ou <strong>professor@escola.com</strong> (Senha: 123)</p>
        </form>

        <!-- Form de Autocadastro -->
        <form id="form-cadastro" onsubmit="cadastrarNovoUsuarioPublico(event)" class="space-y-3 hidden">
          <div>
            <label class="block text-xs font-bold text-slate-600 uppercase mb-1">Nome Completo</label>
            <input type="text" id="cad-nome" required placeholder="Ex: Profe. Ana Maria" class="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none">
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-600 uppercase mb-1">E-mail</label>
            <input type="email" id="cad-email" required placeholder="ana@escola.com" class="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none">
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-600 uppercase mb-1">Senha</label>
            <input type="password" id="cad-senha" required placeholder="••••••••" class="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none">
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-600 uppercase mb-1">Solicitar Perfil</label>
            <select id="cad-cargo" class="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none">
              <option value="Professor">Professor</option>
              <option value="Administrador">Administrador</option>
            </select>
          </div>

          <div class="pt-2">
            <button type="submit" class="w-full py-2.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm transition-all flex items-center justify-center gap-2">
              <i class="ph ph-user-plus text-base"></i> Confirmar Cadastro
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal de Gerenciamento de Credenciais (SÓ ADMIN) -->
    <div id="modal-gerenciar-usuarios-custom" class="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 hidden flex items-center justify-center p-4">
      <div class="bg-white rounded-2xl shadow-2xl border border-slate-100 max-w-lg w-full p-6 transition-all">
        <div class="flex justify-between items-center mb-4 pb-3 border-b border-slate-100">
          <h3 class="text-base font-bold text-slate-800 flex items-center gap-2">
            <i class="ph ph-users-three text-indigo-600 text-lg"></i> <span>Credenciamento de Usuários</span>
          </h3>
          <button onclick="fecharModalGerenciarUsuarios()" class="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition-colors">✕</button>
        </div>

        <div class="space-y-5">
          <!-- Form de Credenciamento Rápido -->
          <form id="form-admin-cad-usuario" onsubmit="cadastrarUsuarioPeloAdmin(event)" class="bg-indigo-50/50 p-4 rounded-xl border border-indigo-100 space-y-3">
            <p class="text-xs font-bold text-indigo-900 uppercase">Novo Credenciamento</p>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input type="text" id="admin-cad-nome" required placeholder="Nome do Professor/User" class="px-3 py-1.5 text-xs border border-slate-200 rounded-lg outline-none bg-white">
              <input type="email" id="admin-cad-email" required placeholder="E-mail de Acesso" class="px-3 py-1.5 text-xs border border-slate-200 rounded-lg outline-none bg-white">
              <input type="password" id="admin-cad-senha" required placeholder="Senha" class="px-3 py-1.5 text-xs border border-slate-200 rounded-lg outline-none bg-white">
              <select id="admin-cad-cargo" class="px-3 py-1.5 text-xs border border-slate-200 rounded-lg outline-none bg-white">
                <option value="Professor">Professor</option>
                <option value="Administrador">Administrador</option>
              </select>
            </div>
            <button type="submit" class="w-full py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition-all">
              + Credenciar Usuário
            </button>
          </form>

          <!-- Lista de Usuários Existentes -->
          <div>
            <p class="text-xs font-bold text-slate-600 uppercase mb-2">Usuários Ativos</p>
            <div id="lista-usuarios-admin" class="space-y-2 max-h-48 overflow-y-auto pr-1">
              <!-- Injetado Dinamicamente -->
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML('beforeend', modaisHTML);
}

// Modais da Turma
function abrirModalCriarTurma() {
  if (!podeGerenciar()) return;
  modoModalTurma = 'criar';
  codigoEmEdicao = null;
  document.getElementById('modal-turma-titulo').querySelector('span').textContent = "Nova Turma";
  document.getElementById('input-modal-codigo').value = '';
  document.getElementById('input-modal-nome').value = '';
  document.getElementById('input-modal-sala').value = 'Sala 01';
  document.getElementById('modal-turma-custom').classList.remove('hidden');
}

function abrirModalEditarTurma(codigoEnc) {
  if (!podeGerenciar()) return;
  const codigo = decodeURIComponent(codigoEnc);
  const turma = (todosOsDados[turnoAtual] || []).find(t => t.codigo === codigo);
  if (!turma) return;

  modoModalTurma = 'editar';
  codigoEmEdicao = codigo;
  document.getElementById('modal-turma-titulo').querySelector('span').textContent = "Editar Turma";
  document.getElementById('input-modal-codigo').value = turma.codigo;
  document.getElementById('input-modal-nome').value = turma.nome;
  document.getElementById('input-modal-sala').value = turma.sala;
  document.getElementById('modal-turma-custom').classList.remove('hidden');
}

function fecharModalTurma() {
  document.getElementById('modal-turma-custom').classList.add('hidden');
}

function salvarTurmaModal(event) {
  event.preventDefault();
  if (!podeGerenciar()) return;
  
  if (!todosOsDados[turnoAtual]) {
    todosOsDados[turnoAtual] = [];
  }

  const codigo = document.getElementById('input-modal-codigo').value.trim();
  const nome = document.getElementById('input-modal-nome').value.trim();
  const sala = document.getElementById('input-modal-sala').value.trim() || 'Sala A definir';

  if (modoModalTurma === 'criar') {
    const jaExiste = todosOsDados[turnoAtual].some(t => String(t.codigo).toLowerCase() === codigo.toLowerCase());
    if (jaExiste) {
      alert(`Já existe uma turma com o código "${codigo}" no turno da ${turnoAtual}.`);
      return;
    }

    let modeloHorarios = [];
    const turmaModelo = todosOsDados[turnoAtual][0];

    if (turmaModelo && Array.isArray(turmaModelo.horarios) && turmaModelo.horarios.length > 0) {
      modeloHorarios = turmaModelo.horarios.map(h => h.isIntervalo ? { horario: h.horario, isIntervalo: true } : { horario: h.horario, segunda: "", terca: "", quarta: "", quinta: "", sexta: "" });
    } else {
      modeloHorarios = [
        { horario: "07:00 - 07:50", segunda: "", terca: "", quarta: "", quinta: "", sexta: "" },
        { horario: "07:50 - 08:40", segunda: "", terca: "", quarta: "", quinta: "", sexta: "" },
        { horario: "08:40 - 09:30", segunda: "", terca: "", quarta: "", quinta: "", sexta: "" },
        { horario: "09:30 - 09:50", isIntervalo: true },
        { horario: "09:50 - 10:40", segunda: "", terca: "", quarta: "", quinta: "", sexta: "" },
        { horario: "10:40 - 11:30", segunda: "", terca: "", quarta: "", quinta: "", sexta: "" }
      ];
    }

    const novaTurma = { codigo, nome, sala, horarios: modeloHorarios };
    todosOsDados[turnoAtual].push(novaTurma);
    salvarNoLocalStorage();
    fecharModalTurma();
    selecionarTurma(codigo);
  } else {
    const turma = todosOsDados[turnoAtual].find(t => t.codigo === codigoEmEdicao);
    if (turma) {
      const codigoAntigo = turma.codigo;
      turma.codigo = codigo;
      turma.nome = nome;
      turma.sala = sala;

      if (turmaSelecionada === codigoAntigo) turmaSelecionada = codigo;

      salvarNoLocalStorage();
      fecharModalTurma();
      renderizarBotoesTurmas();
      renderizarGrade();
    }
  }
}

// Confirmações
function abrirConfirmacao(titulo, texto, callback) {
  document.getElementById('confirm-titulo').textContent = titulo;
  document.getElementById('confirm-texto').textContent = texto;
  acaoConfirmarCallback = callback;
  document.getElementById('modal-confirm-custom').classList.remove('hidden');
}

function fecharModalConfirm() {
  document.getElementById('modal-confirm-custom').classList.add('hidden');
  acaoConfirmarCallback = null;
}

function executarConfirmacao() {
  if (acaoConfirmarCallback) acaoConfirmarCallback();
  fecharModalConfirm();
}

function removerTurma(codigoEnc) {
  if (!podeGerenciar()) return;
  const codigoTurma = decodeURIComponent(codigoEnc);
  const turmasDoTurno = todosOsDados[turnoAtual] || [];
  const index = turmasDoTurno.findIndex(t => t.codigo === codigoTurma);

  if (index !== -1) {
    const turma = turmasDoTurno[index];
    abrirConfirmacao(
      'Excluir Turma',
      `Deseja realmente excluir a turma "${turma.nome}" (${turma.codigo})?`,
      () => {
        turmasDoTurno.splice(index, 1);
        if (turmaSelecionada === codigoTurma) turmaSelecionada = 'todas';
        salvarNoLocalStorage();
        renderizarBotoesTurmas();
        renderizarGrade();
      }
    );
  }
}

function removerHorario(codigoEnc, indexHorario) {
  if (!podeGerenciar()) return;
  const codigoTurma = decodeURIComponent(codigoEnc);
  const turma = (todosOsDados[turnoAtual] || []).find(t => t.codigo === codigoTurma);
  if (turma) {
    abrirConfirmacao(
      'Excluir Horário',
      'Deseja remover esta linha da grade de horários?',
      () => {
        turma.horarios.splice(indexHorario, 1);
        salvarNoLocalStorage();
        renderizarGrade();
      }
    );
  }
}

function atualizarMateria(codigoEnc, indexHorario, dia, novoValor) {
  if (!podeEditar()) return;
  const codigoTurma = decodeURIComponent(codigoEnc);
  const turma = (todosOsDados[turnoAtual] || []).find(t => t.codigo === codigoTurma);
  if (turma && turma.horarios[indexHorario]) {
    turma.horarios[indexHorario][dia] = novoValor.trim();
    salvarNoLocalStorage();
  }
}

function adicionarHorario(codigoEnc) {
  if (!podeGerenciar()) return;
  const codigoTurma = decodeURIComponent(codigoEnc);
  const turma = (todosOsDados[turnoAtual] || []).find(t => t.codigo === codigoTurma);
  if (turma) {
    const novoHorario = prompt("Digite o horário (ex: 11:40 - 12:20):", "00:00 - 00:00");
    if (novoHorario) {
      turma.horarios.push({ horario: novoHorario, segunda: "", terca: "", quarta: "", quinta: "", sexta: "" });
      salvarNoLocalStorage();
      renderizarGrade();
    }
  }
}

function abrirModalLogin() {
  document.getElementById('modal-login-custom').classList.remove('hidden');
}

function fecharModalLogin() {
  document.getElementById('modal-login-custom').classList.add('hidden');
}

// Exportação global
window.toggleSidebar = toggleSidebar;
window.selecionarTurno = selecionarTurno;
window.selecionarTurma = selecionarTurma;
window.abrirModalCriarTurma = abrirModalCriarTurma;
window.abrirModalEditarTurma = abrirModalEditarTurma;
window.fecharModalTurma = fecharModalTurma;
window.salvarTurmaModal = salvarTurmaModal;
window.removerTurma = removerTurma;
window.atualizarMateria = atualizarMateria;
window.adicionarHorario = adicionarHorario;
window.removerHorario = removerHorario;
window.fecharModalConfirm = fecharModalConfirm;
window.executarConfirmacao = executarConfirmacao;
window.abrirModalLogin = abrirModalLogin;
window.fecharModalLogin = fecharModalLogin;
window.realizarLogin = realizarLogin;
window.alternarAbaLoginModal = alternarAbaLoginModal;
window.cadastrarNovoUsuarioPublico = cadastrarNovoUsuarioPublico;
window.abrirModalGerenciarUsuarios = abrirModalGerenciarUsuarios;
window.fecharModalGerenciarUsuarios = fecharModalGerenciarUsuarios;
window.cadastrarUsuarioPeloAdmin = cadastrarUsuarioPeloAdmin;
window.removerUsuarioAdmin = removerUsuarioAdmin;