
import { Link, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import type { ComponentProps } from 'react';
import { Platform } from 'react-native';

type ExternalLinkProps = Omit<
  ComponentProps<typeof Link>,
  'href'
> & {
  href: string;
};

export function ExternalLink(props: ExternalLinkProps) {
  return (
    <Link
      target="_blank"
      {...props}
      href={props.href as Href}
      onPress={(event) => {
        if (Platform.OS !== 'web') {
          // Prevent opening the external URL in the default browser.
          event.preventDefault();

          // Open the URL inside the app.
          WebBrowser.openBrowserAsync(props.href);
        }
      }}
    />
  );
}
