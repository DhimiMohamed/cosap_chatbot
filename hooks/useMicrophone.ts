// hooks/useMicrophone.ts
import { useState, useRef } from 'react';
import { Audio } from 'expo-av';
import { Alert } from 'react-native';

interface UseMicrophoneReturn {
  isRecording: boolean;
  isTranscribing: boolean;
  audioUri: string | null;
  startRecording: () => Promise<void>;
  stopRecording: () => Promise<void>;
  resetAudioUri: () => void;
}

export const useMicrophone = (): UseMicrophoneReturn => {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [audioUri, setAudioUri] = useState<string | null>(null);
  const recordingRef = useRef<Audio.Recording | null>(null);

  const startRecording = async (): Promise<void> => {
    try {
      console.log('useMicrophone: Starting recording...');

      // Request permissions
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please grant microphone permissions to record audio.');
        return;
      }

      // Configure audio mode
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
      });

      // Create and start recording
      const recording = new Audio.Recording();
      await recording.prepareToRecordAsync({
        android: {
          extension: '.m4a',
          outputFormat: Audio.AndroidOutputFormat.MPEG_4,
          audioEncoder: Audio.AndroidAudioEncoder.AAC,
          sampleRate: 44100,
          numberOfChannels: 2,
          bitRate: 128000,
        },
        ios: {
          extension: '.m4a',
          audioQuality: Audio.IOSAudioQuality.MAX,
          sampleRate: 44100,
          numberOfChannels: 2,
          bitRate: 128000,
          linearPCMBitDepth: 16,
          linearPCMIsBigEndian: false,
          linearPCMIsFloat: false,
        },
        web: {
          mimeType: 'audio/webm;codecs=opus',
          bitsPerSecond: 128000,
        },
      });

      recordingRef.current = recording;
      await recording.startAsync();
      setIsRecording(true);
      console.log('useMicrophone: Recording started');

    } catch (error) {
      console.error('useMicrophone: Error starting recording:', error);
      Alert.alert('Recording Error', 'Failed to start recording. Please try again.');
    }
  };

  const stopRecording = async (): Promise<void> => {
    try {
      console.log('useMicrophone: Stopping recording...');

      if (!recordingRef.current) {
        console.warn('useMicrophone: No active recording to stop');
        return;
      }

      setIsRecording(false);
      setIsTranscribing(true);

      await recordingRef.current.stopAndUnloadAsync();
      
      // Get the recording URI
      const uri = recordingRef.current.getURI();
      console.log('useMicrophone: Recording stopped, URI:', uri);

      if (uri) {
        setAudioUri(uri);
        console.log('useMicrophone: Audio URI set:', uri);
      } else {
        console.error('useMicrophone: No URI received from recording');
        Alert.alert('Recording Error', 'Failed to get recording. Please try again.');
      }

      recordingRef.current = null;
      setIsTranscribing(false);

      // Reset audio mode
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
      });

    } catch (error) {
      console.error('useMicrophone: Error stopping recording:', error);
      setIsRecording(false);
      setIsTranscribing(false);
      Alert.alert('Recording Error', 'Failed to stop recording properly.');
    }
  };

  const resetAudioUri = (): void => {
    console.log('useMicrophone: Resetting audio URI');
    setAudioUri(null);
  };

  return {
    isRecording,
    isTranscribing,
    audioUri,
    startRecording,
    stopRecording,
    resetAudioUri,
  };
};