// components/MicrophoneButton.tsx
import { IconSymbol } from "@/components/ui/IconSymbol";
import { useMicrophone } from "@/hooks/useMicrophone";
import React from "react";
import { Animated, TouchableOpacity, View } from "react-native";

interface MicrophoneButtonProps {
  onTextRecognized?: (audioUri: string) => void; // Changed from text to audioUri
  onTranscribingState?: (transcribing: boolean) => void;
  onRecordingState?: (recording: boolean) => void;
  disabled?: boolean;
  size?: number;
  className?: string;
  showRecordingIndicator?: boolean;
}

export const MicrophoneButton: React.FC<MicrophoneButtonProps> = ({
  onTextRecognized,
  onTranscribingState,
  onRecordingState, // Add this prop
  disabled = false,
  size = 24,
  className = "",
  showRecordingIndicator = true,
}) => {
  const {
    isRecording,
    isTranscribing,
    startRecording,
    stopRecording,
    audioUri, // Changed from recognizedText to audioUri
    resetAudioUri, // Changed from resetRecognizedText
  } = useMicrophone();
  const pulseAnim = React.useRef(new Animated.Value(1)).current;

  // Handle audio URI recognition
  React.useEffect(() => {
    if (audioUri && onTextRecognized) {
      console.log('MicrophoneButton: Audio URI received:', audioUri);
      onTextRecognized(audioUri);
      resetAudioUri();
    }
  }, [audioUri, onTextRecognized, resetAudioUri]);

  // Handle transcription state changes
  React.useEffect(() => {
    if (onTranscribingState) {
      onTranscribingState(isTranscribing);
    }
  }, [isTranscribing, onTranscribingState]);

  // Handle recording state changes - NEW
  React.useEffect(() => {
    if (onRecordingState) {
      onRecordingState(isRecording);
    }
  }, [isRecording, onRecordingState]);

  // Handle recording animation - Fixed to prevent Reanimated warnings
  React.useEffect(() => {
    if ((isRecording || isTranscribing) && showRecordingIndicator) {
      const animation = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.2,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      );
      animation.start();
      
      // Return cleanup function
      return () => {
        animation.stop();
        pulseAnim.setValue(1);
      };
    } else {
      // Stop animation and reset value
      pulseAnim.stopAnimation(() => {
        pulseAnim.setValue(1);
      });
    }
  }, [isRecording, isTranscribing, showRecordingIndicator, pulseAnim]);

  const handlePress = async () => {
    if (disabled || isTranscribing) return;

    try {
      if (isRecording) {
        await stopRecording();
      } else {
        await startRecording();
      }
    } catch (error) {
      console.error('Error in microphone button:', error);
    }
  };

  const getIconName = () => {
    if (isTranscribing) return "hourglass";
    return isRecording ? "stop" : "mic.fill";
  };

  const getIconColor = () => {
    if (disabled) return "#CCCCCC"; // Gray for disabled
    if (isTranscribing) return "#FFA500"; // Orange for transcribing
    if (isRecording) return "#FF0000"; // Red for recording
    return "#22347C"; // Default blue
  };

  const getBackgroundColor = () => {
    if (disabled) return "bg-gray-50";
    if (isRecording) return "bg-red-100";
    if (isTranscribing) return "bg-orange-100";
    return "bg-gray-100";
  };

  return (
    <View className={`relative ${className}`}>
      <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
        <TouchableOpacity
          onPress={handlePress}
          disabled={disabled || isTranscribing}
          className={`rounded-full p-2 ${getBackgroundColor()}`}
          activeOpacity={0.7}
        >
          <IconSymbol
            name={getIconName() as any}
            size={size}
            color={getIconColor()}
          />
        </TouchableOpacity>
      </Animated.View>

      {isTranscribing && (
        <View className="absolute -bottom-6 left-1/2 transform -translate-x-1/2">
          {/* You can add a loading indicator here if needed */}
        </View>
      )}
    </View>
  );
};

export default MicrophoneButton;