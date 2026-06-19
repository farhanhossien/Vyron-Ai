import { useState, useEffect, useRef } from 'react';
import API from '../api/axios';

// Helper to provide metadata for models
export const getModelMetadata = (modelId) => {
  const id = modelId.toLowerCase();
  if (id.includes('claude-3.5-sonnet') || id.includes('claude-3-5')) {
    return { name: 'Claude 3.5 Sonnet', provider: 'Anthropic', icon: 'orange', type: 'Smart/Reasoning', context: '200K', isBest: true };
  }
  if (id.includes('claude')) {
    return { name: 'Claude 3.5 Sonnet', provider: 'Anthropic', icon: 'orange', type: 'Smart', context: '200K', isBest: true };
  }
  if (id.includes('gpt-4o') || id.includes('gpt-4-o') || id.includes('gpt-4-turbo')) {
    return { name: 'GPT-4o', provider: 'OpenAI', icon: 'teal', type: 'Smart', context: '128K', isBest: true };
  }
  if (id.includes('gemini-2.5-pro') || id.includes('gemini-1.5-pro') || id.includes('gemini-2.5-flash')) {
    return { name: 'Gemini 1.5 Pro', provider: 'Google', icon: 'violet', type: 'Smart/Reasoning', context: '2M', isBest: true };
  }
  if (id.includes('gemini')) {
    return { name: 'Gemini Flash', provider: 'Google', icon: 'violet', type: 'Fast', context: '1M', isBest: true };
  }
  if (id.includes('deepseek-r1') || id.includes('r1')) {
    return { name: 'DeepSeek R1', provider: 'DeepSeek', icon: 'cyan', type: 'Reasoning', context: '128K', isBest: true };
  }
  if (id.includes('deepseek')) {
    return { name: 'DeepSeek V3', provider: 'DeepSeek', icon: 'blue', type: 'Smart/Fast', context: '128K', isBest: true };
  }
  if (id.includes('llama-3.3') || id.includes('llama-3-3')) {
    return { name: 'Llama 3.3 70B', provider: 'Meta', icon: 'indigo', type: 'Fast', context: '128K', isBest: true };
  }
  if (id.includes('llama')) {
    return { name: 'Llama 3.1', provider: 'Meta', icon: 'indigo', type: 'Fast', context: '128K', isBest: false };
  }
  if (id.includes('grok')) {
    return { name: 'Grok 2', provider: 'xAI', icon: 'white', type: 'Fast/Smart', context: '128K', isBest: true };
  }
  if (id.includes('mistral')) {
    return { name: 'Mistral Large', provider: 'Mistral', icon: 'red', type: 'Smart', context: '128K', isBest: true };
  }
  
  // Default fallback
  const cleanName = modelId.split('/').pop().replace(':free', '');
  return { 
    name: cleanName.charAt(0).toUpperCase() + cleanName.slice(1), 
    provider: 'AI Provider', 
    icon: 'grey', 
    type: 'Fast', 
    context: '128K',
    isBest: false 
  };
};

