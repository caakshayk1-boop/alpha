import {defineConfig} from '@playwright/test';
const port = Number(process.env.MOBILE_TEST_PORT ?? '8082');
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('MOBILE_TEST_PORT must be an integer from 1024 to 65535.');
export default defineConfig({testDir:'./tests/mobile',use:{baseURL:`http://localhost:${port}`,viewport:{width:390,height:844}},webServer:{command:`python3 -m http.server ${port} --directory apps/mobile/dist`,url:`http://localhost:${port}`,reuseExistingServer:false}});
