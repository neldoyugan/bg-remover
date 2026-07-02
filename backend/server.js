const { spawn } = require('child_process');
const path = require('path');

const proc = spawn(
  path.join(__dirname, 'venv', 'Scripts', 'uvicorn.exe'),
  ['app.main:app', '--port', '8000'],
  { cwd: __dirname, stdio: 'inherit' }
);

proc.on('close', (code) => {
  console.log('Process exited with code:', code);
});