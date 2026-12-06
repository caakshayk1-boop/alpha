import app from './app.json';

// Keep native routes unchanged; the review site hosts the web app under /app.
export default {
  ...app.expo,
  experiments: { baseUrl: process.env.RENEWLY_WEB_BASE_PATH || '' },
};
