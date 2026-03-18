const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");
const generateToken = require("../utils/generateToken");

const router = express.Router();

/*
  CADASTRO
*/
router.post("/register", async (req, res) => {
  try {
    const { name, username, email, password } = req.body;

    if (!name || !username || !email || !password) {
      return res.status(400).json({ message: "Preencha todos os campos." });
    }

    if (password.length < 4) {
      return res.status(400).json({ message: "A senha deve ter pelo menos 4 caracteres." });
    }

    const [existingUsers] = await pool.query(
      "SELECT id FROM users WHERE username = ? OR email = ? LIMIT 1",
      [username, email]
    );

    if (existingUsers.length > 0) {
      return res.status(409).json({ message: "Usuário ou e-mail já cadastrado." });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const [result] = await pool.query(
      "INSERT INTO users (name, username, email, password_hash) VALUES (?, ?, ?, ?)",
      [name, username, email, passwordHash]
    );

    await pool.query(
      "INSERT INTO user_profile (user_id, display_name) VALUES (?, ?)",
      [result.insertId, name]
    );

    await pool.query(
      "INSERT INTO daily_goals (user_id, goal_ml) VALUES (?, ?)",
      [result.insertId, 0]
    );

    return res.status(201).json({ message: "Usuário cadastrado com sucesso." });
  } catch (error) {
    console.error("Erro no cadastro:", error);
    return res.status(500).json({ message: "Erro interno no servidor." });
  }
});

/*
  LOGIN
*/
router.post("/login", async (req, res) => {
  try {
    const { login, password } = req.body;

    if (!login || !password) {
      return res.status(400).json({ message: "Informe usuário/e-mail e senha." });
    }

    const [users] = await pool.query(
      "SELECT * FROM users WHERE username = ? OR email = ? LIMIT 1",
      [login, login]
    );

    if (users.length === 0) {
      return res.status(401).json({ message: "Credenciais inválidas." });
    }

    const user = users[0];

    if (!user.is_active) {
      return res.status(403).json({ message: "Conta desativada." });
    }

    const passwordMatch = await bcrypt.compare(password, user.password_hash);

    if (!passwordMatch) {
      return res.status(401).json({ message: "Credenciais inválidas." });
    }

    const token = jwt.sign(
      {
        id: user.id,
        username: user.username,
        email: user.email
      },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    return res.status(200).json({
      message: "Login realizado com sucesso.",
      token,
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email
      }
    });
  } catch (error) {
    console.error("Erro no login:", error);
    return res.status(500).json({ message: "Erro interno no servidor." });
  }
});

/*
  ESQUECI MINHA SENHA
  Aqui retorna o token na resposta para facilitar testes no seu projeto.
  Em produção, isso iria por e-mail.
*/
router.post("/forgot-password", async (req, res) => {
  try {
    const { login } = req.body;

    if (!login) {
      return res.status(400).json({ message: "Informe usuário ou e-mail." });
    }

    const [users] = await pool.query(
      "SELECT id, email, username FROM users WHERE username = ? OR email = ? LIMIT 1",
      [login, login]
    );

    if (users.length === 0) {
      return res.status(404).json({ message: "Usuário não encontrado." });
    }

    const user = users[0];
    const token = generateToken();
    const expiresMinutes = Number(process.env.RESET_TOKEN_EXPIRES_MINUTES || 30);

    await pool.query(
      "INSERT INTO password_resets (user_id, token, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))",
      [user.id, token, expiresMinutes]
    );

    return res.status(200).json({
      message: "Token de recuperação gerado com sucesso.",
      resetToken: token
    });
  } catch (error) {
    console.error("Erro em forgot-password:", error);
    return res.status(500).json({ message: "Erro interno no servidor." });
  }
});

/*
  RESETAR SENHA
*/
router.post("/reset-password", async (req, res) => {
  try {
    const { token, newPassword, confirmPassword } = req.body;

    if (!token || !newPassword || !confirmPassword) {
      return res.status(400).json({ message: "Preencha todos os campos." });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ message: "As senhas não coincidem." });
    }

    if (newPassword.length < 4) {
      return res.status(400).json({ message: "A nova senha deve ter pelo menos 4 caracteres." });
    }

    const [tokens] = await pool.query(
      `SELECT * FROM password_resets
       WHERE token = ?
       AND used = 0
       AND expires_at > NOW()
       LIMIT 1`,
      [token]
    );

    if (tokens.length === 0) {
      return res.status(400).json({ message: "Token inválido ou expirado." });
    }

    const resetRow = tokens[0];
    const passwordHash = await bcrypt.hash(newPassword, 10);

    await pool.query(
      "UPDATE users SET password_hash = ? WHERE id = ?",
      [passwordHash, resetRow.user_id]
    );

    await pool.query(
      "UPDATE password_resets SET used = 1 WHERE id = ?",
      [resetRow.id]
    );

    return res.status(200).json({ message: "Senha redefinida com sucesso." });
  } catch (error) {
    console.error("Erro em reset-password:", error);
    return res.status(500).json({ message: "Erro interno no servidor." });
  }
});

module.exports = router;