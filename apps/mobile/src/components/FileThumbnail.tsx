import React, { useEffect, useState } from 'react';
import { Image, StyleProp, View, ViewStyle, ImageStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FileItem, isImageFile } from '@cloudmind/shared';
import { useFiles } from '../context/FileContext';

interface FileThumbnailProps {
  file: FileItem;
  imageStyle: StyleProp<ImageStyle>;
  iconContainerStyle: StyleProp<ViewStyle>;
  fallbackIconName?: keyof typeof Ionicons.glyphMap;
  fallbackIconColor?: string;
}

export const FileThumbnail: React.FC<FileThumbnailProps> = ({
  file,
  imageStyle,
  iconContainerStyle,
  fallbackIconName,
  fallbackIconColor = '#2563EB'
}) => {
  const { getFileDownloadUrl } = useFiles();
  const isImage = isImageFile(file);
  const [uri, setUri] = useState<string | undefined>(file.downloadUrl);

  useEffect(() => {
    setUri(file.downloadUrl);
    if (!isImage || file.downloadUrl) return;

    let active = true;
    getFileDownloadUrl(file)
      .then((resolved) => {
        if (active && resolved) setUri(resolved);
      })
      .catch(() => {
        if (active) setUri(undefined);
      });

    return () => {
      active = false;
    };
  }, [file, isImage, getFileDownloadUrl]);

  if (isImage && uri) {
    return (
      <Image
        source={{ uri }}
        style={imageStyle}
        resizeMode="cover"
        onError={() => setUri(undefined)}
      />
    );
  }

  const iconName: keyof typeof Ionicons.glyphMap = fallbackIconName || (
    file.category === 'pdf' ? 'document-text' :
    file.category === 'video' ? 'videocam' :
    file.category === 'audio' ? 'musical-notes' :
    isImage ? 'image' : 'document'
  );

  return (
    <View style={iconContainerStyle}>
      <Ionicons name={iconName} size={20} color={fallbackIconColor} />
    </View>
  );
};
