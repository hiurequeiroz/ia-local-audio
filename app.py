#!/usr/bin/env python3
"""
Chatbot de IA Local - Rede Comunitária
Servidor Flask para interface web do chatbot
"""

import os
import json
import requests
from datetime import datetime
from flask import Flask, render_template, request, jsonify
from flask_cors import CORS
from dotenv import load_dotenv
from werkzeug.utils import secure_filename
from pdf_processor import PDFProcessor
from audio_processor import AudioProcessor

# Carregar variáveis de ambiente
load_dotenv()

app = Flask(__name__)
CORS(app)

# Configurações
OLLAMA_HOST = os.getenv('OLLAMA_HOST', 'http://localhost:11434')
MODEL_NAME = os.getenv('MODEL_NAME', 'llama2')
LOG_FILE = 'logs/chat_history.json'
UPLOAD_FOLDER = 'uploads'
MAX_CONTENT_LENGTH = 100 * 1024 * 1024  # 100MB max file size (aumentado para áudio)
ALLOWED_PDF_EXTENSIONS = {'pdf'}
ALLOWED_AUDIO_EXTENSIONS = {'mp3', 'wav', 'm4a', 'flac', 'ogg', 'aac', 'wma'}

# Configurar upload
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = MAX_CONTENT_LENGTH

# Inicializar processadores
pdf_processor = PDFProcessor(upload_dir=UPLOAD_FOLDER, cache_dir='cache')
audio_processor = AudioProcessor(upload_dir=UPLOAD_FOLDER, cache_dir='cache')

# Garantir que os diretórios existem
os.makedirs('logs', exist_ok=True)
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs('cache', exist_ok=True)

def load_chat_history():
    """Carrega histórico de conversas"""
    if os.path.exists(LOG_FILE):
        try:
            with open(LOG_FILE, 'r', encoding='utf-8') as f:
                return json.load(f)
        except:
            return []
    return []

def save_chat_history(history):
    """Salva histórico de conversas"""
    try:
        with open(LOG_FILE, 'w', encoding='utf-8') as f:
            json.dump(history, f, ensure_ascii=False, indent=2)
    except Exception as e:
        print(f"Erro ao salvar histórico: {e}")

def get_available_models():
    """Obtém lista de modelos disponíveis no Ollama"""
    try:
        response = requests.get(f"{OLLAMA_HOST}/api/tags")
        if response.status_code == 200:
            models = response.json().get('models', [])
            return [model['name'] for model in models]
    except Exception as e:
        print(f"Erro ao obter modelos: {e}")
    return []

def allowed_pdf_file(filename):
    """Verifica se o arquivo é um PDF válido"""
    return '.' in filename and filename.rsplit('.', 1)[1].lower() == 'pdf'

def allowed_audio_file(filename):
    """Verifica se o arquivo é um formato de áudio válido"""
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_AUDIO_EXTENSIONS

@app.route('/')
def index():
    """Página principal do chatbot"""
    models = get_available_models()
    return render_template('index.html', models=models)

@app.route('/api/chat', methods=['POST'])
def chat():
    """Endpoint para conversar com a IA"""
    try:
        data = request.get_json()
        message = data.get('message', '').strip()
        model = data.get('model', MODEL_NAME)
        pdf_context = data.get('pdf_context', '')  # Hash do PDF ativo
        audio_context = data.get('audio_context', '')  # Hash do áudio ativo
        
        if not message:
            return jsonify({'error': 'Mensagem vazia'}), 400
        
        # Adicionar contexto do PDF se especificado
        full_prompt = message
        context_parts = []
        
        if pdf_context:
            pdf_text = pdf_processor.get_pdf_context(pdf_context)
            if pdf_text:
                context_parts.append(pdf_text)
        
        if audio_context:
            audio_text = audio_processor.get_audio_context(audio_context)
            if audio_text:
                context_parts.append(audio_text)
        
        if context_parts:
            context = "".join(context_parts)
            full_prompt = f"{context}Pergunta do usuário: {message}\n\nResponda baseado no contexto fornecido."
        
        # Preparar requisição para o Ollama
        payload = {
            'model': model,
            'prompt': full_prompt,
            'stream': False
        }
        
        # Fazer requisição para o Ollama
        response = requests.post(
            f"{OLLAMA_HOST}/api/generate",
            json=payload,
            timeout=60
        )
        
        if response.status_code == 200:
            result = response.json()
            ai_response = result.get('response', 'Desculpe, não consegui processar sua mensagem.')
            
            # Salvar no histórico
            chat_entry = {
                'timestamp': datetime.now().isoformat(),
                'user_message': message,
                'ai_response': ai_response,
                'model': model,
                'pdf_context': pdf_context,
                'audio_context': audio_context
            }
            
            history = load_chat_history()
            history.append(chat_entry)
            save_chat_history(history)
            
            return jsonify({
                'response': ai_response,
                'model': model,
                'timestamp': chat_entry['timestamp']
            })
        else:
            return jsonify({'error': 'Erro na comunicação com o modelo de IA'}), 500
            
    except requests.exceptions.Timeout:
        return jsonify({'error': 'Timeout - o modelo demorou muito para responder'}), 408
    except Exception as e:
        return jsonify({'error': f'Erro interno: {str(e)}'}), 500

