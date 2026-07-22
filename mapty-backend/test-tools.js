require("dotenv").config();

const createTool = (name, description) => ({
  name,
  description,
  input_schema: {
    type: "object",
    properties: {
      day: {
        type: "string",
        description: "The day to query. Omit for all-time total.",
      },
    },
  },
});

const tools = [
  createTool(
    "getTotalDistance",
    "Returns the total distance traveled for a given route or day, in miles.",
  ),
  createTool(
    "getElevationGain",
    "Returns the total elevation gain for a given route or day, in feet.",
  ),
];

async function main() {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 1000,
      messages: [
        {
          role: "user",
          content: "How far did I go on Tuesday?",
        },
      ],
      tools,
    }),
  });

  const data = await response.json();
  console.log(data);
}

// ---------- Mock Claude ----------

const toolResponse = (name, input) => ({
  content: [
    {
      type: "tool_use",
      id: `tool_${name}`,
      name,
      input,
    },
  ],
});

const textResponse = (text) => ({
  content: [{ type: "text", text }],
});

function getResponseFor(question) {
  const q = question.toLowerCase();

  if (q.includes("how far") || q.includes("distance")) {
    return toolResponse("getTotalDistance", { day: "Tuesday" });
  }

  if (q.includes("elevation")) {
    return toolResponse("getElevationGain", { day: "Tuesday" });
  }

  return textResponse(
    "I don't have access to that information. I can only help with your route's distance and elevation data.",
  );
}

// ---------- Response Handling ----------

function handleResponse(data) {
  const toolCall = data.content.find(({ type }) => type === "tool_use");

  if (toolCall) {
    console.log(`✅ Tool: ${toolCall.name}`);
    console.log("Arguments:", toolCall.input);
    return;
  }

  const text = data.content.find(({ type }) => type === "text");
  console.log(`💬 ${text.text}`);
}

// ---------- Tests ----------

[
  "How far did I go on Tuesday?",
  "What was my elevation gain?",
  "What's the weather like today?",
].forEach((question) => {
  console.log(`\nQ: ${question}`);
  handleResponse(getResponseFor(question));
});

// main();
