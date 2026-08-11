let todosOsDados = {};
let turnoAtual = 'manha';
let turmaSelecionada = 'todas';

document.addEventListener('DOMContentLoaded', () => {
  carregarHorarios();
});

async function carregarHorarios() {
  try {
    const resposta = await fetch('horarios.json');
    if (!resposta.ok) throw new Error(`Erro: ${resposta.status}`);
    const data = await resposta.json();
    todosOsDados = data.turnos;
    
    renderizarBotoesTurmas();
    renderizarGrade();
  } catch (erro) {
    console.error('Erro ao carregar o JSON:', erro);
    document.getElementById('container-turmas').innerHTML = `
      <div class="bg-red-50 text-red-700 p-6 rounded-2xl border border-red-200 text-center">
        <i class="ph ph-warning-circle text-4xl mb-2 block"></i>
        <p class="font-bold">Atenção ao executar!</p>
        <p class="text-sm opacity-80 mt-1">Abra o projeto via <b>Live Server</b> no VS Code para ler o arquivo horarios.json.</p>
      </div>
    `;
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
  const termoBusca = document.getElementById('campo-busca').value.toLowerCase().trim();

  container.innerHTML = '';
  let turmasDoTurno = todosOsDados[turnoAtual] || [];

  if (turmaSelecionada !== 'todas') {
    turmasDoTurno = turmasDoTurno.filter(t => t.codigo === turmaSelecionada);
  }

  let encontrouAlguma = false;

  turmasDoTurno.forEach(turma => {
    // Valida filtro de busca global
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

      let linhasTabela = turma.horarios.map((h, idx) => {
        if (h.isIntervalo) {
          return `
            <tr class="bg-amber-50/80 font-bold text-amber-900 border-y border-amber-200/80">
              <td class="px-4 py-2 text-xs whitespace-nowrap bg-amber-100/80">${h.horario}</td>
              <td colspan="5" class="px-4 py-2 text-xs text-center tracking-wider uppercase text-amber-800">INTERVALO</td>
            </tr>
          `;
        }
        return `
          <tr class="${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'} hover:bg-indigo-50/50 transition-colors">
            <td class="px-4 py-2.5 text-xs font-bold text-slate-700 whitespace-nowrap bg-slate-50/80 border-r border-slate-200/60">${h.horario}</td>
            <td class="px-4 py-2.5 text-xs text-slate-800">${h.segunda || '-'}</td>
            <td class="px-4 py-2.5 text-xs text-slate-800">${h.terca || '-'}</td>
            <td class="px-4 py-2.5 text-xs text-slate-800">${h.quarta || '-'}</td>
            <td class="px-4 py-2.5 text-xs text-slate-800">${h.quinta || '-'}</td>
            <td class="px-4 py-2.5 text-xs text-slate-800">${h.sexta || '-'}</td>
          </tr>
        `;
      }).join('');

      const turmaHTML = `
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-6">
          <div class="bg-indigo-50/80 px-6 py-4 border-b border-indigo-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div class="flex items-center gap-3">
              <span class="bg-indigo-600 text-white text-xs font-mono font-bold px-3 py-1 rounded-lg shadow-sm">${turma.codigo}</span>
              <h2 class="text-lg font-bold text-slate-800">${turma.nome}</h2>
            </div>
            <div class="flex items-center gap-3 text-xs text-slate-500">
              <span class="flex items-center gap-1 font-semibold text-slate-700 bg-white px-3 py-1 rounded-full border border-slate-200">
                <i class="ph ph-door text-indigo-500 text-sm"></i> ${turma.sala}
              </span>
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

  if (!encontrouAlguma) {
    msgVazia.classList.remove('hidden');
  } else {
    msgVazia.classList.add('hidden');
  }
}