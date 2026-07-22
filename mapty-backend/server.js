// server.js
// Minimal backend proxy so your API key never touches the browser.
//
// Setup:
//   npm init -y
//   npm install express cors dotenv @anthropic-ai/sdk
//   Create a .env file with: ANTHROPIC_API_KEY=your-key-here
//   node server.js

require("dotenv").config();
const express = require("express");
const cors = require("cors");
const Anthropic = require("@anthropic-ai/sdk");

const app = express();
app.use(cors());
app.use(express.json());

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// The one tool we're exposing to the model. Its description is what
// tells the model WHEN to use it — this is basically a mini prompt.
const tools = [
  {
    name: "get_workout_stats",
    description:
      "Returns aggregate statistics about the user's logged workouts: " +
      "total distance, total duration, total elevation gain (cycling), " +
      "average pace (running), average speed (cycling), and workout counts.",
    input_schema: {
      type: "object",
      properties: {},
    },
  },
];

// Step 1: client sends a question (+ optionally prior conversation).
// We ask the model what to do. If it wants to call the tool, we tell
// the client "please run this function and send me the result."
app.post("/api/ask", async (req, res) => {
  try {
    const { question } = req.body;

    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 500,
      tools,
      messages: [{ role: "user", content: question }],
    });

    const toolUse = message.content.find((block) => block.type === "tool_use");

    if (toolUse) {
      // Model wants data it doesn't have. Ask the browser to run the
      // real function (it has the live #workouts data) and send it back.
      return res.json({
        needsTool: true,
        toolName: toolUse.name,
        toolUseId: toolUse.id,
        originalQuestion: question,
      });
    }

    // Model answered directly, no tool needed.
    const textBlock = message.content.find((b) => b.type === "text");
    res.json({ needsTool: false, answer: textBlock?.text ?? "" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong." });
  }
});

// Step 2: client sends back the real tool result (computed in the
// browser from getStats()). We send that back to the model and
// return its final natural-language answer.
app.post("/api/tool-result", async (req, res) => {
  try {
    const { originalQuestion, toolUseId, toolName, toolResult } = req.body;

    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 500,
      tools,
      messages: [
        { role: "user", content: originalQuestion },
        {
          role: "assistant",
          content: [
            {
              type: "tool_use",
              id: toolUseId,
              name: toolName,
              input: {},
            },
          ],
        },
        {
          role: "user",
          content: [
            {
              type: "tool_result",
              tool_use_id: toolUseId,
              content: JSON.stringify(toolResult),
            },
          ],
        },
      ],
    });

    const textBlock = message.content.find((b) => b.type === "text");
    res.json({ answer: textBlock?.text ?? "" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong." });
  }
});

app.listen(3000, () => console.log("Server running on http://localhost:3000"));