export const useChatState = () => {
  const [chats, setChats] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [models, setModels] = useState([]);
  const [selectedModel, setSelectedModel] = useState('');
  const [isLoadingChats, setIsLoadingChats] = useState(false);
  
  // Streaming states
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const activeAbortController = useRef(null);

  // --- NEW WORKSPACE & ADVANCED STATES ---
  const [layoutMode, setLayoutMode] = useState('single'); // 'single' | 'split' | 'compare'
  
  // Split layout states
  const [leftChatId, setLeftChatId] = useState(null);
  const [rightChatId, setRightChatId] = useState(null);
  const [leftMessages, setLeftMessages] = useState([]);
  const [rightMessages, setRightMessages] = useState([]);
  const [focusedPanel, setFocusedPanel] = useState('left'); // 'left' | 'right'
  
  // Streaming states for split screen panel
  const [leftStreamingContent, setLeftStreamingContent] = useState('');
  const [rightStreamingContent, setRightStreamingContent] = useState('');
  const leftAbortControllerRef = useRef(null);
  const rightAbortControllerRef = useRef(null);

  // Comparison layout states
  const [comparisonModels, setComparisonModels] = useState([]); // Array of model IDs
  const [comparisonResponses, setComparisonResponses] = useState({}); // { [modelId]: { content: '', isStreaming: false, error: null } }
  const comparisonAbortControllers = useRef({});

  // Attachments state
  const [attachments, setAttachments] = useState([]); // [{ name, size, type, data, textContent }]

  // Custom configuration states (Settings overrides)
  const [customApiKey, setCustomApiKey] = useState(() => localStorage.getItem('custom_api_key') || '');
  const [customSystemPrompt, setCustomSystemPrompt] = useState(() => localStorage.getItem('custom_system_prompt') || '');
  const [fontSize, setFontSize] = useState(() => localStorage.getItem('font_size') || 'medium'); // 'small' | 'medium' | 'large'
  const [memoryEnabled, setMemoryEnabled] = useState(() => localStorage.getItem('memory_enabled') !== 'false');

  // Load models on mount
  useEffect(() => {
    loadModels();
    loadChats();
    // Start with a clean/new chat session on launch
    localStorage.removeItem('activeChatId');
  }, []);

  // Sync split layout active selections
  useEffect(() => {
    if (layoutMode === 'split') {
      if (!leftChatId && chats.length > 0) {
        setLeftChatId(chats[0].id);
      }
      if (!rightChatId && chats.length > 1) {
        setRightChatId(chats[1].id);
      } else if (!rightChatId && chats.length > 0) {
        setRightChatId(chats[0].id);
      }
    }
  }, [layoutMode, chats, leftChatId, rightChatId]);

  // Load panel messages on layout updates
  useEffect(() => {
    if (layoutMode === 'split' && leftChatId) {
      loadPanelMessages(leftChatId, setLeftMessages);
    }
  }, [leftChatId, layoutMode]);

  useEffect(() => {
    if (layoutMode === 'split' && rightChatId) {
      loadPanelMessages(rightChatId, setRightMessages);
    }
  }, [rightChatId, layoutMode]);

  const loadPanelMessages = async (chatId, setMsgState) => {
    try {
      const res = await API.get(`/api/history/${chatId}/messages`);
      setMsgState(res.data);
    } catch (err) {
      console.error('Failed to load messages for panel:', chatId, err);
    }
  };

  const loadModels = async () => {
    try {
      const res = await API.get('/api/chat/models');
      const modelList = res.data.data || [];
      
      // Fallback model list if server API doesn't return anything or lacks standard models
      let finalModels = modelList;
      if (finalModels.length === 0) {
        finalModels = [
          { id: 'cohere/north-mini-code:free' },
          { id: 'nex-agi/nex-n2-pro:free' },
          { id: 'openai/gpt-oss-120b:free' },
          { id: 'openai/gpt-oss-20b:free' },
          { id: 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free' },
          { id: 'poolside/laguna-xs.2:free' }
        ];
      }
      
      setModels(finalModels);
      if (finalModels.length > 0) {
        setSelectedModel(finalModels[0].id);
        
        // Setup initial default comparison models (first 3 models)
        const bestKeys = finalModels.filter(m => getModelMetadata(m.id).isBest);
        let defaultCompare = bestKeys.slice(0, 3).map(m => m.id);
        if (defaultCompare.length < 3) {
          const otherKeys = finalModels.filter(m => !defaultCompare.includes(m.id)).map(m => m.id);
          defaultCompare = [...defaultCompare, ...otherKeys].slice(0, 3);
        }
        setComparisonModels(defaultCompare);
      }
    } catch (err) {
      console.error('Failed to load models:', err);
      // Fallback list of working free models
      const fallbackList = [
        { id: 'cohere/north-mini-code:free' },
        { id: 'nex-agi/nex-n2-pro:free' },
        { id: 'openai/gpt-oss-120b:free' },
        { id: 'openai/gpt-oss-20b:free' },
        { id: 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free' },
        { id: 'poolside/laguna-xs.2:free' }
      ];
      setModels(fallbackList);
      setSelectedModel(fallbackList[0].id);
      setComparisonModels(fallbackList.slice(0, 3).map(m => m.id));
    }
  };

  const loadChats = async () => {
    setIsLoadingChats(true);
    try {
      const res = await API.get('/api/history');
      setChats(res.data);
    } catch (err) {
      console.error('Failed to load chats:', err);
    } finally {
      setIsLoadingChats(false);
    }
  };

  const selectChat = async (chatId) => {
    setActiveChatId(chatId);
    localStorage.setItem('activeChatId', chatId);
    setMessages([]);
    try {
      const res = await API.get(`/api/history/${chatId}/messages`);
      setMessages(res.data);
      const activeChat = chats.find(c => c.id === chatId);
      if (activeChat) {
        setSelectedModel(activeChat.model);
      }
    } catch (err) {
      console.error('Failed to load messages:', err);
    }
  };

  const createNewChat = async (modelToUse) => {
    const targetModel = modelToUse || selectedModel;
    if (!targetModel) {
      alert('Please select an AI model first.');
      return;
    }
    try {
      const res = await API.post('/api/history', {
        title: 'New Chat',
        model: targetModel,
      });
      const newChat = res.data;
      setChats((prev) => [newChat, ...prev]);
      setActiveChatId(newChat.id);
      localStorage.setItem('activeChatId', newChat.id);
      setMessages([]);
      return newChat.id;
    } catch (err) {
      console.error('Failed to create new chat:', err);
    }
  };

  const deleteChat = async (chatId) => {
    try {
      await API.delete(`/api/history/${chatId}`);
      setChats((prev) => prev.filter((c) => c.id !== chatId));
      if (activeChatId === chatId) {
        setActiveChatId(null);
        localStorage.removeItem('activeChatId');
        setMessages([]);
      }
      if (leftChatId === chatId) setLeftChatId(null);
      if (rightChatId === chatId) setRightChatId(null);
    } catch (err) {
      console.error('Failed to delete chat:', err);
    }
  };

  const updateChatTitle = async (chatId, title) => {
    try {
      const res = await API.patch(`/api/history/${chatId}/title`, { title });
      setChats((prev) =>
        prev.map((c) => (c.id === chatId ? { ...c, title: res.data.title } : c))
      );
    } catch (err) {
      console.error('Failed to update chat title:', err);
    }
  };

  const stopStreaming = () => {
    if (activeAbortController.current) {
      activeAbortController.current.abort();
    }
    if (leftAbortControllerRef.current) {
      leftAbortControllerRef.current.abort();
    }
    if (rightAbortControllerRef.current) {
      rightAbortControllerRef.current.abort();
    }
    
    // Stop all comparison streams
    Object.values(comparisonAbortControllers.current).forEach(controller => {
      if (controller) controller.abort();
    });
    
    setIsStreaming(false);
    setComparisonResponses(prev => {
      const updated = { ...prev };
      Object.keys(updated).forEach(mId => {
        updated[mId].isStreaming = false;
      });
      return updated;
    });
  };

  const sendMessage = async (content, targetLayoutMode = null) => {
    if (!content.trim() && attachments.length === 0) return;

    // Process attachments to inject into prompt text content
    let finalPrompt = content.trim();
    if (attachments.length > 0) {
      const attachmentTextBlocks = attachments.map(att => {
        if (att.textContent) {
          return `[Attached File: ${att.name}]\n\`\`\`\n${att.textContent}\n\`\`\``;
        } else {
          return `[Attached Image/File: ${att.name} (${att.type})]`;
        }
      }).join('\n\n');
      finalPrompt = `${attachmentTextBlocks}\n\n${finalPrompt}`;
    }

    const currentMode = targetLayoutMode || layoutMode;

    if (currentMode === 'compare') {
      await handleCompareSend(finalPrompt);
    } else if (currentMode === 'split') {
      await handleSplitSend(finalPrompt);
    } else {
      await handleSingleSend(finalPrompt);
    }
    
    // Clear attachments after sending
    setAttachments([]);
  };

  // 1. Single Chat Message Sending
  const handleSingleSend = async (finalPrompt) => {
    let currentChatId = activeChatId;
    let isNewChat = false;

    if (!currentChatId) {
      currentChatId = await createNewChat();
      if (!currentChatId) return;
      isNewChat = true;
    }

    try {
      const userMsgRes = await API.post(`/api/history/${currentChatId}/messages`, {
        role: 'user',
        content: finalPrompt,
      });
      const userMsg = userMsgRes.data;

      setMessages((prev) => [...prev, userMsg]);
      setIsStreaming(true);
      setStreamingContent('');

      const controller = new AbortController();
      activeAbortController.current = controller;

      const contextMessages = [
        ...messages.map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: finalPrompt },
      ];

      if (customSystemPrompt.trim()) {
        contextMessages.unshift({ role: 'system', content: customSystemPrompt.trim() });
      }

      await streamCompletion({
        model: selectedModel,
        messages: contextMessages,
        controller,
        onChunk: (text) => setStreamingContent(text),
        onDone: async (finalText) => {
          if (finalText.trim()) {
            const assistantMsgRes = await API.post(`/api/history/${currentChatId}/messages`, {
              role: 'assistant',
              content: finalText,
            });
            setMessages((prev) => [...prev, assistantMsgRes.data]);
          }
          if (isNewChat) {
            const title = finalPrompt.substring(0, 30) || 'New Chat';
            await updateChatTitle(currentChatId, title);
          }
          loadChats();
        }
      });
    } catch (err) {
      handleStreamError(err, currentChatId, messages, setMessages);
    } finally {
      setIsStreaming(false);
      setStreamingContent('');
      activeAbortController.current = null;
    }
  };

  // 2. Split Screen Chat Message Sending
  const handleSplitSend = async (finalPrompt) => {
    const panelsToTarget = [];
    if (focusedPanel === 'left' || focusedPanel === 'both') {
      panelsToTarget.push({
        id: leftChatId,
        setId: setLeftChatId,
        messagesList: leftMessages,
        setMessagesState: setLeftMessages,
        setContent: setLeftStreamingContent,
        controllerRef: leftAbortControllerRef,
        model: selectedModel // Or target model for Left Chat
      });
    }
    if (focusedPanel === 'right' || focusedPanel === 'both') {
      panelsToTarget.push({
        id: rightChatId,
        setId: setRightChatId,
        messagesList: rightMessages,
        setMessagesState: setRightMessages,
        setContent: setRightStreamingContent,
        controllerRef: rightAbortControllerRef,
        model: selectedModel // Or target model for Right Chat
      });
    }

    setIsStreaming(true);

    const promises = panelsToTarget.map(async (panel) => {
      let chatId = panel.id;
      let isNew = false;
      
      if (!chatId) {
        // Create new chat
        try {
          const res = await API.post('/api/history', {
            title: 'New Chat Panel',
            model: selectedModel,
          });
          chatId = res.data.id;
          panel.setId(chatId);
          panel.setMessagesState([]);
          isNew = true;
          loadChats();
        } catch (e) {
          console.error(e);
          return;
        }
      }

      try {
        const userMsgRes = await API.post(`/api/history/${chatId}/messages`, {
          role: 'user',
          content: finalPrompt,
        });
        panel.setMessagesState(prev => [...prev, userMsgRes.data]);
        panel.setContent('');

        const controller = new AbortController();
        panel.controllerRef.current = controller;

        const context = [
          ...panel.messagesList.map((m) => ({ role: m.role, content: m.content })),
          { role: 'user', content: finalPrompt },
        ];

        if (customSystemPrompt.trim()) {
          context.unshift({ role: 'system', content: customSystemPrompt.trim() });
        }

        await streamCompletion({
          model: selectedModel,
          messages: context,
          controller,
          onChunk: (text) => panel.setContent(text),
          onDone: async (finalText) => {
            if (finalText.trim()) {
              const assistantMsgRes = await API.post(`/api/history/${chatId}/messages`, {
                role: 'assistant',
                content: finalText,
              });
              panel.setMessagesState(prev => [...prev, assistantMsgRes.data]);
            }
            if (isNew) {
              await API.patch(`/api/history/${chatId}/title`, { title: finalPrompt.substring(0, 30) });
            }
            loadChats();
          }
        });
      } catch (err) {
        handleStreamError(err, chatId, panel.messagesList, panel.setMessagesState);
      } finally {
        panel.setContent('');
        panel.controllerRef.current = null;
      }
    });

    await Promise.all(promises);
    setIsStreaming(false);
  };

  // 3. Multi-Model Comparison Message Sending
  const handleCompareSend = async (finalPrompt) => {
    let currentChatId = activeChatId;
    let isNewChat = false;

    if (!currentChatId) {
      currentChatId = await createNewChat();
      if (!currentChatId) return;
      isNewChat = true;
    }

    // First save user message to database
    try {
      const userMsgRes = await API.post(`/api/history/${currentChatId}/messages`, {
        role: 'user',
        content: finalPrompt,
      });
      setMessages((prev) => [...prev, userMsgRes.data]);
    } catch (err) {
      console.error(err);
      return;
    }

    // Initialize parallel comparisons
    const initialCompState = {};
    comparisonModels.forEach((mId) => {
      initialCompState[mId] = { content: '', isStreaming: true, error: null };
    });
    setComparisonResponses(initialCompState);
    setIsStreaming(true);

    const promises = comparisonModels.map(async (modelId) => {
      const controller = new AbortController();
      comparisonAbortControllers.current[modelId] = controller;

      const contextMessages = [
        ...messages.map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: finalPrompt },
      ];

      if (customSystemPrompt.trim()) {
        contextMessages.unshift({ role: 'system', content: customSystemPrompt.trim() });
      }

      try {
        await streamCompletion({
          model: modelId,
          messages: contextMessages,
          controller,
          onChunk: (text) => {
            setComparisonResponses(prev => ({
              ...prev,
              [modelId]: { ...prev[modelId], content: text }
            }));
          },
          onDone: (finalText) => {
            setComparisonResponses(prev => ({
              ...prev,
              [modelId]: { ...prev[modelId], content: finalText, isStreaming: false }
            }));
          }
        });
      } catch (err) {
        console.error(`Error comparing model ${modelId}:`, err);
        setComparisonResponses(prev => ({
          ...prev,
          [modelId]: { 
            ...prev[modelId], 
            content: prev[modelId]?.content + `\n\n⚠️ **Error:** ${err.message || 'Stream interrupted.'}`, 
            isStreaming: false, 
            error: err.message 
          }
        }));
      } finally {
        comparisonAbortControllers.current[modelId] = null;
      }
    });

    await Promise.all(promises);

    // Combine comparisons responses using delimiters and save as one assistant message
    // So that it stores in history as standard format:
    // |||compare-modelId1||| content1 |||compare-modelId2||| content2
    let combinedContent = '';
    setComparisonResponses(prev => {
      comparisonModels.forEach((modelId) => {
        const text = prev[modelId]?.content || 'No response.';
        combinedContent += `|||compare-${modelId}|||\n${text}\n`;
      });
      return prev;
    });

    if (combinedContent.trim()) {
      try {
        const assistantMsgRes = await API.post(`/api/history/${currentChatId}/messages`, {
          role: 'assistant',
          content: combinedContent,
        });
        setMessages((prev) => [...prev, assistantMsgRes.data]);
      } catch (e) {
        console.error('Failed to save combined comparison history:', e);
      }
    }

    if (isNewChat) {
      await updateChatTitle(currentChatId, finalPrompt.substring(0, 30));
    }

    setIsStreaming(false);
    setComparisonResponses({});
    loadChats();
  };

  // Helper completion streamer
  const streamCompletion = async ({ model, messages, controller, onChunk, onDone }) => {
    const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
    const token = localStorage.getItem('accessToken');

    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    };

    if (customApiKey.trim()) {
      headers['X-Custom-API-Key'] = customApiKey.trim(); // Optional client-side API Key override
    }

    const response = await fetch(`${baseURL}/api/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        messages,
        stream: true,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      const errMsg = errData.error?.message || errData.message || `Failed completions proxy for ${model}`;
      throw new Error(errMsg);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let done = false;
    let text = '';
    let buffer = '';

    while (!done) {
      const { value, done: doneReading } = await reader.read();
      done = doneReading;
      if (value) {
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop();

        for (const line of lines) {
          const cleanLine = line.trim();
          if (cleanLine.startsWith('data: ')) {
            const dataStr = cleanLine.slice(6).trim();
            if (dataStr === '[DONE]') {
              done = true;
              break;
            }
            try {
              const parsed = JSON.parse(dataStr);
              const delta = parsed.choices[0]?.delta?.content || '';
              text += delta;
              onChunk(text);
            } catch (e) {}
          }
        }
      }
    }

    // Parse leftovers
    if (buffer.trim()) {
      const cleanLine = buffer.trim();
      if (cleanLine.startsWith('data: ')) {
        const dataStr = cleanLine.slice(6).trim();
        if (dataStr !== '[DONE]') {
          try {
            const parsed = JSON.parse(dataStr);
            const delta = parsed.choices[0]?.delta?.content || '';
            text += delta;
            onChunk(text);
          } catch (e) {}
        }
      }
    }

    onDone(text);
  };

  const handleStreamError = async (err, chatId, historyList, setHistoryState) => {
    if (err.name === 'AbortError') {
      console.log('Stream aborted.');
      return;
    }
    const errorText = `⚠️ **Error generating response:** ${err.message || 'Server timeout or network disruption.'}\n\n*Check settings or verify API key credits.*`;
    try {
      const assistantMsgRes = await API.post(`/api/history/${chatId}/messages`, {
        role: 'assistant',
        content: errorText,
      });
      setHistoryState((prev) => [...prev, assistantMsgRes.data]);
    } catch (e) {
      console.error(e);
    }
  };

  // Sync state helpers
  const saveSetting = (key, val, setter) => {
    localStorage.setItem(key, val);
    setter(val);
  };

  return {
    chats,
    activeChatId,
    messages,
    models,
    selectedModel,
    setSelectedModel,
    isLoadingChats,
    isStreaming,
    streamingContent,
    loadChats,
    selectChat,
    createNewChat,
    deleteChat,
    updateChatTitle,
    sendMessage,
    stopStreaming,

    // NEW EXPORTS
    layoutMode,
    setLayoutMode,
    leftChatId,
    setLeftChatId,
    rightChatId,
    setRightChatId,
    leftMessages,
    rightMessages,
    focusedPanel,
    setFocusedPanel,
    leftStreamingContent,
    rightStreamingContent,
    
    // Comparison
    comparisonModels,
    setComparisonModels,
    comparisonResponses,
    setComparisonResponses,
    
    // Attachments
    attachments,
    setAttachments,

    // Settings overrides
    customApiKey,
    setCustomApiKey: (val) => saveSetting('custom_api_key', val, setCustomApiKey),
    customSystemPrompt,
    setCustomSystemPrompt: (val) => saveSetting('custom_system_prompt', val, setCustomSystemPrompt),
    fontSize,
    setFontSize: (val) => saveSetting('font_size', val, setFontSize),
    memoryEnabled,
    setMemoryEnabled: (val) => saveSetting('memory_enabled', String(val), (v) => setMemoryEnabled(v === 'true')),
  };
};
