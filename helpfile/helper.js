const { getDb } = require("../DB");
const axios = require("axios");
const fs = require("fs");
const jwt = require("jsonwebtoken");

/**
 * Make a generic HTTP request
 */
exports.makeRequest = async function (obj) {
  const config = {
    method: obj.method,
    url: obj.url,
    headers: obj.headers,
  };
  const res = await axios(config);
  return res;
};

/**
 * Log every request into the MySQL database
 */
exports.logRequest = async function (req, res, next) {
  const start = Date.now();

  res.on("finish", async () => {
    try {
      const db = getDb(); // this now returns your MySQL pool safely
      const duration = Date.now() - start;
      const ip = req.headers["x-forwarded-for"] || req.connection.remoteAddress;
      const url = req.url;
      const method = req.method;
      const status = res.statusCode;

      await db.execute(
        "INSERT INTO requests (ip, url, method, created_at, status_code, response_time) VALUES (?, ?, ?, ?, ?, ?)",
        [ip, url, method, new Date(), status, duration]
      );
    } catch (err) {
      console.error("Error logging request:", err);
    }
  });

  next();
};

/**
 * Reverse a string
 */
exports.reverseString = function (str) {
  return str.split("").reverse().join("");
};

/**
 * Write JSON data to a file
 */
exports.writeFile = async function (path, data) {
  fs.writeFile(path, JSON.stringify(data), "utf-8", function (err) {
    if (err) console.error(err);
  });
};

/**
 * Verify JWT Token middleware
 */
exports.verifyToken = async function (req, res, next) {
  const token = req.headers["authorization"];
  if (!token) return res.status(401).send("Access Denied");
  try {
    const verified = jwt.verify(token, process.env.TOKEN_SECRET);
    req.user = verified;
    next();
  } catch (err) {
    res.status(400).send("Invalid Token");
  }
};
