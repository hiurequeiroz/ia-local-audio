// Chatbot de IA Local - JavaScript
class ChatbotUI {
    constructor() {
        this.messageInput = document.getElementById('message-input');
        this.sendButton = document.getElementById('send-button');
        this.chatMessages = document.getElementById('chat-messages');
        this.modelSelect = document.getElementById('model-select');
        this.downloadButton = document.getElementById('download-model');
        this.clearButton = document.getElementById('clear-chat');
        this.exportButton = document.getElementById('export-chat');
        this.clearPdfsButton = document.getElementById('clear-pdfs');
        this.clearAudiosButton = document.getElementById('clear-audios');
        this.loadingOverlay = document.getElementById('loading-overlay');
        this.connectionStatus = document.getElementById('connection-status');
        this.connectionText = document.getElementById('connection-text');
        this.modelInfo = document.getElementById('model-info');
        this.fileStatus = document.getElementById('file-status');
        this.fileInfo = document.getElementById('file-info');
        
        // Upload elements
        this.uploadPdfBtn = document.getElementById('upload-pdf-btn');
        this.uploadAudioBtn = document.getElementById('upload-audio-btn');
        this.uploadModal = document.getElementById('upload-modal');
        this.closeModal = document.getElementById('close-modal');
        this.modalFileInput = document.getElementById('modal-file-input');
        this.modalSelectBtn = document.getElementById('modal-select-btn');
        this.modalUploadZone = document.getElementById('modal-upload-zone');
        this.uploadProgress = document.getElementById('upload-progress');
        this.progressFill = document.getElementById('progress-fill');
        this.progressText = document.getElementById('progress-text');
        
        // Tab elements
        this.tabBtns = document.querySelectorAll('.tab-btn');
        this.contentPanels = document.querySelectorAll('.content-panel');
        
        // List elements
        this.pdfList = document.getElementById('pdf-list');
        this.audioList = document.getElementById('audio-list');
        
        this.activePdfHash = null;
        this.activeAudioHash = null;
        this.pdfs = [];
        this.audios = [];
        
        this.setupEventListeners();
        this.checkConnection();
        this.loadAvailableModels();
        this.loadPDFs();
        this.loadAudios();
    }

