type BackNavigation = {
  canGoBack: () => boolean;
  back: () => void;
  replaceHome: () => void;
};

export function goBackToTaskerHome(navigation: BackNavigation): void {
  if (navigation.canGoBack()) navigation.back();
  else navigation.replaceHome();
}