@app.route('/api/upload-pdf', methods=['POST'])
def upload_pdf():
    """Endpoint para upload de PDF"""
    try:
        if 'pdf' not in request.files:
            return jsonify({'error': 'Nenhum arquivo enviado'}), 400
        
        file = request.files['pdf']
        if file.filename == '':
            return jsonify({'error': 'Nenhum arquivo selecionado'}), 400
        
        if not allowed_pdf_file(file.filename):
            return jsonify({'error': 'Apenas arquivos PDF são permitidos'}), 400
        
        # Salvar arquivo
        filename = secure_filename(file.filename)
        file_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(file_path)
        
        # Processar PDF
        result = pdf_processor.extract_text_from_pdf(file_path)
        
        if 'error' in result:
            # Remover arquivo se houver erro
            if os.path.exists(file_path):
                os.remove(file_path)
            return jsonify({'error': result['error']}), 500
        
        return jsonify({
            'message': f'PDF "{filename}" processado com sucesso!',
            'pdf': {
                'hash': result['file_hash'],
                'name': result['file_name'],
                'size': result['file_size'],
                'pages': result['pages'],
                'text_length': result['text_length'],
                'title': result['title'],
                'author': result['author']
            }
        })
        
    except Exception as e:
        return jsonify({'error': f'Erro ao processar PDF: {str(e)}'}), 500

@app.route('/api/upload-audio', methods=['POST'])
def upload_audio():
    """Endpoint para upload de áudio"""
    try:
        if 'audio' not in request.files:
            return jsonify({'error': 'Nenhum arquivo enviado'}), 400
        
        file = request.files['audio']
        if file.filename == '':
            return jsonify({'error': 'Nenhum arquivo selecionado'}), 400
        
        if not allowed_audio_file(file.filename):
            return jsonify({'error': 'Formato de áudio não suportado'}), 400
        
        # Salvar arquivo
        filename = secure_filename(file.filename)
        file_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(file_path)
        
        # Processar áudio
        result = audio_processor.extract_text_from_audio(file_path)
        
        if 'error' in result:
            # Remover arquivo se houver erro
            if os.path.exists(file_path):
                os.remove(file_path)
            return jsonify({'error': result['error']}), 500
        
        return jsonify({
            'message': f'Áudio "{filename}" transcrito com sucesso!',
            'audio': {
                'hash': result['file_hash'],
                'name': result['file_name'],
                'size': result['file_size'],
                'duration': result['duration'],
                'text_length': result['text_length'],
                'format': result['format'],
                'transcription_method': result['transcription_method']
            }
        })
        
    except Exception as e:
        return jsonify({'error': f'Erro ao processar áudio: {str(e)}'}), 500

@app.route('/api/pdfs', methods=['GET', 'POST'])
def list_pdfs():
    """Endpoint para listar PDFs processados e fazer upload"""
    if request.method == 'POST':
        return upload_pdf()
    else:
        try:
            pdfs = pdf_processor.get_uploaded_pdfs()
            return jsonify({'pdfs': pdfs})
        except Exception as e:
            return jsonify({'error': f'Erro ao listar PDFs: {str(e)}'}), 500

