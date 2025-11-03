const express = require("express");
const router = express.Router();
const { getDb } = require("../DB");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const xlsx = require("node-xlsx");
const crypto = require("crypto");

// ------------------
// Utility Functions
// ------------------
function getRandomRows(arr, count) {
  const shuffled = arr.sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
}

const containsNumber = (str) =>
  /[\d\u0660-\u0669]/.test(String(str || "")) && !/^\D+$/.test(String(str || ""));

const isNumbersOnly = (str) => /^\d+$/.test(String(str || ""));

function safeParseJSON(maybeJSON, fallback = []) {
  try {
    const v = JSON.parse(maybeJSON);
    return Array.isArray(v) ? v : fallback;
  } catch {
    return fallback;
  }
}

// trim or null
function tn(v) {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}

function isUrl(v = "") {
  return /^https?:\/\//i.test(String(v).trim());
}

// If the cell has just "1.mp3" (no URL), resolve to your Hostinger public URL
function normalizeAudioPath(raw) {
  const v = tn(raw);
  if (!v) return null;
  if (isUrl(v)) return v;
  return `https://habedarabia.com/audio/${v}`;
}

// Map various header spellings to canonical keys
function normalizeHeader(h) {
  if (!h) return "";
  const s = String(h).trim().toLowerCase();

  if (["category", "round", "الفئة", "الكاتيجوري"].includes(s)) return "round";
  if (["questions", "question", "السؤال"].includes(s)) return "question";
  if (["answer", "الإجابة", "الاجابة"].includes(s)) return "answer";
  if (
    ["question audio path", "questionaudiopath", "audio", "audio path", "مسار الصوت"].includes(s)
  )
    return "questionAudioPath";

  if (s === "option 1" || s === "option1") return "opt1";
  if (s === "option 2" || s === "option2") return "opt2";
  if (s === "option 3" || s === "option3") return "opt3";
  if (s === "option 4" || s === "option4") return "opt4";
  if (s === "option 5" || s === "option5") return "opt5";
  if (s === "option 6" || s === "option6") return "opt6";
  if (s === "option 7" || s === "option7") return "opt7";
  if (s === "option 8" || s === "option8") return "opt8";

  return s; // fallback
}

