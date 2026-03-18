const express = require("express");
const pool = require("../config/db");
const authMiddleware = require("../middlewares/authMiddleware");

const router = express.Router();

/*
  PEGAR PERFIL + META + TOTAL DE HOJE
*/
router.get("/summary", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;

    const [profileRows] = await pool.query(
      "SELECT display_name, weight_kg, height_cm FROM user_profile WHERE user_id = ? LIMIT 1",
      [userId]
    );

    const [goalRows] = await pool.query(
      "SELECT goal_ml FROM daily_goals WHERE user_id = ? ORDER BY id DESC LIMIT 1",
      [userId]
    );

    const [todayRows] = await pool.query(
      `SELECT COALESCE(SUM(
        CASE
          WHEN action_type = 'add' THEN amount_ml
          WHEN action_type = 'remove' THEN -amount_ml
          ELSE 0
        END
      ), 0) AS total_ml
      FROM water_intake_logs
      WHERE user_id = ? AND DATE(recorded_at) = CURDATE()`,
      [userId]
    );

    return res.status(200).json({
      profile: profileRows[0] || null,
      goal_ml: goalRows[0]?.goal_ml || 0,
      today_total_ml: Math.max(0, todayRows[0]?.total_ml || 0)
    });
  } catch (error) {
    console.error("Erro em summary:", error);
    return res.status(500).json({ message: "Erro interno no servidor." });
  }
});

/*
  ATUALIZAR PERFIL
*/
router.put("/profile", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { display_name, weight_kg, height_cm } = req.body;

    await pool.query(
      `UPDATE user_profile
       SET display_name = ?, weight_kg = ?, height_cm = ?
       WHERE user_id = ?`,
      [display_name || "", weight_kg || null, height_cm || null, userId]
    );

    return res.status(200).json({ message: "Perfil atualizado com sucesso." });
  } catch (error) {
    console.error("Erro ao atualizar perfil:", error);
    return res.status(500).json({ message: "Erro interno no servidor." });
  }
});

/*
  ATUALIZAR META
*/
router.put("/goal", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { goal_ml } = req.body;

    if (goal_ml == null || Number(goal_ml) < 0) {
      return res.status(400).json({ message: "Meta inválida." });
    }

    await pool.query(
      "UPDATE daily_goals SET goal_ml = ? WHERE user_id = ?",
      [Number(goal_ml), userId]
    );

    return res.status(200).json({ message: "Meta atualizada com sucesso." });
  } catch (error) {
    console.error("Erro ao atualizar meta:", error);
    return res.status(500).json({ message: "Erro interno no servidor." });
  }
});

/*
  ADICIONAR CONSUMO
*/
router.post("/add", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { amount_ml } = req.body;

    if (!amount_ml || Number(amount_ml) <= 0) {
      return res.status(400).json({ message: "Quantidade inválida." });
    }

    await pool.query(
      "INSERT INTO water_intake_logs (user_id, amount_ml, action_type) VALUES (?, ?, 'add')",
      [userId, Number(amount_ml)]
    );

    return res.status(201).json({ message: "Consumo adicionado com sucesso." });
  } catch (error) {
    console.error("Erro ao adicionar consumo:", error);
    return res.status(500).json({ message: "Erro interno no servidor." });
  }
});

/*
  REMOVER CONSUMO
*/
router.post("/remove", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const { amount_ml } = req.body;

    if (!amount_ml || Number(amount_ml) <= 0) {
      return res.status(400).json({ message: "Quantidade inválida." });
    }

    await pool.query(
      "INSERT INTO water_intake_logs (user_id, amount_ml, action_type) VALUES (?, ?, 'remove')",
      [userId, Number(amount_ml)]
    );

    return res.status(201).json({ message: "Redução registrada com sucesso." });
  } catch (error) {
    console.error("Erro ao remover consumo:", error);
    return res.status(500).json({ message: "Erro interno no servidor." });
  }
});

/*
  RESETAR CONSUMO DO DIA
*/
router.post("/reset", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;

    await pool.query(
      "INSERT INTO water_intake_logs (user_id, amount_ml, action_type) VALUES (?, 0, 'reset')",
      [userId]
    );

    await pool.query(
      "DELETE FROM water_intake_logs WHERE user_id = ? AND DATE(recorded_at) = CURDATE()",
      [userId]
    );

    await pool.query(
      "INSERT INTO water_intake_logs (user_id, amount_ml, action_type) VALUES (?, 0, 'reset')",
      [userId]
    );

    return res.status(200).json({ message: "Consumo do dia resetado com sucesso." });
  } catch (error) {
    console.error("Erro ao resetar consumo:", error);
    return res.status(500).json({ message: "Erro interno no servidor." });
  }
});

/*
  HISTÓRICO
*/
router.get("/history", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;

    const [rows] = await pool.query(
      `SELECT DATE(recorded_at) AS day,
       COALESCE(SUM(
         CASE
           WHEN action_type = 'add' THEN amount_ml
           WHEN action_type = 'remove' THEN -amount_ml
           ELSE 0
         END
       ), 0) AS total_ml
       FROM water_intake_logs
       WHERE user_id = ?
       GROUP BY DATE(recorded_at)
       ORDER BY day DESC
       LIMIT 30`,
      [userId]
    );

    return res.status(200).json(rows);
  } catch (error) {
    console.error("Erro ao buscar histórico:", error);
    return res.status(500).json({ message: "Erro interno no servidor." });
  }
});

module.exports = router;