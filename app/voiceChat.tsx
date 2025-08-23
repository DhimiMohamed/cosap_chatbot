// app/voiceChat.tsx
import MicrophoneButton from "@/components/MicrophoneButton";
import { IconSymbol } from "@/components/ui/IconSymbol";
import { transcribeAudio, validateAudioFile } from "@/services/whisper";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useState, useRef, useEffect, useCallback } from "react";
import {
  FlatList,
  SafeAreaView,
  Text,
  TouchableOpacity,
  View,
  Alert,
  Animated,
} from "react-native";
import { Audio } from 'expo-av';

interface VoiceMessage {
  id: number;
  text: string;
  fromMe: boolean;
  audioUri?: string;
  isPlaying?: boolean;
}

export default function VoiceChatScreen() {
  const [messages, setMessages] = useState<VoiceMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [currentlyPlaying, setCurrentlyPlaying] = useState<number | null>(null);
  const flatListRef = useRef<FlatList<VoiceMessage>>(null);
  const soundRef = useRef<Audio.Sound | null>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Setup audio mode
    Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      staysActiveInBackground: false,
      playsInSilentModeIOS: true,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });

    return () => {
      // Cleanup
      if (soundRef.current) {
        soundRef.current.unloadAsync();
      }
    };
  }, []);

  // Fix for Reanimated warning - use useCallback to prevent re-renders
  const stopPulseAnimation = useCallback(() => {
    // Stop any running animations first
    pulseAnim.stopAnimation(() => {
      pulseAnim.setValue(1);
    });
  }, [pulseAnim]);

  const startPulseAnimation = useCallback(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.3,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [pulseAnim]);

  // Pulse animation for recording state - Fixed to avoid render warnings
  useEffect(() => {
    if (isRecording || isTranscribing) {
      startPulseAnimation();
    } else {
      stopPulseAnimation();
    }
  }, [isRecording, isTranscribing, startPulseAnimation, stopPulseAnimation]);

  // Auto-scroll to bottom when new messages are added
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages]);

  const playAudio = async (audioUri: string, messageId: number) => {
    try {
      console.log('Attempting to play audio:', audioUri);
      
      // Stop any currently playing audio
      if (soundRef.current) {
        await soundRef.current.unloadAsync();
        soundRef.current = null;
      }

      setCurrentlyPlaying(messageId);

      const { sound } = await Audio.Sound.createAsync({ uri: audioUri });
      soundRef.current = sound;

      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          setCurrentlyPlaying(null);
          sound.unloadAsync();
          soundRef.current = null;
        }
      });

      await sound.playAsync();
    } catch (error) {
      console.error("Error playing audio:", error);
      setCurrentlyPlaying(null);
      Alert.alert("Error", "Failed to play audio message");
    }
  };

  const stopAudio = async () => {
    if (soundRef.current) {
      await soundRef.current.stopAsync();
      await soundRef.current.unloadAsync();
      soundRef.current = null;
      setCurrentlyPlaying(null);
    }
  };

  const handleVoiceMessage = async (audioUri: string) => {
    console.log('handleVoiceMessage called with audioUri:', audioUri);
    
    if (!audioUri || typeof audioUri !== 'string') {
      console.error('No valid audioUri provided:', audioUri);
      Alert.alert("Error", "No audio recorded. Please try again.");
      return;
    }

    // Validate audio file first
    const isValid = await validateAudioFile(audioUri);
    if (!isValid) {
      console.error('Audio file validation failed');
      Alert.alert("Error", "Invalid audio file. Please try recording again.");
      return;
    }

    // Add user's voice message to chat immediately
    const userMessage: VoiceMessage = {
      id: Date.now(),
      text: "🎤 Voice message",
      fromMe: true,
      audioUri: audioUri,
    };

    setMessages((prev) => [...prev, userMessage]);
    setLoading(true);
    setIsTranscribing(true);

    try {
      const token = await AsyncStorage.getItem("userToken");
      const userId = await AsyncStorage.getItem("userId");

      console.log('Auth check:', { 
        hasToken: !!token, 
        hasUserId: !!userId,
        tokenLength: token?.length 
      });

      if (!token || !userId) {
        throw new Error("Authentication required. Please log in again.");
      }

      console.log('Starting transcription...');
      
      // Transcribe and get AI response
      const response = await transcribeAudio(
        { 
          audioUri, 
          audioType: 'audio/m4a', 
          fileName: `voice_message_${Date.now()}.m4a` 
        },
        token,
        userId
      );

      console.log("Voice AI response received:", {
        hasText: !!response?.text,
        hasAudioUri: !!response?.audioUri,
        success: response?.success,
        textContent: response?.text,
        audioUriPath: response?.audioUri
      });

      // Immediately add AI response when received - no complex validation
      if (response && response.audioUri) {
        const aiMessage: VoiceMessage = {
          id: Date.now() + 1,
          text: response.text || '🎤 AI Audio Response',
          fromMe: false,
          audioUri: response.audioUri,
        };
        
        console.log('Adding AI message to chat immediately:', aiMessage);
        
        // Add message immediately and update state
        setMessages((prev) => {
          const newMessages = [...prev, aiMessage];
          console.log('Messages updated, total count:', newMessages.length);
          return newMessages;
        });

        // Force UI update and scroll
        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }, 50);

        // **NEW: Auto-play the AI response audio**
        setTimeout(async () => {
          try {
            console.log('Auto-playing AI response audio:', response.audioUri);
            await playAudio(response.audioUri!, aiMessage.id);
          } catch (autoPlayError) {
            console.error('Error auto-playing AI response:', autoPlayError);
            // Don't show alert for auto-play errors to avoid interrupting UX
          }
        }, 200); // Small delay to ensure UI is updated
        
      } else {
        // Handle invalid responses
        console.error('Invalid response received:', response);
        
        const errorMessage: VoiceMessage = {
          id: Date.now() + 1,
          text: "I received your message but couldn't generate a proper response. Please try again.",
          fromMe: false,
        };
        
        setMessages((prev) => [...prev, errorMessage]);
      }
    } catch (error: any) {
      console.error("Voice message error:", error);
      
      let errorMessage = "Sorry, I couldn't process your voice message. Please try again.";
      
      if (error.message?.includes('Network')) {
        errorMessage = "Network connection error. Please check your internet and try again.";
      } else if (error.message?.includes('Authentication')) {
        errorMessage = "Authentication expired. Please log in again.";
      } else if (error.message?.includes('No audio data')) {
        errorMessage = "No audio response received from the server. Please try again.";
      } else if (error.message?.includes('Failed to save')) {
        errorMessage = "Could not save the audio response. Please try again.";
      }
      
      Alert.alert("Error", errorMessage);

      // Add error message to chat
      const errorMsg: VoiceMessage = {
        id: Date.now() + 1,
        text: errorMessage,
        fromMe: false,
      };
      
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
      setIsTranscribing(false);
    }
  };

  const handleTranscribingState = (transcribing: boolean) => {
    console.log('Transcribing state changed:', transcribing);
    setIsTranscribing(transcribing);
  };

  const handleRecordingState = (recording: boolean) => {
    console.log('Recording state changed:', recording);
    setIsRecording(recording);
  };

  const renderMessage = ({ item }: { item: VoiceMessage }) => (
    <View
      className={`mb-4 flex-row ${item.fromMe ? "justify-end" : "justify-start"}`}
    >
      <View
        className={`max-w-[75%] px-4 py-3 rounded-2xl ${
          item.fromMe ? "bg-[#22347C] rounded-br-md" : "bg-gray-200 rounded-bl-md"
        }`}
      >
        <Text className={`${item.fromMe ? "text-white" : "text-gray-800"} mb-2`}>
          {item.text}
        </Text>

        {item.audioUri && (
          <TouchableOpacity
            onPress={() => {
              if (currentlyPlaying === item.id) {
                stopAudio();
              } else {
                playAudio(item.audioUri!, item.id);
              }
            }}
            className={`flex-row items-center mt-2 px-3 py-2 rounded-full ${
              item.fromMe ? "bg-white/20" : "bg-blue-100"
            }`}
          >
            <IconSymbol
              name={currentlyPlaying === item.id ? "pause.fill" as any : "play.fill" as any}
              size={16}
              color={item.fromMe ? "#fff" : "#22347C"}
            />
            <Text
              className={`ml-2 text-sm ${
                item.fromMe ? "text-white" : "text-[#22347C]"
              }`}
            >
              {currentlyPlaying === item.id ? "Pause" : "Play"}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-gradient-to-b from-blue-50 to-white">
      {/* Header - Added more padding top to avoid status bar */}
      <View className="bg-[#22347C] px-4 pt-8 pb-4 shadow-sm">
        <Text className="text-white text-xl font-semibold text-center">
          Voice Chat Mode
        </Text>
        <Text className="text-blue-200 text-sm text-center mt-1">
          Speak naturally and I'll respond with voice
        </Text>
      </View>

      {/* Messages - Added bottom padding to prevent hiding behind microphone area */}
      <View className="flex-1 pb-40">
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderMessage}
          contentContainerStyle={{ padding: 16, paddingBottom: 20 }}
          showsVerticalScrollIndicator={false}
          onLayout={() => {
            // Scroll to end when layout changes
            if (messages.length > 0) {
              setTimeout(() => {
                flatListRef.current?.scrollToEnd({ animated: true });
              }, 100);
            }
          }}
          ListFooterComponent={
            loading || isTranscribing ? (
              <View className="mb-4 flex-row justify-start">
                <View className="max-w-[70%] px-4 py-3 rounded-2xl bg-gray-200">
                  <View className="flex-row items-center space-x-2">
                    <View className="w-2 h-2 bg-gray-500 rounded-full animate-pulse"></View>
                    <View
                      className="w-2 h-2 bg-gray-500 rounded-full animate-pulse"
                      style={{ animationDelay: "0.2s" }}
                    ></View>
                    <View
                      className="w-2 h-2 bg-gray-500 rounded-full animate-pulse"
                      style={{ animationDelay: "0.4s" }}
                    ></View>
                  </View>
                  <Text className="text-gray-600 text-sm mt-1">
                    {isTranscribing ? "Processing voice..." : "AI is thinking..."}
                  </Text>
                </View>
              </View>
            ) : null
          }
        />
      </View>

      {/* Voice Input Area - Increased height and improved spacing */}
      <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-6 py-8">
        <View className="items-center">
          {/* Recording Status */}
          {(isRecording || isTranscribing) && (
            <Text className="text-center text-gray-600 mb-6">
              {isRecording ? "🎤 Listening..." : "🔄 Processing..."}
            </Text>
          )}

          {/* Microphone Button */}
          <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
            <MicrophoneButton
              onTextRecognized={handleVoiceMessage}
              onTranscribingState={handleTranscribingState}
              onRecordingState={handleRecordingState}
              disabled={loading}
              size={32}
              showRecordingIndicator={true}
              className="bg-[#22347C] p-4 rounded-full shadow-lg"
            />
          </Animated.View>

          <Text className="text-center text-gray-500 text-sm mt-4">
            {isRecording || isTranscribing
              ? "Processing your voice message..."
              : "Tap to speak with AI"}
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}