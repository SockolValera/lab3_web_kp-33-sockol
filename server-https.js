const express = require("express");
const https = require("https");
const fs = require("fs");
const crypto = require("crypto");

const app = express();
const PORT = 3443;

app.get("/hello", (req, res) => {
  res.send("Hello from Sockol Valerii KP-33");
});

const options = {
  key: fs.readFileSync("localhost-key.pem"),
  cert: fs.readFileSync("localhost.pem"),

  minVersion: "TLSv1.2",
  maxVersion: "TLSv1.2",

  ciphers: [
    "AES128-SHA",
    "AES256-SHA",
    "DES-CBC3-SHA"
  ].join(":"),

  honorCipherOrder: true
};

https.createServer(options, app).listen(PORT, () => {
  console.log(`HTTPS server running at https://localhost:${PORT}`);
  console.log(`Open https://localhost:${PORT}/hello`);
});