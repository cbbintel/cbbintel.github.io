const {defineConfig}=require('@playwright/test');
module.exports=defineConfig({
  testDir:'./tests',timeout:90000,workers:1,
  use:{baseURL:process.env.CBB_TEST_URL||'http://127.0.0.1:18745',viewport:{width:1440,height:1000},headless:true},
  webServer:process.env.CBB_TEST_URL?undefined:{command:'python -m http.server 18745 --bind 127.0.0.1',url:'http://127.0.0.1:18745',reuseExistingServer:false},
});
