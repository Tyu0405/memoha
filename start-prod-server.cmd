@echo off
cd /d D:\Project_hoangdn\memoha
set PORT=3000
set HOSTNAME=0.0.0.0
node --env-file-if-exists=.env.local .next\standalone\server.js
