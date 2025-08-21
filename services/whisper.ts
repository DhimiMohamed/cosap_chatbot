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
    
    // Get binary audio response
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
        timeout: 60000,
      }
    );

    console.log('Binary audio response received:', {
      size: audioResponse.data.byteLength,
      status: audioResponse.status,
      contentType: audioResponse.headers['content-type']
    });

    // Validate that we actually received audio data
    if (!audioResponse.data || audioResponse.data.byteLength === 0) {
      throw new Error('No audio data received from server');
    }

    // Save the binary audio data to a local file
    const audioUri = await saveBinaryAudioToFile(audioResponse.data, 'wav');
    
    // Verify the file was saved successfully
    const fileInfo = await FileSystem.getInfoAsync(audioUri);
    if (!fileInfo.exists) {
      throw new Error('Failed to save audio file');
    }

    console.log('Audio file saved successfully:', {
      uri: audioUri,
      size: fileInfo.size
    });
    
    return {
      text: 'AI Voice Response', // More meaningful text
      audioUri: audioUri,
      success: true,
    };

  } catch (error: any) {
    console.error('Whisper transcription error:', error);
    
    // More detailed error logging
    if (error.response) {
      console.error('API Error Details:', {
        status: error.response.status,
        statusText: error.response.statusText,
        headers: error.response.headers,
        dataType: typeof error.response.data,
        dataSize: error.response.data?.byteLength || 'unknown'
      });
      
      // If we got binary data in an error response, try to save it for debugging
      if (error.response.data instanceof ArrayBuffer && error.response.data.byteLength > 0) {
        try {
          const debugUri = await saveBinaryAudioToFile(error.response.data, 'wav');
          console.log('Saved error response audio for debugging:', debugUri);
          
          // Maybe this is actually a successful response with the wrong status code?
          return {
            text: 'AI Voice Response (from error response)',
            audioUri: debugUri,
            success: true,
          };
        } catch (saveError) {
          console.error('Could not save error response audio:', saveError);
        }
      }
    }
    
    // Provide more specific error messages
    if (error.code === 'NETWORK_ERROR' || error.message === 'Network Error') {
      throw new Error('Unable to connect to transcription service. Please check your internet connection.');
    }
    
    if (error.response) {
      throw new Error(`Transcription service error: ${error.response.status} - ${error.response.statusText}`);
    }
    
    throw new Error(error instanceof Error ? error.message : 'Failed to transcribe audio.');
  }
};

/**
 * Save binary audio data to a local file
 */
const saveBinaryAudioToFile = async (
  binaryData: ArrayBuffer, 
  fileExtension: string = 'wav'
): Promise<string> => {
  try {
    // Convert ArrayBuffer to base64
    const uint8Array = new Uint8Array(binaryData);
    const binaryString = uint8Array.reduce((data, byte) => data + String.fromCharCode(byte), '');
    const base64Audio = btoa(binaryString);
    
    // Create a unique filename
    const fileName = `ai_response_${Date.now()}.${fileExtension}`;
    const fileUri = `${FileSystem.documentDirectory}${fileName}`;
    
    // Write the file
    await FileSystem.writeAsStringAsync(fileUri, base64Audio, {
      encoding: FileSystem.EncodingType.Base64,
    });
    
    console.log('Audio file saved to:', fileUri);
    
    // Verify the file was written
    const fileInfo = await FileSystem.getInfoAsync(fileUri);
    console.log('File verification:', {
      exists: fileInfo.exists,
      size: 'size' in fileInfo ? fileInfo.size : undefined
    });
    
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