/* ==========================================================
   CONFIGURAÇÃO DA API
   ========================================================== */

const isLocal = 
  window.location.hostname === "localhost" || 
  window.location.hostname === "127.0.0.1" || 
  window.location.hostname === "";

const API_URL = "https://backend-coisadevo-production.up.railway.app";
let token = localStorage.getItem("token");
let categoriaAtual = null;
let produtoSelecionado = null;
let quantidadeAtual = 1;

/* ==========================================================
   HELPERS DE NAVEGAÇÃO E ERROS
   ========================================================== */
function mostrarView(id) {
  document.querySelectorAll(".view").forEach(v => v.classList.remove("ativa"));
  const tela = document.getElementById(id);
  if (tela) {
    tela.classList.add("ativa");
  } else {
    console.error(`Tela com id "${id}" não encontrada.`);
  }
}

function mostrarHeader(mostrar) {
  document.getElementById("app-header").style.display = mostrar ? "flex" : "none";
}

function mostrarErro(elId, mensagem) {
  const el = document.getElementById(elId);
  if (el) {
    el.textContent = mensagem;
    el.classList.add("mostrar");
  }
}

function limparErro(elId) {
  const el = document.getElementById(elId);
  if (el) {
    el.classList.remove("mostrar");
    el.textContent = "";
  }
}

/* ==========================================================
   CHAMADAS À API (apiFetch)
   ========================================================== */
async function apiFetch(caminho, opcoes = {}) {
  const headers = opcoes.headers || {};
  
  if (token) headers["Authorization"] = "Bearer " + token;
  if (opcoes.body) headers["Content-Type"] = "application/json";

  const resposta = await fetch(API_URL + caminho, { ...opcoes, headers });

  if (resposta.status === 401) {
    token = null;
    localStorage.removeItem("token");
    mostrarHeader(false);
    mostrarView("login-view");
    mostrarErro("login-erro", "Sua sessão expirou. Faça login novamente.");
    throw new Error("Não autenticado");
  }

  if (!resposta.ok) {
    const dado = await resposta.json().catch(() => ({}));
    throw new Error(dado.detail || "Erro ao comunicar com o servidor");
  }

  return resposta.json();
}

/* ==========================================================
   LOGIN
   ========================================================== */
document.getElementById("btn-login")?.addEventListener("click", (e) => {
  e.preventDefault();
  fazerLogin();
});

document.getElementById("login-senha")?.addEventListener("keydown", e => {
  if (e.key === "Enter") {
    e.preventDefault();
    fazerLogin();
  }
});

async function fazerLogin() {
  const emailInput = document.getElementById("login-email");
  const senhaInput = document.getElementById("login-senha");

  const email = emailInput ? emailInput.value.trim() : "";
  const senha = senhaInput ? senhaInput.value.trim() : "";

  if (!email || !senha) {
    mostrarErro("login-erro", "Preencha o e-mail e a senha.");
    return;
  }

  limparErro("login-erro");

  try {
    const data = await apiFetch("/login", {
      method: "POST",
      body: JSON.stringify({ email, senha })
    });

    token = data.access_token;
    localStorage.setItem("token", data.access_token);

    mostrarHeader(true);
    mostrarView("categorias-view");

  } catch (error) {
    console.error("Erro na requisição:", error);
    mostrarErro("login-erro", error.message || "Não foi possível conectar ao servidor.");
  }
}

/* ==========================================================
   CATEGORIAS
   ========================================================== */
document.querySelectorAll(".tile-categoria").forEach(tile => {
  tile.addEventListener("click", () => {
    categoriaAtual = tile.dataset.categoria;
    const nomesLegiveis = {
  cozinha: "Cozinha",
  bebidas: "Bebidas",
  sobremesas: "Sobremesas",
  padaria: "Padaria",
  confeitaria: "Confeitaria",
  pizzaria: "Pizzaria",
  estoque: "Estoque"
};
    document.getElementById("titulo-categoria").textContent = nomesLegiveis[categoriaAtual] || categoriaAtual;
    document.getElementById("input-busca").value = "";
    carregarProdutosPorCategoria(categoriaAtual);
    mostrarView("produtos-view");
  });
});

