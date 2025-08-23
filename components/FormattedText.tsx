// components/FormattedText.tsx
import React from 'react';
import { Text, View } from 'react-native';

interface FormattedTextProps {
  text: string;
  style?: any;
}

const FormattedText: React.FC<FormattedTextProps> = ({ text, style }) => {
  const parseText = (text: string) => {
    const parts: React.ReactNode[] = [];
    let currentIndex = 0;

    // Split by bold text patterns **text**
    const boldPattern = /\*\*(.*?)\*\*/g;
    let match;

    while ((match = boldPattern.exec(text)) !== null) {
      // Add text before the bold part
      if (match.index > currentIndex) {
        const beforeText = text.slice(currentIndex, match.index);
        if (beforeText) {
          parts.push(parseItalicAndCode(beforeText, parts.length));
        }
      }

      // Add bold text
      parts.push(
        <Text key={`bold-${parts.length}`} style={{ fontWeight: 'bold', ...style }}>
          {match[1]}
        </Text>
      );

      currentIndex = match.index + match[0].length;
    }

    // Add remaining text
    if (currentIndex < text.length) {
      const remainingText = text.slice(currentIndex);
      if (remainingText) {
        parts.push(parseItalicAndCode(remainingText, parts.length));
      }
    }

    return parts.length > 0 ? parts : [parseItalicAndCode(text, 0)];
  };

  const parseItalicAndCode = (text: string, keyBase: number) => {
    const parts: React.ReactNode[] = [];
    let currentIndex = 0;

    // Handle italic text *text*
    const italicPattern = /(?<!\*)\*(?!\*)([^*]+)\*(?!\*)/g;
    // Handle inline code `code`
    const codePattern = /`([^`]+)`/g;
    
    // Combine patterns to handle them in order
    const combinedPattern = /(\*\*.*?\*\*|\*[^*]+\*|`[^`]+`)/g;
    let match;

    while ((match = combinedPattern.exec(text)) !== null) {
      // Add text before the match
      if (match.index > currentIndex) {
        const beforeText = text.slice(currentIndex, match.index);
        parts.push(
          <Text key={`text-${keyBase}-${parts.length}`} style={style}>
            {beforeText}
          </Text>
        );
      }

      const matchText = match[1];
      
      if (matchText.startsWith('`') && matchText.endsWith('`')) {
        // Code
        parts.push(
          <Text
            key={`code-${keyBase}-${parts.length}`}
            style={{
              ...style,
              backgroundColor: '#f3f4f6',
              paddingHorizontal: 4,
              paddingVertical: 2,
              fontFamily: 'Courier',
              borderRadius: 4,
            }}
          >
            {matchText.slice(1, -1)}
          </Text>
        );
      } else if (matchText.startsWith('*') && matchText.endsWith('*') && !matchText.startsWith('**')) {
        // Italic
        parts.push(
          <Text
            key={`italic-${keyBase}-${parts.length}`}
            style={{
              ...style,
              fontStyle: 'italic',
            }}
          >
            {matchText.slice(1, -1)}
          </Text>
        );
      }

      currentIndex = match.index + match[0].length;
    }

    // Add remaining text
    if (currentIndex < text.length) {
      const remainingText = text.slice(currentIndex);
      parts.push(
        <Text key={`text-${keyBase}-${parts.length}`} style={style}>
          {remainingText}
        </Text>
      );
    }

    return parts.length > 0 ? parts : [
      <Text key={`text-${keyBase}`} style={style}>
        {text}
      </Text>
    ];
  };

  const renderFormattedText = () => {
    // Split by line breaks to handle paragraphs
    const lines = text.split('\n');
    
    return lines.map((line, lineIndex) => {
      if (line.trim() === '') {
        return <View key={`break-${lineIndex}`} style={{ height: 8 }} />;
      }

      // Handle tables (simple detection)
      if (line.includes('|')) {
        return (
          <View key={`table-line-${lineIndex}`} style={{ marginVertical: 4 }}>
            <Text style={{ ...style, fontFamily: 'Courier', backgroundColor: '#f9fafb', padding: 8 }}>
              {line}
            </Text>
          </View>
        );
      }

      // Handle lists
      if (line.trim().match(/^[-*+]\s/) || line.trim().match(/^\d+\.\s/)) {
        return (
          <View key={`list-${lineIndex}`} style={{ marginVertical: 2, paddingLeft: 16 }}>
            <Text style={style}>
              {parseText(line)}
            </Text>
          </View>
        );
      }

      // Handle headings
      if (line.startsWith('#')) {
        const headingLevel = line.match(/^#+/)?.[0].length || 1;
        const headingText = line.replace(/^#+\s*/, '');
        const fontSize = Math.max(24 - (headingLevel - 1) * 2, 14);
        
        return (
          <View key={`heading-${lineIndex}`} style={{ marginVertical: 8 }}>
            <Text style={{ ...style, fontSize, fontWeight: 'bold' }}>
              {parseText(headingText)}
            </Text>
          </View>
        );
      }

      // Handle code blocks
      if (line.startsWith('```') || line.includes('```')) {
        return (
          <View key={`code-block-${lineIndex}`} style={{ 
            backgroundColor: '#f3f4f6', 
            padding: 12, 
            borderRadius: 8, 
            marginVertical: 8 
          }}>
            <Text style={{ ...style, fontFamily: 'Courier' }}>
              {line.replace(/```/g, '')}
            </Text>
          </View>
        );
      }

      // Regular paragraph
      return (
        <View key={`line-${lineIndex}`} style={{ marginVertical: 2 }}>
          <Text style={style}>
            {parseText(line)}
          </Text>
        </View>
      );
    });
  };

  return <View>{renderFormattedText()}</View>;
};

export default FormattedText;