import express from "express";
import cors from "cors";
import multer from "multer";
import {
  GoogleGenerativeAI,
  GoogleAIFileManager
} from "@google/generative-ai";

import dotenv from "dotenv";
dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const upload = multer({ dest: "uploads/" });

// INIT GEMINI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_KEY);
const fileManager = new GoogleAIFileManager(process.env.GEMINI_KEY);

// 🎤 STT API: /api/stt
app.post("/api/stt", upload.single("audio"), async (req, res) => {
  try {
    const audioPath = req.file.path;
    const uploaded = await fileManager.uploadFile(audioPath, {
      mimeType: "audio/webm",
      displayName: "user_audio",
    });

    const sttModel = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const result = await sttModel.generateContent([
      {
        fileData: {
          mimeType: uploaded.file.mimeType,
          fileUri: uploaded.file.uri,
        },
      },
    ]);

    const text = result.response.text();
    return res.json({ text });
  } catch (err) {
    console.log(err);
    return res.status(500).json({ error: "STT failed" });
  }
});

// 🤖 AI + TTS API: /api/ai
app.post("/api/ai", async (req, res) => {
  try {
    const { text } = req.body;

    // 1. AI Response
    const aiModel = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
    });

    const aiResult = await aiModel.generateContent(text);
    const aiText = aiResult.response.text();

    // 2. TTS
    const ttsModel = genAI.getGenerativeModel({
      model: "gemini-2.5-flash-tts",
    });

    const tts = await ttsModel.generateContent(aiText, {
      voice: "charon",
      format: "wav",
    });

    const audio64 = tts.response.audio.data;

    res.json({ text: aiText, audio: audio64 });
  } catch (err) {
    console.log(err);
    res.status(500).json({ error: "AI or TTS failed" });
  }
});

app.listen(3000, () => console.log("Backend running on port 3000"));