// ------------------
// Add Question
// ------------------
router.post("/add", async (req, res) => {
  try {
    const {
      round,
      question,
      answer,
      questionAudioPath,
      defaultAnswerOne,
      defaultAnswerTwo,
      defaultAnswerThree,
      defaultAnswerFour,
      defaultAnswerFive,
      defaultAnswerSix,
      defaultAnswerSeven,
      defaultAnswerEight,
    } = req.body;

    const defaultAnswer = JSON.stringify(
      [
        defaultAnswerOne,
        defaultAnswerTwo,
        defaultAnswerThree,
        defaultAnswerFour,
        defaultAnswerFive,
        defaultAnswerSix,
        defaultAnswerSeven,
        defaultAnswerEight,
      ].filter((v) => tn(v) !== null)
    );

    const id = crypto.randomBytes(12).toString("hex"); // 24-hex id

    const db = getDb();
    await db.query(
      `INSERT INTO questions (id, round, question, answer, questionAudioPath, defaultAnswer)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, round, question, answer, questionAudioPath || null, defaultAnswer]
    );

    res.status(201).json({ message: "Data saved successfully", id });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error saving data" });
  }
});

// ------------------
// Get All Questions
// ------------------
router.get("/all", async (req, res) => {
  try {
    const db = getDb();
    const [rows] = await db.query(`SELECT * FROM questions`);

    const questionsWithFlags = rows.map((q) => ({
      ...q,
      defaultAnswer: safeParseJSON(q.defaultAnswer, []),
      isNumbersOnly: q.isNumbersOnly ?? isNumbersOnly(q.answer),
    }));

    res.status(200).json(questionsWithFlags);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error retrieving questions" });
  }
});

// ------------------
// Get by ID
// ------------------
router.get("/:id", async (req, res) => {
  try {
    const db = getDb();
    const [rows] = await db.query(`SELECT * FROM questions WHERE id = ?`, [
      req.params.id,
    ]);
    if (rows.length === 0) return res.status(404).json({ error: "Not found" });
    const q = rows[0];
    q.defaultAnswer = safeParseJSON(q.defaultAnswer, []);
    res.status(200).json(q);
  } catch (error) {
    res.status(500).json({ error: "Error retrieving question details" });
  }
});

// ------------------
// Update Question
// ------------------
router.put("/:id", async (req, res) => {
  const {
    question,
    answer,
    questionAudioPath,
    defaultAnswer,
    round,
    isNumbersOnly,
  } = req.body;

  try {
    const db = getDb();
    const [result] = await db.query(
      `UPDATE questions
       SET question=?, answer=?, questionAudioPath=?, defaultAnswer=?, round=?, isNumbersOnly=?
       WHERE id=?`,
      [
        question,
        answer,
        questionAudioPath || null,
        JSON.stringify(defaultAnswer || []),
        round,
        isNumbersOnly,
        req.params.id,
      ]
    );

    if (result.affectedRows > 0)
      res.status(200).json({ message: "Question updated successfully" });
    else res.status(404).json({ error: "Question not found" });
  } catch (error) {
    res.status(500).json({ error: "Error updating question" });
  }
});

// ------------------
// Delete Question
// ------------------
router.delete("/:id", async (req, res) => {
  try {
    const db = getDb();
    const [result] = await db.query(`DELETE FROM questions WHERE id=?`, [
      req.params.id,
    ]);
    if (result.affectedRows > 0)
      res.status(200).json({ message: "Deleted successfully" });
    else res.status(404).json({ error: "Question not found" });
  } catch (error) {
    res.status(500).json({ error: "Error deleting question" });
  }
});

// ------------------
// Random Questions
// ------------------
router.get("/", async (req, res) => {
  try {
    const db = getDb();
    const [rows] = await db.query(`SELECT * FROM questions ORDER BY RAND() LIMIT 5`);
    rows.forEach((r) => (r.defaultAnswer = safeParseJSON(r.defaultAnswer, [])));
    res.status(200).json(rows);
  } catch (error) {
    res.status(500).json({ error: "Error retrieving random questions" });
  }
});

// ------------------
// Rounds With Default Answers
// ------------------
router.post("/roundsWdefault", async (req, res) => {
  try {
    const numberOfUsers = parseInt(req.body.numberofuser);
    const db = getDb();

    const getRound = async (round, size) => {
      const [rows] = await db.query(
        `SELECT * FROM questions WHERE round=? ORDER BY RAND() LIMIT ?`,
        [round, size]
      );
      return rows.map((r) => {
        const defaults = safeParseJSON(r.defaultAnswer, []).slice(0, numberOfUsers);
        return {
          ...r,
          defaultAnswer: defaults,
          isNumbersOnly: containsNumber(r.answer),
        };
      });
    };

    const round1 = await getRound(1, 3);
    const round2 = await getRound(2, 3);
    const round3 = await getRound(3, 1);

    res.status(200).json({
      rounds: [
        { round: 1, questions: round1 },
        { round: 2, questions: round2 },
        { round: 3, questions: round3 },
      ],
      defaultAnswer: numberOfUsers,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error retrieving round questions" });
  }
});

// ------------------
// Local File Upload (dev/local use)
// ------------------
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, process.cwd() + "/public/");
  },
  filename: function (req, file, cb) {
    let ext = file.originalname.split(".").pop();
    cb(null, file.fieldname + "-" + Date.now() + "." + ext);
  },
});
const upload = multer({ storage });

router.post("/upload", upload.single("file"), (req, res) => {
  res.json({
    message: "Successfully uploaded file",
    filename: req.file.filename,
  });
});

// ------------------
// Excel/CSV Import (NEW) - upload + import in one call
// ------------------
const uploadMemory = multer({ storage: multer.memoryStorage() });

router.post("/import", uploadMemory.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res
        .status(400)
        .json({ error: "No file received. Send as field 'file'." });
    }

    const filename = req.file.originalname || "upload";
    const ext = (filename.split(".").pop() || "").toLowerCase();

    let sheets = [];
    try {
      sheets = xlsx.parse(req.file.buffer);
    } catch (e) {
      return res.status(400).json({
        error: "Parse failed. Please upload .xlsx/.xls or a valid .csv.",
        details: String(e),
      });
    }

    if (!sheets.length || !sheets[0].data || sheets[0].data.length < 2) {
      return res
        .status(400)
        .json({ error: "Sheet is empty or missing header/rows." });
    }

    const rows = sheets[0].data;
    const headerRow = (rows[0] || []).map(normalizeHeader);

    // required headers
    const idx = {
      round: headerRow.findIndex((h) => h === "round"),
      question: headerRow.findIndex((h) => h === "question"),
      answer: headerRow.findIndex((h) => h === "answer"),
      questionAudioPath: headerRow.findIndex((h) => h === "questionAudioPath"),
      opt1: headerRow.findIndex((h) => h === "opt1"),
      opt2: headerRow.findIndex((h) => h === "opt2"),
      opt3: headerRow.findIndex((h) => h === "opt3"),
      opt4: headerRow.findIndex((h) => h === "opt4"),
      opt5: headerRow.findIndex((h) => h === "opt5"),
      opt6: headerRow.findIndex((h) => h === "opt6"),
      opt7: headerRow.findIndex((h) => h === "opt7"),
      opt8: headerRow.findIndex((h) => h === "opt8"),
    };

    const missing = [];
    if (idx.round < 0) missing.push("Round/Category");
    if (idx.question < 0) missing.push("Questions/Question");
    if (idx.answer < 0) missing.push("Answer");
    if (idx.questionAudioPath < 0) missing.push("Question audio path");

    if (missing.length) {
      return res.status(400).json({
        error: `Missing required headers: ${missing.join(", ")}`,
        seenHeaders: headerRow,
      });
    }

    const db = getDb();
    let inserted = 0;
    const errors = [];

    for (let r = 1; r < rows.length; r++) {
      const row = rows[r] || [];
      const hasAny = row.some((v) => tn(v) !== null);
      if (!hasAny) continue;

      try {
        const round = tn(row[idx.round]);
        const question = tn(row[idx.question]);
        const answer = tn(row[idx.answer]);
        const audioRaw = tn(row[idx.questionAudioPath]);
        const questionAudioPath = normalizeAudioPath(audioRaw);

        const opts = [];
        ["opt1", "opt2", "opt3", "opt4", "opt5", "opt6", "opt7", "opt8"].forEach(
          (k) => {
            if (idx[k] >= 0) {
              const v = tn(row[idx[k]]);
              if (v !== null) opts.push(v);
            }
          }
        );
        const defaultAnswer = JSON.stringify(opts);

        if (!round || !question || !answer) {
          throw new Error("Missing one of: round, question, answer");
        }

        const id = crypto.randomBytes(12).toString("hex");

        await db.query(
          `INSERT INTO questions (id, round, question, answer, questionAudioPath, defaultAnswer)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [id, round, question, answer, questionAudioPath, defaultAnswer]
        );

        inserted++;
      } catch (e) {
        errors.push({ row: r + 1, error: e.message || String(e) });
      }
    }

    return res.status(200).json({
      message: "Import completed",
      inserted,
      errors,
    });
  } catch (err) {
    console.error("Import error:", err);
    return res.status(500).json({ error: "Import failed", details: String(err) });
  }
});

