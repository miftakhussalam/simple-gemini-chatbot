// Initialize DOM elements
const chatForm = document.getElementById('chat-form');
const userInput = document.getElementById('user-input');
const chatWindow = document.getElementById('chat-window');
const sendButton = document.getElementById('send-button');
const loadingIndicator = document.getElementById('loading-indicator');

// State to store conversation history
// Structure: [{ role: 'user' | 'model', text: '...' }]
let conversationHistory = [];
let isSending = false;

// --- Utility Functions ---

// Function to scroll the chat window to the bottom
function scrollToBottom() {
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

// Function to add a message to the UI
function renderMessage(role, text) {
  const messageContainer = document.createElement('div');
  messageContainer.classList.add('chat-message-container'); // Shared container class

  const isUser = role === 'user';

  // Set container classes based on role
  if (isUser) {
    messageContainer.classList.add('user-message-container');
  } else {
    messageContainer.classList.add('model-message-container');
  }

  const bubble = document.createElement('div');
  bubble.classList.add('chat-bubble'); // Shared bubble class

  // Set specific bubble classes based on role
  if (isUser) {
    bubble.classList.add('user-bubble');
  } else {
    bubble.classList.add('model-bubble');
  }

  // Use innerHTML so Markdown can be rendered if present
  // Replacing newline \n with <br> for multi-line display
  bubble.innerHTML = text.replace(/\n/g, '<br>');

  messageContainer.appendChild(bubble);
  chatWindow.appendChild(messageContainer);
  scrollToBottom();
}

// Function to show/hide the loading state
function setLoadingState(loading) {
  isSending = loading;
  userInput.disabled = loading;
  sendButton.disabled = loading;
  loadingIndicator.classList.toggle('hidden', !loading);
}

// --- Core Logic ---

async function sendMessage(event) {
  event.preventDefault();

  if (isSending) return;

  const userText = userInput.value.trim();
  if (userText === '') return;

  // 1. Add user message to history and UI
  conversationHistory.push({ role: 'user', text: userText });
  renderMessage('user', userText);
  userInput.value = '';

  // 2. Activate loading state
  setLoadingState(true);

  // 3. Send data to the /chat endpoint (using exponential backoff for retries)
  const MAX_RETRIES = 3;
  let success = false;
  let lastError = null;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      const response = await fetch('/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ conversation: conversationHistory })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || `Failed to contact server: Status ${response.status}`);
      }

      const result = await response.json();
      const modelText = result.data; // Get response text from the 'data' field

      // 4. Add model message to history and UI
      conversationHistory.push({ role: 'model', text: modelText });
      renderMessage('model', modelText);

      success = true;
      break; // Exit the loop on success
    } catch (error) {
      lastError = error;
      console.error(`Attempt ${attempt + 1} failed:`, error);
      if (attempt < MAX_RETRIES - 1) {
        // Wait with exponential backoff before retry
        const delay = Math.pow(2, attempt) * 1000; // 1s, 2s, 4s
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }

  if (!success) {
    const errorMessage = `
            **ERROR:** An error occurred while communicating with the server after ${MAX_RETRIES} attempts.
            Details: *${lastError ? lastError.message : "Unknown"}*
        `;
    // Display the error message in the UI
    renderMessage('model', errorMessage);

    // Remove the last user message from history to avoid interfering with the next try
    conversationHistory.pop();
  }

  // 5. Deactivate loading state
  setLoadingState(false);
}

// Add event listener to the form
chatForm.addEventListener('submit', sendMessage);