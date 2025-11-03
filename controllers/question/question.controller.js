const { uploadAudio } = require("../../services/question.service");

/**
 * Upload audio controller
 * Accepts an uploaded file from Multer
 */
const uploadAudioController = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file provided" });
    }

    // Replace this with your live domain in production
    const BASE_URL = "http://habedarabia.com";

    // Call the service
    const data = await uploadAudio(req.file, BASE_URL);

    res.status(200).json({
      message: "Audio uploaded successfully",
      link: data.link,
      name: data.name,
    });
  } catch (error) {
    console.error("Upload audio error:", error);
    res.status(500).json({
      error: "An error occurred while uploading the audio file",
    });
  }
};

module.exports = {
  questionController: {
    uploadAudio: uploadAudioController,
  },
};
