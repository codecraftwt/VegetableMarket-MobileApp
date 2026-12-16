import { createNavigationContainerRef } from '@react-navigation/native';

// Lets code outside screens (push taps) navigate.
export const navigationRef = createNavigationContainerRef();

export const navigate = (name, params) => {
  if (navigationRef.isReady()) {
    navigationRef.navigate(name, params);
  }
};
