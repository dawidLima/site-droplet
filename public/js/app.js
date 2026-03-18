const API = "";
const TOKEN_KEY = "droplet_token";

/* util */
function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

function removeToken() {
  localStorage.removeItem(TOKEN_KEY);
}

function authHeaders() {
  return {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${getToken()}`
  };
}

function mostrarMensagemAuth(texto, tipo = "erro") {
  const box = document.getElementById("mensagemAuth");
  if (!box) return;
  box.textContent = texto;
  box.classList.remove("hidden", "erro", "sucesso");
  box.classList.add(tipo);
}

function limparMensagemAuth() {
  const box = document.getElementById("mensagemAuth");
  if (!box) return;
  box.textContent = "";
  box.classList.add("hidden");
  box.classList.remove("erro", "sucesso");
}

function logout() {
  removeToken();
  window.location.href = "login.html";
}

function protegerPaginasInternas() {
  const pagina = window.location.pathname.split("/").pop();

  if ((pagina === "inicio.html" || pagina === "historico.html") && !getToken()) {
    window.location.href = "login.html";
  }
}

/* auth */
function mostrarAba(aba) {
  const formEntrar = document.getElementById("formEntrar");
  const formCadastrar = document.getElementById("formCadastrar");
  const tabEntrar = document.getElementById("tabEntrar");
  const tabCadastrar = document.getElementById("tabCadastrar");

  if (!formEntrar || !formCadastrar) return;

  limparMensagemAuth();

  if (aba === "entrar") {
    formEntrar.classList.remove("hidden");
    formCadastrar.classList.add("hidden");
    tabEntrar.classList.add("active");
    tabCadastrar.classList.remove("active");
  } else {
    formCadastrar.classList.remove("hidden");
    formEntrar.classList.add("hidden");
    tabCadastrar.classList.add("active");
    tabEntrar.classList.remove("active");
  }
}

function inicializarAbasAuth() {
  const tabEntrar = document.getElementById("tabEntrar");
  const tabCadastrar = document.getElementById("tabCadastrar");

  if (!tabEntrar || !tabCadastrar) return;

  tabEntrar.addEventListener("click", () => mostrarAba("entrar"));
  tabCadastrar.addEventListener("click", () => mostrarAba("cadastrar"));
}

function inicializarAuth() {
  const formEntrar = document.getElementById("formEntrar");
  const formCadastrar = document.getElementById("formCadastrar");

  if (formCadastrar) {
    formCadastrar.addEventListener("submit", async (e) => {
      e.preventDefault();
      limparMensagemAuth();

      const nome = document.getElementById("cadastroNome").value.trim();
      const email = document.getElementById("cadastroEmail").value.trim();
      const senha = document.getElementById("cadastroSenha").value;
      const confirmar = document.getElementById("cadastroConfirmarSenha").value;

      if (senha !== confirmar) {
        mostrarMensagemAuth("As senhas não coincidem.");
        return;
      }

      const res = await fetch(`${API}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome, email, senha })
      });

      const data = await res.json();

      if (!res.ok) {
        mostrarMensagemAuth(data.erro || "Erro ao cadastrar.");
        return;
      }

      mostrarMensagemAuth("Conta criada com sucesso. Agora faça login.", "sucesso");
      formCadastrar.reset();
      mostrarAba("entrar");
    });
  }

  if (formEntrar) {
    formEntrar.addEventListener("submit", async (e) => {
      e.preventDefault();
      limparMensagemAuth();

      const email = document.getElementById("loginEmail").value.trim();
      const senha = document.getElementById("loginSenha").value;

      const res = await fetch(`${API}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, senha })
      });

      const data = await res.json();

      if (!res.ok) {
        mostrarMensagemAuth(data.erro || "Erro ao entrar.");
        return;
      }

      setToken(data.token);
      window.location.href = "inicio.html";
    });
  }
}

/* perfil e dados */
async function buscarUsuario() {
  const res = await fetch(`${API}/api/me`, {
    headers: authHeaders()
  });

  if (res.status === 401) {
    logout();
    return null;
  }

  const data = await res.json();
  return data.user;
}

function atualizarEscala(meta) {
  const m100 = document.getElementById("mark100");
  const m75 = document.getElementById("mark75");
  const m50 = document.getElementById("mark50");
  const m25 = document.getElementById("mark25");
  const m0 = document.getElementById("mark0");

  if (!m100) return;

  const valor = Number(meta || 0);
  m100.textContent = `${valor}ml`;
  m75.textContent = `${Math.round(valor * 0.75)}ml`;
  m50.textContent = `${Math.round(valor * 0.5)}ml`;
  m25.textContent = `${Math.round(valor * 0.25)}ml`;
  m0.textContent = `0ml`;
}

function atualizarBarraEAgua(user) {
  const barra = document.getElementById("barraProgresso");
  const agua = document.getElementById("aguaGarrafa");

  if (!barra || !agua) return;

  const consumo = Number(user.consumo_hoje || 0);
  const meta = Number(user.meta_diaria || 0);

  let porcentagem = 0;
  if (meta > 0) porcentagem = Math.min((consumo / meta) * 100, 100);

  barra.style.width = `${porcentagem}%`;
  agua.style.height = `${porcentagem}%`;
}

function preencherUsuarioNaTela(user) {
  const nomeHeader = document.getElementById("nomeHeader");
  const avatarUsuario = document.getElementById("avatarUsuario");
  const nomeUsuario = document.getElementById("nomeUsuario");
  const pesoUsuario = document.getElementById("pesoUsuario");
  const alturaUsuario = document.getElementById("alturaUsuario");
  const metaDiariaTopo = document.getElementById("metaDiariaTopo");
  const metaHojeTexto = document.getElementById("metaHojeTexto");
  const metaDiariaLabel = document.getElementById("metaDiariaLabel");
  const consumoHojeTexto = document.getElementById("consumoHojeTexto");

  if (nomeHeader) nomeHeader.textContent = `Olá, ${user.nome}`;
  if (avatarUsuario) avatarUsuario.textContent = (user.nome || "U").charAt(0).toUpperCase();
  if (nomeUsuario) nomeUsuario.textContent = user.nome || "Usuário";
  if (pesoUsuario) pesoUsuario.textContent = `${Number(user.peso || 0)} kg`;
  if (alturaUsuario) alturaUsuario.textContent = `${Number(user.altura || 0).toFixed(2)} m`;
  if (metaDiariaTopo) metaDiariaTopo.textContent = `${Number(user.meta_diaria || 0)} ml`;
  if (metaHojeTexto) metaHojeTexto.textContent = `${Number(user.meta_diaria || 0)}ml`;
  if (metaDiariaLabel) metaDiariaLabel.textContent = `${Number(user.meta_diaria || 0)}ml`;
  if (consumoHojeTexto) consumoHojeTexto.textContent = `${Number(user.consumo_hoje || 0)}ml`;

  atualizarEscala(user.meta_diaria || 0);
  atualizarBarraEAgua(user);
}

async function abrirModalPerfil() {
  const modal = document.getElementById("modalPerfil");
  if (!modal) return;

  const user = await buscarUsuario();
  if (!user) return;

  document.getElementById("inputNome").value = user.nome || "";
  document.getElementById("inputPeso").value = user.peso || "";
  document.getElementById("inputAltura").value = user.altura || "";

  modal.classList.remove("hidden");
}

function fecharModalPerfil() {
  const modal = document.getElementById("modalPerfil");
  if (!modal) return;
  modal.classList.add("hidden");
}

async function salvarPerfil() {
  const nome = document.getElementById("inputNome").value.trim();
  const peso = document.getElementById("inputPeso").value;
  const altura = document.getElementById("inputAltura").value;

  const res = await fetch(`${API}/api/me/profile`, {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify({ nome, peso, altura })
  });

  const data = await res.json();

  if (!res.ok) {
    alert(data.erro || "Erro ao salvar perfil.");
    return;
  }

  fecharModalPerfil();
  await carregarInicio();
}

/* consumo */
async function adicionarConsumo(quantidade) {
  const res = await fetch(`${API}/api/consumo/add`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ quantidade })
  });

  const data = await res.json();
  if (!res.ok) {
    alert(data.erro || "Erro ao adicionar consumo.");
    return;
  }

  await carregarInicio();
}

async function removerConsumoRapido(quantidade) {
  const res = await fetch(`${API}/api/consumo/remove`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ quantidade })
  });

  const data = await res.json();
  if (!res.ok) {
    alert(data.erro || "Erro ao remover consumo.");
    return;
  }

  await carregarInicio();
}

async function adicionarConsumoPersonalizado() {
  const valorTexto = prompt("Digite a quantidade em ml:");
  if (valorTexto === null) return;

  const valor = Number(String(valorTexto).replace(",", "."));

  if (!Number.isFinite(valor) || valor <= 0) {
    alert("Digite um valor válido em ml.");
    return;
  }

  await adicionarConsumo(Math.round(valor));
}

async function resetarConsumo() {
  const confirmar = confirm("Deseja resetar o consumo de hoje?");
  if (!confirmar) return;

  const res = await fetch(`${API}/api/consumo/reset`, {
    method: "POST",
    headers: authHeaders()
  });

  const data = await res.json();
  if (!res.ok) {
    alert(data.erro || "Erro ao resetar consumo.");
    return;
  }

  await carregarInicio();
}

async function carregarHistoricoHoje() {
  const lista = document.getElementById("listaHistoricoHoje");
  if (!lista) return;

  const res = await fetch(`${API}/api/consumo/today`, {
    headers: authHeaders()
  });

  const data = await res.json();

  if (!res.ok) {
    lista.innerHTML = `<div class="historico-item vazio"><span>Erro ao carregar histórico.</span></div>`;
    return;
  }

  const itens = data.itens || [];

  if (itens.length === 0) {
    lista.innerHTML = `<div class="historico-item vazio"><span>Nenhuma anotação hoje.</span></div>`;
    return;
  }

  lista.innerHTML = itens.map((item) => {
    let texto = "";
    let classe = "positivo";

    if (item.quantidade > 0) {
      texto = `+${item.quantidade}ml`;
      classe = "positivo";
    } else if (item.quantidade < 0) {
      texto = `${item.quantidade}ml`;
      classe = "negativo";
    } else {
      texto = "Resetou o consumo";
      classe = "reset";
    }

    return `
      <div class="historico-item">
        <strong class="${classe}">${texto}</strong>
        <span>${item.hora}</span>
      </div>
    `;
  }).join("");
}

async function carregarInicio() {
  const user = await buscarUsuario();
  if (!user) return;

  preencherUsuarioNaTela(user);
  await carregarHistoricoHoje();
}

/* histórico semanal */
function voltarInicio() {
  window.location.href = "inicio.html";
}

function getInicioSemana(dataBase) {
  const data = new Date(dataBase);
  const dia = data.getDay();
  const diff = dia === 0 ? -6 : 1 - dia;
  data.setDate(data.getDate() + diff);
  data.setHours(0, 0, 0, 0);
  return data;
}

function paraISO(dateObj) {
  const ano = dateObj.getFullYear();
  const mes = String(dateObj.getMonth() + 1).padStart(2, "0");
  const dia = String(dateObj.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

function somarPeriodo(itens, dataInicial, dataFinal) {
  return itens
    .filter((item) => item.data >= dataInicial && item.data <= dataFinal)
    .reduce((acc, item) => acc + (item.quantidade > 0 ? item.quantidade : 0), 0);
}

async function carregarHistorico() {
  const user = await buscarUsuario();
  if (!user) return;

  const avatar = document.getElementById("avatarHistorico");
  if (avatar) avatar.textContent = (user.nome || "U").charAt(0).toUpperCase();

  const res = await fetch(`${API}/api/consumo/week`, {
    headers: authHeaders()
  });

  const data = await res.json();
  if (!res.ok) {
    alert(data.erro || "Erro ao carregar histórico.");
    return;
  }

  const itens = data.itens || [];

  const hoje = new Date();
  const inicioSemanaAtual = getInicioSemana(hoje);
  const fimSemanaAtual = new Date(inicioSemanaAtual);
  fimSemanaAtual.setDate(inicioSemanaAtual.getDate() + 6);

  const inicioSemanaPassada = new Date(inicioSemanaAtual);
  inicioSemanaPassada.setDate(inicioSemanaAtual.getDate() - 7);

  const fimSemanaPassada = new Date(inicioSemanaAtual);
  fimSemanaPassada.setDate(inicioSemanaAtual.getDate() - 1);

  const totalAtual = somarPeriodo(itens, paraISO(inicioSemanaAtual), paraISO(fimSemanaAtual));
  const totalPassado = somarPeriodo(itens, paraISO(inicioSemanaPassada), paraISO(fimSemanaPassada));

  const metaSemanal = Number(user.meta_diaria || 0) * 7;
  const percentual = metaSemanal > 0 ? Math.min((totalAtual / metaSemanal) * 100, 100) : 0;

  document.getElementById("metaSemanalTexto").textContent = `${metaSemanal}ml`;
  document.getElementById("totalSemanaAtual").textContent = `${totalAtual}ml`;
  document.getElementById("totalSemanaPassada").textContent = `${totalPassado}ml`;
  document.getElementById("rodapeSemanaAtual").textContent = `${totalAtual}ml`;
  document.getElementById("rodapeSemanaPassada").textContent = `${totalPassado}ml`;
  document.getElementById("resumoBarra").style.width = `${percentual}%`;

  const textoComparativo = document.getElementById("textoComparativo");
  if (totalAtual > totalPassado) {
    textoComparativo.textContent = "Você consumiu mais água do que na semana passada.";
  } else if (totalAtual < totalPassado) {
    textoComparativo.textContent = "Você consumiu menos água do que na semana passada.";
  } else {
    textoComparativo.textContent = "Você consumiu o mesmo que a semana passada.";
  }

  const graficoSemana = document.getElementById("graficoSemana");
  const atualAltura = metaSemanal > 0 ? Math.min((totalAtual / metaSemanal) * 180, 180) : 0;
  const passadaAltura = metaSemanal > 0 ? Math.min((totalPassado / metaSemanal) * 180, 180) : 0;

  graficoSemana.innerHTML = `
    <div class="grafico-simples">
      <div class="barra-coluna">
        <div class="barra-visual atual" style="height:${atualAltura}px;"></div>
        <span>Atual</span>
      </div>
      <div class="barra-coluna">
        <div class="barra-visual passada" style="height:${passadaAltura}px;"></div>
        <span>Passada</span>
      </div>
    </div>
  `;
}

document.addEventListener("DOMContentLoaded", () => {
  protegerPaginasInternas();
  inicializarAbasAuth();
  inicializarAuth();
});