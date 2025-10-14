import React from 'react';
import { Text, TextStyle, ViewStyle } from 'react-native';

interface MaterialIconProps {
  name: string;
  size?: number;
  color?: string;
  style?: TextStyle | ViewStyle;
}

// Material Design 3 icon mappings using Unicode characters
const ICON_MAP: Record<string, string> = {
  // Navigation
  'arrow-back': '←',
  'chevron-left': '‹',
  'chevron-right': '›',
  
  // Media controls
  'play-arrow': '▶',
  'pause': '⏸',
  'skip-previous': '⏮',
  'skip-next': '⏭',
  'refresh': '↻',
  
  // Status indicators
  'check-circle': '✓',
  'cancel': '✕',
  'warning': '⚠',
  'error': '✕',
  
  // Actions
  'save': '💾',
  'download': '↓',
  'delete': '🗑',
  'settings': '⚙',
  'science': '🧪',
  
  // Content
  'music-note': '♪',
  'library-music': '♫',
  'lock': '🔒',
  'directions-car': '🚗',
  'block': '⊘',
  
  // Other
  'check': '✓',
  'close': '✕',
  'add': '+',
  'remove': '−',
  'more-vert': '⋮',
  'more-horiz': '⋯',
};

const MaterialIcon: React.FC<MaterialIconProps> = ({
  name,
  size = 24,
  color = '#000000',
  style,
}) => {
  const iconCharacter = ICON_MAP[name] || '?';
  
  const iconStyle: TextStyle = {
    fontSize: size,
    color: color,
    textAlign: 'center',
    lineHeight: size * 1.2,
    ...style,
  };

  return <Text style={iconStyle}>{iconCharacter}</Text>;
};

export default MaterialIcon;