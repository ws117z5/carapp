import React from 'react';
import { View, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { MaterialSymbolsPaths, MaterialSymbolName } from './MaterialSymbolsPaths';

export interface MaterialSVGIconProps {
  name: MaterialSymbolName;
  size?: number;
  color?: string;
  style?: ViewStyle;
  filled?: boolean;
  viewBox?: string;
}

// Proper SVG-based Material Symbols icon component
// Install react-native-svg first: npm install react-native-svg
const MaterialSVGIcon: React.FC<MaterialSVGIconProps> = ({
  name,
  size = 24,
  color = '#1C1B1F',
  style,
  filled = false,
  viewBox = "0 0 "+size+" "+size,
}) => {
  const pathData = MaterialSymbolsPaths[name];
  
  if (!pathData) {
    console.warn(`MaterialSVGIcon: Icon "${name}" not found`);
    return <View style={[{ width: size, height: size }, style]} />;
  }

  return (
    <Svg width={size} height={size} viewBox={viewBox} style={style}>
      <Path 
        d={pathData} 
        fill={color} 
        fillRule="evenodd"
        clipRule="evenodd"
      />
    </Svg>
  );
};

export default MaterialSVGIcon;