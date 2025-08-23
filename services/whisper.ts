// services/whisper.ts
import { api2 } from './api';
import * as FileSystem from 'expo-file-system';

export interface WhisperTranscriptionResponse {
  transcript?: string;
  text?: string;
  error?: string;
  output?: string;
  audioUrl?: string;
  audioUri?: string;
}

export interface WhisperTranscriptionRequest {
  audioUri: string;
  audioType?: string;
  fileName?: string;
  model?: string;
}

/**
 * Send audio file to Whisper transcription webhook - BINARY RESPONSE ONLY
 */
export const transcribeAudio = async (
  request: WhisperTranscriptionRequest,
  token: string,
  userId: string
): Promise<{ text?: string; audioUri?: string; success?: boolean }> => {
  try {
    console.log('Starting transcription with:', {
      audioUri: request.audioUri,
      audioType: request.audioType,
      fileName: request.fileName
    });

    // Validate audio URI first
    if (!request.audioUri) {
      throw new Error('Audio URI is required');
    }

    const formData = new FormData();
    formData.append('model', request.model || 'whisper-large-v3-turbo');
    formData.append('response_format', 'json');
    formData.append('audio', '1');
    
    // Create proper file object for React Native
    const audioFile = {
      uri: request.audioUri,
      type: request.audioType || 'audio/m4a',
      name: request.fileName || `recording_${Date.now()}.m4a`,
    };
    
    formData.append('file', audioFile as any);

    console.log('Making API request to:', '/webhook-test/cosap_chat');
    
    // Get binary audio response with optimized timeout
    const audioResponse = await api2.post(
      '/webhook-test/cosap_chat',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
          'Authorization': `Bearer ${token}`,
          'idUser': userId,
          'Accept': 'audio/wav,audio/mp3,audio/m4a,*/*',
        },
        responseType: 'arraybuffer', // Get binary data
        // timeout: 45000, 
      }
    );

    console.log('Binary audio response received:', {
      size: audioResponse.data.byteLength,
      status: audioResponse.status,
      contentType: audioResponse.headers['content-type']
    });

    // Quick validation - just check if we have data
    if (!audioResponse.data || audioResponse.data.byteLength === 0) {
      throw new Error('No audio data received from server');
    }

    // Save the binary audio data to a local file immediately
    const audioUri = await saveBinaryAudioToFile(audioResponse.data, 'wav');
    
    console.log('Audio file saved, returning immediately:', audioUri);
    
    // Return immediately without extensive validation to speed up display
    return {
      text: 'AI Voice Response',
      audioUri: audioUri,
      success: true,
    };

  } catch (error: any) {
    console.error('Whisper transcription error:', error);
    
    // Handle potential successful responses that come with error status codes
    if (error.response?.data instanceof ArrayBuffer && error.response.data.byteLength > 0) {
      console.log('Attempting to process audio from error response...');
      try {
        const audioUri = await saveBinaryAudioToFile(error.response.data, 'wav');
        console.log('Successfully saved audio from error response:', audioUri);
        
        return {
          text: 'AI Voice Response',
          audioUri: audioUri,
          success: true,
        };
      } catch (saveError) {
        console.error('Could not save error response audio:', saveError);
      }
    }
    
    // More detailed error logging for debugging
    if (error.response) {
      console.error('API Error Details:', {
        status: error.response.status,
        statusText: error.response.statusText,
        dataType: typeof error.response.data,
        dataSize: error.response.data?.byteLength || 'unknown'
      });
    }
    
    // Provide specific error messages
    if (error.code === 'NETWORK_ERROR' || error.message === 'Network Error') {
      throw new Error('Network connection error. Please check your internet connection.');
    }
    
    if (error.response?.status === 401) {
      throw new Error('Authentication expired. Please log in again.');
    }
    
    if (error.response?.status >= 500) {
      throw new Error('Server error. Please try again in a moment.');
    }
    
    if (error.code === 'ECONNABORTED') {
      throw new Error('Request timeout. The server took too long to respond.');
    }
    
    throw new Error(error instanceof Error ? error.message : 'Failed to transcribe audio.');
  }
};

/**
 * Save binary audio data to a local file - Optimized for speed
 */
const saveBinaryAudioToFile = async (
  binaryData: ArrayBuffer, 
  fileExtension: string = 'wav'
): Promise<string> => {
  try {
    // Convert ArrayBuffer to base64 more efficiently
    const uint8Array = new Uint8Array(binaryData);
    
    // Use a more efficient base64 conversion for large files
    let binary = '';
    const chunkSize = 8192;
    
    for (let i = 0; i < uint8Array.length; i += chunkSize) {
      const chunk = uint8Array.slice(i, i + chunkSize);
      binary += String.fromCharCode.apply(null, Array.from(chunk));
    }
    
    const base64Audio = btoa(binary);
    
    // Create a unique filename
    const fileName = `ai_response_${Date.now()}.${fileExtension}`;
    const fileUri = `${FileSystem.documentDirectory}${fileName}`;
    
    // Write the file
    await FileSystem.writeAsStringAsync(fileUri, base64Audio, {
      encoding: FileSystem.EncodingType.Base64,
    });
    
    console.log('Audio file saved to:', fileUri);
    
    return fileUri;
    
  } catch (error) {
    console.error('Error saving audio file:', error);
    throw new Error('Failed to save audio response');
  }
};

/**
 * Validate audio file before sending to transcription service
 */
export const validateAudioFile = async (audioUri: string): Promise<boolean> => {
  try {
    if (!audioUri || typeof audioUri !== 'string') {
      console.warn('Audio URI is not a valid string:', audioUri);
      return false;
    }

    // For React Native, we can't easily validate file existence
    // So we'll do basic URI validation
    if (!audioUri.startsWith('file://') && !audioUri.startsWith('content://') && !audioUri.startsWith('http')) {
      console.warn('Audio URI format may be invalid:', audioUri);
      return false;
    }

    return true;
  } catch (error) {
    console.error('Audio file validation error:', error);
    return false;
  }
};

/**
 * Get supported audio formats for transcription
 */
export const getSupportedAudioFormats = (): string[] => {
  return [
    'audio/m4a',
    'audio/mp3',
    'audio/wav',
    'audio/webm',
    'audio/ogg',
    'audio/mp4',
    'audio/aac',
  ];
};

/**
 * Check if audio format is supported
 */
export const isAudioFormatSupported = (mimeType: string): boolean => {
  return getSupportedAudioFormats().includes(mimeType);
};