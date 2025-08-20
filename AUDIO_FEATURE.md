# 🎵 Funcionalidade de Transcrição de Áudio

## Visão Geral

A funcionalidade de transcrição de áudio permite que os usuários façam upload de arquivos de áudio e obtenham transcrições automáticas usando IA. O sistema utiliza o modelo Whisper da OpenAI para transcrição de alta precisão, com fallback para SpeechRecognition quando necessário.

## Características Principais

### ✅ Formatos Suportados
- **MP3** (recomendado)
- **WAV**
- **M4A**
- **FLAC**
- **OGG**
- **AAC**
- **WMA**

### 🔧 Tecnologias Utilizadas
- **Whisper**: Modelo de IA da OpenAI para transcrição
- **SpeechRecognition**: Biblioteca Python para reconhecimento de fala
- **FFmpeg**: Conversão automática de formatos de áudio
- **PyTorch**: Framework de machine learning para Whisper
- **Pydub**: Manipulação de áudio

### 📊 Especificações Técnicas
- **Limite de arquivo**: 100MB
- **Qualidade de transcrição**: Alta precisão
- **Idiomas suportados**: Português (nativo), Inglês, Espanhol
- **Tempo de processamento**: 1-3x duração do áudio
- **Cache**: Transcrições são cacheadas para evitar reprocessamento

## Como Funciona

### 1. Upload de Arquivo
```javascript
// Interface permite drag & drop ou seleção manual
const file = event.target.files[0];
const formData = new FormData();
formData.append('audio', file);
```

### 2. Processamento Backend
```python
# audio_processor.py
class AudioProcessor:
    def extract_text_from_audio(self, file_path: str) -> Dict:
        # 1. Extrair metadados
        metadata = self._extract_audio_metadata(file_path)
        
        # 2. Converter para WAV se necessário
        wav_path = self._convert_to_wav(file_path)
        
        # 3. Transcrever com Whisper
        transcription = self._transcribe_with_whisper(wav_path)
        
        # 4. Fallback para SpeechRecognition se necessário
        if not transcription:
            transcription = self._transcribe_with_speech_recognition(wav_path)
        
        return {
            'text': transcription,
            'duration': metadata['duration'],
            'format': metadata['format'],
            'transcription_method': 'whisper'
        }
```

### 3. Conversão de Formato
```python
def _convert_to_wav(self, file_path: str) -> str:
    # Usa FFmpeg para converter qualquer formato para WAV
    cmd = [
        'ffmpeg', '-i', file_path, 
        '-acodec', 'pcm_s16le', 
        '-ar', '16000', 
        '-ac', '1', 
        '-y', temp_wav.name
    ]
```

### 4. Transcrição com Whisper
```python
def _transcribe_with_whisper(self, file_path: str) -> str:
    # Carregamento lazy do modelo
    if self.whisper_model is None:
        self.whisper_model = whisper.load_model("base")
    
    # Transcrição com suporte ao português
    result = self.whisper_model.transcribe(file_path, language="pt")
    return result["text"]
```

## API Endpoints

### Upload de Áudio
```http
POST /api/audios
Content-Type: multipart/form-data

Response:
{
    "message": "Áudio \"arquivo.mp3\" transcrito com sucesso!",
    "audio": {
        "hash": "abc123...",
        "name": "arquivo.mp3",
        "size": 1024000,
        "duration": 120.5,
        "text_length": 1500,
        "format": "MP3",
        "transcription_method": "whisper"
    }
}
```

### Listar Áudios
```http
GET /api/audios

Response:
{
    "audios": [
        {
            "hash": "abc123...",
            "name": "reuniao.mp3",
            "size": 1024000,
            "duration": 120.5,
            "text_length": 1500,
            "processed_at": "2024-01-15T10:30:00",
            "format": "MP3",
            "transcription_method": "whisper"
        }
    ]
}
```

### Obter Contexto do Áudio
```http
GET /api/audios/{hash}/context

Response:
{
    "context": "Contexto do áudio 'reuniao.mp3' (transcrito com Whisper):\nOlá pessoal, bem-vindos à reunião mensal..."
}
```

### Deletar Áudio
```http
DELETE /api/audios/{hash}

Response:
{
    "message": "Áudio removido com sucesso"
}
```

## Interface do Usuário

### Tabs de Navegação
- **PDFs**: Gerenciamento de documentos PDF
- **Áudios**: Gerenciamento de arquivos de áudio

### Upload de Áudio
- Botão dedicado para upload de áudio (🎤)
- Drag & drop de arquivos
- Validação de formato e tamanho
- Barra de progresso durante processamento

### Lista de Áudios
```html
<div class="audio-item">
    <div class="audio-item-header">
        <div class="audio-item-title">
            reuniao.mp3
            <span class="audio-method whisper">
                <i class="fas fa-brain"></i> Whisper
            </span>
        </div>
        <div class="audio-item-meta">
            <span><i class="fas fa-file"></i> 1.0 MB</span>
            <span><i class="fas fa-clock"></i> 2:00</span>
            <span><i class="fas fa-text-width"></i> 1.5k chars</span>
            <span><i class="fas fa-music"></i> MP3</span>
        </div>
    </div>
</div>
```

## Casos de Uso

### 1. Reuniões Comunitárias
```
Upload: gravação_reuniao.mp3 (45 minutos)
Transcrição: "A reunião começou às 19h com a presença de 15 membros..."
Pergunta: "Quais foram as principais decisões tomadas?"
Resposta: "Baseado na transcrição da reunião, as principais decisões foram..."
```