document.getElementById("btn-voltar-categorias")?.addEventListener("click", () => mostrarView("categorias-view"));
document.getElementById("btn-voltar-categorias-sucesso")?.addEventListener("click", () => mostrarView("categorias-view"));

/* ==========================================================
   LISTA E BUSCA DE PRODUTOS
   ========================================================== */
async function carregarProdutosPorCategoria(categoria) {
  const lista = document.getElementById("lista-produtos");
  lista.innerHTML = '<p style="text-align:center; color:var(--texto-suave); padding:30px 0;">Carregando...</p>';
  try {
    const produtos = await apiFetch(`/produtos/categoria/${categoria}`);
    renderizarProdutos(produtos);
  } catch (err) {
    lista.innerHTML = '<p style="text-align:center; color:var(--erro); padding:30px 0;">Não foi possível carregar os produtos.</p>';
  }
}

let debounceBusca = null;
document.getElementById("input-busca")?.addEventListener("input", (e) => {
  clearTimeout(debounceBusca);
  const termo = e.target.value.trim();
  debounceBusca = setTimeout(() => {
    if (termo.length === 0) {
      carregarProdutosPorCategoria(categoriaAtual);
    } else {
      buscarProdutos(termo);
    }
  }, 300);
});

async function buscarProdutos(termo) {
  try {
    const produtos = await apiFetch(`/produtos/buscar?nome=${encodeURIComponent(termo)}`);
    renderizarProdutos(produtos.filter(p => p.categoria === categoriaAtual));
  } catch (err) {
    document.getElementById("lista-produtos").innerHTML =
      '<p style="text-align:center; color:var(--erro); padding:30px 0;">Erro na busca.</p>';
  }
}

function renderizarProdutos(produtos) {
  const lista = document.getElementById("lista-produtos");

  if (produtos.length === 0) {
    lista.innerHTML = `
      <div class="estado-vazio">
        <span class="emoji">🔍</span>
        <p>Nenhum produto encontrado nesta categoria.</p>
      </div>`;
    return;
  }

  lista.innerHTML = "";
  produtos.forEach(produto => {
    const card = document.createElement("div");
    card.className = "card-produto";
    card.innerHTML = `
      <div>
        <div class="nome">${produto.nome}</div>
        <div class="meta">${produto.validade_valor} ${produto.validade_unidade} · ${rotuloArmazenamento(produto.armazenamento)}</div>
      </div>
      <span class="seta">→</span>
    `;
    card.addEventListener("click", () => abrirDetalheProduto(produto));
    lista.appendChild(card);
  });
}

function rotuloArmazenamento(valor) {
  const mapa = { refrigerado: "Refrigerado", congelado: "Congelado", "temperatura ambiente": "Ambiente" };
  return mapa[valor] || valor;
}

function classeArmazenamento(valor) {
  const mapa = { refrigerado: "tag-refrigerado", congelado: "tag-congelado", "temperatura ambiente": "tag-ambiente" };
  return mapa[valor] || "tag-ambiente";
}

/* ==========================================================
   DETALHE DO PRODUTO & GERAR ETIQUETA
   ========================================================== */
document.getElementById("btn-voltar-produtos")?.addEventListener("click", () => mostrarView("produtos-view"));

function abrirDetalheProduto(produto) {
  produtoSelecionado = produto;
  quantidadeAtual = 1;
  document.getElementById("qtd-etiquetas").textContent = quantidadeAtual;
  limparErro("gerar-erro");

  document.getElementById("detalhe-nome").textContent = produto.nome;
  document.getElementById("detalhe-validade").textContent =
    `${produto.validade_valor} ${produto.validade_unidade}` +
    (produto.validade_referencia === "fim_do_dia" ? " (até o fim do dia)" : "");

  const elArm = document.getElementById("detalhe-armazenamento");
  elArm.innerHTML = `<span class="tag-armazenamento ${classeArmazenamento(produto.armazenamento)}">${rotuloArmazenamento(produto.armazenamento)}</span>`;

  const linhaPorcao = document.getElementById("linha-porcao");
  if (produto.quantidade_padrao && produto.quantidade_unidade) {
    let valor = produto.quantidade_padrao;
    if (valor === Math.floor(valor)) valor = Math.floor(valor);
    document.getElementById("detalhe-porcao").textContent = `${valor}${produto.quantidade_unidade}`;
    linhaPorcao.style.display = "flex";
  } else {
    linhaPorcao.style.display = "none";
  }

  mostrarView("detalhe-view");
}