@app.route('/api/audios', methods=['GET', 'POST'])
def list_audios():
    """Endpoint para listar áudios processados e fazer upload"""
    if request.method == 'POST':
        return upload_audio()
    else:
        try:
            audios = audio_processor.get_uploaded_audios()
            return jsonify({'audios': audios})
        except Exception as e:
            return jsonify({'error': f'Erro ao listar áudios: {str(e)}'}), 500

@app.route('/api/pdfs/<file_hash>', methods=['DELETE'])
def delete_pdf(file_hash):
    """Endpoint para deletar PDF"""
    try:
        success = pdf_processor.delete_pdf(file_hash)
        if success:
            return jsonify({'message': 'PDF removido com sucesso'})
        else:
            return jsonify({'error': 'PDF não encontrado'}), 404
    except Exception as e:
        return jsonify({'error': f'Erro ao deletar PDF: {str(e)}'}), 500

@app.route('/api/audios/<file_hash>', methods=['DELETE'])
def delete_audio(file_hash):
    """Endpoint para deletar áudio"""
    try:
        success = audio_processor.delete_audio(file_hash)
        if success:
            return jsonify({'message': 'Áudio removido com sucesso'})
        else:
            return jsonify({'error': 'Áudio não encontrado'}), 404
    except Exception as e:
        return jsonify({'error': f'Erro ao deletar áudio: {str(e)}'}), 500

@app.route('/api/pdfs/<file_hash>/context')
def get_pdf_context(file_hash):
    """Endpoint para obter contexto do PDF"""
    try:
        context = pdf_processor.get_pdf_context(file_hash)
        if context:
            return jsonify({'context': context})
        else:
            return jsonify({'error': 'PDF não encontrado'}), 404
    except Exception as e:
        return jsonify({'error': f'Erro ao obter contexto: {str(e)}'}), 500

@app.route('/api/audios/<file_hash>/context')
def get_audio_context(file_hash):
    """Endpoint para obter contexto do áudio"""
    try:
        context = audio_processor.get_audio_context(file_hash)
        if context:
            return jsonify({'context': context})
        else:
            return jsonify({'error': 'Áudio não encontrado'}), 404
    except Exception as e:
        return jsonify({'error': f'Erro ao obter contexto: {str(e)}'}), 500

@app.route('/api/models')
def models():
    """Endpoint para listar modelos disponíveis"""
    models = get_available_models()
    return jsonify({'models': models})

@app.route('/api/history')
def history():
    """Endpoint para obter histórico de conversas"""
    history = load_chat_history()
    return jsonify({'history': history})

@app.route('/api/health')
def health():
    """Endpoint de saúde do sistema"""
    try:
        # Verificar se o Ollama está respondendo
        response = requests.get(f"{OLLAMA_HOST}/api/tags", timeout=5)
        ollama_status = response.status_code == 200
    except:
        ollama_status = False
    
    return jsonify({
        'status': 'healthy',
        'ollama': 'connected' if ollama_status else 'disconnected',
        'timestamp': datetime.now().isoformat()
    })

@app.route('/api/download-model', methods=['POST'])
def download_model():
    """Endpoint para baixar um modelo"""
    try:
        data = request.get_json()
        model_name = data.get('model', MODEL_NAME)
        
        # Requisição para baixar modelo
        payload = {'name': model_name}
        response = requests.post(
            f"{OLLAMA_HOST}/api/pull",
            json=payload,
            timeout=300  # 5 minutos para download
        )
        
        if response.status_code == 200:
            return jsonify({'message': f'Modelo {model_name} baixado com sucesso!'})
        else:
            return jsonify({'error': 'Erro ao baixar modelo'}), 500
            
    except Exception as e:
        return jsonify({'error': f'Erro interno: {str(e)}'}), 500

if __name__ == '__main__':
    # Obter IP local para exibir
    import socket
    hostname = socket.gethostname()
    local_ip = socket.gethostbyname(hostname)
    
    print(f"🤖 Chatbot de IA Local iniciando...")
    print(f"🌐 Acesse: http://{local_ip}:8080")
    print(f"🔗 Ollama: {OLLAMA_HOST}")
    print(f"📝 Modelo padrão: {MODEL_NAME}")
    print(f"📄 Funcionalidade de PDF: Ativada")
    print(f"🎵 Funcionalidade de Áudio: Ativada")
    
    app.run(host='0.0.0.0', port=8080, debug=False) 