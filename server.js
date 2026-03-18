const express = require("express");
const path = require("path");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Database = require("better-sqlite3");

const app = express();
const PORT = 3000;
const JWT_SECRET = "droplet_chave_super_secreta_2026";

const db = new Database("droplet.db");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    senha_hash TEXT NOT NULL,
    peso REAL DEFAULT 0,
    altura REAL DEFAULT 0,
    meta_diaria INTEGER DEFAULT 0,
    consumo_hoje INTEGER DEFAULT 0,
    ultima_data_reset TEXT
  );

  CREATE TABLE IF NOT EXISTS consumos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    quantidade INTEGER NOT NULL,
    data TEXT NOT NULL,
    hora TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
`);

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function hojeISO() {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

function horaAtual() {
  return new Date().toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit"
  });
}

function calcularMetaPorPeso(peso) {
  if (!peso || peso <= 0) return 0;
  return Math.round(Number(peso) * 35);
}

function autenticar(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({ erro: "Token não enviado." });
  }

  const token = authHeader.split(" ")[1];

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch {
    return res.status(401).json({ erro: "Token inválido." });
  }
}

function resetarSeVirouODia(userId) {
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  const hoje = hojeISO();

  if (!user) return;

  if (user.ultima_data_reset !== hoje) {
    db.prepare(`
      UPDATE users
      SET consumo_hoje = 0, ultima_data_reset = ?
      WHERE id = ?
    `).run(hoje, userId);
  }
}

app.post("/api/auth/register", async (req, res) => {
  try {
    const { nome, email, senha } = req.body;

    if (!nome || !email || !senha) {
      return res.status(400).json({ erro: "Preencha todos os campos." });
    }

    const emailLimpo = email.trim().toLowerCase();
    const existe = db.prepare("SELECT id FROM users WHERE email = ?").get(emailLimpo);

    if (existe) {
      return res.status(400).json({ erro: "Esse e-mail já está cadastrado." });
    }

    const senhaHash = await bcrypt.hash(senha, 10);

    const info = db.prepare(`
      INSERT INTO users (nome, email, senha_hash, peso, altura, meta_diaria, consumo_hoje, ultima_data_reset)
      VALUES (?, ?, ?, 0, 0, 0, 0, ?)
    `).run(nome.trim(), emailLimpo, senhaHash, hojeISO());

    return res.json({
      ok: true,
      id: info.lastInsertRowid,
      mensagem: "Conta criada com sucesso."
    });
  } catch {
    return res.status(500).json({ erro: "Erro ao cadastrar usuário." });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, senha } = req.body;

    if (!email || !senha) {
      return res.status(400).json({ erro: "Informe e-mail e senha." });
    }

    const emailLimpo = email.trim().toLowerCase();
    const user = db.prepare("SELECT * FROM users WHERE email = ?").get(emailLimpo);

    if (!user) {
      return res.status(400).json({ erro: "E-mail não encontrado." });
    }

    const senhaOk = await bcrypt.compare(senha, user.senha_hash);

    if (!senhaOk) {
      return res.status(400).json({ erro: "Senha incorreta." });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    return res.json({
      ok: true,
      token
    });
  } catch {
    return res.status(500).json({ erro: "Erro ao fazer login." });
  }
});

app.get("/api/me", autenticar, (req, res) => {
  try {
    resetarSeVirouODia(req.user.id);

    const user = db.prepare(`
      SELECT id, nome, email, peso, altura, meta_diaria, consumo_hoje, ultima_data_reset
      FROM users
      WHERE id = ?
    `).get(req.user.id);

    if (!user) {
      return res.status(404).json({ erro: "Usuário não encontrado." });
    }

    return res.json({ ok: true, user });
  } catch {
    return res.status(500).json({ erro: "Erro ao buscar usuário." });
  }
});

app.put("/api/me/profile", autenticar, (req, res) => {
  try {
    const { nome, peso, altura } = req.body;

    const pesoNum = Number(peso) || 0;
    const alturaNum = Number(altura) || 0;
    const meta = calcularMetaPorPeso(pesoNum);

    db.prepare(`
      UPDATE users
      SET nome = ?, peso = ?, altura = ?, meta_diaria = ?
      WHERE id = ?
    `).run(
      (nome || "").trim() || "Usuário",
      pesoNum,
      alturaNum,
      meta,
      req.user.id
    );

    const user = db.prepare(`
      SELECT id, nome, email, peso, altura, meta_diaria, consumo_hoje, ultima_data_reset
      FROM users
      WHERE id = ?
    `).get(req.user.id);

    return res.json({ ok: true, user });
  } catch {
    return res.status(500).json({ erro: "Erro ao salvar perfil." });
  }
});

app.post("/api/consumo/add", autenticar, (req, res) => {
  try {
    const quantidade = Number(req.body.quantidade);

    if (!Number.isFinite(quantidade) || quantidade <= 0) {
      return res.status(400).json({ erro: "Quantidade inválida." });
    }

    resetarSeVirouODia(req.user.id);

    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
    const novoConsumo = Number(user.consumo_hoje || 0) + Math.round(quantidade);

    db.prepare(`
      UPDATE users
      SET consumo_hoje = ?
      WHERE id = ?
    `).run(novoConsumo, req.user.id);

    db.prepare(`
      INSERT INTO consumos (user_id, quantidade, data, hora)
      VALUES (?, ?, ?, ?)
    `).run(req.user.id, Math.round(quantidade), hojeISO(), horaAtual());

    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ erro: "Erro ao adicionar consumo." });
  }
});

app.post("/api/consumo/remove", autenticar, (req, res) => {
  try {
    const quantidade = Number(req.body.quantidade);

    if (!Number.isFinite(quantidade) || quantidade <= 0) {
      return res.status(400).json({ erro: "Quantidade inválida." });
    }

    resetarSeVirouODia(req.user.id);

    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
    const novoConsumo = Math.max(0, Number(user.consumo_hoje || 0) - Math.round(quantidade));

    db.prepare(`
      UPDATE users
      SET consumo_hoje = ?
      WHERE id = ?
    `).run(novoConsumo, req.user.id);

    db.prepare(`
      INSERT INTO consumos (user_id, quantidade, data, hora)
      VALUES (?, ?, ?, ?)
    `).run(req.user.id, -Math.round(quantidade), hojeISO(), horaAtual());

    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ erro: "Erro ao remover consumo." });
  }
});

app.post("/api/consumo/reset", autenticar, (req, res) => {
  try {
    db.prepare(`
      UPDATE users
      SET consumo_hoje = ?, ultima_data_reset = ?
      WHERE id = ?
    `).run(0, hojeISO(), req.user.id);

    db.prepare(`
      INSERT INTO consumos (user_id, quantidade, data, hora)
      VALUES (?, ?, ?, ?)
    `).run(req.user.id, 0, hojeISO(), horaAtual());

    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ erro: "Erro ao resetar consumo." });
  }
});

app.get("/api/consumo/today", autenticar, (req, res) => {
  try {
    const itens = db.prepare(`
      SELECT id, quantidade, data, hora
      FROM consumos
      WHERE user_id = ? AND data = ?
      ORDER BY id DESC
    `).all(req.user.id, hojeISO());

    return res.json({ ok: true, itens });
  } catch {
    return res.status(500).json({ erro: "Erro ao buscar histórico de hoje." });
  }
});

app.get("/api/consumo/week", autenticar, (req, res) => {
  try {
    const itens = db.prepare(`
      SELECT id, quantidade, data, hora
      FROM consumos
      WHERE user_id = ?
      ORDER BY data DESC, id DESC
    `).all(req.user.id);

    return res.json({ ok: true, itens });
  } catch {
    return res.status(500).json({ erro: "Erro ao buscar histórico semanal." });
  }
});

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "login.html"));
});

app.listen(PORT, () => {
  console.log(`Servidor Droplet rodando em http://localhost:${PORT}`);
});