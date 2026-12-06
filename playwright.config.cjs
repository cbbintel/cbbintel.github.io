const {defineConfig}=require('@playwright/test');
module.exports=defineConfig({
  testDir:'./tests',timeout:90000,workers:1,
  use:{baseURL:'http://127.0.0.1:18744',viewport:{width:1440,height:1000},headless:true},
  webServer:{command:'python -m http.server 18744 --bind 127.0.0.1',url:'http://127.0.0.1:18744',reuseExistingServer:!process.env.CI},
});
