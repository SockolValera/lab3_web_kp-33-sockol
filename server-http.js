const express = require("express");

const app = express();
const PORT = 3000;

app.get("/hello", (req, res) => {
  res.send("Hello from Sockol Valerii KP-33");
});

app.listen(PORT, () => {
  console.log(`HTTP server running at http://localhost:${PORT}`);
});