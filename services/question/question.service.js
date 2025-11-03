const fs = require("fs");
const path = require("path");

/**
 * Saves uploaded audio file to /public and returns its public URL.
 * 
 * @param {object} file - The uploaded file object (from Multer)
 * @param {string} baseUrl - The base URL of your app (e.g., http://habedarabia.com)
 */
const uploadAudio = async (file, baseUrl) => {
  try {
    // Ensure the public folder exists
    const publicDir = path.join(__dirname, "..", "public");
    if (!fs.existsSync(publicDir)) {
      fs.mkdirSync(publicDir);
    }

    // Build destination filename
    const fileExt = path.extname(file.originalname);
    const fileName = `${Math.floor(Math.random() * 5000)}_audio_${Date.now()}${fileExt}`;
    const filePath = path.join(publicDir, fileName);

    // Write file buffer (Multer stores it in memory)
    fs.writeFileSync(filePath, file.buffer);

    // Build public URL
    const publicUrl = `${baseUrl}/public/${fileName}`;

    return {
      link: publicUrl,
      name: fileName,
    };
  } catch (error) {
    console.error("Error uploading audio:", error);
    throw new Error("Failed to upload audio file");
  }
};

module.exports = {
  uploadAudio,
};