// ------------------
// Excel Import from saved file (legacy; upgraded path handling)
// ------------------
router.post("/files", async (req, res) => {
  try {
    const { filename, truncate } = req.body;
    const db = getDb();

    if (!filename) {
      return res.status(400).json({ error: "filename is required" });
    }

    if (truncate) {
      await db.query(`DELETE FROM questions`);
    }

    const filePath = path.join(__dirname, "../public", filename);
    const workSheets = xlsx.parse(fs.readFileSync(filePath));
    const rows = workSheets[0].data;

    let inserted = 0;
    for (const row of rows) {
      const [round, question, answer, questionAudioPath, ...defaults] = row;

      // normalize audio path (if it's "1.mp3", make it full URL)
      const fullPath = normalizeAudioPath(questionAudioPath);
      const defaultAnswer = JSON.stringify(
        (defaults || []).map((d) => String(d)).filter((v) => tn(v) !== null)
      );

      const id = crypto.randomBytes(12).toString("hex");

      await db.query(
        `INSERT INTO questions (id, round, question, answer, questionAudioPath, defaultAnswer)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [id, round, question, answer, fullPath, defaultAnswer]
      );
      inserted++;
    }

    res.status(201).json({ message: "File data imported successfully", inserted });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error saving Excel data" });
  }
});

module.exports = router;
