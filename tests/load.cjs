/* Classic browser script-терді Node-та жүктеуге арналған кішкентай көмекші. */
"use strict";
const fs = require("fs");
const vm = require("vm");

module.exports = function load(file) {
  const sandbox = { module: { exports: {} }, exports: {}, console, performance };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(file, "utf8"), sandbox, { filename: file });
  return sandbox.module.exports;
};
