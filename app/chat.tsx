import { IconSymbol } from "@/components/ui/IconSymbol";
import { sendChatPrompt } from "@/services/chat";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";
import Markdown from 'react-native-markdown-display';

export default function ChatScreen() {
  const [messages, setMessages] = useState<any[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const flatListRef = useRef<FlatList<any>>(null);
  const router = useRouter();

  const sendMessage = async (messageText?: string) => {
    const textToSend = (messageText ?? input).trim();
    if (textToSend === "") return;
    
    console.log("Sending prompt:", textToSend);
    setMessages((prev) => [
      ...prev,
      { id: Date.now(), text: textToSend, fromMe: true },
    ]);
    setInput("");
    setLoading(true);
    
    try {
      const token = await AsyncStorage.getItem("userToken");
      const userId = await AsyncStorage.getItem("userId");
      const data = await sendChatPrompt(textToSend, token || "", userId || "");
      console.log("API response:", data);
      
      if (data.output) {
        setMessages((prev) => [
          ...prev,
          { id: Date.now() + 1, text: data.output, fromMe: false },
        ]);
      }
    } catch (e) {
      console.log("API error:", e);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          text: "How can I help you?",
          fromMe: false,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const switchToVoiceMode = () => {
    // Navigate to voice chat mode
    router.push('/voiceChat');
  };

  // Markdown styles for AI responses
  const markdownStyles = {
    body: {
      color: '#374151', // gray-700
    },
    paragraph: {
      marginTop: 0,
      marginBottom: 8,
    },
    strong: {
      fontWeight: 'bold' as 'bold',
    },
    em: {
      fontStyle: 'italic' as 'italic',
    },
    code_inline: {
      backgroundColor: '#f3f4f6', // gray-100
      paddingHorizontal: 4,
      paddingVertical: 2,
      borderRadius: 4,
      fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    },
    code_block: {
      backgroundColor: '#f3f4f6', // gray-100
      padding: 12,
      borderRadius: 8,
      marginVertical: 8,
      fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    },
    fence: {
      backgroundColor: '#f3f4f6', // gray-100
      padding: 12,
      borderRadius: 8,
      marginVertical: 8,
      fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    },
    table: {
      borderWidth: 1,
      borderColor: '#d1d5db', // gray-300
      borderRadius: 8,
      marginVertical: 8,
    },
    thead: {
      backgroundColor: '#f9fafb', // gray-50
    },
    tbody: {},
    th: {
      borderWidth: 1,
      borderColor: '#d1d5db', // gray-300
      padding: 8,
      fontWeight: 'bold',
      textAlign: 'center',
    },
    tr: {
      borderBottomWidth: 1,
      borderBottomColor: '#d1d5db', // gray-300
    },
    td: {
      borderWidth: 1,
      borderColor: '#d1d5db', // gray-300
      padding: 8,
      textAlign: 'left',
    },
    bullet_list: {
      marginVertical: 8,
    },
    ordered_list: {
      marginVertical: 8,
    },
    list_item: {
      marginVertical: 2,
    },
    blockquote: {
      backgroundColor: '#f9fafb', // gray-50
      borderLeftWidth: 4,
      borderLeftColor: '#22347C',
      paddingLeft: 12,
      paddingVertical: 8,
      marginVertical: 8,
      borderRadius: 4,
    },
    heading1: {
      fontSize: 24,
      fontWeight: 'bold',
      marginVertical: 12,
    },
    heading2: {
      fontSize: 20,
      fontWeight: 'bold',
      marginVertical: 10,
    },
    heading3: {
      fontSize: 18,
      fontWeight: 'bold',
      marginVertical: 8,
    },
    heading4: {
      fontSize: 16,
      fontWeight: 'bold',
      marginVertical: 6,
    },
    heading5: {
      fontSize: 14,
      fontWeight: 'bold',
      marginVertical: 4,
    },
    heading6: {
      fontSize: 12,
      fontWeight: 'bold',
      marginVertical: 4,
    },
    link: {
      color: '#22347C',
      textDecorationLine: 'underline' as 'underline',
    },
    hr: {
      backgroundColor: '#d1d5db', // gray-300
      height: 1,
      marginVertical: 16,
    },
  };

  const renderMessage = (item: any) => {
    if (item.fromMe) {
      // User messages - render as plain text
      return (
        <Text className="text-white">
          {item.text}
        </Text>
      );
    } else {
      // AI messages - render as Markdown
      return (
        <Markdown style={markdownStyles}>
          {item.text}
        </Markdown>
      );
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 5}
      >
        {/* Header with Voice Mode Button */}
        <View className="bg-[#22347C] px-4 pt-10 pb-4 flex-row justify-between items-center">
          <Text className="text-white text-lg font-semibold">Text Chat</Text>
          <TouchableOpacity
            onPress={switchToVoiceMode}
            className="bg-white/20 px-4 py-2 rounded-full flex-row items-center"
          >
            <IconSymbol name="mic.fill" size={16} color="#fff" />
            <Text className="text-white text-sm ml-2 font-medium">Voice Mode</Text>
          </TouchableOpacity>
        </View>

        <View style={{ flex: 1 }}>
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item, index) =>
              item.id?.toString() || index.toString()
            }
            renderItem={({ item }) => (
              <View
                className={`mb-2 flex-row ${item.fromMe ? "justify-end" : "justify-start"}`}
              >
                <View
                  className={`max-w-[85%] px-4 py-3 rounded-lg ${
                    item.fromMe ? "bg-[#22347C]" : "bg-gray-100"
                  }`}
                  style={{
                    // Add extra padding for AI messages to accommodate formatting
                    paddingVertical: item.fromMe ? 12 : 16,
                  }}
                >
                  {renderMessage(item)}
                </View>
              </View>
            )}
            ListFooterComponent={
              loading ? (
                <View className="mb-2 flex-row justify-start">
                  <View className="max-w-[70%] px-4 py-2 rounded-lg bg-gray-200">
                    <View className="flex-row items-center space-x-1">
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
                    <Text className="text-gray-500 text-xs mt-1">
                      AI is thinking...
                    </Text>
                  </View>
                </View>
              ) : null
            }
            contentContainerStyle={{ padding: 16, paddingBottom: 8 }}
            onContentSizeChange={() =>
              flatListRef.current?.scrollToEnd({ animated: true })
            }
          />
          
          {/* Input Area */}
          <View className="bg-white flex-row items-center px-4 py-2 border-t border-gray-200">
            <TextInput
              className="flex-1 border border-gray-300 rounded-full px-4 py-2 mr-2"
              placeholder="Type a message..."
              value={input}
              onChangeText={setInput}
              onSubmitEditing={() => sendMessage()}
              returnKeyType="send"
              editable={!loading}
            />
            
            {/* Send Button */}
            <TouchableOpacity
              onPress={() => sendMessage()}
              className="bg-[#22347C] rounded-full p-2"
              disabled={input.trim() === "" || loading}
            >
              <IconSymbol name="paperplane.fill" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}