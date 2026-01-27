#!/bin/bash
node -v > node_check.txt 2>&1
npm -v >> node_check.txt 2>&1
echo "Running node server.js" >> node_check.txt
node server.js >> node_check.txt 2>&1 &
sleep 5
echo "After 5 seconds:" >> node_check.txt
ps aux | grep node | grep -v grep >> node_check.txt
