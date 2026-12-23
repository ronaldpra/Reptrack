import { useState } from 'react';
import type { GestureResponderEvent, ViewProps } from 'react-native';

/**
 * Touch-to-inspect for charts: press or drag across the plot to select the nearest
 * item (mobile stand-in for a hover tooltip). Vertical scrolling can still take over
 * because the responder grants termination requests.
 */
export function useScrub(indexAt: (x: number) => number | null) {
  const [selected, setSelected] = useState<number | null>(null);

  const update = (e: GestureResponderEvent) => {
    const i = indexAt(e.nativeEvent.locationX);
    if (i !== null) setSelected(i);
  };

  const handlers: Pick<
    ViewProps,
    | 'onStartShouldSetResponder'
    | 'onMoveShouldSetResponder'
    | 'onResponderGrant'
    | 'onResponderMove'
    | 'onResponderTerminationRequest'
  > = {
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderGrant: update,
    onResponderMove: update,
    onResponderTerminationRequest: () => true,
  };

  return { selected, setSelected, handlers };
}