document.getElementById("btn-menos")?.addEventListener("click", () => {
  if (quantidadeAtual > 1) {
    quantidadeAtual--;
    document.getElementById("qtd-etiquetas").textContent = quantidadeAtual;
  }
});

document.getElementById("btn-mais")?.addEventListener("click", () => {
  quantidadeAtual++;
  document.getElementById("qtd-etiquetas").textContent = quantidadeAtual;
});

document.getElementById("btn-gerar")?.addEventListener("click", async () => {
  limparErro("gerar-erro");
  const btn = document.getElementById("btn-gerar");
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Gerando...';

  try {
    const etiqueta = await apiFetch("/etiquetas/gerar", {
      method: "POST",
      body: JSON.stringify({ produto_id: produtoSelecionado.id, quantidade: quantidadeAtual })
    });

    montarMiniEtiqueta(etiqueta);
    mostrarView("sucesso-view");

  } catch (err) {
    mostrarErro("gerar-erro", err.message || "Não foi possível gerar a etiqueta.");
  } finally {
    btn.disabled = false;
    btn.textContent = "Gerar etiqueta";
  }
});

function formatarDataHora(iso) {
  const d = new Date(iso);
  return d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function montarMiniEtiqueta(etiqueta) {
  const el = document.getElementById("mini-etiqueta");
  el.innerHTML = `
    <div class="prod">${etiqueta.produto_nome}</div>
    <div class="linha"><span>Manipulado por</span><span>${etiqueta.manipulado_por}</span></div>
    <div class="linha"><span>Manipulação</span><span>${formatarDataHora(etiqueta.manipulado_em)}</span></div>
    <div class="linha"><span>Validade</span><span>${formatarDataHora(etiqueta.validade)}</span></div>
    <div class="linha"><span>Armazenamento</span><span>${rotuloArmazenamento(etiqueta.armazenamento)}</span></div>
    ${etiqueta.porcao_padrao ? `<div class="linha"><span>Porção</span><span>${etiqueta.porcao_padrao}</span></div>` : ""}
    <div class="linha"><span>Quantidade</span><span>${etiqueta.quantidade} etiqueta(s)</span></div>
  `;
}

document.getElementById("btn-nova-etiqueta")?.addEventListener("click", () => mostrarView("produtos-view"));

/* ==========================================================
   HISTÓRICO DE ETIQUETAS
   ========================================================== */
document.getElementById("btn-ver-historico")?.addEventListener("click", abrirHistorico);
document.getElementById("btn-historico-header")?.addEventListener("click", abrirHistorico);
document.getElementById("btn-voltar-de-historico")?.addEventListener("click", () => mostrarView("categorias-view"));

async function abrirHistorico() {
  mostrarView("historico-view");
  const lista = document.getElementById("lista-historico");
  lista.innerHTML = '<p style="text-align:center; color:var(--texto-suave); padding:30px 0;">Carregando...</p>';

  try {
    const etiquetas = await apiFetch("/etiquetas");
    if (etiquetas.length === 0) {
      lista.innerHTML = `
        <div class="estado-vazio">
          <span class="emoji">📋</span>
          <p>Nenhuma etiqueta gerada ainda.</p>
        </div>`;
      return;
    }
    lista.innerHTML = "";
    etiquetas.forEach(item => {
      const div = document.createElement("div");
      div.className = "item-historico";
      div.innerHTML = `
        <div class="topo">
          <span class="nome-produto">${item.produto_nome}</span>
          <span class="qtd-badge">${item.quantidade}x</span>
        </div>
        <div class="detalhes">
          ${item.manipulado_por} · ${formatarDataHora(item.manipulado_em)} · vence ${formatarDataHora(item.validade)}
        </div>
      `;
      lista.appendChild(div);
    });
  } catch (err) {
    lista.innerHTML = '<p style="text-align:center; color:var(--erro); padding:30px 0;">Não foi possível carregar o histórico.</p>';
  }
}

/* ==========================================================
   CADASTRO DE PRODUTOS & USUÁRIOS
   ========================================================== */

// Evento do botão "+ Novo Produto" no topo do header
document.getElementById("btn-abrir-cad-produto")?.addEventListener("click", () => {
  document.getElementById("form-cadastrar-produto")?.reset();
  mostrarView("cadastro-produto-view");
});

// Evento do botão "← Voltar" na tela de cadastro de produto
document.getElementById("btn-voltar-cadastro")?.addEventListener("click", () => {
  mostrarView("categorias-view");
});

// Formulario de envio do produto
document.getElementById("form-cadastrar-produto")?.addEventListener("submit", async (e) => {
  e.preventDefault();

  const btnSalvar = document.getElementById("btn-salvar-produto");
  if (btnSalvar) {
    btnSalvar.disabled = true;
    btnSalvar.textContent = "Salvando...";
  }

  const produtoDados = {
    nome: document.getElementById("prod-nome").value.trim(),
    validade_valor: parseInt(document.getElementById("prod-validade-valor").value, 10),
    validade_unidade: document.getElementById("prod-validade-unidade").value,
    validade_referencia: document.getElementById("prod-validade-ref").value,
    armazenamento: document.getElementById("prod-armazenamento").value,
    categoria: document.getElementById("prod-categoria").value
  };

/* ==========================================================
   CONTROLE DA TELA DE CADASTRO DE USUÁRIO
   ========================================================== */

// Clicou no botão do header para abrir o cadastro de usuário
document.getElementById("btn-abrir-cad-usuario")?.addEventListener("click", () => {
  document.getElementById("form-cadastrar-usuario")?.reset();
  mostrarView("cadastro-usuario-view");
});

// Botão voltar da tela de cadastro de usuário
document.getElementById("btn-voltar-cadastro-usuario")?.addEventListener("click", () => {
  mostrarView("categorias-view");
});

  try {
    const novoProduto = await apiFetch("/produtos", {
      method: "POST",
      body: JSON.stringify(produtoDados)
    });

    alert(`Produto "${novoProduto.nome}" cadastrado com sucesso!`);
    document.getElementById("form-cadastrar-produto").reset();
    
    if (categoriaAtual === produtoDados.categoria) {
      carregarProdutosPorCategoria(categoriaAtual);
      mostrarView("produtos-view");
    } else {
      mostrarView("categorias-view");
    }

  } catch (erro) {
    console.error("Erro ao cadastrar produto:", erro);
    alert("Falha ao cadastrar produto: " + (erro.message || "Verifique se está logado."));
  } finally {
    if (btnSalvar) {
      btnSalvar.disabled = false;
      btnSalvar.textContent = "Salvar Produto";
    }
  }
});

/* ==========================================================
   CONTROLO DA TELA DE CADASTRO DE USUÁRIO
   ========================================================== */

// 1. Abre a tela de cadastro de usuário ao clicar no botão do header
document.getElementById("btn-abrir-cad-usuario")?.addEventListener("click", () => {
  document.getElementById("form-cadastrar-usuario")?.reset();
  mostrarView("cadastro-usuario-view");
});

// 2. Botão de voltar da tela de cadastro de usuário para as categorias
document.getElementById("btn-voltar-cadastro-usuario")?.addEventListener("click", () => {
  mostrarView("categorias-view");
});

// 3. Submissão do formulário de criação de usuário
document.getElementById("form-cadastrar-usuario")?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const usuarioDados = {
    nome: document.getElementById("user-nome").value.trim(),
    email: document.getElementById("user-email").value.trim(),
    senha: document.getElementById("user-senha").value.trim(),
    cargo: document.getElementById("user-cargo").value
  };

  try {
    const novoUsuario = await apiFetch("/usuarios", {
      method: "POST",
      body: JSON.stringify(usuarioDados)
    });

    alert(`Usuário "${novoUsuario.nome}" criado com sucesso!`);
    document.getElementById("form-cadastrar-usuario").reset();
    mostrarView("categorias-view");

  } catch (erro) {
    console.error("Erro ao cadastrar usuário:", erro);
    alert("Erro ao cadastrar usuário: " + (erro.message || "Verifique se tem permissão de administrador."));
  }
});

// Botão de Logout
document.getElementById("btn-sair")?.addEventListener("click", () => {
  token = null;
  localStorage.removeItem("token");
  mostrarHeader(false);
  mostrarView("login-view");
});
