#!/bin/bash
set -e

# Start backend server in background
cd backend
npm run dev &
BACKEND_PID=$!

# Cleanup on exit
trap "kill $BACKEND_PID" EXIT

# Start frontend server (this will be the exposed port)
cd ../frontend
npm run dev
