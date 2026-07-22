const chatInput = document.querySelector('.chat__input');
const chatBtn = document.querySelector('.chat__btn');
const chatAnswer = document.querySelector('.chat__answer');

const BACKEND_URL = 'http://localhost:3000';

// Maps a tool name the model asks for to the real function that runs it.
// Add more entries here as you expose more tools later.
const TOOL_IMPLEMENTATIONS = {
  get_workout_stats: () => window.app.getStats(),
};

function setLoading(isLoading) {
  chatBtn.disabled = isLoading;
  chatBtn.textContent = isLoading ? '...' : 'Ask';
}

async function askQuestion(question) {
  setLoading(true);
  chatAnswer.textContent = 'Thinking...';

  try {
    const res = await fetch(`${BACKEND_URL}/api/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }),
    });

    if (!res.ok) {
      chatAnswer.textContent =
        'AI assistant is temporarily unavailable. Please try again later.';
      return;
    }

    const data = await res.json();

    if (!data.needsTool) {
      chatAnswer.textContent = data.answer;
      return;
    }

    // Model wants a tool run. Look it up and execute the REAL function
    // against the live workout data in this browser tab.
    const impl = TOOL_IMPLEMENTATIONS[data.toolName];
    if (!impl) {
      chatAnswer.textContent = `Unknown tool requested: ${data.toolName}`;
      return;
    }
    const toolResult = impl();

    const res2 = await fetch(`${BACKEND_URL}/api/tool-result`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        originalQuestion: data.originalQuestion,
        toolUseId: data.toolUseId,
        toolName: data.toolName,
        toolResult,
      }),
    });

    if (!res2.ok) {
      chatAnswer.textContent =
        'AI assistant is temporarily unavailable. Please try again later.';
      return;
    }

    const final = await res2.json();
    chatAnswer.textContent = final.answer;
  } catch (err) {
    console.error('askQuestion failed:', err);
    chatAnswer.textContent =
      'Could not reach the AI assistant. Is the server running?';
  } finally {
    setLoading(false);
  }
}

chatBtn.addEventListener('click', () => {
  const question = chatInput.value.trim();
  if (!question) return;
  chatInput.value = '';
  askQuestion(question);
});

// Bonus UX: let Enter key submit too, same as clicking the button
chatInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') chatBtn.click();
});
