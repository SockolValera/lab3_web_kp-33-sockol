const express = require("express");
const https = require("https");
const fs = require("fs");
const axios = require("axios");
const cookieParser = require("cookie-parser");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const httpsAgent = new https.Agent({
  rejectUnauthorized: false
});

const app = express();
const PORT = 3443;

app.use(cookieParser());

const CASDOOR_BASE_URL = "https://localhost:8443";

const CLIENT_ID = "12f9134dec40e98f10f6";
const CLIENT_SECRET = "57e35c59be29dfd0486de9572cc671665aa9e268";
const REDIRECT_URI = "https://localhost:3443/callback";

async function getPublicKeyFromCasdoor(kid) {
  const response = await axios.get(`${CASDOOR_BASE_URL}/.well-known/jwks`, {
    httpsAgent
  });

  const publicJwk = response.data.keys.find((key) => key.kid === kid);

  if (!publicJwk) {
    throw new Error("Public key not found for token kid");
  }

  return crypto.createPublicKey({
    key: publicJwk,
    format: "jwk"
  });
}

app.get("/", (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="uk">
    <head>
      <meta charset="UTF-8">
      <title>Lab 3 OIDC</title>
    </head>
    <body>
      <h1>Lab 3 OIDC</h1>

      <button onclick="login()">Login with Casdoor</button>
      <button onclick="getUserInfo()">Get user info</button>

      <pre id="result"></pre>

      <script>
        function login() {
          window.location.href = "/login";
        }

        async function getUserInfo() {
          const result = document.getElementById("result");

          try {
            const response = await fetch("/user-info");

            if (!response.ok) {
              result.textContent = "Error: " + response.status + " " + response.statusText;
              return;
            }

            const data = await response.json();
            result.textContent = JSON.stringify(data, null, 2);
          } catch (error) {
            result.textContent = "Request failed: " + error.message;
          }
        }
      </script>
    </body>
    </html>
  `);
});

app.get("/hello", (req, res) => {
  res.send("Hello from Sockol Valerii KP-33");
});

app.get("/login", (req, res) => {
  const authUrl =
    `${CASDOOR_BASE_URL}/login/oauth/authorize?` +
    `client_id=${CLIENT_ID}` +
    `&response_type=code` +
    `&redirect_uri=${encodeURIComponent(REDIRECT_URI)}` +
    `&scope=${encodeURIComponent("openid profile email")}` +
    `&state=lab3-state`;

  res.redirect(authUrl);
});

app.get("/callback", async (req, res) => {
  const code = req.query.code;

  if (!code) {
    return res.status(400).send("Authorization code not found");
  }

  try {
    const tokenResponse = await axios.post(
      `${CASDOOR_BASE_URL}/api/login/oauth/access_token`,
      new URLSearchParams({
        grant_type: "authorization_code",
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        code: code,
        redirect_uri: REDIRECT_URI
      }),
      {
        httpsAgent,
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        }
      }
    );

    const accessToken = tokenResponse.data.access_token;

    res.cookie("access_token", accessToken, {
      secure: true,
      sameSite: "lax"
    });

    res.send(`
      <h1>Login successful</h1>
      <p>Access token was saved to cookie.</p>
      <p><a href="/">Back</a></p>
    `);
  } catch (error) {
    console.error(error.response?.data || error.message);
    res.status(500).send("Error while receiving token");
  }
});

app.get("/user-info", async (req, res) => {
  const accessToken = req.cookies.access_token;

  if (!accessToken) {
    return res.status(401).send("Unauthorized: token not found");
  }

  try {
    const decodedToken = jwt.decode(accessToken, { complete: true });

    if (!decodedToken || !decodedToken.header || !decodedToken.header.kid) {
      return res.status(401).send("Unauthorized: invalid token");
    }

    const publicKey = await getPublicKeyFromCasdoor(decodedToken.header.kid);

    const verifiedPayload = jwt.verify(accessToken, publicKey, {
      algorithms: ["RS256"]
    });

    res.json(verifiedPayload);
  } catch (error) {
    console.error(error.message);
    res.status(401).send("Unauthorized: invalid token");
  }
});

const options = {
  key: fs.readFileSync("localhost-key.pem"),
  cert: fs.readFileSync("localhost.pem"),
  minVersion: "TLSv1.2",
  maxVersion: "TLSv1.2"
};

https.createServer(options, app).listen(PORT, () => {
  console.log(`OIDC HTTPS server running at https://localhost:${PORT}`);
  console.log(`Open https://localhost:${PORT}`);
});