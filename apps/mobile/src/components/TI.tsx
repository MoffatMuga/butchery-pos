import { forwardRef, type ComponentRef } from 'react';
import { TextInput, type TextInputProps } from 'react-native';
import { useTheme } from '@/lib/theme';

/** A TextInput whose placeholder colour follows light and dark mode. */
const TI = forwardRef<ComponentRef<typeof TextInput>, TextInputProps & { className?: string }>(function TI(props, ref) {
  const { c } = useTheme();
  return <TextInput ref={ref} placeholderTextColor={c.placeholder} {...props} />;
});
export default TI;
