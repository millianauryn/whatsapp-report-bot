@echo off
cd /d "%~dp0"
pm2 start ecosystem.config.cjs
pm2 save
echo WhatsApp Report Bot starting via PM2