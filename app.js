const express = require("express");
const bodyParser = require("body-parser");
const http = require("http");
const app = express();
const xlsx = require("node-xlsx");
const cors = require("cors");
const dotenv = require("dotenv");
const auth = require("./routes/auth");

const { initDb, getDb } = require("./DB"); // <-- changed
// const countries = require('./routes/countries')

const questions = require("./routes/questions");
const helper = require("./helpfile/helper");

dotenv.config();
app.use(cors());
app.set("view engine", "ejs");

// const fileUpload = require("express-fileupload");
// app.use(fileUpload());

//body Parser json
var urlencodedParser = bodyParser.urlencoded({
  extended: true,
  limit: 1024 * 1024 * 20,
  type: "application/x-www-form-urlencoded",
});

app.use(express.static("public"));
app.use(bodyParser.json());
app.use(urlencodedParser);

app.use(function (req, res, next) {
  res.header("Access-Control-Allow-Origin", "*");
  res.header(
    "Access-Control-Allow-Headers",
    "Authorization,Origin, X-Requested-With, Content-Type, Accept"
  );
  next();
});

// logs request middleware
app.use(helper.logRequest);

// inject db into routes later
// app.use('/api/v1/countries', countries)
app.use("/api/auth", auth);
app.use("/api/questions", questions);

// root route
app.get("/", (req, res) => {
  let ip = req.headers["x-forwarded-for"] || req.connection.remoteAddress;
  if (req.headers["user-agent"].includes("Chrome")) {
    return res.render("page", {
      code: [2, 0, 0],
      title: "Welcome to Habd API",
      ip: ip,
    });
  } else {
    return res.status(200).send("Welcome to Habd API");
  }
});

// 404 route
app.get("*", function (req, res) {
  let ip = req.headers["x-forwarded-for"] || req.connection.remoteAddress;
  if (req.headers["user-agent"].includes("Chrome")) {
    return res.render("page", {
      code: [4, 0, 4],
      title: "Not found",
      ip: ip,
    });
  }
  return res.status(404).send("Not found");
});

// initialize DB, then start server
initDb()
  .then(() => {
    const port =
      process.env.NODE_ENV === "development"
        ? process.env.DEV_PORT
        : process.env.PROD_PORT;

    http
      .createServer(app)
      .listen(port, () => console.log("Server running at port " + port));
  })
  .catch((err) => {
    console.error("Failed to init DB:", err);
    process.exit(1);
  });

module.exports = app;
