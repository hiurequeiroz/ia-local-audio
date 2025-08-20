#!/usr/bin/env python3
"""
Processador de Áudio para o Chatbot de IA Local
Transcreve arquivos de áudio para texto usando Whisper
Suporte a múltiplos formatos de áudio
"""

import os
import json
import hashlib
from datetime import datetime
import whisper
import torch
from pydub import AudioSegment
import speech_recognition as sr
from typing import Dict, List, Optional
import tempfile
import subprocess

class AudioProcessor:
    def __init__(self, upload_dir: str = 'uploads', cache_dir: str = 'cache', enable_whisper: bool = True):
        self.upload_dir = upload_dir
        self.cache_dir = cache_dir
        self.cache_file = os.path.join(cache_dir, 'audio_cache.json')
        self.enable_whisper = enable_whisper
        self.allowed_extensions = {'mp3', 'wav', 'm4a', 'flac', 'ogg', 'aac', 'wma'}
        
        # Criar diretórios se não existirem
        os.makedirs(upload_dir, exist_ok=True)
        os.makedirs(cache_dir, exist_ok=True)
        
        # Carregar cache existente
        self.cache = self._load_cache()
        
        # Inicializar Whisper (carregamento lazy)
        self.whisper_model = None
        
    def _load_cache(self) -> Dict:
        """Carrega cache de áudios processados"""
        if os.path.exists(self.cache_file):
            try:
                with open(self.cache_file, 'r', encoding='utf-8') as f:
                    return json.load(f)
            except:
                return {}
        return {}
    
    def _save_cache(self):
        """Salva cache de áudios processados"""
        try:
            with open(self.cache_file, 'w', encoding='utf-8') as f:
                json.dump(self.cache, f, ensure_ascii=False, indent=2)
        except Exception as e:
            print(f"Erro ao salvar cache: {e}")
    
    def _get_file_hash(self, file_path: str) -> str:
        """Gera hash do arquivo para cache"""
        hash_md5 = hashlib.md5()
        with open(file_path, "rb") as f:
            for chunk in iter(lambda: f.read(4096), b""):
                hash_md5.update(chunk)
        return hash_md5.hexdigest()
    
    def _convert_to_wav(self, file_path: str) -> str:
        """Converte arquivo de áudio para WAV usando ffmpeg"""
        try:
            # Criar arquivo temporário
            temp_wav = tempfile.NamedTemporaryFile(suffix='.wav', delete=False)
            temp_wav.close()
            
            # Converter usando ffmpeg
            cmd = [
                'ffmpeg', '-i', file_path, 
                '-acodec', 'pcm_s16le', 
                '-ar', '16000', 
                '-ac', '1', 
                '-y', temp_wav.name
            ]
            
            result = subprocess.run(cmd, capture_output=True, text=True)
            
            if result.returncode == 0:
                return temp_wav.name
            else:
                print(f"Erro na conversão: {result.stderr}")
                return None
                
        except Exception as e:
            print(f"Erro ao converter áudio: {e}")
            return None
    
    def _transcribe_with_whisper(self, file_path: str) -> str:
        """Transcreve áudio usando Whisper"""
        if not self.enable_whisper:
            return ""
        
        try:
            print(f"🎵 Processando transcrição com Whisper para {os.path.basename(file_path)}...")
            
            # Carregar modelo Whisper (lazy loading)
            if self.whisper_model is None:
                print("📥 Carregando modelo Whisper...")
                self.whisper_model = whisper.load_model("base")
            
            # Transcrever
            result = self.whisper_model.transcribe(file_path, language="pt")
            transcription = result["text"]
            
            print(f"✅ Transcrição concluída: {len(transcription)} caracteres")
            return transcription
            
        except Exception as e:
            print(f"❌ Erro no Whisper: {e}")
            return ""
    
    def _transcribe_with_speech_recognition(self, file_path: str) -> str:
        """Transcreve áudio usando SpeechRecognition (fallback)"""
        try:
            print(f"🎵 Processando transcrição com SpeechRecognition...")
            
            recognizer = sr.Recognizer()
            
            with sr.AudioFile(file_path) as source:
                audio = recognizer.record(source)
                
            # Tentar reconhecimento em português
            try:
                text = recognizer.recognize_google(audio, language="pt-BR")
                return text
            except sr.UnknownValueError:
                print("SpeechRecognition não conseguiu entender o áudio")
                return ""
            except sr.RequestError as e:
                print(f"Erro na API do Google: {e}")
                return ""
                
        except Exception as e:
            print(f"❌ Erro no SpeechRecognition: {e}")
            return ""
    
    def _extract_audio_metadata(self, file_path: str) -> Dict:
        """Extrai metadados do arquivo de áudio"""
        try:
            audio = AudioSegment.from_file(file_path)
            
            return {
                'duration': len(audio) / 1000.0,  # duração em segundos
                'channels': audio.channels,
                'sample_rate': audio.frame_rate,
                'bit_depth': audio.sample_width * 8,
                'format': os.path.splitext(file_path)[1][1:].upper()
            }
        except:
            return {
                'duration': 0,
                'channels': 1,
                'sample_rate': 16000,
                'bit_depth': 16,
                'format': 'UNKNOWN'
            }
    
    def allowed_file(self, filename: str) -> bool:
        """Verifica se o arquivo é um formato de áudio válido"""
        return '.' in filename and filename.rsplit('.', 1)[1].lower() in self.allowed_extensions
    
    def extract_text_from_audio(self, file_path: str) -> Dict:
        """
        Extrai texto de um arquivo de áudio usando múltiplos métodos
        Retorna dicionário com transcrição e metadados
        """
        file_hash = self._get_file_hash(file_path)
        
        # Verificar cache
        if file_hash in self.cache:
            cached_data = self.cache[file_hash]
            # Verificar se o arquivo ainda existe
            if os.path.exists(cached_data['file_path']):
                return cached_data
        
        try:
            # Extrair metadados primeiro
            metadata = self._extract_audio_metadata(file_path)
            
            # Converter para WAV se necessário
            wav_path = file_path
            if not file_path.lower().endswith('.wav'):
                wav_path = self._convert_to_wav(file_path)
                if not wav_path:
                    return {
                        'error': 'Erro ao converter arquivo de áudio',
                        'file_path': file_path,
                        'file_name': os.path.basename(file_path)
                    }
            
            # Transcrever usando Whisper (método principal)
            if self.enable_whisper:
                transcription = self._transcribe_with_whisper(wav_path)
                transcription_method = "whisper"
            else:
                transcription = self._transcribe_with_speech_recognition(wav_path)
                transcription_method = "speech_recognition"
            
            # Se Whisper falhou, tentar SpeechRecognition como fallback
            if not transcription and self.enable_whisper:
                print("🔄 Whisper falhou, tentando SpeechRecognition...")
                transcription = self._transcribe_with_speech_recognition(wav_path)
                transcription_method = "speech_recognition_fallback"
            
            # Limpar arquivo temporário se foi criado
            if wav_path != file_path and os.path.exists(wav_path):
                os.unlink(wav_path)
            
            # Preparar resultado
            result = {
                'file_path': file_path,
                'file_name': os.path.basename(file_path),
                'file_size': os.path.getsize(file_path),
                'text': transcription,
                'text_length': len(transcription),
                'duration': metadata.get('duration', 0),
                'channels': metadata.get('channels', 1),
                'sample_rate': metadata.get('sample_rate', 16000),
                'format': metadata.get('format', 'UNKNOWN'),
                'processed_at': datetime.now().isoformat(),
                'file_hash': file_hash,
                'transcription_method': transcription_method
            }
            
            # Salvar no cache
            self.cache[file_hash] = result
            self._save_cache()
            
            return result
            
        except Exception as e:
            return {
                'error': f'Erro ao processar áudio: {str(e)}',
                'file_path': file_path,
                'file_name': os.path.basename(file_path)
            }
    
    def get_uploaded_audios(self) -> List[Dict]:
        """Lista todos os áudios processados"""
        audios = []
        for file_hash, data in self.cache.items():
            if os.path.exists(data['file_path']):
                audios.append({
                    'hash': file_hash,
                    'name': data['file_name'],
                    'size': data['file_size'],
                    'duration': data.get('duration', 0),
                    'text_length': data.get('text_length', 0),
                    'processed_at': data.get('processed_at', ''),
                    'format': data.get('format', 'UNKNOWN'),
                    'transcription_method': data.get('transcription_method', 'unknown')
                })
        
        # Ordenar por data de processamento (mais recente primeiro)
        audios.sort(key=lambda x: x['processed_at'], reverse=True)
        return audios
    
    def get_audio_context(self, file_hash: str, max_length: int = 2000) -> Optional[str]:
        """
        Obtém contexto do áudio para usar no chat
        Limita o tamanho para não sobrecarregar o modelo
        """
        if file_hash not in self.cache:
            return None
        
        data = self.cache[file_hash]
        text = data.get('text', '')
        
        if not text:
            return None
        
        # Limitar tamanho do contexto
        if len(text) > max_length:
            text = text[:max_length] + "..."
        
        method_info = ""
        if data.get('transcription_method') == 'whisper':
            method_info = " (transcrito com Whisper)"
        elif data.get('transcription_method') == 'speech_recognition':
            method_info = " (transcrito com SpeechRecognition)"
        
        return f"Contexto do áudio '{data['file_name']}'{method_info}:\n{text}\n\n"
    
    def delete_audio(self, file_hash: str) -> bool:
        """Remove áudio do cache e arquivo"""
        if file_hash not in self.cache:
            return False
        
        try:
            file_path = self.cache[file_hash]['file_path']
            
            # Remover arquivo
            if os.path.exists(file_path):
                os.remove(file_path)
            
            # Remover do cache
            del self.cache[file_hash]
            self._save_cache()
            
            return True
        except Exception as e:
            print(f"Erro ao deletar áudio: {e}")
            return False
    
    def clear_cache(self):
        """Limpa todo o cache"""
        self.cache = {}
        self._save_cache()
