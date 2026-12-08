import appJson from './app.json';

const app = appJson.expo;

const config = {
  ...app,
  plugins: [
    ...app.plugins,
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'TaskZA uses your location to estimate travel time and share your live position with the customer while you work on an active task.',
      },
    ],
  ],
};

export default config;
