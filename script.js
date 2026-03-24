document.addEventListener('DOMContentLoaded', () => {
    const chatMessages = document.getElementById('chat-messages');
    const userInput = document.getElementById('user-input');
    const sendBtn = document.getElementById('send-btn');
    const generateImageBtn = document.getElementById('generate-image-btn');
    const modeBadge = document.getElementById('mode-badge');
    
    // API Configuration
    const HF_TOKEN = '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';
    const TEXT_MODEL_URL = 'https://router.huggingface.co/v1/chat/completions';
    const IMAGE_MODEL_URL = 'https://router.huggingface.co/hf-inference/models/stabilityai/stable-diffusion-xl-base-1.0';
    
    // State
    let isImageMode = false;
    let autoResizeTextarea = true;
    let conversationHistory = [
        { role: 'system', content: 'You are Jarvis, a helpful and friendly design assistant.' }
    ];

    // Set initial time
    document.getElementById('start-time').textContent = formatAMPM(new Date());

    // Auto-resize textarea
    if (autoResizeTextarea) {
        userInput.addEventListener('input', function() {
            this.style.height = 'auto';
            this.style.height = (this.scrollHeight) + 'px';
            if (this.value === '') {
                this.style.height = 'auto';
            }
        });
    }

    // Toggle Image Generation Mode
    generateImageBtn.addEventListener('click', () => {
        isImageMode = !isImageMode;
        if (isImageMode) {
            generateImageBtn.classList.add('active');
            modeBadge.classList.add('image-active');
            modeBadge.textContent = "Image Mode";
            userInput.placeholder = "Describe the design you want...";
            // Switch to text icon
            generateImageBtn.innerHTML = `
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="4 7 4 4 20 4 20 7"></polyline>
                    <line x1="9" y1="20" x2="15" y2="20"></line>
                    <line x1="12" y1="4" x2="12" y2="20"></line>
                </svg>
            `;
            generateImageBtn.title = "Switch to Text Mode";
        } else {
            generateImageBtn.classList.remove('active');
            modeBadge.classList.remove('image-active');
            modeBadge.textContent = "Text Mode";
            userInput.placeholder = "Type your message...";
            // Switch back to image icon
            generateImageBtn.innerHTML = `
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                    <circle cx="8.5" cy="8.5" r="1.5"></circle>
                    <polyline points="21 15 16 10 5 21"></polyline>
                </svg>
            `;
            generateImageBtn.title = "Image Generation";
        }
    });

    // Handle Send Logic
    const handleSend = async () => {
        const text = userInput.value.trim();
        if (!text) return;

        // Reset UI
        userInput.value = '';
        userInput.style.height = 'auto';
        sendBtn.disabled = true;

        // Display user message
        appendMessage('user', text);

        // Show typing indicator
        const indicatorId = showTypingIndicator();

        try {
            if (isImageMode) {
                await handleImageGeneration(text, indicatorId);
            } else {
                await handleTextGeneration(text, indicatorId);
            }
        } catch (error) {
            console.error('API Error:', error);
            removeTypingIndicator(indicatorId);
            appendMessage('bot', 'Sorry, I encountered an error while processing your request. Please try again.');
        } finally {
            sendBtn.disabled = false;
            userInput.focus();
        }
    };

    // Text Generation Request
    const handleTextGeneration = async (prompt, indicatorId) => {
        const messages = [...conversationHistory, { role: 'user', content: prompt }];

        const response = await fetch(TEXT_MODEL_URL, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${HF_TOKEN}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model: 'Qwen/Qwen2.5-72B-Instruct',
                messages: messages,
                max_tokens: 1000,
                temperature: 0.7
            })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        const reply = data.choices[0].message.content;

        removeTypingIndicator(indicatorId);
        appendMessage('bot', reply);

        conversationHistory.push({ role: 'user', content: prompt });
        conversationHistory.push({ role: 'assistant', content: reply });
    };

    // Image Generation Request
    const handleImageGeneration = async (prompt, indicatorId) => {
        const response = await fetch(IMAGE_MODEL_URL, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${HF_TOKEN}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ inputs: prompt })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const blob = await response.blob();
        const imageUrl = URL.createObjectURL(blob);

        removeTypingIndicator(indicatorId);
        appendImageMessage('bot', imageUrl, prompt);
    };

    // UI Helpers
    function formatAMPM(date) {
        let hours = date.getHours();
        let minutes = date.getMinutes();
        const ampm = hours >= 12 ? 'PM' : 'AM';
        hours = hours % 12;
        hours = hours ? hours : 12; // the hour '0' should be '12'
        minutes = minutes < 10 ? '0'+minutes : minutes;
        return hours + ':' + minutes + ' ' + ampm;
    }

    const appendMessage = (role, text) => {
        const wrapper = document.createElement('div');
        wrapper.className = `message-wrapper ${role}`;
        
        const sender = document.createElement('div');
        sender.className = 'message-sender';
        sender.textContent = role === 'bot' ? 'JARVIS' : 'You';
        wrapper.appendChild(sender);

        const row = document.createElement('div');
        row.className = 'message-row';

        if (role === 'bot') {
            const avatar = document.createElement('div');
            avatar.className = 'msg-avatar';
            avatar.textContent = 'J';
            row.appendChild(avatar);
        }

        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';
        const p = document.createElement('p');
        p.innerHTML = text.replace(/\n/g, '<br>');
        contentDiv.appendChild(p);

        row.appendChild(contentDiv);
        wrapper.appendChild(row);

        const time = document.createElement('div');
        time.className = 'message-time';
        time.textContent = formatAMPM(new Date());
        wrapper.appendChild(time);

        chatMessages.appendChild(wrapper);
        scrollToBottom();
    };

    const appendImageMessage = (role, imageUrl, alt) => {
        const wrapper = document.createElement('div');
        wrapper.className = `message-wrapper ${role}`;
        
        const sender = document.createElement('div');
        sender.className = 'message-sender';
        sender.textContent = role === 'bot' ? 'JARVIS' : 'You';
        wrapper.appendChild(sender);

        const row = document.createElement('div');
        row.className = 'message-row';

        if (role === 'bot') {
            const avatar = document.createElement('div');
            avatar.className = 'msg-avatar';
            avatar.textContent = 'J';
            row.appendChild(avatar);
        }

        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';
        contentDiv.style.background = 'transparent';
        contentDiv.style.padding = '0';
        contentDiv.style.boxShadow = 'none';

        // Build image card
        const card = document.createElement('div');
        card.className = 'image-card';
        
        const img = document.createElement('img');
        img.src = imageUrl;
        img.alt = alt;
        img.onload = scrollToBottom;
        card.appendChild(img);

        const title = document.createElement('div');
        title.className = 'card-title';
        // Capitalize first letters of prompt for title if short, else default
        const words = alt.split(' ');
        title.textContent = words.length <= 4 ? alt.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') : "Generated Design";
        title.style.paddingBottom = "8px"; // Add some padding so the card spacing looks correct without the button
        card.appendChild(title);

        contentDiv.appendChild(card);
        row.appendChild(contentDiv);
        wrapper.appendChild(row);

        const time = document.createElement('div');
        time.className = 'message-time';
        time.textContent = formatAMPM(new Date());
        wrapper.appendChild(time);

        chatMessages.appendChild(wrapper);
        scrollToBottom();
    };

    const showTypingIndicator = () => {
        const id = 'indicator-' + Date.now();
        const wrapper = document.createElement('div');
        wrapper.className = `message-wrapper bot`;
        wrapper.id = id;
        
        const row = document.createElement('div');
        row.className = 'message-row';
        
        const avatar = document.createElement('div');
        avatar.className = 'msg-avatar';
        avatar.textContent = 'J';
        row.appendChild(avatar);

        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content typing-indicator';
        
        for (let i = 0; i < 3; i++) {
            const dot = document.createElement('div');
            dot.className = 'typing-dot';
            contentDiv.appendChild(dot);
        }
        
        row.appendChild(contentDiv);
        wrapper.appendChild(row);
        
        chatMessages.appendChild(wrapper);
        scrollToBottom();
        
        return id;
    };

    const removeTypingIndicator = (id) => {
        const indicator = document.getElementById(id);
        if (indicator) {
            indicator.remove();
        }
    };

    const scrollToBottom = () => {
        chatMessages.scrollTop = chatMessages.scrollHeight;
    };

    // Event Listeners for Input
    sendBtn.addEventListener('click', handleSend);
    
    userInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    });
});
