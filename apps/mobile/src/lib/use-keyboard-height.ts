import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

/** The on-screen keyboard's height, 0 while it is hidden. For modals, which Android does not resize for the keyboard. */
export function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', (event) => setHeight(event.endCoordinates.height));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return height;
}