### 2. Entrevistas
```
Upload: entrevista_coordenador.mp3 (30 minutos)
Transcrição: "Entrevista com o coordenador da rede sobre os próximos projetos..."
Pergunta: "Quais são os próximos passos para a expansão da rede?"
Resposta: "Segundo a entrevista, os próximos passos incluem..."
```

### 3. Palestras e Apresentações
```
Upload: palestra_seguranca.mp3 (60 minutos)
Transcrição: "Palestra sobre segurança em redes comunitárias..."
Pergunta: "Quais são as melhores práticas de segurança mencionadas?"
Resposta: "Na palestra foram mencionadas as seguintes práticas..."
```

### 4. Podcasts Locais
```
Upload: podcast_tecnologia.mp3 (90 minutos)
Transcrição: "Episódio sobre novas tecnologias para redes comunitárias..."
Pergunta: "Quais tecnologias foram discutidas no episódio?"
Resposta: "O episódio abordou as seguintes tecnologias..."
```

## Configuração e Instalação

### Dependências Python
```bash
# Instalar dependências de áudio
pip install SpeechRecognition==3.10.0
pip install pydub==0.25.1
pip install ffmpeg-python==0.2.0
pip install whisper==1.1.10
pip install torch==2.1.0
pip install torchaudio==2.1.0
```

### Dependências do Sistema
```bash
# Ubuntu/Debian
sudo apt update
sudo apt install ffmpeg

# CentOS/RHEL
sudo yum install ffmpeg

# macOS
brew install ffmpeg
```

### Configuração Docker
```dockerfile
# Dockerfile
FROM python:3.9-slim

# Instalar FFmpeg
RUN apt-get update && apt-get install -y \
    ffmpeg \
    && rm -rf /var/lib/apt/lists/*

# Instalar dependências Python
COPY requirements.txt .
RUN pip install -r requirements.txt
```

## Performance e Otimização

### Cache Inteligente
```python
# Cache de transcrições para evitar reprocessamento
cache_file = os.path.join(cache_dir, 'audio_cache.json')

def _load_cache(self) -> Dict:
    if os.path.exists(self.cache_file):
        with open(self.cache_file, 'r', encoding='utf-8') as f:
            return json.load(f)
    return {}
```

### Carregamento Lazy do Modelo
```python
# Whisper é carregado apenas quando necessário
self.whisper_model = None

def _transcribe_with_whisper(self, file_path: str) -> str:
    if self.whisper_model is None:
        print("📥 Carregando modelo Whisper...")
        self.whisper_model = whisper.load_model("base")
```

### Limitação de Contexto
```python
def get_audio_context(self, file_hash: str, max_length: int = 2000) -> Optional[str]:
    # Limita o contexto para não sobrecarregar o modelo de IA
    if len(text) > max_length:
        text = text[:max_length] + "..."
```

## Troubleshooting

### Problemas Comuns

#### 1. FFmpeg não encontrado
```bash
# Verificar instalação
ffmpeg -version

# Instalar se necessário
sudo apt install ffmpeg
```

#### 2. Erro de transcrição
```bash
# Verificar logs
docker-compose logs chatbot | grep -i audio

# Verificar dependências
docker-compose exec chatbot pip list | grep whisper
```

#### 3. Arquivo muito grande
```bash
# Verificar limite configurado
grep MAX_CONTENT_LENGTH app.py

# Aumentar limite se necessário
MAX_CONTENT_LENGTH = 200 * 1024 * 1024  # 200MB
```

#### 4. Falha no Whisper
```bash
# Verificar memória disponível
free -h

# Verificar GPU (se disponível)
nvidia-smi

# Usar modelo menor
whisper.load_model("tiny")  # Em vez de "base"
```

### Logs de Debug
```python
# Ativar logs detalhados
import logging
logging.basicConfig(level=logging.DEBUG)

# Logs específicos de áudio
print(f"🎵 Processando transcrição com Whisper para {filename}...")
print(f"✅ Transcrição concluída: {len(transcription)} caracteres")
```

## Segurança

### Validação de Arquivos
```python
def allowed_audio_file(filename):
    allowed_extensions = {'mp3', 'wav', 'm4a', 'flac', 'ogg', 'aac', 'wma'}
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in allowed_extensions
```

### Limite de Tamanho
```python
MAX_CONTENT_LENGTH = 100 * 1024 * 1024  # 100MB
```

### Sanitização
```python
# Usar secure_filename para nomes de arquivo
filename = secure_filename(file.filename)
```

## Monitoramento

### Métricas Importantes
- **Taxa de sucesso de transcrição**: >95%
- **Tempo médio de processamento**: 1-3x duração do áudio
- **Uso de memória**: ~2GB para modelo Whisper
- **Espaço em disco**: ~1GB por hora de áudio processado

### Logs de Monitoramento
```python
# Logs estruturados para monitoramento
log_entry = {
    'timestamp': datetime.now().isoformat(),
    'file_name': filename,
    'file_size': file_size,
    'duration': duration,
    'transcription_method': method,
    'success': success,
    'processing_time': processing_time
}
```

## Futuras Melhorias

### Funcionalidades Planejadas
- [ ] Transcrição em tempo real
- [ ] Suporte a múltiplos idiomas simultâneos
- [ ] Identificação de falantes
- [ ] Extração de palavras-chave
- [ ] Sumarização automática
- [ ] Integração com sistemas de videoconferência

### Otimizações Técnicas
- [ ] Modelo Whisper quantizado para menor uso de memória
- [ ] Processamento em lote de múltiplos arquivos
- [ ] Cache distribuído para múltiplas instâncias
- [ ] Compressão de áudio antes do processamento

---

**Desenvolvido para a Rede Comunitária Portal Sem Porteiras** 🎵🤖
