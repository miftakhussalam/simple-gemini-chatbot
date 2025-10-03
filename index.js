// import dependencies into index.js file
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { GoogleGenAI } from '@google/genai';

import 'dotenv/config';

const app = express();
// The GoogleGenAI SDK will automatically use the GEMINI_API_KEY from environment variables.
const ai = new GoogleGenAI({});

app.use(cors());
// app.use(multer()); // commented out in original, keeping it that way
app.use(express.json());
app.use(express.static('public'));

// POST /chat endpoint
app.post(
  '/chat', // http://localhost:[PORT]/chat
  async (req, res) => {
    const { body } = req;
    const { conversation } = body;

    // body
    // {
    //   conversation: [
    //     { role: '' ( 'user' | 'model' ), text: '' }
    //   ] // we check if role and text exist
    // }

    // guard clause -- basic validation
    if (!conversation || !Array.isArray(conversation)) {
      res.status(400).json({
        message: "Conversation must be valid!",
        data: null,
        success: false
      });
      return;
    }

    // guard clause #2 -- strict validation!
    const conversationIsValid = conversation.every((message) => {
      // condition one -- message must be truthy
      if (!message) return false;

      // condition two -- message must be an object, but not an array!
      if (typeof message !== 'object' || Array.isArray(message)) return false;

      // condition three -- message must contain only role and text
      const keys = Object.keys(message);
      const keyLengthIsValid = keys.length === 2;
      const keyContainsValidName = keys.every(key => ['role', 'text'].includes(key));

      if (!keyLengthIsValid || !keyContainsValidName) return false;

      // condition four
      // -- role must be 'user' | 'model'
      // -- text must be a string

      const { role, text } = message;
      const roleIsValid = ['user', 'model'].includes(role);
      const textIsValid = typeof text === 'string';

      if (!roleIsValid || !textIsValid) return false;

      // the rest...
      return true;
    });

    if (!conversationIsValid) {
      res.status(400).json({
        message: "Conversation must be valid!",
        data: null,
        success: false
      });
      return;
    }

    // Map conversation format to the required Gemini API format
    const contents = conversation.map(({ role, text }) => ({
      role,
      parts: [{ text }]
    }));

    try {
      const aiResponse = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents
      });

      res.status(200).json({
        success: true,
        data: aiResponse.text,
        message: "Successfully responded by Google Gemini Flash!"
      });
    } catch (e) {
      console.log(e);
      res.status(500).json({
        success: false,
        data: null,
        message: e.message || "There was a server issue!"
      })
    }
  }
);

// the entry point
app.listen(3000, () => {
  console.log("I LOVE YOU 3000");
});
