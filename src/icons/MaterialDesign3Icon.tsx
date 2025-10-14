import React from 'react';
import { View, Text, ViewStyle, TextStyle } from 'react-native';

export interface IconProps {
  name: string;
  size?: number;
  color?: string;
  style?: ViewStyle;
  filled?: boolean;
}

// Material Design 3 Icons using geometric shapes and symbols
const MaterialDesign3Icon: React.FC<IconProps> = ({
  name,
  size = 24,
  color = '#1C1B1F',
  style,
  filled = false,
}) => {
  const containerStyle: ViewStyle = {
    width: size,
    height: size,
    justifyContent: 'center',
    alignItems: 'center',
    ...style,
  };

  const renderIcon = () => {
    const commonStyle: TextStyle = {
      fontSize: size * 0.8,
      color,
      fontWeight: filled ? 'bold' : 'normal',
    };

    switch (name) {
      // Navigation
      case 'arrow-back':
      case 'chevron-left':
        return <Text style={commonStyle}>‹</Text>;
      
      case 'arrow-forward':
      case 'chevron-right':
        return <Text style={commonStyle}>›</Text>;

      // Media Controls
      case 'play-arrow':
        return <Text style={[commonStyle, { fontSize: size * 0.6 }]}>▶</Text>;
      
      case 'pause':
        return <Text style={[commonStyle, { fontSize: size * 0.6 }]}>⏸</Text>;
      
      case 'skip-previous':
        return <Text style={[commonStyle, { fontSize: size * 0.6 }]}>⏮</Text>;
      
      case 'skip-next':
        return <Text style={[commonStyle, { fontSize: size * 0.6 }]}>⏭</Text>;

      // Status & Actions
      case 'check':
      case 'check-circle':
        return <Text style={[commonStyle, { color: '#4CAF50' }]}>✓</Text>;
      
      case 'close':
      case 'cancel':
        return <Text style={[commonStyle, { color: '#F44336' }]}>✕</Text>;
      
      case 'warning':
        return <Text style={[commonStyle, { color: '#FF9800' }]}>⚠</Text>;

      case 'refresh':
        return <Text style={commonStyle}>↻</Text>;

      // Content & Objects
      case 'music-note':
      case 'library-music':
        return <Text style={commonStyle}>♪</Text>;
      
      case 'directions-car':
        return <Text style={commonStyle}>🚗</Text>;
      
      case 'lock':
        return <Text style={commonStyle}>🔒</Text>;
      
      case 'save':
        return <Text style={commonStyle}>💾</Text>;
      
      case 'settings':
        return <Text style={commonStyle}>⚙</Text>;
      
      case 'science':
        return <Text style={commonStyle}>🧪</Text>;
      
      case 'download':
        return <Text style={commonStyle}>📥</Text>;
      
      case 'delete':
        return <Text style={commonStyle}>🗑</Text>;
      
      case 'block':
        return <Text style={[commonStyle, { color: '#F44336' }]}>🚫</Text>;

      default:
        return <Text style={[commonStyle, { fontSize: size * 0.5 }]}>?</Text>;
    }
  };

  return <View style={containerStyle}>{renderIcon()}</View>;
};

export default MaterialDesign3Icon;