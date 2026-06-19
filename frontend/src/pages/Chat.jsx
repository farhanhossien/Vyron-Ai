import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useChatState, getModelMetadata } from './useChatState';
import JSZip from 'jszip';
import {
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Trash2,
  LogOut,
  Settings,
  User,
  Bot,
  Send,
  Square,
  Globe,
  Code,
  Play,
  RefreshCw,
  Smartphone,
  Laptop,
  ExternalLink,
  Paperclip,
  Mic,
  X,
  ChevronDown,
  Check,
  Columns,
  Shuffle,
  Pin,
  Search,
  FileText,
  Image,
  FolderOpen,
  Copy,
  Download,
  AlertCircle
} from 'lucide-react';
import './Chat.css';

const Chat = () => {
  const { user, logout } = useAuth();
  const {
    chats,
    activeChatId,
    messages,
    models,
    selectedModel,
    setSelectedModel,
    isLoadingChats,
    isStreaming,
    streamingContent,
    selectChat,
    createNewChat,
    deleteChat,
    updateChatTitle,
    sendMessage,
    stopStreaming,

    // Advanced Layout Modes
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

    // Comparison Mode
    comparisonModels,
    setComparisonModels,
    comparisonResponses,
    setComparisonResponses,

    // Attachments
    attachments,
    setAttachments,

    // Settings overrides
    customApiKey,
    setCustomApiKey,
    customSystemPrompt,
    setCustomSystemPrompt,
    fontSize,
    setFontSize,
    memoryEnabled,
    setMemoryEnabled,
  } = useChatState();

  const [input, setInput] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [pinnedChats, setPinnedChats] = useState(() => {
    try {
      const saved = localStorage.getItem('pinned_chats');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  // Settings and pickers UI
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [modelPickerOpen, setModelPickerOpen] = useState(false);
  
  // Voice recording mock state
  const [isRecording, setIsRecording] = useState(false);

  // Artifact panel states
  const [artifactOpen, setArtifactOpen] = useState(false);
  const [artifactTab, setArtifactTab] = useState('preview'); // 'preview' | 'code'
  const [artifactIsMaximized, setArtifactIsMaximized] = useState(false);
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);
  const [iframeLayout, setIframeLayout] = useState('desktop'); // 'desktop' | 'mobile'

  const textareaRef = useRef(null);
  const messagesEndRef = useRef(null);
  const leftMessagesEndRef = useRef(null);
  const rightMessagesEndRef = useRef(null);
  const dropdownRef = useRef(null);
  const compareRef = useRef(null);
  const [comparePickerOpen, setComparePickerOpen] = useState(false);

  // Sync Pinned Chats to LocalStorage
  useEffect(() => {
    localStorage.setItem('pinned_chats', JSON.stringify(pinnedChats));
  }, [pinnedChats]);

  // Set Theme on body tag
  const [theme, setTheme] = useState(() => localStorage.getItem('app_theme') || 'dark');
  useEffect(() => {
    localStorage.setItem('app_theme', theme);
    document.body.className = ''; // Reset
    if (theme === 'light') {
      document.body.classList.add('light-theme');
    } else if (theme === 'cyberpunk') {
      document.body.classList.add('cyberpunk-theme');
    }
  }, [theme]);

  // Autoscroll hooks
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingContent]);

  useEffect(() => {
    leftMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [leftMessages, leftStreamingContent]);

  useEffect(() => {
    rightMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [rightMessages, rightStreamingContent]);

  // Auto-resize input textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 240)}px`;
    }
  }, [input]);

  // Close dropdown on click outside
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setModelPickerOpen(false);
      }
      if (compareRef.current && !compareRef.current.contains(e.target)) {
        setComparePickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Safe markdown + code block parser
  const parseMarkdown = (text) => {
    if (!text) return '';
    let html = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // Code blocks with syntax highlighting indicators
    html = html.replace(/```(\w*)\n?([\s\S]*?)(?:```|$)/g, (match, lang, code) => {
      const cleanLang = lang.trim() || 'code';
      const cleanCode = code.trim();
      const escapedCode = encodeURIComponent(cleanCode);
      return `
        <div class="code-block-container">
          <div class="code-block-header">
            <span class="code-block-lang">${cleanLang}</span>
            <button class="copy-code-btn" onclick="navigator.clipboard.writeText(decodeURIComponent('${escapedCode}')); this.innerText = 'Copied!'; setTimeout(() => this.innerText = 'Copy', 2000)">
              Copy
            </button>
          </div>
          <pre class="code-block"><code>${cleanCode}</code></pre>
        </div>
      `;
    });

    // Inline code
    html = html.replace(/`([^`\n]+)`/g, '<code class="inline-code">$1</code>');
    html = html.replace(/^### (.*?)$/gm, '<h3>$1</h3>');
    html = html.replace(/^## (.*?)$/gm, '<h2>$1</h2>');
    html = html.replace(/^# (.*?)$/gm, '<h1>$1</h1>');
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    html = html.replace(/^(?:-|\*)\s+(.+)$/gm, '<li>$1</li>');
    html = html.replace(/(<li>[\s\S]*?<\/li>)/g, '<ul>$1</ul>');
    html = html.replace(/<\/ul>\s*<ul>/g, '');
    html = html.replace(/\n/g, '<br />');

    return html;
  };

  // Parsing Multi-Model Comparison Messages if loaded from history
  const parseCompareMessage = (content) => {
    if (!content || !content.includes('|||compare-')) return null;
    const parts = content.split('|||compare-');
    const outputs = [];
    parts.forEach(part => {
      if (!part.trim()) return;
      const match = part.match(/^([^\n]+)\n([\s\S]*)$/);
      if (match) {
        outputs.push({
          modelId: match[1].trim(),
          content: match[2].trim()
        });
      }
    });
    return outputs.length > 0 ? outputs : null;
  };

  // --- SMART ARTIFACT EXTRACTION LOGIC ---
  const detectArtifact = () => {
    // 1. Check if comparison mode is active. (Artifacts will extract from active chat)
    if (layoutMode === 'compare') {
      // Don't show artifact for comparison panel, let user focus on comparison
      return null;
    }

    // 2. Scan active messages lists
    const targetMessages = (layoutMode === 'split')
      ? (focusedPanel === 'right' ? rightMessages : leftMessages)
      : messages;

    const targetStream = (layoutMode === 'split')
      ? (focusedPanel === 'right' ? rightStreamingContent : leftStreamingContent)
      : streamingContent;

    // 3. Scan streaming content first
    if (isStreaming && targetStream) {
      const match = targetStream.match(/```(html|css|js|javascript|jsx|tsx|vue|python|json)\n?([\s\S]*?)(?:```|$)/i);
      if (match) {
        return { lang: match[1], code: match[2], isStreaming: true };
      }
    }

    // 4. Scan history list (newest to oldest)
    for (let i = targetMessages.length - 1; i >= 0; i--) {
      const m = targetMessages[i];
      if (m.role === 'assistant') {
        if (m.content.includes('|||compare-')) continue; // skip comparison blocks
        const match = m.content.match(/```(html|css|js|javascript|jsx|tsx|vue|python|json)\n?([\s\S]*?)(?:```|$)/i);
        if (match) {
          return { lang: match[1], code: match[2], isStreaming: false };
        }
      }
    }
    return null;
  };

  const activeArtifact = detectArtifact();
  const prevHasArtifactRef = useRef(false);

  // Automatically slide open the artifact workspace pane when code is first detected
  useEffect(() => {
    const hasArtifact = activeArtifact !== null;
    if (hasArtifact && !prevHasArtifactRef.current) {
      setArtifactOpen(true);
    }
    prevHasArtifactRef.current = hasArtifact;
  }, [activeArtifact]);

  // Mult-file project compiler
  const compileProjectFiles = () => {
    if (!activeArtifact) return [];
    
    const code = activeArtifact.code;
    const lang = activeArtifact.lang.toLowerCase();

    // Look for file markers like: <!-- file: index.html --> or // file: App.jsx
    const fileCommentRegex = /(?:<!--\s*file:\s*([^\s-->]+)\s*-->|\/\*\s*file:\s*([^\s\*\/]+)\s*\*\/|\/\/\s*file:\s*([^\s\n]+))/g;
    const files = [];
    
    let match;
    const fileMatches = [];
    while ((match = fileCommentRegex.exec(code)) !== null) {
      fileMatches.push({
        name: match[1] || match[2] || match[3],
        index: match.index,
        commentLength: match[0].length
      });
    }

    if (fileMatches.length === 0) {
      // Default to single file based on language
      const ext = (lang === 'javascript' || lang === 'js') ? 'js' : lang === 'python' ? 'py' : lang;
      files.push({
        name: `index.${ext}`,
        content: code.trim(),
        lang
      });
    } else {
      for (let i = 0; i < fileMatches.length; i++) {
        const start = fileMatches[i].index + fileMatches[i].commentLength;
        const end = (i + 1 < fileMatches.length) ? fileMatches[i + 1].index : code.length;
        files.push({
          name: fileMatches[i].name,
          content: code.substring(start, end).trim(),
          lang: fileMatches[i].name.split('.').pop()
        });
      }
    }
    return files;
  };

  const projectFiles = compileProjectFiles();

  // If selected file index is out of bounds, reset it
  useEffect(() => {
    if (selectedFileIndex >= projectFiles.length) {
      setSelectedFileIndex(0);
    }
  }, [projectFiles, selectedFileIndex]);

  // Dynamic Iframe srcDoc assembler
  const getSandboxSrcDoc = () => {
    if (projectFiles.length === 0) return '';
    
    const htmlFile = projectFiles.find(f => f.name.endsWith('.html'));
    const cssFiles = projectFiles.filter(f => f.name.endsWith('.css'));
    const jsFiles = projectFiles.filter(f => f.name.endsWith('.js') || f.name.endsWith('.javascript'));

    if (htmlFile) {
      let documentContent = htmlFile.content;
      
      // Inject CSS contents
      cssFiles.forEach(css => {
        documentContent = documentContent.replace('</head>', `<style>${css.content}</style></head>`);
      });
      // Inject JS contents
      jsFiles.forEach(js => {
        documentContent = documentContent.replace('</body>', `<script>${js.content}</script></body>`);
      });

      return documentContent;
    }

    // Fallback: If it's only a CSS file or JS, render standard envelope page
    const firstFile = projectFiles[0];
    if (firstFile.name.endsWith('.css')) {
      return `<html><head><style>${firstFile.content}</style></head><body><h3>CSS Styling Sandbox</h3><p>Use developer styles.</p></body></html>`;
    }
    if (firstFile.name.endsWith('.js')) {
      return `<html><body><h3>JS Output logs</h3><script>${firstFile.content}</script><p>Check console tools.</p></body></html>`;
    }

    // Fallback: raw HTML
    return firstFile.content;
  };

  // ZIP Exporter
  const handleDownloadZip = async () => {
    if (projectFiles.length === 0) return;
    const zip = new JSZip();
    projectFiles.forEach(file => {
      zip.file(file.name, file.content);
    });

    try {
      const content = await zip.generateAsync({ type: 'blob' });
      const url = window.URL.createObjectURL(content);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'ai-assistant-project.zip';
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert('Failed to generate ZIP project: ' + err.message);
    }
  };

  // Keyboard handles
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSend = () => {
    if (!input.trim() && attachments.length === 0) return;
    sendMessage(input);
    setInput('');
  };

  // Drag and drop attachment uploading
  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    processFiles(files);
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files);
    processFiles(files);
  };

  const processFiles = (files) => {
    files.forEach(file => {
      const reader = new FileReader();
      
      // Determine file format
      const isImage = file.type.startsWith('image/');
      const isText = file.type.startsWith('text/') || 
                     file.name.endsWith('.js') || 
                     file.name.endsWith('.jsx') || 
                     file.name.endsWith('.json') || 
                     file.name.endsWith('.py') ||
                     file.name.endsWith('.css') ||
                     file.name.endsWith('.html');

      if (isImage) {
        reader.onload = (e) => {
          setAttachments(prev => [...prev, {
            name: file.name,
            size: (file.size / 1024).toFixed(1) + ' KB',
            type: file.type,
            data: e.target.result // Base64 url
          }]);
        };
        reader.readAsDataURL(file);
      } else if (isText) {
        reader.onload = (e) => {
          setAttachments(prev => [...prev, {
            name: file.name,
            size: (file.size / 1024).toFixed(1) + ' KB',
            type: file.type,
            textContent: e.target.result
          }]);
        };
        reader.readAsText(file);
      } else {
        // Fallback file attachment meta cards
        reader.onload = () => {
          setAttachments(prev => [...prev, {
            name: file.name,
            size: (file.size / 1024).toFixed(1) + ' KB',
            type: file.type || 'application/octet-stream',
            data: null
          }]);
        };
        reader.readAsArrayBuffer(file);
      }
    });
  };

  const removeAttachment = (idx) => {
    setAttachments(prev => prev.filter((_, i) => i !== idx));
  };

  // Dynamic voice recorder simulator
  const toggleVoiceRecording = () => {
    if (isRecording) {
      // Stopped, generate mock text prompt
      setIsRecording(false);
      setInput(prev => prev ? prev + ' [Audio Transcript]' : 'Explain how JavaScript asynchronous async/await event loops work.');
    } else {
      setIsRecording(true);
      // Fallback: stop automatically after 5s if not clicked
      setTimeout(() => {
        setIsRecording((state) => {
          if (state) {
            setInput(prev => prev ? prev + ' [Audio Transcript]' : 'Build a beautiful responsive sidebar using CSS glassmorphism.');
            return false;
          }
          return false;
        });
      }, 5000);
    }
  };

  // Pinned chat toggle
  const togglePinChat = (chatId, e) => {
    e.stopPropagation();
    setPinnedChats(prev => {
      if (prev.includes(chatId)) {
        return prev.filter(id => id !== chatId);
      } else {
        return [...prev, chatId];
      }
    });
  };

  // Categorize models in dropdown list
  const getCategorizedModels = () => {
    const best = [];
    const other = [];
    models.forEach(model => {
      const meta = getModelMetadata(model.id);
      if (meta.isBest) {
        best.push(model);
      } else {
        other.push(model);
      }
    });
    return { best, other };
  };

  const { best: bestModels, other: otherModels } = getCategorizedModels();

  const selectedModelMeta = getModelMetadata(selectedModel);

  // Suggestions prompt list
  const promptSuggestions = [
    "Build a premium dark SaaS Landing Page with grid, charts and interactive layout.",
    "Explain quantum mechanical computing qubits vs bits with analogies.",
    "Write a full responsive CSS/JS dashboard template with charts.",
    "Draft a professional business request email for project approval."
  ];

  // Search filtered chats
  const filteredChats = chats.filter(c => c.title.toLowerCase().includes(searchQuery.toLowerCase()));
  const pinnedList = filteredChats.filter(c => pinnedChats.includes(c.id));
  const regularList = filteredChats.filter(c => !pinnedChats.includes(c.id));

  return (
    <>
      <div className={`chat-container font-size-${fontSize}`}>
        
        {/* Mobile Sidebar Overlay */}
        <div
          className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`}
          onClick={() => setSidebarOpen(false)}
        ></div>

        {/* Collapsible Left Sidebar */}
        <div className={`sidebar ${sidebarOpen ? 'open' : 'collapsed'}`}>
          <div className="sidebar-header">
            <div className="logo-area">
              <div className="logo-icon">V</div>
              <span>Vyron AI</span>
            </div>
            <button className="utility-icon-btn" onClick={() => setSidebarOpen(false)}>
              <PanelLeftClose size={18} />
            </button>
          </div>

          <div className="search-chats-container">
            <input
              type="text"
              className="search-chats-input"
              placeholder="Search chat history..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <button className="new-chat-btn" onClick={() => { createNewChat(); }}>
            <Plus size={16} /> New Chat
          </button>

          <div className="sidebar-scroll-area">
            {/* Pinned Chats */}
            {pinnedList.length > 0 && (
              <div>
                <div className="sidebar-section-title">Pinned Chats</div>
                <div className="chat-list">
                  {pinnedList.map(c => (
                    <div
                      key={c.id}
                      className={`chat-item ${activeChatId === c.id ? 'active' : ''}`}
                      onClick={() => selectChat(c.id)}
                    >
                      <div className="chat-title-group">
                        <Pin size={12} style={{ color: '#f59e0b', transform: 'rotate(45deg)' }} />
                        <span className="chat-title">{c.title}</span>
                      </div>
                      <div className="chat-item-actions">
                        <button className="pin-chat-btn" onClick={(e) => togglePinChat(c.id, e)}>
                          <X size={12} />
                        </button>
                        <button className="delete-chat-btn" onClick={(e) => { e.stopPropagation(); deleteChat(c.id); }}>
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Recent History Chats */}
            <div>
              <div className="sidebar-section-title">Recent Chats</div>
              <div className="chat-list">
                {isLoadingChats && chats.length === 0 ? (
                  <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12.5px' }}>
                    Loading chats...
                  </div>
                ) : regularList.length === 0 ? (
                  <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12px' }}>
                    No chats found
                  </div>
                ) : (
                  regularList.map(c => (
                    <div
                      key={c.id}
                      className={`chat-item ${activeChatId === c.id ? 'active' : ''}`}
                      onClick={() => selectChat(c.id)}
                    >
                      <div className="chat-title-group">
                        <Bot size={13} style={{ color: 'var(--border-focus)' }} />
                        <span className="chat-title">{c.title}</span>
                      </div>
                      <div className="chat-item-actions">
                        <button className="pin-chat-btn" onClick={(e) => togglePinChat(c.id, e)} title="Pin Chat">
                          <Pin size={12} />
                        </button>
                        <button className="delete-chat-btn" onClick={(e) => { e.stopPropagation(); deleteChat(c.id); }} title="Delete Chat">
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="sidebar-footer">
            <div className="user-profile-bar" onClick={() => setSettingsOpen(true)}>
              <div className="user-avatar">
                {user?.username ? user.username.slice(0, 2).toUpperCase() : 'US'}
              </div>
              <div className="user-name-group">
                <span className="user-name">{user?.username || 'User Profile'}</span>
                <span className="user-role">{user?.email}</span>
              </div>
              <Settings size={14} style={{ color: 'var(--text-muted)' }} />
            </div>
            
            <button className="logout-btn" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }} onClick={logout}>
              <LogOut size={13} /> Log Out
            </button>
          </div>
        </div>

        {/* Main Panel Wrapper */}
        <div className="main-chat-wrapper">
          
          {/* Float button to open collapsed sidebar */}
          {!sidebarOpen && (
            <button className="sidebar-trigger-float" onClick={() => setSidebarOpen(true)}>
              <PanelLeftOpen size={16} />
            </button>
          )}

          <div className={`main-chat ${artifactOpen && activeArtifact ? 'hidden-on-mobile' : ''}`}>
            
            {/* Top Workspace Bar */}
            <div className="top-bar">
              <div className="workspace-actions">
                <button
                  className={`workspace-tab-btn ${layoutMode === 'single' ? 'active' : ''}`}
                  onClick={() => setLayoutMode('single')}
                  title="Single Model Chat"
                >
                  <Bot size={14} /> Normal View
                </button>
                <button
                  className={`workspace-tab-btn ${layoutMode === 'compare' ? 'active' : ''}`}
                  onClick={() => setLayoutMode('compare')}
                  title="Compare prompts in parallel"
                >
                  <Shuffle size={14} /> Multi-Model Compare
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {activeArtifact && (
                  <button
                    className="workspace-tab-btn"
                    style={{
                      backgroundColor: artifactOpen ? 'rgba(99, 102, 241, 0.15)' : 'var(--bg-card)',
                      borderColor: artifactOpen ? 'var(--border-focus)' : 'var(--border-light)',
                      color: '#fff'
                    }}
                    onClick={() => setArtifactOpen(!artifactOpen)}
                  >
                    <Code size={14} /> {artifactOpen ? 'Hide Artifact' : 'Show Artifact'}
                  </button>
                )}
              </div>
            </div>

            {/* Workspaces Rendering */}
            <div className="workspace-grid" onDragOver={handleDragOver} onDrop={handleDrop}>
              
              {/* --- SINGLE NORMAL VIEW --- */}
              {layoutMode === 'single' && (
                <div className="workspace-panel">
                  <div className="messages-container">
                    {!activeChatId && messages.length === 0 ? (
                      <div className="welcome-screen">
                        <div className="welcome-logo-container">
                          <div className="welcome-logo">V</div>
                        </div>
                        <h1 className="welcome-title">Vyron AI Assistant</h1>
                        <p className="welcome-subtitle">
                          Chat normally with selected LLMs. When coding or web projects are generated, an interactive preview sandbox will open.
                        </p>
                        
                        <div className="suggestions-grid">
                          {promptSuggestions.map((prompt, idx) => (
                            <div key={idx} className="suggestion-card" onClick={() => setInput(prompt)}>
                              {prompt}
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <>
                        {messages.map((m) => {
                          const compareItems = parseCompareMessage(m.content);
                          if (compareItems) {
                            // Render inline comparison cards
                            return (
                              <div key={m.id} className="message-row assistant">
                                <div className="message-wrapper" style={{ maxWidth: '100%' }}>
                                  <div className="chat-bubble-avatar assistant"><Shuffle size={14} /></div>
                                  <div className="compare-columns-grid">
                                    {compareItems.map((item, index) => {
                                      const meta = getModelMetadata(item.modelId);
                                      return (
                                        <div key={index} className="compare-column-card">
                                          <div className="compare-column-header">
                                            <div className="compare-model-info">
                                              <span className={`model-badge-color ${meta.icon}`}></span>
                                              <span>{meta.name}</span>
                                            </div>
                                          </div>
                                          <div
                                            className="compare-column-content"
                                            dangerouslySetInnerHTML={{ __html: parseMarkdown(item.content) }}
                                          ></div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              </div>
                            );
                          }

                          return (
                            <div key={m.id} className={`message-row ${m.role}`}>
                              <div className="message-wrapper">
                                <div className={`chat-bubble-avatar ${m.role}`}>
                                  {m.role === 'user' ? <User size={14} /> : <Bot size={14} />}
                                </div>
                                <div>
                                  <div
                                    className="message-bubble"
                                    dangerouslySetInnerHTML={{ __html: parseMarkdown(m.content) }}
                                  ></div>
                                  
                                  {/* Bubble micro-interaction control toolbar */}
                                  <div className="bubble-controls">
                                    <button
                                      className="bubble-control-btn"
                                      onClick={() => navigator.clipboard.writeText(m.content)}
                                    >
                                      <Copy size={11} /> Copy
                                    </button>
                                    {m.role === 'user' && (
                                      <button className="bubble-control-btn" onClick={() => setInput(m.content)}>
                                        Edit
                                      </button>
                                    )}
                                    {m.role === 'assistant' && (
                                      <button className="bubble-control-btn" onClick={() => sendMessage(messages[messages.length - 2]?.content || '')}>
                                        Regenerate
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}

                        {/* Streaming Single Response */}
                        {isStreaming && streamingContent && (
                          <div className="message-row assistant">
                            <div className="message-wrapper">
                              <div className="chat-bubble-avatar assistant"><Bot size={14} /></div>
                              <div className="message-bubble">
                                <span dangerouslySetInnerHTML={{ __html: parseMarkdown(streamingContent) }}></span>
                                <span className="streaming-cursor"></span>
                              </div>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                    <div ref={messagesEndRef} />
                  </div>
                </div>
              )}

              {/* --- SPLIT SCREEN VIEW --- */}
              {layoutMode === 'split' && (
                <>
                  {/* Left Column Viewport */}
                  <div
                    className={`workspace-panel ${focusedPanel === 'left' ? 'active-focus' : ''}`}
                    onClick={() => setFocusedPanel('left')}
                  >
                    <div className="panel-header-badge active">
                      <div className="panel-title">
                        <Bot size={13} />
                        <span>Left Panel: {chats.find(c => c.id === leftChatId)?.title || 'Unselected Chat'}</span>
                      </div>
                      <select
                        style={{ background: 'none', border: 'none', color: '#fff', fontSize: '11px', outline: 'none', cursor: 'pointer' }}
                        value={leftChatId || ''}
                        onChange={(e) => setLeftChatId(e.target.value)}
                      >
                        <option value="" style={{ background: '#000' }}>Select Chat...</option>
                        {chats.map(c => (
                          <option key={c.id} value={c.id} style={{ background: '#000' }}>{c.title}</option>
                        ))}
                      </select>
                    </div>

                    <div className="messages-container">
                      {leftMessages.length === 0 ? (
                        <div className="welcome-screen">
                          <p style={{ color: 'var(--text-muted)' }}>Left Screen Empty. Focus here to chat.</p>
                        </div>
                      ) : (
                        leftMessages.map(m => (
                          <div key={m.id} className={`message-row ${m.role}`}>
                            <div className="message-wrapper">
                              <div className={`chat-bubble-avatar ${m.role}`}>
                                {m.role === 'user' ? <User size={13} /> : <Bot size={13} />}
                              </div>
                              <div className="message-bubble" dangerouslySetInnerHTML={{ __html: parseMarkdown(m.content) }}></div>
                            </div>
                          </div>
                        ))
                      )}
                      {isStreaming && focusedPanel === 'left' && leftStreamingContent && (
                        <div className="message-row assistant">
                          <div className="message-wrapper">
                            <div className="chat-bubble-avatar assistant"><Bot size={13} /></div>
                            <div className="message-bubble">
                              <span dangerouslySetInnerHTML={{ __html: parseMarkdown(leftStreamingContent) }}></span>
                              <span className="streaming-cursor"></span>
                            </div>
                          </div>
                        </div>
                      )}
                      <div ref={leftMessagesEndRef} />
                    </div>
                  </div>

                  {/* Right Column Viewport */}
                  <div
                    className={`workspace-panel ${focusedPanel === 'right' ? 'active-focus' : ''}`}
                    onClick={() => setFocusedPanel('right')}
                  >
                    <div className="panel-header-badge active">
                      <div className="panel-title">
                        <Bot size={13} />
                        <span>Right Panel: {chats.find(c => c.id === rightChatId)?.title || 'Unselected Chat'}</span>
                      </div>
                      <select
                        style={{ background: 'none', border: 'none', color: '#fff', fontSize: '11px', outline: 'none', cursor: 'pointer' }}
                        value={rightChatId || ''}
                        onChange={(e) => setRightChatId(e.target.value)}
                      >
                        <option value="" style={{ background: '#000' }}>Select Chat...</option>
                        {chats.map(c => (
                          <option key={c.id} value={c.id} style={{ background: '#000' }}>{c.title}</option>
                        ))}
                      </select>
                    </div>

                    <div className="messages-container">
                      {rightMessages.length === 0 ? (
                        <div className="welcome-screen">
                          <p style={{ color: 'var(--text-muted)' }}>Right Screen Empty. Focus here to chat.</p>
                        </div>
                      ) : (
                        rightMessages.map(m => (
                          <div key={m.id} className={`message-row ${m.role}`}>
                            <div className="message-wrapper">
                              <div className={`chat-bubble-avatar ${m.role}`}>
                                {m.role === 'user' ? <User size={13} /> : <Bot size={13} />}
                              </div>
                              <div className="message-bubble" dangerouslySetInnerHTML={{ __html: parseMarkdown(m.content) }}></div>
                            </div>
                          </div>
                        ))
                      )}
                      {isStreaming && focusedPanel === 'right' && rightStreamingContent && (
                        <div className="message-row assistant">
                          <div className="message-wrapper">
                            <div className="chat-bubble-avatar assistant"><Bot size={13} /></div>
                            <div className="message-bubble">
                              <span dangerouslySetInnerHTML={{ __html: parseMarkdown(rightStreamingContent) }}></span>
                              <span className="streaming-cursor"></span>
                            </div>
                          </div>
                        </div>
                      )}
                      <div ref={rightMessagesEndRef} />
                    </div>
                  </div>
                </>
              )}

              {/* --- PARALLEL MODEL COMPARISON VIEW --- */}
              {layoutMode === 'compare' && (
                <div className="workspace-panel" style={{ display: 'flex', flexDirection: 'column' }}>
                  
                  {/* Pinned 3 slots comparison header */}
                  <div className="compare-slots-header" style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: '12px 16px',
                    borderBottom: '1px solid var(--border-light)',
                    backgroundColor: 'rgba(255, 255, 255, 0.02)',
                    gap: '16px',
                    width: '100%',
                    boxSizing: 'border-box'
                  }}>
                    <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Shuffle size={14} /> Compare:
                    </span>
                    <div style={{ display: 'flex', gap: '12px', flex: 1 }}>
                      {[0, 1, 2].map((slotIndex) => {
                        const currentModelId = comparisonModels[slotIndex] || models[slotIndex]?.id || (models[0] ? models[0].id : '');
                        const meta = getModelMetadata(currentModelId);
                        return (
                          <div key={slotIndex} className="compare-slot-select-wrapper" style={{
                            position: 'relative',
                            flex: 1,
                            maxWidth: '220px'
                          }}>
                            <div style={{
                              position: 'absolute',
                              left: '10px',
                              top: '50%',
                              transform: 'translateY(-50%)',
                              width: '8px',
                              height: '8px',
                              borderRadius: '50%',
                              backgroundColor: meta.icon === 'teal' ? '#10a37f' :
                                             meta.icon === 'orange' ? '#f59e0b' :
                                             meta.icon === 'violet' ? '#8b5cf6' :
                                             meta.icon === 'cyan' ? '#06b6d4' :
                                             meta.icon === 'indigo' ? '#6366f1' :
                                             meta.icon === 'red' ? '#ef4444' : '#71717a',
                              pointerEvents: 'none'
                            }}></div>
                            <select
                              value={currentModelId}
                              onChange={(e) => {
                                const newModels = [...comparisonModels];
                                while(newModels.length < 3) newModels.push('');
                                newModels[slotIndex] = e.target.value;
                                setComparisonModels(newModels);
                              }}
                              style={{
                                width: '100%',
                                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                                border: '1px solid var(--border-light)',
                                borderRadius: '8px',
                                color: 'var(--text-bright)',
                                padding: '8px 28px 8px 24px',
                                fontSize: '13px',
                                fontWeight: '600',
                                cursor: 'pointer',
                                outline: 'none',
                                appearance: 'none',
                                WebkitAppearance: 'none',
                                transition: 'all 0.2s'
                              }}
                              className="compare-slot-select"
                            >
                              {models.map(m => {
                                const mMeta = getModelMetadata(m.id);
                                return (
                                  <option key={m.id} value={m.id} style={{ backgroundColor: '#18181b', color: '#fff' }}>
                                    {mMeta.name}
                                  </option>
                                );
                              })}
                            </select>
                            <ChevronDown size={14} style={{
                              position: 'absolute',
                              right: '10px',
                              top: '50%',
                              transform: 'translateY(-50%)',
                              pointerEvents: 'none',
                              color: 'var(--text-muted)'
                            }} />
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="messages-container" style={{ padding: '16px', flex: 1, overflowY: 'auto' }}>
                    {/* Render Chat History up to comparison */}
                    {messages.map(m => {
                      const compParts = parseCompareMessage(m.content);
                      if (compParts) {
                        return (
                          <div key={m.id} className="message-row assistant">
                            <div className="message-wrapper" style={{ maxWidth: '100%' }}>
                              <div className="chat-bubble-avatar assistant"><Shuffle size={14} /></div>
                              <div className="compare-columns-grid">
                                {compParts.map((item, index) => {
                                  const meta = getModelMetadata(item.modelId);
                                  return (
                                    <div key={index} className="compare-column-card">
                                      <div className="compare-column-header">
                                        <div className="compare-model-info">
                                          <span className={`model-badge-color ${meta.icon}`}></span>
                                          <span>{meta.name}</span>
                                        </div>
                                      </div>
                                      <div
                                        className="compare-column-content"
                                        dangerouslySetInnerHTML={{ __html: parseMarkdown(item.content) }}
                                      ></div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        );
                      }
                      
                      return (
                        <div key={m.id} className={`message-row ${m.role}`}>
                          <div className="message-wrapper">
                            <div className={`chat-bubble-avatar ${m.role}`}>
                              {m.role === 'user' ? <User size={13} /> : <Bot size={13} />}
                            </div>
                            <div className="message-bubble" dangerouslySetInnerHTML={{ __html: parseMarkdown(m.content) }}></div>
                          </div>
                        </div>
                      );
                    })}

                    {/* Active streaming side-by-side columns */}
                    {isStreaming && (
                      <div className="message-row assistant">
                        <div className="message-wrapper" style={{ maxWidth: '100%' }}>
                          <div className="chat-bubble-avatar assistant"><Shuffle size={14} /></div>
                          <div className="compare-columns-grid">
                            {comparisonModels.map((mId, index) => {
                              const meta = getModelMetadata(mId);
                              const state = comparisonResponses[mId] || { content: '', isStreaming: false };
                              return (
                                <div key={`${mId}-${index}`} className={`compare-column-card ${state.isStreaming ? 'streaming' : ''}`}>
                                  <div className="compare-column-header">
                                    <div className="compare-model-info">
                                      <span className={`model-badge-color ${meta.icon}`}></span>
                                      <span>{meta.name}</span>
                                    </div>
                                    {state.isStreaming && <span className="streaming-cursor"></span>}
                                  </div>
                                  <div
                                    className="compare-column-content"
                                    dangerouslySetInnerHTML={{ __html: parseMarkdown(state.content || 'Connecting to provider...') }}
                                  ></div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                    <div ref={messagesEndRef} />
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Input Panel */}
            <div className="bottom-container">
              <div className="input-panel-container">
                
                {/* Drag and Drop attachments queue overlay */}
                {attachments.length > 0 && (
                  <div className="attachments-preview-queue">
                    {attachments.map((att, index) => (
                      <div key={index} className="attachment-preview-card">
                        {att.data ? (
                          <Image size={14} style={{ color: '#3b82f6' }} />
                        ) : (
                          <FileText size={14} style={{ color: '#10a37f' }} />
                        )}
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                          {att.name} ({att.size})
                        </span>
                        <button className="attachment-remove-btn" onClick={() => removeAttachment(index)}>
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="input-bar">
                  
                  {/* Dynamic waveform mockup for recording active state */}
                  {isRecording && (
                    <div className="voice-waveform-overlay">
                      <div className="voice-wave-bar"></div>
                      <div className="voice-wave-bar"></div>
                      <div className="voice-wave-bar"></div>
                      <div className="voice-wave-bar"></div>
                      <div className="voice-wave-bar"></div>
                      <div className="voice-wave-bar"></div>
                      <span className="voice-wave-text">Listening to voice input...</span>
                      <button className="voice-wave-cancel-btn" onClick={() => setIsRecording(false)}>Cancel</button>
                    </div>
                  )}

                  <div className="input-top-toolbar">
                    <div className="input-selector-group">
                      
                      {/* Premium Model Picker Badge Trigger */}
                      {layoutMode !== 'compare' && (
                        <div
                          className="premium-model-picker"
                          onClick={() => setModelPickerOpen(!modelPickerOpen)}
                          ref={dropdownRef}
                        >
                          <span className={`model-badge-color ${selectedModelMeta.icon}`}></span>
                          <span className="model-badge-label">{selectedModelMeta.name}</span>
                          <span className="model-badge-tier">{selectedModelMeta.type}</span>
                          <ChevronDown size={14} style={{ color: 'var(--text-muted)' }} />

                          {/* Dropdown Menu Portal */}
                          {modelPickerOpen && (
                            <div className="dropdown-menu-portal" style={{ left: 0, bottom: '36px' }}>
                              <div className="dropdown-category-title">Recommended Models</div>
                              {bestModels.map(m => {
                                const meta = getModelMetadata(m.id);
                                return (
                                  <div
                                    key={m.id}
                                    className={`dropdown-item ${selectedModel === m.id ? 'selected' : ''}`}
                                    onClick={(e) => { e.stopPropagation(); setSelectedModel(m.id); setModelPickerOpen(false); }}
                                  >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                      <span className={`model-badge-color ${meta.icon}`}></span>
                                      <span>{meta.name}</span>
                                    </div>
                                    {selectedModel === m.id && <Check size={12} />}
                                  </div>
                                );
                              })}
                              
                              {otherModels.length > 0 && (
                                <>
                                  <div className="dropdown-divider"></div>
                                  <div className="dropdown-category-title">More Models</div>
                                  <div style={{ maxHeight: '180px', overflowY: 'auto' }}>
                                    {otherModels.map(m => {
                                      const meta = getModelMetadata(m.id);
                                      return (
                                        <div
                                          key={m.id}
                                          className={`dropdown-item ${selectedModel === m.id ? 'selected' : ''}`}
                                          onClick={(e) => { e.stopPropagation(); setSelectedModel(m.id); setModelPickerOpen(false); }}
                                        >
                                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <span className={`model-badge-color ${meta.icon}`}></span>
                                            <span style={{ fontSize: '12px' }}>{meta.name}</span>
                                          </div>
                                          {selectedModel === m.id && <Check size={11} />}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Split target column dropdown (Only in Split layout Mode) */}
                      {layoutMode === 'split' && (
                        <select
                          className="panel-target-picker"
                          value={focusedPanel}
                          onChange={(e) => setFocusedPanel(e.target.value)}
                        >
                          <option value="left">Send to Left</option>
                          <option value="right">Send to Right</option>
                          <option value="both">Send to Both</option>
                        </select>
                      )}
                    </div>
                  </div>

                  <div className="input-middle-row">
                    <textarea
                      ref={textareaRef}
                      className="chat-textarea"
                      placeholder={isStreaming ? "AI is typing response..." : "Message Vyron AI Assistant..."}
                      rows={1}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      disabled={isStreaming}
                    />
                  </div>

                  <div className="input-bottom-toolbar">
                    <div className="input-utility-buttons">
                      <label className="utility-icon-btn" title="Attach Files (Drag & Drop supported)">
                        <input
                          type="file"
                          multiple
                          onChange={handleFileChange}
                          style={{ display: 'none' }}
                        />
                        <Paperclip size={16} />
                      </label>
                      <button className="utility-icon-btn" onClick={toggleVoiceRecording} title="Voice Transcription">
                        <Mic size={16} />
                      </button>
                    </div>

                    <div>
                      {isStreaming ? (
                        <button className="stop-button" onClick={stopStreaming}>
                          <Square size={13} fill="#fff" /> Stop Generating
                        </button>
                      ) : (
                        <button
                          className="send-button"
                          onClick={handleSend}
                          disabled={!input.trim() && attachments.length === 0}
                        >
                          <Send size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Side Workspace Artifact Sandbox Panel */}
          {artifactOpen && activeArtifact && (
            <div className={`artifact-pane ${artifactIsMaximized ? 'maximized' : ''}`}>
              <div className="artifact-header">
                
                {/* Window control elements */}
                <div className="artifact-window-controls">
                  <span className="dot red" onClick={() => setArtifactOpen(false)} title="Close Pane"></span>
                  <span className="dot yellow" title="Interactive Workspace"></span>
                  <span
                    className="dot green"
                    onClick={() => setArtifactIsMaximized(!artifactIsMaximized)}
                    title={artifactIsMaximized ? "Restore Grid Layout" : "Maximize panel full width"}
                  ></span>
                </div>

                <div className="artifact-tabs-group">
                  <button
                    className={`artifact-tab-btn ${artifactTab === 'preview' ? 'active' : ''}`}
                    onClick={() => setArtifactTab('preview')}
                  >
                    <Play size={13} /> Preview
                  </button>
                  <button
                    className={`artifact-tab-btn ${artifactTab === 'code' ? 'active' : ''}`}
                    onClick={() => setArtifactTab('code')}
                  >
                    <Code size={13} /> Code Code
                  </button>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button className="artifact-icon-btn" onClick={handleDownloadZip} title="Download Project Files as ZIP">
                    <Download size={14} />
                  </button>
                  <button className="artifact-icon-btn" onClick={() => setArtifactOpen(false)}>
                    <X size={15} />
                  </button>
                </div>
              </div>

              {/* Artifact Sandbox Panel Body Content */}
              <div className="artifact-content">
                {artifactTab === 'preview' ? (
                  <div className="preview-sandbox-container">
                    
                    {/* Live interactive address bar */}
                    <div className="address-bar-row">
                      <Globe size={13} style={{ color: '#10a37f' }} />
                      <span className="address-bar-text">http://localhost:5173/sandbox-preview</span>
                      
                      <button
                        className="artifact-icon-btn"
                        onClick={() => {
                          const iframe = document.getElementById('sandbox-iframe');
                          if (iframe) iframe.srcdoc = getSandboxSrcDoc();
                        }}
                        title="Reload Sandbox Frame"
                      >
                        <RefreshCw size={12} />
                      </button>
                      
                      <button
                        className="artifact-icon-btn"
                        onClick={() => setIframeLayout(prev => prev === 'desktop' ? 'mobile' : 'desktop')}
                        title={iframeLayout === 'desktop' ? 'Switch to mobile width (375px)' : 'Switch to full desktop width'}
                      >
                        <Smartphone size={12} />
                      </button>

                      <button
                        className="artifact-icon-btn"
                        onClick={() => {
                          const newWin = window.open();
                          if (newWin) newWin.document.write(getSandboxSrcDoc());
                        }}
                        title="Open output page in new browser window tab"
                      >
                        <ExternalLink size={12} />
                      </button>
                    </div>

                    <div className={`iframe-sandbox-wrapper ${iframeLayout === 'mobile' ? 'mobile-layout' : ''}`}>
                      <iframe
                        id="sandbox-iframe"
                        title="Live App Viewport"
                        className="iframe-sandbox"
                        srcDoc={getSandboxSrcDoc()}
                        sandbox="allow-scripts"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="code-viewer-layout">
                    {/* File Explorer left list */}
                    <div className="file-explorer-sidebar">
                      <div className="dropdown-category-title" style={{ paddingLeft: '4px' }}>Project Explorer</div>
                      {projectFiles.map((file, idx) => (
                        <div
                          key={idx}
                          className={`explorer-file-item ${selectedFileIndex === idx ? 'active' : ''}`}
                          onClick={() => setSelectedFileIndex(idx)}
                        >
                          <FileText size={12} />
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {file.name}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Active File contents browser */}
                    <div className="code-viewer-area">
                      <div className="code-viewer-toolbar">
                        <span>{projectFiles[selectedFileIndex]?.name || 'Source Output'}</span>
                        <button
                          className="copy-code-btn"
                          onClick={() => {
                            navigator.clipboard.writeText(projectFiles[selectedFileIndex]?.content || '');
                            alert('File content copied to clipboard.');
                          }}
                        >
                          <Copy size={11} /> Copy File
                        </button>
                      </div>
                      <pre className="code-viewer-pre">
                        <code>{projectFiles[selectedFileIndex]?.content}</code>
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Dynamic Global Settings Configurations Modal */}
        {settingsOpen && (
          <div className="modal-overlay" onClick={() => setSettingsOpen(false)}>
            <div className="modal-card" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <span className="modal-title">SaaS Workspace Configurations</span>
                <button className="modal-close-btn" onClick={() => setSettingsOpen(false)}>✕</button>
              </div>

              <div className="modal-body">
                <div className="settings-group">
                  <label className="settings-label">Workspace UI Theme</label>
                  <select
                    className="settings-select"
                    value={theme}
                    onChange={(e) => setTheme(e.target.value)}
                  >
                    <option value="dark">Premium Dark (Default)</option>
                    <option value="light">Vanilla Light</option>
                    <option value="cyberpunk">Cyberpunk Neon</option>
                  </select>
                </div>

                <div className="settings-group">
                  <label className="settings-label">Chat Message Font Size</label>
                  <select
                    className="settings-select"
                    value={fontSize}
                    onChange={(e) => setFontSize(e.target.value)}
                  >
                    <option value="small">Comfortable (Small)</option>
                    <option value="medium">Default (Medium)</option>
                    <option value="large">Spacious (Large)</option>
                  </select>
                </div>

                <div className="settings-group">
                  <label className="settings-label">Client API Key Override</label>
                  <p className="settings-description">Input custom OpenRouter or OpenAI keys to override the default backend completions.</p>
                  <input
                    type="password"
                    className="settings-input"
                    placeholder="sk-or-v1-..."
                    value={customApiKey}
                    onChange={(e) => setCustomApiKey(e.target.value)}
                  />
                </div>

                <div className="settings-group">
                  <label className="settings-label">Custom System Prompt</label>
                  <p className="settings-description">Customise system instructions injected at the top of completions queries.</p>
                  <textarea
                    rows={3}
                    className="settings-input"
                    placeholder="You are an expert developer coding HTML/CSS/JS single-page components..."
                    value={customSystemPrompt}
                    onChange={(e) => setCustomSystemPrompt(e.target.value)}
                    style={{ resize: 'vertical' }}
                  />
                </div>

                <div className="settings-toggle-container">
                  <div>
                    <label className="settings-label">AI Conversation Memory</label>
                    <p className="settings-description" style={{ margin: 0 }}>Include past chat histories in prompt streams to give model context.</p>
                  </div>
                  <input
                    type="checkbox"
                    className="settings-toggle-input"
                    checked={memoryEnabled}
                    onChange={(e) => setMemoryEnabled(e.target.checked)}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button className="btn-primary" onClick={() => setSettingsOpen(false)}>Save & Close</button>
              </div>
            </div>
          </div>
        )}

      </div>
    </>
  );
};

export default Chat;
