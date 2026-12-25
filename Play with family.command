#!/bin/zsh -l
# Double-click: opens the games for everyone on the same Wi-Fi, and lets phones join as controllers. Needs Node.js.
cd "${0:A:h}"
[[ -d tools/node_modules/ws ]] || (cd tools && npm install)
node tools/serve.js --wifi --open
