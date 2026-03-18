console.log("1 - app.js abriu");

const express = require("express");
console.log("2 - express ok");

const cors = require("cors");
console.log("3 - cors ok");

require("dotenv").config();
console.log("4 - dotenv ok");

const authRoutes = require("./routes/authRoutes");
console.log("5 - authRoutes ok");

const waterRoutes = require("./routes/waterRoutes");
console.log("6 - waterRoutes ok");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ message: "API Droplet funcionando." });
});

app.use("/api/auth", authRoutes);
app.use("/api/water", waterRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});