    setupEventListeners() {
        // Enviar mensagem
        this.sendButton.addEventListener('click', () => this.sendMessage());
        this.messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });

        // Baixar modelo
        this.downloadButton.addEventListener('click', () => this.downloadModel());

        // Limpar chat
        this.clearButton.addEventListener('click', () => this.clearChat());

        // Exportar histórico
        this.exportButton.addEventListener('click', () => this.exportChat());

        // Limpar arquivos
        this.clearPdfsButton.addEventListener('click', () => this.clearPDFs());
        this.clearAudiosButton.addEventListener('click', () => this.clearAudios());

        // Auto-resize do textarea
        this.messageInput.addEventListener('input', () => {
            this.autoResizeTextarea();
        });

        // Focus no textarea ao carregar
        this.messageInput.addEventListener('focus', () => {
            this.autoResizeTextarea();
        });

        // Upload buttons
        this.uploadPdfBtn.addEventListener('click', () => this.showUploadModal('pdf'));
        this.uploadAudioBtn.addEventListener('click', () => this.showUploadModal('audio'));
        this.closeModal.addEventListener('click', () => this.hideUploadModal());
        this.modalSelectBtn.addEventListener('click', () => this.modalFileInput.click());
        this.modalFileInput.addEventListener('change', (e) => this.handleFileUpload(e));

        // Tab switching
        this.tabBtns.forEach(btn => {
            btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
        });

        // Drag and drop
        this.modalUploadZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            this.modalUploadZone.classList.add('dragover');
        });

        this.modalUploadZone.addEventListener('dragleave', (e) => {
            e.preventDefault();
            this.modalUploadZone.classList.remove('dragover');
        });

        this.modalUploadZone.addEventListener('drop', (e) => {
            e.preventDefault();
            this.modalUploadZone.classList.remove('dragover');
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                this.uploadFile(files[0]);
            } else {
                this.addMessage('❌ Por favor, selecione um arquivo válido.', 'system');
            }
        });

        // Modal backdrop click
        this.uploadModal.addEventListener('click', (e) => {
            if (e.target === this.uploadModal) {
                this.hideUploadModal();
            }
        });
    }

    switchTab(tabName) {
        // Update tab buttons
        this.tabBtns.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });

        // Update content panels
        this.contentPanels.forEach(panel => {
            panel.classList.toggle('active', panel.id === `${tabName}-panel`);
        });
    }

    async checkConnection() {
        try {
            const response = await fetch('/api/health');
            const data = await response.json();
            
            if (data.ollama === 'connected') {
                this.connectionStatus.classList.add('connected');
                this.connectionText.textContent = 'Conectado';
                this.modelInfo.textContent = `Modelo: ${this.modelSelect.value}`;
            } else {
                this.connectionStatus.classList.remove('connected');
                this.connectionText.textContent = 'Desconectado';
                this.modelInfo.textContent = 'Modelo: Indisponível';
            }
        } catch (error) {
            this.connectionStatus.classList.remove('connected');
            this.connectionText.textContent = 'Erro de conexão';
            this.modelInfo.textContent = 'Modelo: Indisponível';
        }
    }

    async loadAvailableModels() {
        try {
            const response = await fetch('/api/models');
            const data = await response.json();
            
            if (data.models && data.models.length > 0) {
                this.modelSelect.innerHTML = '';
                data.models.forEach(model => {
                    const option = document.createElement('option');
                    option.value = model;
                    option.textContent = model;
                    this.modelSelect.appendChild(option);
                });
            }
        } catch (error) {
            console.error('Erro ao carregar modelos:', error);
        }
    }

    async loadPDFs() {
        try {
            const response = await fetch('/api/pdfs');
            const data = await response.json();
            
            if (data.pdfs) {
                this.pdfs = data.pdfs;
                this.renderPDFList();
            }
        } catch (error) {
            console.error('Erro ao carregar PDFs:', error);
        }
    }

    async loadAudios() {
        try {
            const response = await fetch('/api/audios');
            const data = await response.json();
            
            if (data.audios) {
                this.audios = data.audios;
                this.renderAudioList();
            }
        } catch (error) {
            console.error('Erro ao carregar áudios:', error);
        }
    }

    renderPDFList() {
        if (this.pdfs.length === 0) {
            this.pdfList.innerHTML = `
                <div class="pdf-empty">
                    <i class="fas fa-file-pdf"></i>
                    <p>Nenhum PDF carregado</p>
                    <small>Faça upload de um PDF para adicionar contexto ao chat</small>
                </div>
            `;
            return;
        }

        this.pdfList.innerHTML = this.pdfs.map(pdf => {
            const methodIcon = pdf.extraction_method === 'ocr' ? 'fas fa-eye' : 'fas fa-file-text';
            const methodText = pdf.extraction_method === 'ocr' ? 'OCR' : 'Texto';
            const methodClass = pdf.extraction_method === 'ocr' ? 'ocr' : 'text';
            const imageBased = pdf.is_image_based ? ' (Imagem)' : '';
            
            return `
                <div class="pdf-item ${pdf.hash === this.activePdfHash ? 'active' : ''}" data-hash="${pdf.hash}">
                    <div class="pdf-item-header">
                        <div>
                            <div class="pdf-item-title">
                                ${pdf.name}
                                <span class="pdf-method ${methodClass}" title="Método de extração: ${methodText}${imageBased}">
                                    <i class="${methodIcon}"></i> ${methodText}
                                </span>
                            </div>
                            <div class="pdf-item-meta">
                                <span><i class="fas fa-file"></i> ${this.formatFileSize(pdf.size)}</span>
                                <span><i class="fas fa-copy"></i> ${pdf.pages} páginas</span>
                                <span><i class="fas fa-text-width"></i> ${this.formatTextLength(pdf.text_length)}</span>
                            </div>
                        </div>
                        <div class="pdf-item-actions">
                            <button class="pdf-action-btn delete" onclick="chatbot.deletePDF('${pdf.hash}')" title="Remover PDF">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        // Add click listeners
        this.pdfList.querySelectorAll('.pdf-item').forEach(item => {
            item.addEventListener('click', (e) => {
                if (!e.target.closest('.pdf-action-btn')) {
                    const hash = item.dataset.hash;
                    this.setActivePDF(hash);
                }
            });
        });
    }

    renderAudioList() {
        if (this.audios.length === 0) {
            this.audioList.innerHTML = `
                <div class="audio-empty">
                    <i class="fas fa-microphone"></i>
                    <p>Nenhum áudio carregado</p>
                    <small>Faça upload de um áudio para transcrição automática</small>
                </div>
            `;
            return;
        }

        this.audioList.innerHTML = this.audios.map(audio => {
            const methodIcon = audio.transcription_method === 'whisper' ? 'fas fa-brain' : 'fas fa-microphone';
            const methodText = audio.transcription_method === 'whisper' ? 'Whisper' : 'SpeechRecognition';
            const methodClass = audio.transcription_method === 'whisper' ? 'whisper' : 'speech';
            
            return `
                <div class="audio-item ${audio.hash === this.activeAudioHash ? 'active' : ''}" data-hash="${audio.hash}">
                    <div class="audio-item-header">
                        <div>
                            <div class="audio-item-title">
                                ${audio.name}
                                <span class="audio-method ${methodClass}" title="Método de transcrição: ${methodText}">
                                    <i class="${methodIcon}"></i> ${methodText}
                                </span>
                            </div>
                            <div class="audio-item-meta">
                                <span><i class="fas fa-file"></i> ${this.formatFileSize(audio.size)}</span>
                                <span><i class="fas fa-clock"></i> ${this.formatDuration(audio.duration)}</span>
                                <span><i class="fas fa-text-width"></i> ${this.formatTextLength(audio.text_length)}</span>
                                <span><i class="fas fa-music"></i> ${audio.format}</span>
                            </div>
                        </div>
                        <div class="audio-item-actions">
                            <button class="audio-action-btn delete" onclick="chatbot.deleteAudio('${audio.hash}')" title="Remover áudio">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        // Add click listeners
        this.audioList.querySelectorAll('.audio-item').forEach(item => {
            item.addEventListener('click', (e) => {
                if (!e.target.closest('.audio-action-btn')) {
                    const hash = item.dataset.hash;
                    this.setActiveAudio(hash);
                }
            });
        });
    }

    setActivePDF(hash) {
        this.activePdfHash = hash;
        this.renderPDFList();
        this.updateFileStatus();
        
        // Add system message about active PDF
        const pdf = this.pdfs.find(p => p.hash === hash);
        if (pdf) {
            const methodInfo = pdf.extraction_method === 'ocr' ? ' (processado com OCR)' : '';
            this.addMessage(`📄 PDF ativo: "${pdf.name}"${methodInfo} - Agora a IA responderá baseada neste documento.`, 'system');
        }
    }

    setActiveAudio(hash) {
        this.activeAudioHash = hash;
        this.renderAudioList();
        this.updateFileStatus();
        
        // Add system message about active audio
        const audio = this.audios.find(a => a.hash === hash);
        if (audio) {
            const methodInfo = audio.transcription_method === 'whisper' ? ' (transcrito com Whisper)' : ' (transcrito com SpeechRecognition)';
            this.addMessage(`🎵 Áudio ativo: "${audio.name}"${methodInfo} - Agora a IA responderá baseada nesta transcrição.`, 'system');
        }
    }

    updateFileStatus() {
        if (this.activePdfHash || this.activeAudioHash) {
            let activeFile = null;
            let fileType = '';
            
            if (this.activePdfHash) {
                activeFile = this.pdfs.find(pdf => pdf.hash === this.activePdfHash);
                fileType = 'PDF';
            } else if (this.activeAudioHash) {
                activeFile = this.audios.find(audio => audio.hash === this.activeAudioHash);
                fileType = 'Áudio';
            }
            
            if (activeFile) {
                this.fileStatus.style.display = 'block';
                this.fileInfo.textContent = `${fileType} ativo: ${activeFile.name}`;
                this.fileStatus.querySelector('.status-content').classList.add('active');
            }
        } else {
            this.fileStatus.style.display = 'none';
            this.fileStatus.querySelector('.status-content').classList.remove('active');
        }
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    formatTextLength(length) {
        if (length < 1000) return length + ' chars';
        return (length / 1000).toFixed(1) + 'k chars';
    }

    formatDuration(seconds) {
        if (seconds < 60) return `${Math.round(seconds)}s`;
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = Math.round(seconds % 60);
        return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
    }

    showUploadModal(type) {
        this.uploadModal.classList.remove('hidden');
        this.currentUploadType = type;
    }

    hideUploadModal() {
        this.uploadModal.classList.add('hidden');
        this.modalUploadZone.style.display = 'block';
        this.uploadProgress.style.display = 'none';
        this.modalFileInput.value = '';
    }

    handleFileUpload(event) {
        const file = event.target.files[0];
        if (file) {
            this.uploadFile(file);
        }
    }

    async uploadFile(file) {
        // Validar tamanho do arquivo (100MB)
        const maxSize = 100 * 1024 * 1024; // 100MB
        if (file.size > maxSize) {
            this.addMessage(`❌ Arquivo muito grande. Limite máximo: 100MB. Arquivo: ${this.formatFileSize(file.size)}`, 'system');
            return;
        }

        // Determinar tipo de arquivo
        const isPDF = file.type === 'application/pdf';
        const isAudio = file.type.startsWith('audio/') || ['mp3', 'wav', 'm4a', 'flac', 'ogg', 'aac', 'wma'].includes(file.name.split('.').pop().toLowerCase());

        if (!isPDF && !isAudio) {
            this.addMessage('❌ Por favor, selecione apenas arquivos PDF ou áudio.', 'system');
            return;
        }

        this.hideUploadModal();
        this.showLoading();
        
        const formData = new FormData();
        const fieldName = isPDF ? 'pdf' : 'audio';
        formData.append(fieldName, file);
        
        try {
            const endpoint = isPDF ? '/api/pdfs' : '/api/audios';
            const response = await fetch(endpoint, {
                method: 'POST',
                body: formData
            });
            
            const data = await response.json();
            
            if (response.ok) {
                const fileType = isPDF ? 'PDF' : 'Áudio';
                this.addMessage(`✅ ${fileType} "${file.name}" processado com sucesso!`, 'system');
                
                if (isPDF) {
                    await this.loadPDFs();
                } else {
                    await this.loadAudios();
                }
            } else {
                this.addMessage(`❌ Erro ao processar arquivo: ${data.error}`, 'system');
            }
        } catch (error) {
            this.addMessage('❌ Erro de conexão ao processar arquivo', 'system');
        } finally {
            this.hideLoading();
        }
    }

    async deletePDF(hash) {
        if (!confirm('Tem certeza que deseja remover este PDF?')) {
            return;
        }

        try {
            const response = await fetch(`/api/pdfs/${hash}`, {
                method: 'DELETE'
            });

            const data = await response.json();

            if (response.ok) {
                this.addMessage(`✅ ${data.message}`, 'system');
                
                // Remove from active if it was active
                if (this.activePdfHash === hash) {
                    this.activePdfHash = null;
                    this.updateFileStatus();
                }
                
                this.loadPDFs();
            } else {
                this.addMessage(`❌ Erro: ${data.error}`, 'system');
            }
        } catch (error) {
            this.addMessage('❌ Erro ao remover PDF', 'system');
        }
    }

    async deleteAudio(hash) {
        if (!confirm('Tem certeza que deseja remover este áudio?')) {
            return;
        }

        try {
            const response = await fetch(`/api/audios/${hash}`, {
                method: 'DELETE'
            });

            const data = await response.json();

            if (response.ok) {
                this.addMessage(`✅ ${data.message}`, 'system');
                
                // Remove from active if it was active
                if (this.activeAudioHash === hash) {
                    this.activeAudioHash = null;
                    this.updateFileStatus();
                }
                
                this.loadAudios();
            } else {
                this.addMessage(`❌ Erro: ${data.error}`, 'system');
            }
        } catch (error) {
            this.addMessage('❌ Erro ao remover áudio', 'system');
        }
    }

    async clearPDFs() {
        if (!confirm('Tem certeza que deseja remover todos os PDFs?')) {
            return;
        }

        try {
            // Remove each PDF
            for (const pdf of this.pdfs) {
                await fetch(`/api/pdfs/${pdf.hash}`, {
                    method: 'DELETE'
                });
            }

            this.activePdfHash = null;
            this.updateFileStatus();
            this.loadPDFs();
            this.addMessage('✅ Todos os PDFs foram removidos.', 'system');
        } catch (error) {
            this.addMessage('❌ Erro ao limpar PDFs', 'system');
        }
    }

    async clearAudios() {
        if (!confirm('Tem certeza que deseja remover todos os áudios?')) {
            return;
        }

        try {
            // Remove each audio
            for (const audio of this.audios) {
                await fetch(`/api/audios/${audio.hash}`, {
                    method: 'DELETE'
                });
            }

            this.activeAudioHash = null;
            this.updateFileStatus();
            this.loadAudios();
            this.addMessage('✅ Todos os áudios foram removidos.', 'system');
        } catch (error) {
            this.addMessage('❌ Erro ao limpar áudios', 'system');
        }
    }

    async sendMessage() {
        const message = this.messageInput.value.trim();
        if (!message) return;

        const selectedModel = this.modelSelect.value;
        
        // Adicionar mensagem do usuário
        this.addMessage(message, 'user');
        this.messageInput.value = '';
        this.autoResizeTextarea();
        
        // Mostrar loading
        this.showLoading();
        
        try {
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    message: message,
                    model: selectedModel,
                    pdf_context: this.activePdfHash,
                    audio_context: this.activeAudioHash
                })
            });

            const data = await response.json();
            
            if (response.ok) {
                this.addMessage(data.response, 'ai');
            } else {
                this.addMessage(`Erro: ${data.error}`, 'system');
            }
        } catch (error) {
            this.addMessage('Erro de conexão. Verifique se o servidor está rodando.', 'system');
        } finally {
            this.hideLoading();
        }
    }

    addMessage(content, type) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${type}`;
        
        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';
        
        let headerIcon, headerText;
        
        if (type === 'ai') {
            headerIcon = 'fas fa-robot';
            headerText = 'Assistente IA';
        } else if (type === 'user') {
            headerIcon = 'fas fa-user';
            headerText = 'Você';
        } else {
            headerIcon = 'fas fa-info-circle';
            headerText = 'Sistema';
        }
        
        contentDiv.innerHTML = `
            <div class="message-header">
                <i class="${headerIcon}"></i>
                <span>${headerText}</span>
            </div>
            <div class="message-body">
                ${this.formatMessage(content)}
            </div>
        `;
        
        messageDiv.appendChild(contentDiv);
        this.chatMessages.appendChild(messageDiv);
        
        // Scroll para a última mensagem com animação suave
        this.scrollToBottom();
    }

    formatMessage(message) {
        // Converter quebras de linha em <br>
        return message.replace(/\n/g, '<br>');
    }

    async downloadModel() {
        const selectedModel = this.modelSelect.value;
        
        this.downloadButton.disabled = true;
        this.downloadButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Baixando...';
        
        try {
            const response = await fetch('/api/download-model', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    model: selectedModel
                })
            });

            const data = await response.json();
            
            if (response.ok) {
                this.addMessage(`✅ ${data.message}`, 'system');
                await this.loadAvailableModels();
            } else {
                this.addMessage(`❌ Erro: ${data.error}`, 'system');
            }
        } catch (error) {
            this.addMessage('❌ Erro ao baixar modelo', 'system');
        } finally {
            this.downloadButton.disabled = false;
            this.downloadButton.innerHTML = '<i class="fas fa-download"></i> Baixar Modelo';
        }
    }

    clearChat() {
        if (confirm('Tem certeza que deseja limpar todo o histórico de conversas?')) {
            // Manter apenas a mensagem de boas-vindas
            const welcomeMessage = this.chatMessages.querySelector('.message.system');
            this.chatMessages.innerHTML = '';
            if (welcomeMessage) {
                this.chatMessages.appendChild(welcomeMessage);
            }
        }
    }

    async exportChat() {
        try {
            const response = await fetch('/api/history');
            const data = await response.json();
            
            if (data.history && data.history.length > 0) {
                const chatText = data.history.map(entry => {
                    const timestamp = new Date(entry.timestamp).toLocaleString('pt-BR');
                    return `[${timestamp}] Usuário: ${entry.user_message}\n[${timestamp}] IA: ${entry.ai_response}\n\n`;
                }).join('');
                
                const blob = new Blob([chatText], { type: 'text/plain;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `chat_history_${new Date().toISOString().split('T')[0]}.txt`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
                
                this.addMessage('✅ Histórico exportado com sucesso!', 'system');
            } else {
                this.addMessage('ℹ️ Nenhum histórico para exportar.', 'system');
            }
        } catch (error) {
            this.addMessage('❌ Erro ao exportar histórico', 'system');
        }
    }

    showLoading() {
        this.loadingOverlay.classList.remove('hidden');
    }

    hideLoading() {
        this.loadingOverlay.classList.add('hidden');
    }

    autoResizeTextarea() {
        this.messageInput.style.height = 'auto';
        this.messageInput.style.height = this.messageInput.scrollHeight + 'px';
    }

    scrollToBottom() {
        this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
    }
}

// Inicializar chatbot quando a página carregar
let chatbot;
document.addEventListener('DOMContentLoaded', () => {
    chatbot = new ChatbotUI();
    
    // Verificar conexão periodicamente
    setInterval(() => {
        if (chatbot) {
            chatbot.checkConnection();
        }
    }, 30000); // Verificar a cada 30 segundos
});